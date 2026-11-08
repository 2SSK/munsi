/**
 * Backup feature — JSON backup/restore and Excel export/import.
 *
 * @module features/backup
 */

export * from './types';
export {
  backupFileName,
  buildBackupPayload,
  parseBackupJson,
  serializeBackup,
  summarizeBackup,
  validateBackup,
} from './backup/format';
export type { BackupValidationError, BackupValidationResult } from './backup/format';
export { planRestore, toRestoreRpcPayload } from './backup/restore';
export type { RestorePlan, RestoreRpcPayload, TablePlan } from './backup/restore';
export { buildExportTables, buildWorkbook, excelFileName, workbookToBase64 } from './excel/exportWorkbook';
export type { ExportPeriod, ExportTables } from './excel/exportWorkbook';
export { parseTransactionRows, readTransactionsSheet, toCreateInputs } from './excel/importWorkbook';
export type { ImportCreateInput, ImportRowError, ImportedTransaction } from './excel/importWorkbook';
export { useBackup } from './hooks/useBackup';
export type { UseBackupDeps, UseBackupReturn, RestorePreview, ImportPreview } from './hooks/useBackup';
export { RestorePreviewSheet } from './components/RestorePreviewSheet';
export { ImportPreviewSheet } from './components/ImportPreviewSheet';
export { getLastBackupAt, LAST_BACKUP_STORAGE_KEY } from './lastBackup';
