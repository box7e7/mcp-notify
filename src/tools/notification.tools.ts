// src/tools/notification.tools.ts
// Notification-related MCP tools

import { CredentialStore } from "../services/credentials.js";
import { ApiClient, ApiError } from "../services/api-client.js";
import { ToolDefinition } from "./index.js";

/**
 * Get notification tool definitions
 */
export function getNotificationToolDefinitions(): ToolDefinition[] {
  return [
    {
      name: "send_notification",
      description:
        "Send a push notification to your paired devices. Use this when the user asks to be notified about something.",
      inputSchema: {
        type: "object",
        properties: {
          title: {
            type: "string",
            description: "Notification title (max 100 characters)",
          },
          body: {
            type: "string",
            description: "Notification body text (max 1000 characters)",
          },
          priority: {
            type: "string",
            enum: ["low", "normal", "high", "critical"],
            description:
              "Notification priority. Use 'critical' sparingly as it bypasses Do Not Disturb.",
          },
          url: {
            type: "string",
            description: "URL to open when the notification is tapped",
          },
          tags: {
            type: "array",
            items: { type: "string" },
            description: "Tags for categorizing the notification",
          },
        },
        required: ["title"],
      },
    },
    {
      name: "get_history",
      description: "View your recent notification history.",
      inputSchema: {
        type: "object",
        properties: {
          limit: {
            type: "number",
            description: "Number of notifications to return (default: 10, max: 50)",
          },
          tags: {
            type: "array",
            items: { type: "string" },
            description: "Filter by tags",
          },
        },
      },
    },
  ];
}

/**
 * Handle notification tool calls
 */
export async function handleNotificationTool(
  toolName: string,
  args: Record<string, unknown>,
  credentialStore: CredentialStore
): Promise<string> {
  // Check if paired
  let apiKey = await credentialStore.getApiKey();

  // If not paired, check if there's a pending pairing session that completed
  // This handles the case where user scans QR code but doesn't call check_pairing_status
  if (!apiKey) {
    const tempApiClient = new ApiClient();
    const finalizedKey = await credentialStore.tryFinalizePendingPairing(tempApiClient);
    if (finalizedKey) {
      apiKey = finalizedKey;
    }
  }

  if (!apiKey) {
    return notPairedMessage();
  }

  const apiClient = new ApiClient({ apiKey });

  switch (toolName) {
    case "send_notification":
      return handleSendNotification(args, apiClient);
    case "get_history":
      return handleGetHistory(args, apiClient);
    default:
      throw new Error(`Unknown notification tool: ${toolName}`);
  }
}

/**
 * send_notification tool implementation
 */
async function handleSendNotification(
  args: Record<string, unknown>,
  apiClient: ApiClient
): Promise<string> {
  const { title, body, priority, url, tags } = args as {
    title?: string;
    body?: string;
    priority?: "low" | "normal" | "high" | "critical";
    url?: string;
    tags?: string[];
  };

  if (!title) {
    throw new Error("title is required");
  }

  if (title.length > 100) {
    throw new Error("title must be 100 characters or less");
  }

  if (body && body.length > 1000) {
    throw new Error("body must be 1000 characters or less");
  }

  try {
    const result = await apiClient.sendNotification({
      title,
      body,
      priority: priority || "normal",
      url,
      tags,
    });

    // Handle async queued response
    if (result.status === "queued") {
      return JSON.stringify({
        success: true,
        message: "Notification queued for delivery",
        notification_id: result.id,
        status: "queued",
        quota: {
          used: result.quota?.used,
          limit: result.quota?.limit,
          remaining: result.quota ? result.quota.limit - result.quota.used : undefined,
        },
        hint: "Use get_history tool to check delivery status",
      }, null, 2);
    }

    // Format success message for immediate delivery
    const statusEmoji =
      result.status === "delivered"
        ? "Delivered"
        : result.status === "partial"
        ? "Partially delivered"
        : "Failed";

    let message = `${statusEmoji}! Notification sent.\n\n`;
    message += `Delivered to ${result.delivered_to} device(s)`;

    if (result.failed > 0) {
      message += `, ${result.failed} failed`;
    }

    message += `.\n`;
    message += `Quota: ${result.quota.used}/${result.quota.limit} this month`;

    // Warn if approaching quota
    const quotaPercentage = result.quota.used / result.quota.limit;
    if (quotaPercentage >= 0.9) {
      message += `\n\nWarning: You've used ${Math.round(quotaPercentage * 100)}% of your monthly quota.`;
    }

    return message;
  } catch (error: unknown) {
    if (error instanceof ApiError) {
      if (error.code === "quota_exceeded") {
        const details = error.details as { quota?: { used?: number; limit?: number; resets_at?: string } } | undefined;
        return `
Monthly notification quota exceeded.

Used: ${details?.quota?.used}/${details?.quota?.limit}
Resets: ${formatDate(details?.quota?.resets_at)}

Upgrade at: https://mcpnotify.dev/upgrade
`.trim();
      }

      if (error.code === "no_devices") {
        return `No active devices found. Make sure the MCP Notify app is installed and paired.`;
      }
    }

    throw error;
  }
}

/**
 * get_history tool implementation
 */
async function handleGetHistory(
  args: Record<string, unknown>,
  apiClient: ApiClient
): Promise<string> {
  const { limit, tags } = args as {
    limit?: number;
    tags?: string[];
  };

  try {
    const history = await apiClient.getNotificationHistory({
      limit: Math.min(limit || 10, 50),
      tags,
    });

    if (history.notifications.length === 0) {
      return "No notifications sent yet.";
    }

    const list = history.notifications
      .map((n) => {
        const time = n.sent_at
          ? formatTime(n.sent_at)
          : formatTime(n.created_at);
        const statusIcon = n.status === "delivered" ? "[OK]" : "[FAIL]";
        return `- [${time}] ${statusIcon} ${n.title}`;
      })
      .join("\n");

    let message = `Recent notifications:\n\n${list}`;

    if (history.has_more) {
      message += `\n\n... and ${history.total - history.notifications.length} more`;
    }

    return message;
  } catch (error: unknown) {
    throw error;
  }
}

/**
 * Message for when user is not paired
 */
function notPairedMessage(): string {
  return `
No devices paired yet.

Say "pair my phone" to get started with MCP Notify.
`.trim();
}

/**
 * Format a date for display
 */
function formatDate(isoDate?: string): string {
  if (!isoDate) return "Unknown";
  const date = new Date(isoDate);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Format a time for display
 */
function formatTime(isoDate: string): string {
  const date = new Date(isoDate);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}
