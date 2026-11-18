import crypto from 'crypto';

const IV_LENGTH = 16; // AES-256-CBC IV size (16 bytes)

function getEncryptionKey(): Buffer {
  const secret = process.env.ENCRYPTION_KEY;
  if (!secret) {
    throw new Error(
      'ENCRYPTION_KEY environment variable is not set. ' +
      'Please configure ENCRYPTION_KEY in your environment before running the application.'
    );
  }
  return crypto.createHash('sha256').update(secret).digest();
}

export function encrypt(text: string): string {
  if (!text) return '';
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return `${iv.toString('hex')}:${encrypted}`;
}

export function decrypt(text: string): string {
  if (!text) return '';
  const parts = text.split(':');
  // Legacy plain text compatibility (when text does not match hex iv:cipher format)
  if (parts.length !== 2 || !/^[0-9a-fA-F]{32}$/.test(parts[0]) || !/^[0-9a-fA-F]+$/.test(parts[1])) {
    return text;
  }

  const key = getEncryptionKey();
  const iv = Buffer.from(parts[0], 'hex');
  const encryptedText = Buffer.from(parts[1], 'hex');
  const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
  let decrypted = decipher.update(encryptedText);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return decrypted.toString('utf8');
}
