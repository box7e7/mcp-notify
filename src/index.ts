#!/usr/bin/env node

// src/index.ts
// MCP Notify Server - Entry Point

// Check if running setup command or interactively from terminal
const args = process.argv.slice(2);
const isInteractive = process.stdin.isTTY && process.stdout.isTTY;

if (args[0] === 'setup' || (args.length === 0 && isInteractive)) {
  // Run setup wizard when:
  // 1. Explicitly called with 'setup' argument
  // 2. Run interactively from terminal with no arguments (e.g., npx mcp-notification)
  import('./cli/setup.js').catch((error) => {
    console.error('Failed to load setup wizard:', error);
    process.exit(1);
  });
} else if (args[0] === 'server' || !isInteractive) {
  // Run MCP server when:
  // 1. Explicitly called with 'server' argument
  // 2. Not running interactively (invoked by MCP client)
  runMcpServer();
} else {
  // Show help for unknown commands
  console.log(`
MCP Notification - Push notifications for AI developers

Usage:
  npx mcp-notification          Run setup wizard (interactive)
  npx mcp-notification setup    Run setup wizard
  npx mcp-notification server   Run MCP server directly

For more info: https://github.com/box7e7/mcp-notify
  `);
}

async function runMcpServer() {
  const { Server } = await import("@modelcontextprotocol/sdk/server/index.js");
  const { StdioServerTransport } = await import("@modelcontextprotocol/sdk/server/stdio.js");
  const {
    CallToolRequestSchema,
    ListToolsRequestSchema,
  } = await import("@modelcontextprotocol/sdk/types.js");

  const { getAllToolDefinitions, handleToolCall } = await import("./tools/index.js");
  const { CredentialStore } = await import("./services/credentials.js");

  // Initialize credential store
  const credentialStore = new CredentialStore();

  // Create MCP server
  const server = new Server(
    {
      name: "mcp-notify",
      version: "0.1.0",
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  // Handle tools/list request
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: getAllToolDefinitions(),
    };
  });

  // Handle tools/call request
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      const result = await handleToolCall(name, args || {}, credentialStore);

      return {
        content: [
          {
            type: "text",
            text: result,
          },
        ],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return {
        content: [
          {
            type: "text",
            text: `Error: ${errorMessage}`,
          },
        ],
        isError: true,
      };
    }
  });

  // Start the server
  const transport = new StdioServerTransport();
  await server.connect(transport);

  // Log to stderr (stdout is used for MCP communication)
  console.error("[MCP Notify] Server started");
}
