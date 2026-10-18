/**
 * Orchestrates the Backup screen: JSON backup/restore and Excel export/import.
 *
 * Cross-feature dependencies (settings, the personal store's
 * `createTransaction`, store refreshes) are injected by the screen so this
 * feature does not import other features.
 *
 * @module features/backup/hooks/useBackup
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import i18n from '@/i18n';
import {
  backupFileName,
  buildBackupPayload,
  parseBackupJson,
  serializeBackup,
  type BackupValidationError,
} from '../backup/format';
import { planRestore, toRestoreRpcPayload, type ExistingIds, type RestorePlan } from '../backup/restore';
import {
  fetchBackupSnapshot,
  fetchCategoryRefs,
  restoreBackup,
  RestoreError,
} from '../api/backupApi';
import {
  JSON_MIME,
  XLSX_MIME,
  SharingUnavailableError,
  pickFile,
  readFileBase64,
  readFileText,
  shareFile,
  writeCacheFile,
} from '../io/files';
import {
  buildExportTables,
  buildWorkbook,
  excelFileName,
  workbookToBase64,
  type ExportPeriod,
} from '../excel/exportWorkbook';
import {
  ImportFileError,
  parseTransactionRows,
  readTransactionsSheet,
  toCreateInputs,
  type ImportAccountRef,
  type ImportCreateInput,
  type ImportRowError,
} from '../excel/importWorkbook';
import { getLastBackupAt, setLastBackupAt } from '../lastBackup';
import { BACKUP_TABLES, type BackupPayload, type BackupSettings } from '../types';

export type BackupBusy = 'backup' | 'restore' | 'export' | 'import' | null;

export interface RestorePreview {
  fileName: string;
  payload: BackupPayload;
  plan: RestorePlan;
}

export interface ImportPreview {
  fileName: string;
  inputs: ImportCreateInput[];
  /** Spreadsheet rows that will be imported (a transfer row = 2 inputs). */
  validRows: number;
  errors: ImportRowError[];
}

export interface UseBackupDeps {
  /** Current preferences, written into the backup. */
  getSettings: () => BackupSettings;
  /** Apply preferences from a restored backup. */
  applySettings: (settings: BackupSettings) => void | Promise<void>;
  /** Re-fetch every store after a restore/import. */
  refreshAll: () => Promise<void>;
  /** The personal store's createTransaction (optimistic + refetch). */
  createTransaction: (input: ImportCreateInput) => Promise<unknown>;
  /** Accounts as the user sees them, for matching names on import. */
  accounts: ImportAccountRef[];
  /** Display currency for the Excel export. */
  currency: string;
}

export interface UseBackupReturn {
  busy: BackupBusy;
  lastBackupAt: string | null;
  restorePreview: RestorePreview | null;
  importPreview: ImportPreview | null;
  importProgress: { done: number; total: number } | null;
  backUpNow: () => Promise<void>;
  pickRestoreFile: () => Promise<void>;
  confirmRestore: () => Promise<void>;
  cancelRestore: () => void;
  exportExcel: (period: ExportPeriod) => Promise<void>;
  pickImportFile: () => Promise<void>;
  confirmImport: () => Promise<void>;
  cancelImport: () => void;
}

const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key as never, options as never) as unknown as string;

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : t('common.pleaseTryAgain');
}

function alertSharingUnavailable(): void {
  Alert.alert(t('backup.sharingUnavailableTitle'), t('backup.sharingUnavailableBody'));
}

function validationMessage(error: BackupValidationError): string {
  if (error.code === 'unsupportedVersion') {
    return t('backup.invalid.unsupportedVersion', { version: error.detail ?? '?' });
  }
  return t(`backup.invalid.${error.code}`, { detail: error.detail ?? '' });
}

function restoreFailureMessage(error: unknown): string {
  if (error instanceof RestoreError) {
    switch (error.code) {
      case 'rpcMissing':
        return t('backup.restoreRpcMissing');
      case 'foreignRows':
        return t('backup.restoreForeignRows');
      case 'brokenReference':
        return t('backup.restoreBrokenReference');
      default:
        return t('backup.restoreGeneric', { message: error.message });
    }
  }
  return t('backup.restoreGeneric', { message: errorText(error) });
}

export function useBackup(deps: UseBackupDeps): UseBackupReturn {
  const [busy, setBusy] = useState<BackupBusy>(null);
  const [lastBackupAt, setLastBackup] = useState<string | null>(null);
  const [restorePreview, setRestorePreview] = useState<RestorePreview | null>(null);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [importProgress, setImportProgress] = useState<{ done: number; total: number } | null>(null);

  // Latest deps without re-creating every callback on each render.
  const depsRef = useRef(deps);
  depsRef.current = deps;

  useEffect(() => {
    let alive = true;
    getLastBackupAt().then((value) => {
      if (alive) setLastBackup(value);
    });
    return () => {
      alive = false;
    };
  }, []);

  // ---------------------------------------------------------------- backup
  const backUpNow = useCallback(async () => {
    setBusy('backup');
    try {
      const snapshot = await fetchBackupSnapshot();
      const now = new Date();
      const payload = buildBackupPayload(snapshot, depsRef.current.getSettings(), {
        now,
        appVersion: Constants.expoConfig?.version ?? null,
      });
      const fileName = backupFileName(now);
      const uri = writeCacheFile(fileName, serializeBackup(payload));
      await shareFile(uri, {
        mimeType: JSON_MIME,
        UTI: 'public.json',
        dialogTitle: t('backup.shareBackupTitle', { file: fileName }),
      });
      // The share sheet gives no reliable "saved" signal; the file was made.
      await setLastBackupAt(payload.exportedAt);
      setLastBackup(payload.exportedAt);
    } catch (error) {
      if (error instanceof SharingUnavailableError) {
        alertSharingUnavailable();
      } else {
        console.error('[Backup] Backup failed:', error);
        Alert.alert(t('backup.backupFailedTitle'), errorText(error));
      }
    } finally {
      setBusy(null);
    }
  }, []);

  // --------------------------------------------------------------- restore
  const pickRestoreFile = useCallback(async () => {
    setBusy('restore');
    try {
      const file = await pickFile([JSON_MIME, 'text/plain', 'application/octet-stream', '*/*']);
      if (!file) return;
      let text: string;
      try {
        text = await readFileText(file.uri);
      } catch (error) {
        console.error('[Backup] Reading backup failed:', error);
        Alert.alert(t('backup.readFailedTitle'), errorText(error));
        return;
      }
      const result = parseBackupJson(text);
      if (!result.ok) {
        Alert.alert(t('backup.invalid.title'), validationMessage(result.error));
        return;
      }
      // Staged preview: compare ids with what is on the server now.
      const current = await fetchBackupSnapshot();
      const existing = {} as ExistingIds;
      for (const table of BACKUP_TABLES) {
        existing[table] = new Set((current[table] as { id: string }[]).map((row) => row.id));
      }
      setRestorePreview({
        fileName: file.name,
        payload: result.payload,
        plan: planRestore(result.payload, existing),
      });
    } catch (error) {
      console.error('[Backup] Preparing restore failed:', error);
      Alert.alert(t('backup.restoreFailedTitle'), errorText(error));
    } finally {
      setBusy(null);
    }
  }, []);

  const cancelRestore = useCallback(() => setRestorePreview(null), []);

  const confirmRestore = useCallback(async () => {
    const preview = restorePreview;
    if (!preview) return;
    setBusy('restore');
    try {
      const counts = await restoreBackup(toRestoreRpcPayload(preview.payload));
      setRestorePreview(null);
      const total = Object.values(counts).reduce((sum, n) => sum + (Number(n) || 0), 0);
      try {
        await depsRef.current.applySettings(preview.payload.data.settings);
      } catch (error) {
        console.error('[Backup] Applying restored settings failed:', error);
      }
      await depsRef.current.refreshAll();
      Alert.alert(t('backup.restoreDoneTitle'), t('backup.restoreDoneBody', { count: total }));
    } catch (error) {
      console.error('[Backup] Restore failed:', error);
      Alert.alert(t('backup.restoreFailedTitle'), restoreFailureMessage(error));
    } finally {
      setBusy(null);
    }
  }, [restorePreview]);

  // ---------------------------------------------------------- excel export
  const exportExcel = useCallback(async (period: ExportPeriod) => {
    setBusy('export');
    try {
      const [snapshot, categories] = await Promise.all([fetchBackupSnapshot(), fetchCategoryRefs()]);
      const tables = buildExportTables({
        snapshot,
        categories,
        period,
        currency: depsRef.current.currency,
      });
      const fileName = excelFileName(period);
      const uri = writeCacheFile(fileName, workbookToBase64(buildWorkbook(tables)), 'base64');
      await shareFile(uri, {
        mimeType: XLSX_MIME,
        UTI: 'org.openxmlformats.spreadsheetml.sheet',
        dialogTitle: t('backup.shareExcelTitle', { file: fileName }),
      });
    } catch (error) {
      if (error instanceof SharingUnavailableError) {
        alertSharingUnavailable();
      } else {
        console.error('[Backup] Excel export failed:', error);
        Alert.alert(t('backup.exportFailedTitle'), errorText(error));
      }
    } finally {
      setBusy(null);
    }
  }, []);

  // ---------------------------------------------------------- excel import
  const pickImportFile = useCallback(async () => {
    setBusy('import');
    try {
      const file = await pickFile([XLSX_MIME, 'application/vnd.ms-excel', 'application/octet-stream', '*/*']);
      if (!file) return;
      const base64 = await readFileBase64(file.uri);
      let rows: unknown[][];
      try {
        rows = readTransactionsSheet(base64);
      } catch (error) {
        const code = error instanceof ImportFileError ? error.code : 'unreadable';
        Alert.alert(t('backup.importInvalid.title'), t(`backup.importInvalid.${code}`));
        return;
      }
      const categories = await fetchCategoryRefs();
      const parsed = parseTransactionRows(rows, { accounts: depsRef.current.accounts, categories });
      if (!parsed.ok) {
        Alert.alert(
          t('backup.importInvalid.title'),
          t('backup.importInvalid.missingHeaders', { columns: parsed.error.missing.join(', ') }),
        );
        return;
      }
      setImportPreview({
        fileName: file.name,
        inputs: toCreateInputs(parsed.rows, () => Crypto.randomUUID()),
        validRows: parsed.rows.length,
        errors: parsed.errors,
      });
    } catch (error) {
      console.error('[Backup] Reading spreadsheet failed:', error);
      Alert.alert(t('backup.readFailedTitle'), errorText(error));
    } finally {
      setBusy(null);
    }
  }, []);

  const cancelImport = useCallback(() => setImportPreview(null), []);

  const confirmImport = useCallback(async () => {
    const preview = importPreview;
    if (!preview || preview.inputs.length === 0) return;
    setBusy('import');
    const total = preview.inputs.length;
    let done = 0;
    let failed = 0;
    setImportProgress({ done, total });
    // Sequential: keeps optimistic ordering simple and the server load light.
    // The screen's createTransaction skips the per-row refetch; refreshAll
    // below converges once at the end.
    for (const input of preview.inputs) {
      try {
        await depsRef.current.createTransaction(input);
      } catch (error) {
        failed += 1;
        console.error('[Backup] Import row failed:', error);
      }
      done += 1;
      setImportProgress({ done, total });
    }
    setImportProgress(null);
    setImportPreview(null);
    setBusy(null);
    await depsRef.current.refreshAll().catch(() => undefined);
    if (failed === 0) {
      Alert.alert(t('backup.importDoneTitle'), t('backup.importDoneBody', { count: preview.validRows }));
    } else {
      Alert.alert(
        t('backup.importDoneTitle'),
        t('backup.importPartialBody', { done: total - failed, failed }),
      );
    }
  }, [importPreview]);

  return {
    busy,
    lastBackupAt,
    restorePreview,
    importPreview,
    importProgress,
    backUpNow,
    pickRestoreFile,
    confirmRestore,
    cancelRestore,
    exportExcel,
    pickImportFile,
    confirmImport,
    cancelImport,
  };
}
