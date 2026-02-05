// src/types/api.types.ts
// API request/response types

// Re-export types from api-client for convenience
export type {
  PairingInitiateResponse,
  PairingStatusResponse,
  PairingConfirmResponse,
  SendNotificationResponse,
  QuotaResponse,
  NotificationHistoryResponse,
  DeviceListResponse,
  ApiClientOptions,
} from "../services/api-client.js";

// Additional types

export interface NotificationPayload {
  title: string;
  body?: string;
  priority?: "low" | "normal" | "high" | "critical";
  url?: string;
  image_url?: string;
  tags?: string[];
}

export interface Device {
  id: string;
  name: string;
  platform: "ios" | "android";
  paired_at: string;
  last_seen_at?: string;
  is_active: boolean;
}

export interface User {
  id: string;
  email?: string;
  plan: string;
  created_at: string;
}
