import crypto from 'crypto';
import mongoose from 'mongoose';

interface ILock {
  key: string;
  ownerId: string;
  createdAt: Date;
  expiresAt: Date;
}

const LockSchema = new mongoose.Schema<ILock>({
  key: { type: String, required: true, unique: true },
  ownerId: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  expiresAt: {
    type: Date,
    required: true,
    index: { expireAfterSeconds: 0 },
  },
});

const Lock = mongoose.models.Lock || mongoose.model<ILock>('Lock', LockSchema);

/**
 * Lấy khóa phân tán (Distributed Lock) có định danh chủ sở hữu (ownerId).
 * @param key Mã khóa duy nhất
 * @param retryCount Số lần thử lại trước khi bỏ cuộc
 * @param delayMs Thời gian chờ (mili-giây) giữa các lần thử lại
 * @param ttlMs Thời gian sống tối đa của khóa (mặc định 60 giây)
 * @returns Chuỗi ownerId nếu lấy khóa thành công, null nếu khóa đang bận
 */
export async function acquireLock(
  key: string,
  retryCount = 10,
  delayMs = 150,
  ttlMs = 60_000
): Promise<string | null> {
  const ownerId = crypto.randomUUID();

  for (let i = 0; i < retryCount; i++) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMs);

    try {
      // Dọn dẹp khóa đã hết hạn thực tế (tránh kẹt chu kỳ 60s của MongoDB TTL thread)
      await Lock.deleteOne({ key, expiresAt: { $lt: now } });

      await Lock.create({ key, ownerId, createdAt: now, expiresAt });
      return ownerId;
    } catch (err: any) {
      if (err?.code === 11000) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }
  return null;
}

/**
 * Giải phóng khóa phân tán an toàn (chỉ xóa khi đúng ownerId sở hữu khóa).
 * @param key Mã khóa duy nhất
 * @param ownerId Mã định danh chủ sở hữu trả về từ acquireLock
 */
export async function releaseLock(key: string, ownerId?: string | null): Promise<void> {
  try {
    if (ownerId) {
      await Lock.deleteOne({ key, ownerId });
    } else {
      await Lock.deleteOne({ key });
    }
  } catch (err) {
    console.error(`[Lock] Lỗi giải phóng khóa cho key ${key}:`, err);
  }
}
