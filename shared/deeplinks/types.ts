import { z } from "zod";

export type DeepLinkPlatform = "ios" | "android" | "web" | "universal";

export type DeepLinkAction = 
  | "open_app"
  | "view_stock"
  | "view_option"
  | "view_crypto"
  | "trade_stock"
  | "trade_option"
  | "trade_crypto"
  | "view_portfolio"
  | "view_positions";

export type OrderSideDeepLink = "buy" | "sell";

export interface DeepLinkConfig {
  brokerId: string;
  brokerName: string;
  hasNativeApp: boolean;
  supportsDeepLinks: boolean;
  hasOfficialApi?: boolean;
  apiDocsUrl?: string;
  platforms: {
    ios?: {
      urlScheme?: string;
      universalLinkDomain?: string;
      appStoreId?: string;
    };
    android?: {
      urlScheme?: string;
      appLinkDomain?: string;
      playStoreId?: string;
    };
  };
  webUrls: {
    base: string;
    stock?: string;
    option?: string;
    crypto?: string;
    trade?: string;
    login?: string;
  };
  supportedActions: DeepLinkAction[];
  notes?: string;
}

export interface DeepLinkRequest {
  action: DeepLinkAction;
  symbol?: string;
  quantity?: number;
  side?: OrderSideDeepLink;
  price?: number;
  optionDetails?: {
    expiration: string;
    strike: number;
    optionType: "call" | "put";
  };
}

export interface DeepLinkResult {
  brokerId: string;
  platform: DeepLinkPlatform;
  primaryUrl: string;
  fallbackUrl: string;
  appStoreUrl?: string;
  isSupported: boolean;
  requiresManualEntry: boolean;
  notes?: string;
}

export const DeepLinkActionSchema = z.enum([
  "open_app",
  "view_stock",
  "view_option",
  "view_crypto",
  "trade_stock",
  "trade_option",
  "trade_crypto",
  "view_portfolio",
  "view_positions",
]);

export const DeepLinkPlatformSchema = z.enum(["ios", "android", "web", "universal"]);

export const PlatformConfigSchema = z.object({
  urlScheme: z.string().optional(),
  universalLinkDomain: z.string().optional(),
  appLinkDomain: z.string().optional(),
  appStoreId: z.string().optional(),
  playStoreId: z.string().optional(),
});

export const WebUrlsSchema = z.object({
  base: z.string().url().refine(url => url.startsWith("https://"), {
    message: "URL must be HTTPS",
  }),
  stock: z.string().url().optional(),
  option: z.string().url().optional(),
  crypto: z.string().url().optional(),
  trade: z.string().url().optional(),
  login: z.string().url().optional(),
});

export const DeepLinkConfigSchema = z.object({
  brokerId: z.string().min(1),
  brokerName: z.string().min(1),
  hasNativeApp: z.boolean(),
  supportsDeepLinks: z.boolean(),
  hasOfficialApi: z.boolean().optional(),
  apiDocsUrl: z.string().url().optional(),
  platforms: z.object({
    ios: PlatformConfigSchema.optional(),
    android: PlatformConfigSchema.optional(),
  }),
  webUrls: WebUrlsSchema,
  supportedActions: z.array(DeepLinkActionSchema).min(1),
  notes: z.string().optional(),
});

export const DeepLinkRequestSchema = z.object({
  action: DeepLinkActionSchema,
  symbol: z.string().optional(),
  quantity: z.number().positive().optional(),
  side: z.enum(["buy", "sell"]).optional(),
  price: z.number().positive().optional(),
  optionDetails: z.object({
    expiration: z.string(),
    strike: z.number().positive(),
    optionType: z.enum(["call", "put"]),
  }).optional(),
});

export const DeepLinkResultSchema = z.object({
  brokerId: z.string(),
  platform: DeepLinkPlatformSchema,
  primaryUrl: z.string(),
  fallbackUrl: z.string(),
  appStoreUrl: z.string().optional(),
  isSupported: z.boolean(),
  requiresManualEntry: z.boolean(),
  notes: z.string().optional(),
});

export const deepLinkRequestSchema = DeepLinkRequestSchema;

export class DeepLinkError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly brokerId?: string
  ) {
    super(message);
    this.name = "DeepLinkError";
  }
}
