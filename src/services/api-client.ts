// src/services/api-client.ts
// HTTP client for communicating with MCP Notify backend
// Includes retry logic with exponential backoff for resilience

// Backend API URL - can be overridden via environment variable
const API_BASE_URL =
  process.env.MCP_NOTIFY_API_URL || "https://api.mcpnotify.dev/v1";

// Retry configuration
const RETRY_CONFIG = {
  maxRetries: 3,
  baseDelayMs: 1000, // 1 second
  maxDelayMs: 8000,  // 8 seconds
  retryableStatusCodes: [408, 429, 500, 502, 503, 504],
};

export interface ApiClientOptions {
  apiKey?: string;
  timeout?: number;
  maxRetries?: number;
}

export interface PairingInitiateResponse {
  pairing_token: string;
  manual_code: string;
  qr_url: string;
  expires_at: string;
}

export interface PairingStatusResponse {
  status: "pending" | "completed" | "expired";
  api_key?: string;
  user_id?: string;
  device_id?: string;
  device_name?: string;
  time_remaining?: number;
}

export interface PairingConfirmResponse {
  api_key: string;
  user_id: string;
  device_id: string;
  device_name: string;
}

export interface SendNotificationResponse {
  id: string;
  status: "delivered" | "partial" | "failed" | "queued";
  delivered_to: number;
  failed: number;
  quota: {
    used: number;
    limit: number;
    resets_at: string;
  };
}

export interface QuotaResponse {
  plan: string;
  notifications: {
    used: number;
    limit: number;
    resets_at: string;
  };
  urgent: {
    used_today: number;
    daily_limit: number;
  };
  devices: {
    registered: number;
    limit: number;
  };
}

export interface NotificationHistoryResponse {
  notifications: Array<{
    id: string;
    title: string;
    body?: string;
    priority: string;
    status: string;
    delivered_to: number;
    tags: string[];
    sent_at?: string;
    created_at: string;
  }>;
  total: number;
  has_more: boolean;
}

export interface DeviceListResponse {
  devices: Array<{
    id: string;
    name: string;
    platform: string;
    paired_at: string;
    last_seen_at?: string;
    is_active: boolean;
  }>;
  total: number;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public code?: string,
    public details?: Record<string, unknown>,
    public retryable: boolean = false
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Sleep for a specified number of milliseconds
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Calculate exponential backoff delay with jitter
 */
function calculateBackoff(attempt: number, baseDelay: number, maxDelay: number): number {
  // Exponential backoff: baseDelay * 2^attempt
  const exponentialDelay = baseDelay * Math.pow(2, attempt);
  // Add jitter (±25%) to prevent thundering herd
  const jitter = exponentialDelay * 0.25 * (Math.random() * 2 - 1);
  return Math.min(exponentialDelay + jitter, maxDelay);
}

/**
 * Check if an error is retryable
 */
function isRetryableError(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.retryable || RETRY_CONFIG.retryableStatusCodes.includes(error.statusCode);
  }
  // Network errors are retryable
  if (error instanceof Error) {
    return error.name === "AbortError" ||
           error.message.includes("network") ||
           error.message.includes("ECONNREFUSED") ||
           error.message.includes("ETIMEDOUT");
  }
  return false;
}

/**
 * Get user-friendly error message
 */
function getUserFriendlyError(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case "rate_limit_exceeded":
        return "Rate limited. Please wait a moment before trying again.";
      case "quota_exceeded":
        return "Monthly notification quota exceeded. Upgrade at https://mcpnotify.dev/upgrade";
      case "no_devices":
        return "No active devices found. Make sure the MCP Notify app is installed and paired.";
      case "unauthorized":
        return "Authentication failed. Try re-pairing your device.";
      case "timeout":
        return "Request timed out. Please check your internet connection.";
      case "network_error":
        return "Cannot connect to MCP Notify server. Please check your internet connection.";
      default:
        return error.message;
    }
  }
  if (error instanceof Error) {
    if (error.message.includes("ECONNREFUSED")) {
      return "Cannot connect to MCP Notify server. Please check your internet connection.";
    }
    return error.message;
  }
  return "An unexpected error occurred.";
}

export class ApiClient {
  private apiKey?: string;
  private timeout: number;
  private maxRetries: number;

  constructor(options: ApiClientOptions = {}) {
    this.apiKey = options.apiKey;
    this.timeout = options.timeout || 30000;
    this.maxRetries = options.maxRetries ?? RETRY_CONFIG.maxRetries;
  }

  /**
   * Set the API key (used after pairing completes)
   */
  setApiKey(apiKey: string): void {
    this.apiKey = apiKey;
  }

  /**
   * Make an HTTP request to the backend with retry logic
   */
  private async request<T>(
    method: string,
    path: string,
    body?: Record<string, unknown>,
    requiresAuth: boolean = false
  ): Promise<T> {
    const url = `${API_BASE_URL}${path}`;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "User-Agent": "mcp-notify/2.1.0",
    };

    if (requiresAuth) {
      if (!this.apiKey) {
        throw new ApiError("API key required but not set", 401, "unauthorized");
      }
      headers["Authorization"] = `Bearer ${this.apiKey}`;
    }

    const options: RequestInit = {
      method,
      headers,
      signal: AbortSignal.timeout(this.timeout),
    };

    if (body && method !== "GET") {
      options.body = JSON.stringify(body);
    }

    let lastError: Error | null = null;

    // Retry loop with exponential backoff
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const response = await fetch(url, options);

        // Handle rate limiting with Retry-After header
        if (response.status === 429) {
          const retryAfter = response.headers.get("Retry-After");
          const waitTime = retryAfter ? parseInt(retryAfter, 10) * 1000 :
                          calculateBackoff(attempt, RETRY_CONFIG.baseDelayMs, RETRY_CONFIG.maxDelayMs);

          if (attempt < this.maxRetries) {
            await sleep(waitTime);
            continue;
          }
        }

        const data = await response.json();

        if (!response.ok) {
          const isRetryable = RETRY_CONFIG.retryableStatusCodes.includes(response.status);
          throw new ApiError(
            (data as Record<string, unknown>).message as string || "API request failed",
            response.status,
            (data as Record<string, unknown>).error as string | undefined,
            data as Record<string, unknown>,
            isRetryable
          );
        }

        return data as T;
      } catch (error: unknown) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Don't retry if it's a non-retryable error
        if (!isRetryableError(error)) {
          if (error instanceof ApiError) {
            throw error;
          }
          throw new ApiError(
            getUserFriendlyError(error),
            0,
            "network_error"
          );
        }

        // If we have retries left, wait and try again
        if (attempt < this.maxRetries) {
          const delay = calculateBackoff(attempt, RETRY_CONFIG.baseDelayMs, RETRY_CONFIG.maxDelayMs);
          await sleep(delay);
        }
      }
    }

    // All retries exhausted
    throw new ApiError(
      `Request failed after ${this.maxRetries + 1} attempts: ${getUserFriendlyError(lastError)}`,
      0,
      "max_retries_exceeded"
    );
  }

  // ============================================
  // PAIRING ENDPOINTS
  // ============================================

  /**
   * Initiate a new pairing session
   */
  async initiatePairing(
    deviceName?: string
  ): Promise<PairingInitiateResponse> {
    return this.request<PairingInitiateResponse>(
      "POST",
      "/pair/initiate",
      { device_name: deviceName },
      false
    );
  }

  /**
   * Check pairing status
   */
  async getPairingStatus(
    pairingToken: string
  ): Promise<PairingStatusResponse> {
    return this.request<PairingStatusResponse>(
      "GET",
      `/pair/status/${pairingToken}`,
      undefined,
      false
    );
  }

  /**
   * Cancel a pairing session
   */
  async cancelPairing(pairingToken: string): Promise<void> {
    await this.request("DELETE", `/pair/${pairingToken}`, undefined, false);
  }

  // ============================================
  // NOTIFICATION ENDPOINTS
  // ============================================

  /**
   * Send a notification
   */
  async sendNotification(params: {
    title: string;
    body?: string;
    priority?: "low" | "normal" | "high" | "critical";
    url?: string;
    image_url?: string;
    tags?: string[];
  }): Promise<SendNotificationResponse> {
    return this.request<SendNotificationResponse>(
      "POST",
      "/notifications",
      params as unknown as Record<string, unknown>,
      true
    );
  }

  /**
   * Get notification history
   */
  async getNotificationHistory(params?: {
    limit?: number;
    offset?: number;
    tags?: string[];
    since?: string;
  }): Promise<NotificationHistoryResponse> {
    let path = "/notifications";
    const queryParams = new URLSearchParams();

    if (params?.limit) queryParams.set("limit", String(params.limit));
    if (params?.offset) queryParams.set("offset", String(params.offset));
    if (params?.tags) queryParams.set("tags", params.tags.join(","));
    if (params?.since) queryParams.set("since", params.since);

    if (queryParams.toString()) {
      path += `?${queryParams.toString()}`;
    }

    return this.request<NotificationHistoryResponse>(
      "GET",
      path,
      undefined,
      true
    );
  }

  // ============================================
  // ACCOUNT ENDPOINTS
  // ============================================

  /**
   * Get quota information
   */
  async getQuota(): Promise<QuotaResponse> {
    return this.request<QuotaResponse>(
      "GET",
      "/account/quota",
      undefined,
      true
    );
  }

  /**
   * List devices
   */
  async listDevices(): Promise<DeviceListResponse> {
    return this.request<DeviceListResponse>(
      "GET",
      "/devices",
      undefined,
      true
    );
  }

  /**
   * Remove a device
   */
  async removeDevice(deviceId: string): Promise<void> {
    await this.request("DELETE", `/devices/${deviceId}`, undefined, true);
  }
}
