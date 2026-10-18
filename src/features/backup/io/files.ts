/**
 * File plumbing for backup/export: write to the cache dir, open the share
 * sheet, pick a document and read it back. The only module here that touches
 * native file APIs (expo-file-system, expo-sharing, expo-document-picker).
 *
 * @module features/backup/io/files
 */

import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';

export const JSON_MIME = 'application/json';
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export class SharingUnavailableError extends Error {
  constructor() {
    super('Sharing is not available on this device');
    this.name = 'SharingUnavailableError';
  }
}

/** Write `contents` to `<cache>/<fileName>` (replacing it) and return the uri. */
export function writeCacheFile(
  fileName: string,
  contents: string,
  encoding: 'utf8' | 'base64' = 'utf8',
): string {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  file.write(contents, { encoding });
  return file.uri;
}

export interface ShareOptions {
  mimeType: string;
  /** iOS uniform type identifier. */
  UTI: string;
  dialogTitle: string;
}

/** Open the native share sheet for a local file. */
export async function shareFile(uri: string, options: ShareOptions): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new SharingUnavailableError();
  await Sharing.shareAsync(uri, options);
}

export interface PickedFile {
  uri: string;
  name: string;
}

/**
 * Let the user pick one file. Returns null when they cancel. Android file
 * managers often report JSON/XLSX as octet-stream, so callers pass a broad
 * type list and validate the contents instead of trusting the MIME type.
 */
export async function pickFile(types: string[]): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: types,
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  return { uri: asset.uri, name: asset.name };
}

export async function readFileText(uri: string): Promise<string> {
  return new File(uri).text();
}

export async function readFileBase64(uri: string): Promise<string> {
  return new File(uri).base64();
}
