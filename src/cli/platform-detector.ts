import os from 'os';
import path from 'path';
import fs from 'fs';
import { execSync } from 'child_process';

export interface ClientConfig {
  name: string;
  detected: boolean;
  configPath?: string;
  usesCliCommand?: boolean;
}

export interface PlatformInfo {
  os: 'darwin' | 'win32' | 'linux' | 'unknown';
  homeDir: string;
  clients: {
    claudeDesktop: ClientConfig;
    claudeCode: ClientConfig;
    cursor: ClientConfig;
    windsurf: ClientConfig;
  };
}

/**
 * Get the appropriate config path for Claude Desktop based on OS
 */
function getClaudeDesktopConfigPath(): string {
  const platform = os.platform();
  const homeDir = os.homedir();

  switch (platform) {
    case 'darwin':
      return path.join(homeDir, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json');
    case 'win32':
      return path.join(process.env.APPDATA || path.join(homeDir, 'AppData', 'Roaming'), 'Claude', 'claude_desktop_config.json');
    case 'linux':
      return path.join(homeDir, '.config', 'Claude', 'claude_desktop_config.json');
    default:
      return path.join(homeDir, '.config', 'Claude', 'claude_desktop_config.json');
  }
}

/**
 * Get the appropriate config path for Cursor based on OS
 */
function getCursorConfigPath(): string {
  const platform = os.platform();
  const homeDir = os.homedir();

  switch (platform) {
    case 'darwin':
      return path.join(homeDir, 'Library', 'Application Support', 'Cursor', 'User', 'globalStorage', 'mcp.json');
    case 'win32':
      return path.join(process.env.APPDATA || path.join(homeDir, 'AppData', 'Roaming'), 'Cursor', 'User', 'globalStorage', 'mcp.json');
    case 'linux':
      return path.join(homeDir, '.config', 'Cursor', 'User', 'globalStorage', 'mcp.json');
    default:
      return path.join(homeDir, '.config', 'Cursor', 'User', 'globalStorage', 'mcp.json');
  }
}

/**
 * Get the appropriate config path for Windsurf
 */
function getWindsurfConfigPath(): string {
  const homeDir = os.homedir();
  return path.join(homeDir, '.codeium', 'windsurf', 'mcp_config.json');
}

/**
 * Check if Claude Code CLI is installed
 */
function isClaudeCodeInstalled(): boolean {
  try {
    execSync('claude --version', { stdio: 'pipe' });
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Check if a file exists and is readable
 */
function fileExists(filePath: string): boolean {
  try {
    fs.accessSync(filePath, fs.constants.R_OK);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Check if a directory exists
 */
function directoryExists(dirPath: string): boolean {
  try {
    const stats = fs.statSync(dirPath);
    return stats.isDirectory();
  } catch (error) {
    return false;
  }
}

/**
 * Detect all installed AI clients and their configuration
 */
export function detectPlatform(): PlatformInfo {
  const platform = os.platform();
  const homeDir = os.homedir();

  // Claude Desktop detection
  const claudeDesktopPath = getClaudeDesktopConfigPath();
  const claudeDesktopDetected = fileExists(claudeDesktopPath) ||
    directoryExists(path.dirname(claudeDesktopPath));

  // Claude Code detection
  const claudeCodeInstalled = isClaudeCodeInstalled();

  // Cursor detection
  const cursorPath = getCursorConfigPath();
  const cursorDetected = fileExists(cursorPath) ||
    directoryExists(path.dirname(path.dirname(cursorPath)));

  // Windsurf detection
  const windsurfPath = getWindsurfConfigPath();
  const windsurfDetected = fileExists(windsurfPath) ||
    directoryExists(path.dirname(windsurfPath));

  return {
    os: platform === 'darwin' || platform === 'win32' || platform === 'linux'
      ? platform
      : 'unknown',
    homeDir,
    clients: {
      claudeDesktop: {
        name: 'Claude Desktop',
        detected: claudeDesktopDetected,
        configPath: claudeDesktopPath,
        usesCliCommand: false,
      },
      claudeCode: {
        name: 'Claude Code CLI',
        detected: claudeCodeInstalled,
        configPath: path.join(homeDir, '.claude.json'),
        usesCliCommand: true,
      },
      cursor: {
        name: 'Cursor',
        detected: cursorDetected,
        configPath: cursorPath,
        usesCliCommand: false,
      },
      windsurf: {
        name: 'Windsurf',
        detected: windsurfDetected,
        configPath: windsurfPath,
        usesCliCommand: false,
      },
    },
  };
}

/**
 * Get platform-specific details for user display
 */
export function getPlatformDetails(): string {
  const platform = os.platform();
  const platformNames: Record<string, string> = {
    darwin: 'macOS',
    win32: 'Windows',
    linux: 'Linux',
  };

  return platformNames[platform] || 'Unknown OS';
}
