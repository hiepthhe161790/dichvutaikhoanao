import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;

const getCandidateKeys = (): Buffer[] => {
  const keyEnv = process.env.ENCRYPTION_KEY;
  if (!keyEnv) {
    throw new Error('ENCRYPTION_KEY is not defined in environment variables');
  }

  const shaKey = crypto.createHash('sha256').update(keyEnv).digest();
  if (/^[0-9a-fA-F]{64}$/.test(keyEnv)) {
    return [Buffer.from(keyEnv, 'hex'), shaKey];
  }

  return [shaKey];
};

/**
 * Mã hóa chuỗi nhạy cảm bằng AES-256-GCM (Authenticated Encryption)
 * Định dạng trả về: iv:authTag:encryptedText
 */
export function encrypt(text: string): string {
  if (!text) return text;

  const [key] = getCandidateKeys();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag().toString('hex');

  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

/**
 * Giải mã chuỗi AES-256-GCM (tương thích ngược với AES-256-CBC 2 phần và plaintext cũ)
 */
export function decrypt(encryptedText: string): string {
  if (!encryptedText) return encryptedText;

  const parts = encryptedText.split(':');
  const keys = getCandidateKeys();

  if (parts.length === 3 && /^[0-9a-fA-F]{24}$/.test(parts[0]) && /^[0-9a-fA-F]{32}$/.test(parts[1])) {
    const [ivHex, authTagHex, encryptedHex] = parts;
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');

    for (const key of keys) {
      try {
        const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
        decipher.setAuthTag(authTag);
        let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
      } catch {
        // try next key
      }
    }
    throw new Error('Failed to decrypt provider credential (key mismatch)');
  }

  // Fallback for 2-part AES-256-CBC format
  if (parts.length === 2 && /^[0-9a-fA-F]{32}$/.test(parts[0]) && /^[0-9a-fA-F]+$/.test(parts[1])) {
    const iv = Buffer.from(parts[0], 'hex');
    const cipherBuf = Buffer.from(parts[1], 'hex');
    for (const key of keys) {
      try {
        const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
        let decrypted = decipher.update(cipherBuf);
        decrypted = Buffer.concat([decrypted, decipher.final()]);
        return decrypted.toString('utf8');
      } catch {
        // try next key
      }
    }
    throw new Error('Failed to decrypt CBC credential');
  }

  return encryptedText;
}
