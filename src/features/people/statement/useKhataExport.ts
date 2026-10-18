import { useCallback, useRef, useState } from 'react';
import { exportKhata } from './exportKhata';
import type { KhataInput } from './buildKhataHtml';

export interface UseKhataExportReturn {
  isExporting: boolean;
  /** Builds the input at tap time (latest store data); ignores taps while busy. */
  exportNow: (getInput: () => KhataInput) => Promise<void>;
}

/** Busy state + double-tap guard around `exportKhata`. */
export function useKhataExport(): UseKhataExportReturn {
  const [isExporting, setIsExporting] = useState(false);
  // A ref, not state: two taps in the same frame both see isExporting=false.
  const busy = useRef(false);

  const exportNow = useCallback(async (getInput: () => KhataInput) => {
    if (busy.current) return;
    busy.current = true;
    setIsExporting(true);
    try {
      await exportKhata(getInput());
    } catch (err) {
      // exportKhata never throws; this only guards getInput().
      console.error('[Khata] Preparing khata failed:', err);
    } finally {
      busy.current = false;
      setIsExporting(false);
    }
  }, []);

  return { isExporting, exportNow };
}
