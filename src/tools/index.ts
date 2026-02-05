// src/tools/index.ts
// Tool registration and routing

import { CredentialStore } from "../services/credentials.js";
import { handlePairingTool, getPairingToolDefinitions } from "./pairing.tools.js";
import {
  handleNotificationTool,
  getNotificationToolDefinitions,
} from "./notification.tools.js";
import {
  handleAccountTool,
  getAccountToolDefinitions,
} from "./account.tools.js";

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
}

/**
 * Get all tool definitions for tools/list response
 */
export function getAllToolDefinitions(): ToolDefinition[] {
  return [
    ...getPairingToolDefinitions(),
    ...getNotificationToolDefinitions(),
    ...getAccountToolDefinitions(),
  ];
}

/**
 * Route tool calls to appropriate handlers
 */
export async function handleToolCall(
  toolName: string,
  args: Record<string, unknown>,
  credentialStore: CredentialStore
): Promise<string> {
  // Pairing tools
  if (
    [
      "pair_device",
      "check_pairing_status",
      "get_setup_status",
    ].includes(toolName)
  ) {
    return handlePairingTool(toolName, args, credentialStore);
  }

  // Notification tools
  if (
    [
      "send_notification",
      "get_history",
    ].includes(toolName)
  ) {
    return handleNotificationTool(toolName, args, credentialStore);
  }

  // Account tools
  if (
    [
      "get_quota",
      "list_devices",
      "remove_device",
    ].includes(toolName)
  ) {
    return handleAccountTool(toolName, args, credentialStore);
  }

  throw new Error(`Unknown tool: ${toolName}`);
}
