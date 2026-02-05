// src/utils/errors.ts
// Error definitions and messages

export class MCPNotifyError extends Error {
  constructor(
    message: string,
    public code: string,
    public recoverable: boolean = true
  ) {
    super(message);
    this.name = "MCPNotifyError";
  }
}

export const ErrorMessages = {
  NOT_PAIRED: "No devices paired yet. Say 'pair my phone' to get started.",
  PAIRING_EXPIRED: "Pairing session expired. Say 'pair my phone' to try again.",
  QUOTA_EXCEEDED: "Monthly notification quota exceeded. Upgrade at https://mcpnotify.dev/upgrade",
  NO_DEVICES: "No active devices found. Make sure the MCP Notify app is installed.",
  NETWORK_ERROR: "Unable to reach MCP Notify servers. Check your internet connection.",
  INVALID_API_KEY: "API key is invalid. Try removing ~/.mcp-notify and pairing again.",
};
