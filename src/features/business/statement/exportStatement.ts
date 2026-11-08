/**
 * Hisaab statement export — the only side-effecting part of the statement
 * module: HTML → PDF (expo-print) → share sheet (expo-sharing).
 *
 * @module features/business/statement/exportStatement
 */

import { Alert, Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import i18n, { getDateLocale, getLanguage } from '@/i18n';
import {
  buildStatementHtml,
  statementFileName,
  type StatementInput,
  type StatementLabels,
} from './buildStatementHtml';

/** The statement copy, date locale and `<html lang>` for the UI language. */
function currentLanguageOptions(): Pick<StatementInput, 'labels' | 'dateLocale' | 'language'> {
  return {
    labels: i18n.t('hisaab.statement', { returnObjects: true }) as StatementLabels,
    dateLocale: getDateLocale(),
    language: getLanguage(),
  };
}

/**
 * printToFileAsync writes a random UUID name; give the PDF a readable one
 * (`hisaab-YYYY-MM.pdf` / `hisaab-{from}_to_{to}.pdf`) in the cache dir. Falls back to the original URI if
 * the move fails — a badly named file beats no file.
 */
function renameForSharing(uri: string, fileName: string): string {
  try {
    const target = new File(Paths.cache, fileName);
    if (target.exists) target.delete();
    const source = new File(uri);
    source.move(target);
    return target.uri;
  } catch (err) {
    console.error('[Hisaab] Rename statement PDF failed:', err);
    return uri;
  }
}

/**
 * Render the period's statement to PDF and open the share sheet.
 * Never throws: failures surface as an Alert.
 *
 * @returns true when the share sheet was opened
 */
export async function exportStatement(input: StatementInput): Promise<boolean> {
  try {
    const html = buildStatementHtml({ ...currentLanguageOptions(), ...input });

    if (Platform.OS === 'web') {
      // No file system on web: open the browser's print dialog (Save as PDF).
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
    const fileName = statementFileName(input.period);
    const shareUri = renameForSharing(uri, fileName);

    await Sharing.shareAsync(shareUri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: i18n.t('hisaab.export.shareDialogTitle', { file: fileName }),
    });
    return true;
  } catch (err) {
    console.error('[Hisaab] Export statement failed:', err);
    Alert.alert(
      i18n.t('hisaab.export.failedTitle'),
      err instanceof Error ? err.message : i18n.t('common.pleaseTryAgain'),
    );
    return false;
  }
}
