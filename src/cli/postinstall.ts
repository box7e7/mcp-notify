#!/usr/bin/env node

/**
 * Post-install message
 *
 * This script runs after npm install and displays helpful next steps.
 * It should NOT modify any files (npm best practice).
 */

console.log('\n✓ MCP Notification installed successfully!\n');
console.log('Next steps:');
console.log('  Run: mcp-notification setup\n');
console.log('This will automatically configure your AI clients (Claude Desktop, Claude Code, Cursor, Windsurf).\n');
