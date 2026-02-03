import { describe, it, expect } from "vitest";
import { encrypt, decrypt, encryptToken, decryptToken } from "./encryption";

describe("Encryption", () => {
  describe("encrypt/decrypt", () => {
    it("should encrypt and decrypt a string", () => {
      const plaintext = "my-secret-access-token-12345";
      const encrypted = encrypt(plaintext);
      const decrypted = decrypt(encrypted);
      
      expect(decrypted).toBe(plaintext);
      expect(encrypted).not.toBe(plaintext);
      expect(encrypted).toContain(":"); // Should have salt:iv:authTag:encrypted format
    });

    it("should produce different encrypted output for same input", () => {
      const plaintext = "same-token";
      const encrypted1 = encrypt(plaintext);
      const encrypted2 = encrypt(plaintext);
      
      expect(encrypted1).not.toBe(encrypted2); // Different salt/IV each time
      expect(decrypt(encrypted1)).toBe(plaintext);
      expect(decrypt(encrypted2)).toBe(plaintext);
    });

    it("should handle empty strings", () => {
      const plaintext = "";
      const encrypted = encrypt(plaintext);
      const decrypted = decrypt(encrypted);
      
      expect(decrypted).toBe(plaintext);
    });

    it("should handle long strings", () => {
      const plaintext = "a".repeat(1000);
      const encrypted = encrypt(plaintext);
      const decrypted = decrypt(encrypted);
      
      expect(decrypted).toBe(plaintext);
    });

    it("should throw error for invalid encrypted format", () => {
      expect(() => decrypt("invalid-format")).toThrow("Invalid encrypted data format");
      expect(() => decrypt("a:b:c")).toThrow(); // Missing 4th part
      expect(() => decrypt("")).toThrow();
    });
  });

  describe("encryptToken/decryptToken", () => {
    it("should encrypt and decrypt OAuth tokens", () => {
      const accessToken = "tradier-access-token-abc123";
      const refreshToken = "tradier-refresh-token-xyz789";
      
      const encryptedAccess = encryptToken(accessToken);
      const encryptedRefresh = encryptToken(refreshToken);
      
      expect(decryptToken(encryptedAccess)).toBe(accessToken);
      expect(decryptToken(encryptedRefresh)).toBe(refreshToken);
    });

    it("should handle JWT-like tokens", () => {
      const jwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";
      const encrypted = encryptToken(jwt);
      const decrypted = decryptToken(encrypted);
      
      expect(decrypted).toBe(jwt);
    });
  });
});
