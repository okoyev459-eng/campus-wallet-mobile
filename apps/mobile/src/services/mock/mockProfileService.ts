import { ApiError } from '@/api/client';
import type {
  AppNotification,
  ChangePasswordRequest,
  ChangePinRequest,
  DeviceSession,
  UserSettings,
} from '@/types/api';
import { isPin } from '@/utils/validation';
import { assertMockPin, mockDb, mockDelay } from './mockDb';
import type { ProfileService } from '../types';

export const mockProfileService: ProfileService = {
  async getNotifications(): Promise<AppNotification[]> {
    await mockDelay(250);
    return [...mockDb.notifications]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((n) => ({ ...n }));
  },

  async markNotificationRead(id: string): Promise<void> {
    await mockDelay(100);
    const item = mockDb.notifications.find((n) => n.id === id);
    if (item) item.read = true;
  },

  async markAllNotificationsRead(): Promise<void> {
    await mockDelay(200);
    mockDb.notifications = mockDb.notifications.map((n) => ({ ...n, read: true }));
  },

  async getSettings(): Promise<UserSettings> {
    await mockDelay(200);
    return { ...mockDb.settings };
  },

  async updateSettings(patch: Partial<UserSettings>): Promise<UserSettings> {
    await mockDelay(250);
    mockDb.settings = { ...mockDb.settings, ...patch };
    return { ...mockDb.settings };
  },

  async getDevices(): Promise<DeviceSession[]> {
    await mockDelay(250);
    return mockDb.devices.map((d) => ({ ...d }));
  },

  async removeDevice(id: string): Promise<void> {
    await mockDelay(350);
    const device = mockDb.devices.find((d) => d.id === id);
    if (!device) throw new ApiError('Device not found.', 404, 'NOT_FOUND');
    if (device.current) throw new ApiError('You cannot remove the device you are using.', 422, 'CURRENT_DEVICE');
    mockDb.devices = mockDb.devices.filter((d) => d.id !== id);
  },

  async changePin(request: ChangePinRequest): Promise<void> {
    await mockDelay(350);
    assertMockPin(request.currentPin);
    if (!isPin(request.newPin)) throw new ApiError('New PIN must be 4 digits.', 422, 'VALIDATION_ERROR');
    if (request.newPin === request.currentPin) throw new ApiError('New PIN must be different from the current PIN.', 422, 'VALIDATION_ERROR');
    mockDb.pin = request.newPin;
  },

  async changePassword(request: ChangePasswordRequest): Promise<void> {
    await mockDelay(350);
    if (request.currentPassword !== mockDb.password) {
      throw new ApiError('Current password is not correct.', 401, 'INVALID_PASSWORD');
    }
    if (request.newPassword.length < 8) {
      throw new ApiError('New password must be at least 8 characters.', 422, 'VALIDATION_ERROR');
    }
    if (request.newPassword === request.currentPassword) {
      throw new ApiError('New password must be different from the current password.', 422, 'VALIDATION_ERROR');
    }
    mockDb.password = request.newPassword;
  },
};
