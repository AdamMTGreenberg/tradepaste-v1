export { TradingBroker, BaseTradingBroker } from "../../shared/brokers/interface";
export * from "../../shared/brokers/types";

export { IBKRBroker, createIBKRBroker } from "./adapters/ibkr";
export { SchwabBroker, createSchwabBroker } from "./adapters/schwab";
export { RobinhoodBroker, createRobinhoodBroker } from "./adapters/robinhood";
export { WebullBroker, createWebullBroker } from "./adapters/webull";
export { FidelityBroker, createFidelityBroker } from "./adapters/fidelity";
export { VanguardBroker, createVanguardBroker } from "./adapters/vanguard";

export {
  BrokerAuthController,
  OAuth2AuthController,
  OAuth2PKCEAuthController,
  APIKeyAuthController,
  createAuthController,
} from "./auth/brokerAuthController";

import { TradingBroker } from "../../shared/brokers/interface";
import { BrokerConfig } from "../../shared/brokers/types";
import { IBKRBroker } from "./adapters/ibkr";
import { SchwabBroker } from "./adapters/schwab";
import { RobinhoodBroker } from "./adapters/robinhood";
import { WebullBroker } from "./adapters/webull";
import { FidelityBroker } from "./adapters/fidelity";
import { VanguardBroker } from "./adapters/vanguard";

export type BrokerName = "ibkr" | "schwab" | "robinhood" | "webull" | "fidelity" | "vanguard";

const BROKER_REGISTRY: Record<BrokerName, () => TradingBroker> = {
  ibkr: () => new IBKRBroker(),
  schwab: () => new SchwabBroker(),
  robinhood: () => new RobinhoodBroker(),
  webull: () => new WebullBroker(),
  fidelity: () => new FidelityBroker(),
  vanguard: () => new VanguardBroker(),
};

export function createBroker(name: BrokerName): TradingBroker {
  const factory = BROKER_REGISTRY[name];
  if (!factory) {
    throw new Error(`Unknown broker: ${name}`);
  }
  return factory();
}

export function getSupportedBrokers(): BrokerConfig[] {
  return Object.values(BROKER_REGISTRY).map((factory) => factory().config);
}

export function getBrokersWithAPI(): BrokerConfig[] {
  return getSupportedBrokers().filter((config) => config.hasOfficialAPI);
}

export function getBrokersWithOptions(): BrokerConfig[] {
  return getSupportedBrokers().filter((config) => config.supportsOptions);
}

export function getBrokersWithCrypto(): BrokerConfig[] {
  return getSupportedBrokers().filter((config) => config.supportsCrypto);
}

export function getBrokersWithPaperTrading(): BrokerConfig[] {
  return getSupportedBrokers().filter((config) => config.supportsPaperTrading);
}
