import type { MultibookerConfig } from "../types/multibooker.js";

/**
 * In-memory app config store.
 * In production, replace with Wix Storage, CMS, or app-instance settings keyed by siteId.
 */
const store = new Map<string, MultibookerConfig>();

const DEFAULT_KEY = "default";

const defaultConfig: MultibookerConfig = {
  serviceIds: [],
  allowPartialDateBooking: true,
  showRemainingCapacity: false,
};

export function getConfig(siteId?: string): MultibookerConfig {
  const key = siteId ?? DEFAULT_KEY;
  const existing = store.get(key);
  if (existing) return { ...existing };
  return { ...defaultConfig };
}

export function setConfig(config: MultibookerConfig, siteId?: string): void {
  const key = siteId ?? DEFAULT_KEY;
  store.set(key, { ...config });
}
