import { execSync, ExecException } from 'child_process';
import os from 'os';

export interface CommandResult {
  success: boolean;
  output?: string;
  error?: string;
}

/**
 * Check if Claude Code CLI is installed and available
 */
export function isClaudeCodeInstalled(): boolean {
  try {
    execSync('claude --version', { stdio: 'pipe' });
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Execute a claude CLI command
 */
function executeClaudeCommand(args: string[]): CommandResult {
  try {
    const isWindows = os.platform() === 'win32';

    // On Windows, we need to use cmd /c wrapper for npx commands
    let command: string;
    if (isWindows) {
      command = `claude ${args.join(' ')}`;
    } else {
      command = `claude ${args.join(' ')}`;
    }

    const output = execSync(command, {
      encoding: 'utf-8',
      stdio: 'pipe',
    });

    return { success: true, output };
  } catch (error) {
    const execError = error as ExecException;
    return {
      success: false,
      error: execError.message || 'Unknown error executing claude command',
      output: execError.stdout?.toString(),
    };
  }
}

/**
 * Add MCP server to Claude Code using the CLI command
 */
export function addMcpServer(scope: 'user' | 'project' = 'user'): CommandResult {
  const isWindows = os.platform() === 'win32';

  // Build the command arguments
  const args = [
    'mcp',
    'add',
    '--transport', 'stdio',
    '--scope', scope,
    'notify',
    '--'
  ];

  // On Windows native (not WSL), we need cmd /c wrapper for npx
  if (isWindows) {
    args.push('cmd', '/c', 'npx', '-y', 'mcp-notification');
  } else {
    args.push('npx', '-y', 'mcp-notification');
  }

  return executeClaudeCommand(args);
}

/**
 * Import MCP servers from Claude Desktop configuration
 */
export function importFromClaudeDesktop(): CommandResult {
  return executeClaudeCommand(['mcp', 'add-from-claude-desktop']);
}

/**
 * List all configured MCP servers
 */
export function listMcpServers(): CommandResult {
  return executeClaudeCommand(['mcp', 'list']);
}

/**
 * Get details of a specific MCP server
 */
export function getMcpServerDetails(serverName: string): CommandResult {
  return executeClaudeCommand(['mcp', 'get', serverName]);
}

/**
 * Check if a specific MCP server is already configured
 */
export function isMcpServerConfigured(serverName: string): boolean {
  const result = getMcpServerDetails(serverName);
  return result.success;
}

/**
 * Verify that the MCP server was added successfully
 */
export function verifyMcpServer(serverName: string): CommandResult {
  // First, list all servers
  const listResult = listMcpServers();

  if (!listResult.success) {
    return {
      success: false,
      error: 'Failed to list MCP servers',
    };
  }

  // Check if our server is in the list
  const output = listResult.output || '';
  const serverConfigured = output.includes(serverName);

  if (serverConfigured) {
    return {
      success: true,
      output: `Server "${serverName}" verified in Claude Code`,
    };
  } else {
    return {
      success: false,
      error: `Server "${serverName}" not found in Claude Code configuration`,
    };
  }
}

/**
 * Get the recommended scope for MCP server installation
 */
export function getRecommendedScope(): 'user' | 'project' {
  // For notification server, user scope is more appropriate
  // as it's a utility that should be available across all projects
  return 'user';
}

/**
 * Check if Claude Desktop config exists (for import option)
 */
export function canImportFromClaudeDesktop(): boolean {
  const homeDir = os.homedir();
  const platform = os.platform();

  let claudeDesktopConfigPath: string;

  switch (platform) {
    case 'darwin':
      claudeDesktopConfigPath = `${homeDir}/Library/Application Support/Claude/claude_desktop_config.json`;
      break;
    case 'win32':
      claudeDesktopConfigPath = `${process.env.APPDATA || homeDir + '/AppData/Roaming'}/Claude/claude_desktop_config.json`;
      break;
    case 'linux':
      claudeDesktopConfigPath = `${homeDir}/.config/Claude/claude_desktop_config.json`;
      break;
    default:
      return false;
  }

  try {
    const fs = require('fs');
    return fs.existsSync(claudeDesktopConfigPath);
  } catch (error) {
    return false;
  }
}
