import { Alert } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { exportKhata } from '../exportKhata';
import type { KhataInput } from '../buildKhataHtml';
import { monthPeriod } from '@/shared/utils/periods';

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

const input: KhataInput = {
  person: { name: 'Ramesh Kumar' },
  transactions: [],
  period: monthPeriod('2026-10'),
  formatCurrency: (v) => String(v),
  generatedAt: new Date(2026, 9, 18),
};

describe('exportKhata', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('prints to PDF, renames it khata-{slug}-{from}_to_{to}.pdf and shares it', async () => {
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
    (Print.printToFileAsync as jest.Mock).mockResolvedValue({ uri: 'file:///cache/Print/abc.pdf' });

    await expect(exportKhata(input)).resolves.toBe(true);

    const file = 'khata-ramesh-kumar-2026-10-01_to_2026-10-31.pdf';
    expect(Print.printToFileAsync).toHaveBeenCalledWith({ html: expect.stringContaining('Khata · Ramesh Kumar') });
    expect(mockMove).toHaveBeenCalledWith('file:///cache/Print/abc.pdf', expect.objectContaining({ uri: `file:///cache/${file}` }));
    expect(Sharing.shareAsync).toHaveBeenCalledWith(`file:///cache/${file}`, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: `Share ${file}`,
    });
  });

  it('alerts and returns false when sharing is unavailable', async () => {
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(false);
    await expect(exportKhata(input)).resolves.toBe(false);
    expect(Alert.alert).toHaveBeenCalled();
    expect(Print.printToFileAsync).not.toHaveBeenCalled();
  });

  it('never throws: a print failure becomes an alert', async () => {
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
    (Print.printToFileAsync as jest.Mock).mockRejectedValue(new Error('boom'));
    await expect(exportKhata(input)).resolves.toBe(false);
    expect(Alert.alert).toHaveBeenCalledWith("Couldn't export statement", 'boom');
  });
});
