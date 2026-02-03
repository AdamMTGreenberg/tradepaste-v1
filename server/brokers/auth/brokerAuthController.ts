import { randomBytes } from "crypto";
import { encryptToken, decryptToken } from "../../encryption";
import { BrokerCredentials, Environment, AuthenticationError } from "../../../shared/brokers/types";

export type AuthStrategy = "oauth2" | "oauth2_pkce" | "api_key" | "session" | "device_token";

export interface AuthConfig {
  strategy: AuthStrategy;
  clientId?: string;
  clientSecret?: string;
  redirectUri?: string;
  scopes?: string[];
  authorizationUrl?: string;
  tokenUrl?: string;
  revokeUrl?: string;
  refreshBeforeExpiry?: number;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number;
  tokenType?: string;
  scope?: string;
}

export interface StoredCredentials {
  accessTokenEncrypted: string;
  refreshTokenEncrypted?: string;
  expiresAt?: Date;
  environment: Environment;
  accountId?: string;
  deviceId?: string;
  metadata?: Record<string, unknown>;
}

export abstract class BrokerAuthController {
  protected config: AuthConfig;
  protected brokerName: string;

  constructor(brokerName: string, config: AuthConfig) {
    this.brokerName = brokerName;
    this.config = config;
  }

  abstract getAuthorizationUrl(state: string, environment: Environment): string;
  abstract exchangeCodeForTokens(code: string, codeVerifier?: string): Promise<TokenResponse>;
  abstract refreshAccessToken(refreshToken: string): Promise<TokenResponse>;
  abstract revokeToken(token: string): Promise<boolean>;
  abstract validateToken(accessToken: string): Promise<boolean>;

  generateState(): string {
    return randomBytes(32).toString("hex");
  }

  generateCodeVerifier(): string {
    return randomBytes(32).toString("base64url");
  }

  generateCodeChallenge(verifier: string): string {
    const crypto = require("crypto");
    return crypto.createHash("sha256").update(verifier).digest("base64url");
  }

  async encryptCredentials(credentials: BrokerCredentials): Promise<StoredCredentials> {
    if (!credentials.accessToken) {
      throw new AuthenticationError("No access token to encrypt");
    }

    const stored: StoredCredentials = {
      accessTokenEncrypted: encryptToken(credentials.accessToken),
      environment: credentials.environment,
      accountId: credentials.accountId,
      deviceId: credentials.deviceId,
    };

    if (credentials.refreshToken) {
      stored.refreshTokenEncrypted = encryptToken(credentials.refreshToken);
    }

    if (credentials.expiresAt) {
      stored.expiresAt = credentials.expiresAt;
    }

    return stored;
  }

  async decryptCredentials(stored: StoredCredentials): Promise<BrokerCredentials> {
    const credentials: BrokerCredentials = {
      accessToken: decryptToken(stored.accessTokenEncrypted),
      environment: stored.environment,
      accountId: stored.accountId,
      deviceId: stored.deviceId,
      expiresAt: stored.expiresAt,
    };

    if (stored.refreshTokenEncrypted) {
      credentials.refreshToken = decryptToken(stored.refreshTokenEncrypted);
    }

    return credentials;
  }

  shouldRefreshToken(expiresAt?: Date, beforeExpiryMs: number = 300000): boolean {
    if (!expiresAt) return false;
    return expiresAt.getTime() - Date.now() < beforeExpiryMs;
  }

  async ensureValidToken(stored: StoredCredentials): Promise<BrokerCredentials> {
    const credentials = await this.decryptCredentials(stored);

    if (this.shouldRefreshToken(credentials.expiresAt, this.config.refreshBeforeExpiry || 300000)) {
      if (!credentials.refreshToken) {
        throw new AuthenticationError("Token expired and no refresh token available");
      }

      const newTokens = await this.refreshAccessToken(credentials.refreshToken);
      
      credentials.accessToken = newTokens.accessToken;
      if (newTokens.refreshToken) {
        credentials.refreshToken = newTokens.refreshToken;
      }
      if (newTokens.expiresIn) {
        credentials.expiresAt = new Date(Date.now() + newTokens.expiresIn * 1000);
      }
    }

    return credentials;
  }
}

export class OAuth2AuthController extends BrokerAuthController {
  constructor(brokerName: string, config: AuthConfig) {
    super(brokerName, { ...config, strategy: "oauth2" });
  }

  getAuthorizationUrl(state: string, environment: Environment): string {
    if (!this.config.authorizationUrl || !this.config.clientId || !this.config.redirectUri) {
      throw new AuthenticationError("OAuth2 not properly configured");
    }

    const params = new URLSearchParams({
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      response_type: "code",
      state,
      scope: this.config.scopes?.join(" ") || "",
    });

    return `${this.config.authorizationUrl}?${params.toString()}`;
  }

  async exchangeCodeForTokens(code: string): Promise<TokenResponse> {
    if (!this.config.tokenUrl || !this.config.clientId || !this.config.clientSecret || !this.config.redirectUri) {
      throw new AuthenticationError("OAuth2 not properly configured");
    }

    const response = await fetch(this.config.tokenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${Buffer.from(`${this.config.clientId}:${this.config.clientSecret}`).toString("base64")}`,
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: this.config.redirectUri,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new AuthenticationError(`Token exchange failed: ${error}`);
    }

    const data = await response.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
      tokenType: data.token_type,
      scope: data.scope,
    };
  }

  async refreshAccessToken(refreshToken: string): Promise<TokenResponse> {
    if (!this.config.tokenUrl || !this.config.clientId || !this.config.clientSecret) {
      throw new AuthenticationError("OAuth2 not properly configured");
    }

    const response = await fetch(this.config.tokenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${Buffer.from(`${this.config.clientId}:${this.config.clientSecret}`).toString("base64")}`,
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new AuthenticationError(`Token refresh failed: ${error}`);
    }

    const data = await response.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || refreshToken,
      expiresIn: data.expires_in,
      tokenType: data.token_type,
      scope: data.scope,
    };
  }

  async revokeToken(token: string): Promise<boolean> {
    if (!this.config.revokeUrl) {
      return true;
    }

    const response = await fetch(this.config.revokeUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${Buffer.from(`${this.config.clientId}:${this.config.clientSecret}`).toString("base64")}`,
      },
      body: new URLSearchParams({ token }),
    });

    return response.ok;
  }

  async validateToken(accessToken: string): Promise<boolean> {
    return true;
  }
}

export class OAuth2PKCEAuthController extends OAuth2AuthController {
  private codeVerifiers: Map<string, string> = new Map();

  constructor(brokerName: string, config: AuthConfig) {
    super(brokerName, { ...config, strategy: "oauth2_pkce" });
  }

  getAuthorizationUrl(state: string, environment: Environment): string {
    if (!this.config.authorizationUrl || !this.config.clientId || !this.config.redirectUri) {
      throw new AuthenticationError("OAuth2 PKCE not properly configured");
    }

    const codeVerifier = this.generateCodeVerifier();
    const codeChallenge = this.generateCodeChallenge(codeVerifier);
    
    this.codeVerifiers.set(state, codeVerifier);
    setTimeout(() => this.codeVerifiers.delete(state), 10 * 60 * 1000);

    const params = new URLSearchParams({
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      response_type: "code",
      state,
      scope: this.config.scopes?.join(" ") || "",
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
    });

    return `${this.config.authorizationUrl}?${params.toString()}`;
  }

  async exchangeCodeForTokens(code: string, state?: string): Promise<TokenResponse> {
    if (!state) {
      throw new AuthenticationError("State required for PKCE flow");
    }

    const codeVerifier = this.codeVerifiers.get(state);
    if (!codeVerifier) {
      throw new AuthenticationError("Invalid or expired state");
    }

    this.codeVerifiers.delete(state);

    if (!this.config.tokenUrl || !this.config.clientId || !this.config.redirectUri) {
      throw new AuthenticationError("OAuth2 PKCE not properly configured");
    }

    const body: Record<string, string> = {
      grant_type: "authorization_code",
      code,
      redirect_uri: this.config.redirectUri,
      client_id: this.config.clientId,
      code_verifier: codeVerifier,
    };

    const response = await fetch(this.config.tokenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams(body),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new AuthenticationError(`Token exchange failed: ${error}`);
    }

    const data = await response.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
      tokenType: data.token_type,
      scope: data.scope,
    };
  }
}

export class APIKeyAuthController extends BrokerAuthController {
  constructor(brokerName: string) {
    super(brokerName, { strategy: "api_key" });
  }

  getAuthorizationUrl(state: string, environment: Environment): string {
    throw new AuthenticationError("API key auth does not use authorization URLs");
  }

  async exchangeCodeForTokens(code: string): Promise<TokenResponse> {
    throw new AuthenticationError("API key auth does not use code exchange");
  }

  async refreshAccessToken(refreshToken: string): Promise<TokenResponse> {
    throw new AuthenticationError("API key auth does not use refresh tokens");
  }

  async revokeToken(token: string): Promise<boolean> {
    return true;
  }

  async validateToken(apiKey: string): Promise<boolean> {
    return !!apiKey;
  }

  async createCredentials(apiKey: string, apiSecret: string, environment: Environment): Promise<BrokerCredentials> {
    return {
      apiKey,
      apiSecret,
      environment,
    };
  }
}

export function createAuthController(
  brokerName: string,
  strategy: AuthStrategy,
  config: Partial<AuthConfig> = {}
): BrokerAuthController {
  const fullConfig: AuthConfig = { ...config, strategy };

  switch (strategy) {
    case "oauth2":
      return new OAuth2AuthController(brokerName, fullConfig);
    case "oauth2_pkce":
      return new OAuth2PKCEAuthController(brokerName, fullConfig);
    case "api_key":
      return new APIKeyAuthController(brokerName);
    default:
      throw new Error(`Unsupported auth strategy: ${strategy}`);
  }
}
