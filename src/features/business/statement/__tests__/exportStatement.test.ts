import { Alert } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { exportStatement } from '../exportStatement';
import type { StatementInput } from '../buildStatementHtml';
import { monthPeriod } from '../periods';

jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(),
  printAsync: jest.fn(),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

const mockMove = jest.fn();
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  File: jest.fn().mockImplementation((...parts: string[]) => {
    const uri = parts.join('/');
    return { uri, exists: false, delete: jest.fn(), move: (dest: unknown) => mockMove(uri, dest) };
  }),
}));

const input: StatementInput = {
  businesses: [],
  transactions: [],
  categories: [],
  period: monthPeriod('2026-10'),
  formatCurrency: (v) => String(v),
  generatedAt: new Date(2026, 9, 18),
  scope: 'all',
};

describe('exportStatement', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('prints to PDF, renames it hisaab-YYYY-MM.pdf for a calendar month and shares it as a PDF', async () => {
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
    (Print.printToFileAsync as jest.Mock).mockResolvedValue({ uri: 'file:///cache/Print/abc.pdf' });

    await expect(exportStatement(input)).resolves.toBe(true);

    expect(Print.printToFileAsync).toHaveBeenCalledWith({ html: expect.stringContaining('<!DOCTYPE html>') });
    expect(mockMove).toHaveBeenCalledWith('file:///cache/Print/abc.pdf', expect.objectContaining({ uri: 'file:///cache/hisaab-2026-10.pdf' }));
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///cache/hisaab-2026-10.pdf', {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: 'Share hisaab-2026-10.pdf',
    });
  });

  it('names non-month ranges hisaab-{from}_to_{to}.pdf', async () => {
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
    (Print.printToFileAsync as jest.Mock).mockResolvedValue({ uri: 'file:///cache/Print/abc.pdf' });
    await exportStatement({ ...input, period: { from: '2026-10-12', to: '2026-10-18', label: '12–18 Oct 2026' } });
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      'file:///cache/hisaab-2026-10-12_to_2026-10-18.pdf',
      expect.objectContaining({ dialogTitle: 'Share hisaab-2026-10-12_to_2026-10-18.pdf' }),
    );
  });

  it('alerts and skips printing when sharing is unavailable', async () => {
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(false);
    await expect(exportStatement(input)).resolves.toBe(false);
    expect(Print.printToFileAsync).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith('Sharing unavailable', expect.any(String));
  });

  it('alerts with the error message and logs with the [Hisaab] prefix on failure', async () => {
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
    (Print.printToFileAsync as jest.Mock).mockRejectedValue(new Error('printer on fire'));
    await expect(exportStatement(input)).resolves.toBe(false);
    expect(Alert.alert).toHaveBeenCalledWith("Couldn't export statement", 'printer on fire');
    expect(console.error).toHaveBeenCalledWith('[Hisaab] Export statement failed:', expect.any(Error));
  });
});
