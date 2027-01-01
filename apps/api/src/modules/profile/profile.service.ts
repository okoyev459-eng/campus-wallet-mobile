import type {
  AppNotification,
  DeviceSession,
  UserSettings,
} from '@campus-wallet/contracts';
import type { AppConfig } from '../../config/env.js';
import type { Db } from '../../db/db.js';
import { hashSecret, isUuid, verifySecret } from '../../utils/crypto.js';
import { AppError } from '../../utils/errors.js';
import { findUserById } from '../auth/auth.repository.js';
import { addNotification } from '../notifications/notifications.js';

/** Notifications, settings, devices, change PIN and change password. */

interface NotificationRow {
  id: string;
  title: string;
  body: string;
  kind: AppNotification['kind'];
  transaction_id: string | null;
  read: boolean;
  created_at: Date;
}

interface SettingsRow {
  biometric_login: boolean;
  biometric_transfers: boolean;
  notify_transactions: boolean;
  notify_dues: boolean;
  notify_reminders: boolean;
}

interface DeviceRow {
  id: string;
  device_name: string;
  platform: 'mobile' | 'web';
  location: string;
  last_used_at: Date;
}

const SETTINGS_COLUMNS: Record<keyof UserSettings, keyof SettingsRow> = {
  biometricLogin: 'biometric_login',
  biometricTransfers: 'biometric_transfers',
  notifyTransactions: 'notify_transactions',
  notifyDues: 'notify_dues',
  notifyReminders: 'notify_reminders',
};

export function createProfileService({ db, config }: { db: Db; config: AppConfig }) {
  const simulated = config.paymentsProvider === 'mock';

  function toSettings(row: SettingsRow): UserSettings {
    return {
      biometricLogin: row.biometric_login,
      biometricTransfers: row.biometric_transfers,
      notifyTransactions: row.notify_transactions,
      notifyDues: row.notify_dues,
      notifyReminders: row.notify_reminders,
    };
  }

  async function ensureSettingsRow(dbOrTx: Db, userId: string): Promise<SettingsRow> {
    await dbOrTx.query('INSERT INTO user_settings (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING', [userId]);
    const result = await dbOrTx.query<SettingsRow>('SELECT * FROM user_settings WHERE user_id = $1', [userId]);
    const row = result.rows[0];
    if (!row) throw new Error('Settings row missing.');
    return row;
  }

  return {
    async getNotifications(userId: string): Promise<AppNotification[]> {
      const result = await db.query<NotificationRow>(
        'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC',
        [userId],
      );
      return result.rows.map((row) => ({
        id: row.id,
        title: row.title,
        body: row.body,
        createdAt: new Date(row.created_at).toISOString(),
        read: row.read,
        kind: row.kind,
        ...(row.transaction_id ? { transactionId: row.transaction_id } : {}),
        ...(simulated ? { simulated: true } : {}),
      }));
    },

    async markNotificationRead(userId: string, id: string): Promise<void> {
      if (!isUuid(id)) return;
      await db.query('UPDATE notifications SET read = true WHERE id = $1 AND user_id = $2', [id, userId]);
    },

    async markAllNotificationsRead(userId: string): Promise<void> {
      await db.query('UPDATE notifications SET read = true WHERE user_id = $1 AND read = false', [userId]);
    },

    async getSettings(userId: string): Promise<UserSettings> {
      return toSettings(await ensureSettingsRow(db, userId));
    },

    async updateSettings(userId: string, patch: Partial<UserSettings>): Promise<UserSettings> {
      return db.transaction(async (tx) => {
        await ensureSettingsRow(tx, userId);
        const sets: string[] = [];
        const values: unknown[] = [userId];
        for (const key of Object.keys(SETTINGS_COLUMNS) as (keyof UserSettings)[]) {
          const value = patch[key];
          if (value === undefined) continue;
          values.push(value);
          sets.push(`${SETTINGS_COLUMNS[key]} = $${values.length}`);
        }
        if (sets.length > 0) {
          await tx.query(`UPDATE user_settings SET ${sets.join(', ')}, updated_at = now() WHERE user_id = $1`, values);
        }
        const result = await tx.query<SettingsRow>('SELECT * FROM user_settings WHERE user_id = $1', [userId]);
        const row = result.rows[0];
        if (!row) throw new Error('Settings row missing.');
        return toSettings(row);
      });
    },

    async getDevices(userId: string, currentSessionId: string): Promise<DeviceSession[]> {
      const result = await db.query<DeviceRow>(
        `SELECT id, device_name, platform, location, last_used_at
         FROM sessions
         WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now()
         ORDER BY (id = $2) DESC, last_used_at DESC`,
        [userId, currentSessionId],
      );
      return result.rows.map((row) => {
        const current = row.id === currentSessionId;
        const fallbackName = row.platform === 'web' ? 'Web browser' : 'Mobile device';
        return {
          id: row.id,
          name: current ? 'This device' : row.device_name.trim() || fallbackName,
          platform: row.platform,
          location: row.location || 'Unknown',
          lastActive: new Date(row.last_used_at).toISOString(),
          current,
          ...(simulated ? { simulated: true } : {}),
        };
      });
    },

    async removeDevice(userId: string, currentSessionId: string, deviceId: string): Promise<void> {
      if (deviceId === currentSessionId) {
        throw new AppError(422, 'CURRENT_DEVICE', 'You cannot remove the device you are using.');
      }
      if (!isUuid(deviceId)) throw new AppError(404, 'NOT_FOUND', 'Device not found.');
      const result = await db.query(
        'UPDATE sessions SET revoked_at = now() WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL',
        [deviceId, userId],
      );
      if (result.rowCount === 0) throw new AppError(404, 'NOT_FOUND', 'Device not found.');
    },

    async changePin(userId: string, input: { currentPin: string; newPin: string }): Promise<void> {
      await db.transaction(async (tx) => {
        const user = await findUserById(tx, userId);
        if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Your session has ended. Log in again.');
        const ok = await verifySecret(input.currentPin, user.pin_hash);
        if (!ok) throw new AppError(401, 'INVALID_PIN', 'Incorrect PIN. Try again.');
        if (input.newPin === input.currentPin) {
          throw new AppError(422, 'VALIDATION_ERROR', 'New PIN must be different from the current PIN.');
        }
        const pinHash = await hashSecret(input.newPin);
        await tx.query('UPDATE users SET pin_hash = $2, updated_at = now() WHERE id = $1', [userId, pinHash]);
        await addNotification(tx, {
          userId,
          title: 'Transaction PIN changed',
          body: 'Your transaction PIN was changed. If this was not you, contact support.',
          kind: 'security',
        });
      });
    },

    async changePassword(userId: string, input: { currentPassword: string; newPassword: string }): Promise<void> {
      await db.transaction(async (tx) => {
        const user = await findUserById(tx, userId);
        if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Your session has ended. Log in again.');
        const ok = await verifySecret(input.currentPassword, user.password_hash);
        if (!ok) throw new AppError(401, 'INVALID_PASSWORD', 'Current password is not correct.');
        if (input.newPassword === input.currentPassword) {
          throw new AppError(422, 'VALIDATION_ERROR', 'New password must be different from the current password.');
        }
        const passwordHash = await hashSecret(input.newPassword);
        await tx.query('UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1', [userId, passwordHash]);
        await addNotification(tx, {
          userId,
          title: 'Password changed',
          body: 'Your password was changed. If this was not you, contact support.',
          kind: 'security',
        });
      });
    },
  };
}

export type ProfileService = ReturnType<typeof createProfileService>;
