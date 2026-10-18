import { useCallback, useRef, useState } from 'react';
import { exportStatement } from './exportStatement';
import type { StatementInput } from './buildStatementHtml';

export interface UseStatementExportReturn {
  isExporting: boolean;
  /** Builds the input at tap time (latest store data); ignores taps while busy. */
  exportNow: (getInput: () => StatementInput) => Promise<void>;
}

/** Busy state + double-tap guard around `exportStatement`. */
export function useStatementExport(): UseStatementExportReturn {
  const [isExporting, setIsExporting] = useState(false);
  // A ref, not state: two taps in the same frame both see isExporting=false.
  const busy = useRef(false);

  const exportNow = useCallback(async (getInput: () => StatementInput) => {
    if (busy.current) return;
    busy.current = true;
    setIsExporting(true);
    try {
      await exportStatement(getInput());
    } catch (err) {
      // exportStatement never throws; this only guards getInput().
      console.error('[Hisaab] Preparing statement failed:', err);
    } finally {
      busy.current = false;
      setIsExporting(false);
    }
  }, []);

  return { isExporting, exportNow };
}
