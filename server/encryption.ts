import crypto from "crypto";

// Encryption configuration
const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;
const SALT_LENGTH = 64;
const KEY_LENGTH = 32;

/**
 * Get encryption key from environment variable
 * In production, this MUST be set to a secure value from KMS
 */
function getEncryptionKey(): string {
  const key = process.env.ENCRYPTION_KEY;
  const isDevelopment = process.env.NODE_ENV === "development";
  
  if (!key) {
    if (!isDevelopment) {
      // Production MUST have ENCRYPTION_KEY set
      throw new Error(
        "FATAL: ENCRYPTION_KEY environment variable is required in production. " +
        "Set this to a secure 32+ character string from your secrets manager."
      );
    }
    // For development only, use a default key
    console.warn("WARNING: Using default encryption key. Set ENCRYPTION_KEY in production!");
    return "dev-default-encryption-key-32char";
  }
  
  // Validate key length (minimum 32 characters for security)
  if (key.length < 32) {
    throw new Error(
      "FATAL: ENCRYPTION_KEY must be at least 32 characters long. " +
      `Current length: ${key.length}`
    );
  }
  
  return key;
}

/**
 * Derive a key from the encryption key using PBKDF2
 */
function deriveKey(password: string, salt: Buffer): Buffer {
  return crypto.pbkdf2Sync(password, salt, 100000, KEY_LENGTH, "sha512");
}

/**
 * Encrypt a plaintext string using AES-256-GCM
 * Returns base64-encoded encrypted data: salt:iv:authTag:encrypted
 */
export function encrypt(plaintext: string): string {
  const salt = crypto.randomBytes(SALT_LENGTH);
  const key = deriveKey(getEncryptionKey(), salt);
  const iv = crypto.randomBytes(IV_LENGTH);
  
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  
  let encrypted = cipher.update(plaintext, "utf8", "base64");
  encrypted += cipher.final("base64");
  
  const authTag = cipher.getAuthTag();
  
  // Combine salt, IV, auth tag, and encrypted data
  return [
    salt.toString("base64"),
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted,
  ].join(":");
}

/**
 * Decrypt an encrypted string using AES-256-GCM
 * Expects format: salt:iv:authTag:encrypted
 */
export function decrypt(encrypted: string): string {
  const parts = encrypted.split(":");
  if (parts.length !== 4) {
    throw new Error("Invalid encrypted data format");
  }
  
  const salt = Buffer.from(parts[0], "base64");
  const iv = Buffer.from(parts[1], "base64");
  const authTag = Buffer.from(parts[2], "base64");
  const encryptedText = parts[3];
  
  const key = deriveKey(getEncryptionKey(), salt);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  
  let decrypted = decipher.update(encryptedText, "base64", "utf8");
  decrypted += decipher.final("utf8");
  
  return decrypted;
}

/**
 * Wrapper for encrypting OAuth tokens
 */
export function encryptToken(token: string): string {
  return encrypt(token);
}

/**
 * Wrapper for decrypting OAuth tokens
 */
export function decryptToken(encryptedToken: string): string {
  return decrypt(encryptedToken);
}
