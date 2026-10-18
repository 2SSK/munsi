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
import { buildStatementHtml, statementFileName, type StatementInput } from './buildStatementHtml';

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
    const html = buildStatementHtml(input);

    if (Platform.OS === 'web') {
      // No file system on web: open the browser's print dialog (Save as PDF).
      await Print.printAsync({ html });
      return true;
    }

    if (!(await Sharing.isAvailableAsync())) {
      Alert.alert('Sharing unavailable', "This device can't share files.");
      return false;
    }

    const { uri } = await Print.printToFileAsync({ html });
    const fileName = statementFileName(input.period);
    const shareUri = renameForSharing(uri, fileName);

    await Sharing.shareAsync(shareUri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: `Share ${fileName}`,
    });
    return true;
  } catch (err) {
    console.error('[Hisaab] Export statement failed:', err);
    Alert.alert(
      "Couldn't export statement",
      err instanceof Error ? err.message : 'Please try again.',
    );
    return false;
  }
}
