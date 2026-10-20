/**
 * API Attachment Service
 *
 * Receipt photos attached to transactions.
 *
 * - Storage: private bucket `attachments` (003_storage_policies.sql). Its RLS
 *   policies require the first path segment to be the caller's uid, so objects
 *   live at `{user_id}/{transaction_id}/{uuid}.{ext}`.
 * - Metadata: one row per file in `public.attachments` (001_init_schema.sql),
 *   owner-only via RLS.
 * - Reads: the bucket is private, so list() returns short-lived signed URLs.
 * - Photos are compressed before upload (imageCompression: long side ≤
 *   1600px, JPEG q0.7 — typically ~10× smaller); PDFs pass through. The
 *   MAX_ATTACHMENT_BYTES guard applies to the file actually uploaded, before
 *   it is read into memory.
 *
 * @module services/api/attachmentService
 */

import type {
  AttachmentEntity,
  IAttachmentService,
  UploadAttachmentParams,
} from '@/services/types';
import { ServiceError } from '@/services/types';
import { supabase } from '@/services/supabase/client';
import { toServiceError } from './supabaseUtils';
import { compressReceiptImage } from './imageCompression';

export const ATTACHMENTS_BUCKET = 'attachments';

/** Client-side cap (the bucket itself allows 20 MB). */
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

/** Signed URL lifetime for thumbnails/previews. */
const SIGNED_URL_TTL_SECONDS = 60 * 60;

/** Keys per storage remove() call. */
const REMOVE_BATCH_SIZE = 100;

const ATTACHMENT_SELECT =
  'id, transaction_id, bucket, object_key, mime_type, file_size, created_at';

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
};

interface AttachmentRow {
  id: string;
  transaction_id: string | null;
  bucket: string;
  object_key: string;
  mime_type: string | null;
  file_size: number | null;
  created_at: string;
}

/** The subset of expo-file-system's `File` the service needs. */
export interface ReadableFile {
  size: number | null;
  bytes(): Promise<Uint8Array>;
}

export interface AttachmentServiceDeps {
  openFile?: (uri: string) => ReadableFile;
  generateId?: () => string;
  /** Returns the URI to upload (compressed copy, or the input). */
  compress?: (uri: string) => Promise<string>;
}

function defaultOpenFile(uri: string): ReadableFile {
  // Lazy so tests (and web) never load the native module unless uploading.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { File } = require('expo-file-system') as typeof import('expo-file-system');
  return new File(uri);
}

function defaultGenerateId(): string {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Crypto = require('expo-crypto') as typeof import('expo-crypto');
  return Crypto.randomUUID();
}

/** Lower-cased extension of a URI path, ignoring query/fragment. */
function extensionOf(uri: string): string {
  const path = uri.split(/[?#]/)[0];
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

/** Normalise to an extension the bucket accepts; unknown picker output is JPEG. */
function fileTypeOf(uri: string): { ext: string; mimeType: string } {
  const raw = extensionOf(uri);
  const ext = raw === 'jpeg' ? 'jpg' : raw;
  const mimeType = MIME_BY_EXTENSION[ext];
  return mimeType ? { ext, mimeType } : { ext: 'jpg', mimeType: 'image/jpeg' };
}

export function toAttachment(row: AttachmentRow, url: string | null = null): AttachmentEntity {
  return {
    id: row.id,
    transactionId: row.transaction_id,
    bucket: row.bucket,
    objectKey: row.object_key,
    mimeType: row.mime_type,
    fileSize: row.file_size,
    createdAt: row.created_at,
    url,
  };
}

export class ApiAttachmentService implements IAttachmentService {
  private readonly openFile: (uri: string) => ReadableFile;
  private readonly generateId: () => string;
  private readonly compress: (uri: string) => Promise<string>;

  constructor(deps: AttachmentServiceDeps = {}) {
    this.openFile = deps.openFile ?? defaultOpenFile;
    this.generateId = deps.generateId ?? defaultGenerateId;
    this.compress = deps.compress ?? ((uri) => compressReceiptImage(uri));
  }

  async upload(pickedUri: string, { userId, transactionId }: UploadAttachmentParams): Promise<AttachmentEntity> {
    // Shrink photos first; the size guard below checks what is uploaded.
    const localUri = await this.compress(pickedUri);
    const file = this.openFile(localUri);
    const size = file.size ?? 0;
    if (size > MAX_ATTACHMENT_BYTES) {
      throw ServiceError.validation(
        `Attachment is too large (${Math.ceil(size / (1024 * 1024))} MB, max ${MAX_ATTACHMENT_BYTES / (1024 * 1024)} MB)`,
        { reason: 'too_large', size, max: MAX_ATTACHMENT_BYTES }
      );
    }

    const { ext, mimeType } = fileTypeOf(localUri);
    const objectKey = `${userId}/${transactionId}/${this.generateId()}.${ext}`;
    const bytes = await file.bytes();
    const storage = supabase.storage.from(ATTACHMENTS_BUCKET);

    const { error: uploadError } = await storage.upload(objectKey, bytes, {
      contentType: mimeType,
      upsert: false,
    });
    if (uploadError) {
      throw toServiceError(uploadError, 'Attachment upload');
    }

    const { data, error } = await supabase
      .from('attachments')
      .insert({
        user_id: userId,
        transaction_id: transactionId,
        bucket: ATTACHMENTS_BUCKET,
        object_key: objectKey,
        mime_type: mimeType,
        file_size: size || bytes.byteLength,
      })
      .select(ATTACHMENT_SELECT)
      .single();

    if (error || !data) {
      // Don't leave an untracked object behind.
      await storage.remove([objectKey]).catch(() => undefined);
      throw toServiceError(error ?? new Error('No row returned'), 'Attachment');
    }

    return toAttachment(data as unknown as AttachmentRow);
  }

  async listForTransaction(transactionId: string): Promise<AttachmentEntity[]> {
    const { data, error } = await supabase
      .from('attachments')
      .select(ATTACHMENT_SELECT)
      .eq('transaction_id', transactionId)
      .order('created_at', { ascending: true });

    if (error) {
      throw toServiceError(error, 'Attachments');
    }
    const rows = (data ?? []) as unknown as AttachmentRow[];
    if (rows.length === 0) return [];

    const { data: signed, error: signError } = await supabase.storage
      .from(ATTACHMENTS_BUCKET)
      .createSignedUrls(
        rows.map((row) => row.object_key),
        SIGNED_URL_TTL_SECONDS
      );
    if (signError) {
      throw toServiceError(signError, 'Attachment URLs');
    }

    const urlByKey = new Map<string, string>();
    for (const item of signed ?? []) {
      if (item.path && item.signedUrl && !item.error) urlByKey.set(item.path, item.signedUrl);
    }

    // A row whose object is missing can't be shown; skip it.
    return rows
      .filter((row) => urlByKey.has(row.object_key))
      .map((row) => toAttachment(row, urlByKey.get(row.object_key) ?? null));
  }

  async remove(attachmentId: string): Promise<void> {
    const { data, error } = await supabase
      .from('attachments')
      .select(ATTACHMENT_SELECT)
      .eq('id', attachmentId)
      .single();
    if (error || !data) {
      throw toServiceError(error ?? new Error('Not found'), `Attachment "${attachmentId}"`);
    }
    const row = data as unknown as AttachmentRow;

    // Object first: if that fails the row stays, so the delete can be retried.
    const { error: storageError } = await supabase.storage
      .from(row.bucket || ATTACHMENTS_BUCKET)
      .remove([row.object_key]);
    if (storageError) {
      throw toServiceError(storageError, 'Attachment file');
    }

    const { error: deleteError } = await supabase.from('attachments').delete().eq('id', attachmentId);
    if (deleteError) {
      throw toServiceError(deleteError, `Attachment "${attachmentId}"`);
    }
  }

  async removeForTransaction(transactionId: string): Promise<void> {
    const { data, error } = await supabase
      .from('attachments')
      .select(ATTACHMENT_SELECT)
      .eq('transaction_id', transactionId);
    if (error) {
      throw toServiceError(error, 'Attachments');
    }
    const rows = (data ?? []) as unknown as AttachmentRow[];
    if (rows.length === 0) return;

    const keysByBucket = new Map<string, string[]>();
    for (const row of rows) {
      const bucket = row.bucket || ATTACHMENTS_BUCKET;
      keysByBucket.set(bucket, [...(keysByBucket.get(bucket) ?? []), row.object_key]);
    }
    for (const [bucket, keys] of keysByBucket) {
      const { error: storageError } = await supabase.storage.from(bucket).remove(keys);
      if (storageError) {
        throw toServiceError(storageError, 'Attachment files');
      }
    }

    const { error: deleteError } = await supabase
      .from('attachments')
      .delete()
      .eq('transaction_id', transactionId);
    if (deleteError) {
      throw toServiceError(deleteError, 'Attachments');
    }
  }

  /**
   * Remove storage objects whose rows the server already deleted (the
   * delete_account RPC returns their keys). Batched to keep each request small.
   */
  async removeObjects(objectKeys: string[]): Promise<void> {
    const storage = supabase.storage.from(ATTACHMENTS_BUCKET);
    for (let i = 0; i < objectKeys.length; i += REMOVE_BATCH_SIZE) {
      const { error } = await storage.remove(objectKeys.slice(i, i + REMOVE_BATCH_SIZE));
      if (error) {
        throw toServiceError(error, 'Attachment files');
      }
    }
  }
}

/**
 * Singleton instance
 */
export const apiAttachmentService = new ApiAttachmentService();
