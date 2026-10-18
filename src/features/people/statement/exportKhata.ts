/**
 * Khata export — the side-effecting part of the khata statement:
 * HTML → PDF (expo-print) → share sheet (expo-sharing). Mirrors
 * features/business/statement/exportStatement.
 *
 * @module features/people/statement/exportKhata
 */

import { Alert, Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import i18n, { getDateLocale, getLanguage } from '@/i18n';
import { buildKhataHtml, khataFileName, type KhataInput, type KhataLabels } from './buildKhataHtml';

/** The khata copy, date locale and `<html lang>` for the UI language. */
function currentLanguageOptions(): Pick<KhataInput, 'labels' | 'dateLocale' | 'language'> {
  return {
    labels: i18n.t('khata.statement', { returnObjects: true }) as KhataLabels,
    dateLocale: getDateLocale(),
    language: getLanguage(),
  };
}

/**
 * printToFileAsync writes a random UUID name; give the PDF a readable one in
 * the cache dir. Falls back to the original URI if the move fails.
 */
function renameForSharing(uri: string, fileName: string): string {
  try {
    const target = new File(Paths.cache, fileName);
    if (target.exists) target.delete();
    new File(uri).move(target);
    return target.uri;
  } catch (err) {
    console.error('[Khata] Rename khata PDF failed:', err);
    return uri;
  }
}

/**
 * Render the person's khata for the period to PDF and open the share sheet.
 * Never throws: failures surface as an Alert.
 *
 * @returns true when the share sheet was opened
 */
export async function exportKhata(input: KhataInput): Promise<boolean> {
  try {
    const html = buildKhataHtml({ ...currentLanguageOptions(), ...input });

    if (Platform.OS === 'web') {
      await Print.printAsync({ html });
      return true;
    }

    if (!(await Sharing.isAvailableAsync())) {
      Alert.alert(
        i18n.t('hisaab.export.sharingUnavailableTitle'),
        i18n.t('hisaab.export.sharingUnavailableBody'),
      );
      return false;
    }

    const { uri } = await Print.printToFileAsync({ html });
    const fileName = khataFileName(input.person.name, input.period);
    const shareUri = renameForSharing(uri, fileName);

    await Sharing.shareAsync(shareUri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: i18n.t('hisaab.export.shareDialogTitle', { file: fileName }),
    });
    return true;
  } catch (err) {
    console.error('[Khata] Export khata failed:', err);
    Alert.alert(
      i18n.t('hisaab.export.failedTitle'),
      err instanceof Error ? err.message : i18n.t('common.pleaseTryAgain'),
    );
    return false;
  }
}
