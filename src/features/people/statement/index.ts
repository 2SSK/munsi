/**
 * Per-person khata PDF. Kept out of the feature barrel so importing
 * `@/features/people` doesn't pull in expo-print/expo-sharing.
 */
export * from './buildKhataHtml';
export { exportKhata } from './exportKhata';
export { useKhataExport } from './useKhataExport';
export type { UseKhataExportReturn } from './useKhataExport';
export { KhataExportButton } from './KhataExportButton';
export type { KhataPeriodChoice } from './KhataPeriodSheet';
