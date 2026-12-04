import crypto from 'crypto';

const IV_LENGTH = 16; // AES-256-CBC IV size (16 bytes)

function getCandidateKeys(): Buffer[] {
  const secret = process.env.ENCRYPTION_KEY;
  if (!secret) {
    throw new Error(
      'ENCRYPTION_KEY environment variable is not set. ' +
        'Please configure ENCRYPTION_KEY in your environment before running the application.'
    );
  }
  const shaKey = crypto.createHash('sha256').update(secret).digest();
  if (/^[0-9a-fA-F]{64}$/.test(secret)) {
    return [shaKey, Buffer.from(secret, 'hex')];
  }
  return [shaKey];
}

export function encrypt(text: string): string {
  if (!text) return '';
  const [key] = getCandidateKeys();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return `${iv.toString('hex')}:${encrypted}`;
}

export function decrypt(text: string): string {
  if (!text) return '';

  const parts = text.split(':');

  // Support 3-part AES-256-GCM format (iv:authTag:cipher) seamlessly
  if (
    parts.length === 3 &&
    /^[0-9a-fA-F]{24}$/.test(parts[0]) &&
    /^[0-9a-fA-F]{32}$/.test(parts[1]) &&
    /^[0-9a-fA-F]*$/.test(parts[2])
  ) {
    const [ivHex, authTagHex, encryptedHex] = parts;
    const keys = getCandidateKeys();
    for (const key of keys) {
      try {
        const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
        decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
        let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
      } catch {
        // try next candidate key
      }
    }
    console.error('[Encryption] Failed to decrypt GCM ciphertext');
    return '[Lỗi giải mã]';
  }

  // Legacy plain text compatibility (when text does not match 2-part hex iv:cipher format)
  if (
    parts.length !== 2 ||
    !/^[0-9a-fA-F]{32}$/.test(parts[0]) ||
    !/^[0-9a-fA-F]+$/.test(parts[1])
  ) {
    return text;
  }

  const iv = Buffer.from(parts[0], 'hex');
  const encryptedText = Buffer.from(parts[1], 'hex');
  const keys = getCandidateKeys();

  for (const key of keys) {
    try {
      const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
      let decrypted = decipher.update(encryptedText);
      decrypted = Buffer.concat([decrypted, decipher.final()]);
      return decrypted.toString('utf8');
    } catch {
      // try next candidate key
    }
  }

  console.error('[Encryption] Failed to decrypt CBC ciphertext');
  return '[Lỗi giải mã]';
}
