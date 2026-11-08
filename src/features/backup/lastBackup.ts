/**
 * "Last backup" timestamp, kept per device in AsyncStorage (a backup is a
 * file the user shared from this phone, so it is a device fact).
 *
 * @module features/backup/lastBackup
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

export const LAST_BACKUP_STORAGE_KEY = 'munsi:last-backup-at';

export async function getLastBackupAt(): Promise<string | null> {
  try {
    const value = await AsyncStorage.getItem(LAST_BACKUP_STORAGE_KEY);
    return value && !Number.isNaN(Date.parse(value)) ? value : null;
  } catch {
    return null;
  }
}

export async function setLastBackupAt(iso: string): Promise<void> {
  try {
    await AsyncStorage.setItem(LAST_BACKUP_STORAGE_KEY, iso);
  } catch (error) {
    console.error('[Backup] Saving last backup time failed:', error);
  }
}
