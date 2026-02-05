// src/tools/pairing.tools.ts
// Pairing-related MCP tools

import { CredentialStore } from "../services/credentials.js";
import { ApiClient } from "../services/api-client.js";
import {
  formatPairingDisplay,
  formatPairingSuccess,
  formatAlreadyPaired,
} from "../services/qr-generator.js";
import { ToolDefinition } from "./index.js";

const apiClient = new ApiClient();

/**
 * Get pairing tool definitions
 */
export function getPairingToolDefinitions(): ToolDefinition[] {
  return [
    {
      name: "pair_device",
      description:
        "Pair your phone to receive notifications. Displays a QR code to scan with the MCP Notify mobile app. This is the first step for new users.",
      inputSchema: {
        type: "object",
        properties: {
          device_name: {
            type: "string",
            description: "Optional friendly name for this pairing session",
          },
        },
      },
    },
    {
      name: "check_pairing_status",
      description:
        "Check if the QR code has been scanned and pairing is complete. Use this after displaying a QR code.",
      inputSchema: {
        type: "object",
        properties: {},
      },
    },
    {
      name: "get_setup_status",
      description:
        "Check if MCP Notify is set up and ready to send notifications. Returns pairing status and device count.",
      inputSchema: {
        type: "object",
        properties: {},
      },
    },
  ];
}

/**
 * Handle pairing tool calls
 */
export async function handlePairingTool(
  toolName: string,
  args: Record<string, unknown>,
  credentialStore: CredentialStore
): Promise<string> {
  switch (toolName) {
    case "pair_device":
      return handlePairDevice(args, credentialStore);
    case "check_pairing_status":
      return handleCheckPairingStatus(credentialStore);
    case "get_setup_status":
      return handleGetSetupStatus(credentialStore);
    default:
      throw new Error(`Unknown pairing tool: ${toolName}`);
  }
}

/**
 * pair_device tool implementation
 */
async function handlePairDevice(
  args: Record<string, unknown>,
  credentialStore: CredentialStore
): Promise<string> {
  // Check if already paired
  const isPaired = await credentialStore.isPaired();
  if (isPaired) {
    const creds = await credentialStore.load();
    if (creds && creds.devices.length > 0) {
      // Show existing devices and offer to add another
      return formatAlreadyPaired(creds.devices);
    }
  }

  try {
    // Initiate pairing with backend
    const pairingData = await apiClient.initiatePairing(args.device_name as string | undefined);

    // Save pairing state for status checking
    await credentialStore.savePairingState({
      pairing_token: pairingData.pairing_token,
      manual_code: pairingData.manual_code,
      expires_at: pairingData.expires_at,
    });

    // Generate and return QR display
    const display = await formatPairingDisplay(
      pairingData.qr_url,
      pairingData.manual_code,
      new Date(pairingData.expires_at)
    );

    return display;
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to initiate pairing: ${errorMessage}`);
  }
}

/**
 * check_pairing_status tool implementation
 */
async function handleCheckPairingStatus(
  credentialStore: CredentialStore
): Promise<string> {
  // Load pairing state
  const pairingState = await credentialStore.loadPairingState();

  if (!pairingState) {
    return `No active pairing session. Say "pair my phone" to start.`;
  }

  try {
    // Check status with backend
    const status = await apiClient.getPairingStatus(
      pairingState.pairing_token
    );

    if (status.status === "completed") {
      // Pairing completed! Save the credentials if we got the API key
      if (status.api_key) {
        // Save credentials to ~/.mcp-notify/credentials.json
        await credentialStore.save({
          api_key: status.api_key,
          user_id: status.user_id || "",
          created_at: new Date().toISOString(),
          devices: [
            {
              id: status.device_id || "",
              name: status.device_name || "Unknown Device",
              platform: "ios",
              paired_at: new Date().toISOString(),
            },
          ],
        });

        // Set API key for future requests
        apiClient.setApiKey(status.api_key);
      }

      // Clear pairing state
      await credentialStore.clearPairingState();

      return formatPairingSuccess(status.device_name || "Unknown Device");
    }

    if (status.status === "expired") {
      await credentialStore.clearPairingState();
      return `Pairing session expired. Say "pair my phone" to try again.`;
    }

    // Still pending
    const timeRemaining = status.time_remaining || 0;
    const minutes = Math.floor(timeRemaining / 60);
    const seconds = timeRemaining % 60;

    return `Still waiting for scan... (${minutes}:${seconds.toString().padStart(2, "0")} remaining)\n\nManual code: ${pairingState.manual_code}`;
  } catch (error: unknown) {
    const err = error as { statusCode?: number };
    if (err.statusCode === 404) {
      await credentialStore.clearPairingState();
      return `Pairing session not found. Say "pair my phone" to start a new session.`;
    }
    throw error;
  }
}

/**
 * get_setup_status tool implementation
 */
async function handleGetSetupStatus(
  credentialStore: CredentialStore
): Promise<string> {
  const isPaired = await credentialStore.isPaired();

  if (!isPaired) {
    return `
MCP Notify is not set up yet.

To get started, say "pair my phone" and scan the QR code with the MCP Notify app.

Download the app from the App Store.
`.trim();
  }

  const creds = await credentialStore.load();

  // Try to get actual device count from server (not local cache)
  const apiKey = creds?.api_key;
  if (apiKey) {
    apiClient.setApiKey(apiKey);
    try {
      const quota = await apiClient.getQuota();

      // Use server's device count, not local cache
      const serverDeviceCount = quota.devices.registered;

      // If no devices registered on server, user has unpaired - clear local credentials
      if (serverDeviceCount === 0) {
        await credentialStore.clear();
        return `
No devices paired. The device was unpaired.

Say "pair my phone" to pair a new device.
`.trim();
      }

      // Sync local cache with server device count if mismatched
      if (creds && creds.devices.length !== serverDeviceCount) {
        // Local cache is stale - we could refresh it here if needed
        // For now, just use server count for display
      }

      return `
MCP Notify is set up and ready!

Devices: ${serverDeviceCount} paired
Plan: ${quota.plan}
Quota: ${quota.notifications.used}/${quota.notifications.limit} notifications this month

You can send notifications by saying things like:
  - "Notify me when you're done"
  - "Send a notification that the build completed"
`.trim();
    } catch (error: unknown) {
      const err = error as { statusCode?: number };
      // API key revoked or invalid - clear credentials
      if (err.statusCode === 401) {
        await credentialStore.clear();
        return `
Not paired. The API key was revoked.

Say "pair my phone" to pair again.
`.trim();
      }
      // Other errors - fall through to local cache
    }
  }

  // Fallback to local cache only if API call failed for non-auth reasons
  const localDeviceCount = creds?.devices.length || 0;
  return `
MCP Notify is set up with ${localDeviceCount} device(s).

You can send notifications by asking me to notify you.
`.trim();
}
