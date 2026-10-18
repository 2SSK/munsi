/**
 * Transaction attachment sync
 *
 * The transaction form keeps receipt photos as display URIs: signed URLs for
 * attachments already on the server, local `file://` URIs for new picks.
 * On save the form diffs that list against what it loaded and runs the plan
 * in the background, after the transaction has its real server id.
 *
 * @module features/personal/services/attachmentSync
 */

import type { AttachmentEntity, IAttachmentService } from '@/services/types';
import { requireUserId } from '@/services/api';
import { personalApi } from '../api';

export interface AttachmentPlan {
  /** Local URIs to upload. */
  toUpload: string[];
  /** Loaded attachments the user removed. */
  toRemove: AttachmentEntity[];
}

export interface AttachmentSyncResult {
  uploadFailed: number;
  removeFailed: number;
  /** Uploads rejected by the size guard (subset of uploadFailed). */
  tooLarge: number;
}

export interface AttachmentSyncDeps {
  service?: Pick<IAttachmentService, 'upload' | 'remove'>;
  resolveUserId?: () => Promise<string>;
}

/** What changed between the URIs on screen and the attachments loaded for edit. */
export function diffAttachments(current: string[], existing: AttachmentEntity[]): AttachmentPlan {
  const existingUrls = new Set(existing.map((a) => a.url));
  const shown = new Set(current);
  return {
    toUpload: current.filter((uri) => !existingUrls.has(uri)),
    toRemove: existing.filter((a) => !a.url || !shown.has(a.url)),
  };
}

function isTooLarge(error: unknown): boolean {
  const details = (error as { details?: { reason?: string } } | null)?.details;
  return details?.reason === 'too_large';
}

/**
 * Upload new files to `transactionId` and delete removed ones. Never throws:
 * the transaction is already saved, so failures are counted for the caller
 * to report.
 */
export async function syncTransactionAttachments(
  transactionId: string,
  plan: AttachmentPlan,
  deps: AttachmentSyncDeps = {}
): Promise<AttachmentSyncResult> {
  const result: AttachmentSyncResult = { uploadFailed: 0, removeFailed: 0, tooLarge: 0 };
  if (plan.toUpload.length === 0 && plan.toRemove.length === 0) return result;

  const service = deps.service ?? personalApi.attachments;
  const resolveUserId = deps.resolveUserId ?? (() => requireUserId());

  const removals = Promise.allSettled(plan.toRemove.map((a) => service.remove(a.id)));

  let uploads: PromiseSettledResult<unknown>[] = [];
  if (plan.toUpload.length > 0) {
    try {
      const userId = await resolveUserId();
      uploads = await Promise.allSettled(
        plan.toUpload.map((uri) => service.upload(uri, { userId, transactionId }))
      );
    } catch (error) {
      console.error('[Attachments] Could not resolve user for upload:', error);
      result.uploadFailed = plan.toUpload.length;
    }
  }

  for (const outcome of uploads) {
    if (outcome.status === 'rejected') {
      console.error('[Attachments] Upload failed:', outcome.reason);
      result.uploadFailed += 1;
      if (isTooLarge(outcome.reason)) result.tooLarge += 1;
    }
  }
  for (const outcome of await removals) {
    if (outcome.status === 'rejected') {
      console.error('[Attachments] Remove failed:', outcome.reason);
      result.removeFailed += 1;
    }
  }
  return result;
}
