// src/tools/account.tools.ts
// Account-related MCP tools

import { CredentialStore } from "../services/credentials.js";
import { ApiClient } from "../services/api-client.js";
import { ToolDefinition } from "./index.js";

/**
 * Get account tool definitions
 */
export function getAccountToolDefinitions(): ToolDefinition[] {
  return [
    {
      name: "get_quota",
      description:
        "Check your notification quota and usage. Shows how many notifications you can send this month.",
      inputSchema: {
        type: "object",
        properties: {},
      },
    },
    {
      name: "list_devices",
      description: "List all paired devices that can receive notifications.",
      inputSchema: {
        type: "object",
        properties: {},
      },
    },
    {
      name: "remove_device",
      description: "Remove a paired device. It will no longer receive notifications.",
      inputSchema: {
        type: "object",
        properties: {
          device_id: {
            type: "string",
            description: "The ID of the device to remove",
          },
        },
        required: ["device_id"],
      },
    },
  ];
}

/**
 * Handle account tool calls
 */
export async function handleAccountTool(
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
    return `Not set up yet. Say "pair my phone" to get started.`;
  }

  const apiClient = new ApiClient({ apiKey });

  switch (toolName) {
    case "get_quota":
      return handleGetQuota(apiClient, credentialStore);
    case "list_devices":
      return handleListDevices(apiClient, credentialStore);
    case "remove_device":
      return handleRemoveDevice(args, apiClient, credentialStore);
    default:
      throw new Error(`Unknown account tool: ${toolName}`);
  }
}

/**
 * get_quota tool implementation
 */
async function handleGetQuota(
  apiClient: ApiClient,
  credentialStore: CredentialStore
): Promise<string> {
  try {
    const quota = await apiClient.getQuota();

    const notifPercent = Math.round(
      (quota.notifications.used / quota.notifications.limit) * 100
    );

    let message = `Usage this month:\n\n`;
    message += `- Notifications: ${quota.notifications.used}/${quota.notifications.limit} (${notifPercent}%)\n`;

    if (quota.urgent.daily_limit > 0) {
      message += `- Urgent today: ${quota.urgent.used_today}/${quota.urgent.daily_limit}\n`;
    }

    message += `- Devices: ${quota.devices.registered}`;
    if (quota.devices.limit > 0) {
      message += `/${quota.devices.limit}`;
    }
    message += `\n`;

    message += `\nPlan: ${capitalizeFirst(quota.plan)}`;
    message += `\nResets: ${formatDate(quota.notifications.resets_at)}`;

    // Warning if approaching limit
    if (notifPercent >= 90) {
      message += `\n\nWarning: Approaching quota limit! Consider upgrading at https://mcpnotify.dev/upgrade`;
    }

    return message;
  } catch (error: unknown) {
    const err = error as { statusCode?: number };
    if (err.statusCode === 401) {
      // API key was revoked (user unpaired from phone)
      await credentialStore.clear();
      return `Not paired. The device was unpaired.\n\nSay "pair my phone" to pair again.`;
    }
    throw error;
  }
}

/**
 * list_devices tool implementation
 */
async function handleListDevices(
  apiClient: ApiClient,
  credentialStore: CredentialStore
): Promise<string> {
  try {
    const response = await apiClient.listDevices();

    if (response.devices.length === 0) {
      return `No devices paired. Say "pair my phone" to add a device.`;
    }

    // Check if all devices are inactive (user unpaired from phone)
    const activeDevices = response.devices.filter((d) => d.is_active);
    if (activeDevices.length === 0) {
      // All devices are inactive - the user unpaired from the phone
      // Clear local credentials so the next check will prompt for pairing
      await credentialStore.clear();
      return `No active devices. The device was unpaired from the phone.\n\nSay "pair my phone" to pair again.`;
    }

    const list = response.devices
      .filter((d) => d.is_active) // Only show active devices
      .map((d) => {
        const lastSeen = d.last_seen_at
          ? `Last seen: ${formatTime(d.last_seen_at)}`
          : "";
        return `${d.name} (${d.platform})\n   ID: ${d.id}\n   ${lastSeen}`;
      })
      .join("\n\n");

    return `Paired devices:\n\n${list}`;
  } catch (error: unknown) {
    const err = error as { statusCode?: number };
    if (err.statusCode === 401) {
      // API key was revoked (user unpaired from phone)
      await credentialStore.clear();
      return `Not paired. The device was unpaired.\n\nSay "pair my phone" to pair again.`;
    }
    throw error;
  }
}

/**
 * remove_device tool implementation
 */
async function handleRemoveDevice(
  args: Record<string, unknown>,
  apiClient: ApiClient,
  credentialStore: CredentialStore
): Promise<string> {
  const { device_id } = args as { device_id?: string };

  if (!device_id) {
    throw new Error("device_id is required");
  }

  try {
    await apiClient.removeDevice(device_id);

    // Update local cache
    await credentialStore.removeDevice(device_id);

    return `Device removed. It will no longer receive notifications.`;
  } catch (error: unknown) {
    const err = error as { statusCode?: number };
    if (err.statusCode === 404) {
      return `Device not found. Use "list devices" to see your paired devices.`;
    }
    throw error;
  }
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

function capitalizeFirst(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}
