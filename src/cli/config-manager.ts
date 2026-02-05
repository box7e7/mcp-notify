import fs from 'fs';
import path from 'path';

export interface McpServerConfig {
  command: string;
  args: string[];
}

export interface ConfigFile {
  mcpServers?: Record<string, McpServerConfig>;
  [key: string]: any;
}

/**
 * Read and parse a JSON config file
 */
export function readConfig(configPath: string): ConfigFile | null {
  try {
    if (!fs.existsSync(configPath)) {
      return null;
    }

    const content = fs.readFileSync(configPath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    throw new Error(`Failed to read config at ${configPath}: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Create a timestamped backup of a config file
 */
export function backupConfig(configPath: string): string {
  try {
    if (!fs.existsSync(configPath)) {
      throw new Error(`Config file does not exist: ${configPath}`);
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0] + '-' +
                      new Date().toTimeString().split(' ')[0].replace(/:/g, '');
    const backupPath = `${configPath}.backup.${timestamp}`;

    fs.copyFileSync(configPath, backupPath);
    return backupPath;
  } catch (error) {
    throw new Error(`Failed to create backup: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Validate that a file contains valid JSON
 */
export function validateConfig(configPath: string): boolean {
  try {
    const content = fs.readFileSync(configPath, 'utf-8');
    JSON.parse(content);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Rollback config from a backup file
 */
export function rollbackConfig(configPath: string, backupPath: string): void {
  try {
    if (!fs.existsSync(backupPath)) {
      throw new Error(`Backup file does not exist: ${backupPath}`);
    }

    fs.copyFileSync(backupPath, configPath);
  } catch (error) {
    throw new Error(`Failed to rollback config: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Update config file with MCP server configuration
 * Strategy: Read → Backup → Modify → Validate → Write (or Rollback)
 */
export function updateConfig(
  configPath: string,
  serverName: string,
  serverConfig: McpServerConfig
): { success: boolean; backupPath?: string; error?: string } {
  let backupPath: string | undefined;

  try {
    // Ensure parent directory exists
    const configDir = path.dirname(configPath);
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }

    // Read existing config or create new one
    let config: ConfigFile;
    const configExists = fs.existsSync(configPath);

    if (configExists) {
      // Backup existing config
      backupPath = backupConfig(configPath);

      // Read existing config
      const existingConfig = readConfig(configPath);
      if (!existingConfig) {
        throw new Error('Failed to read existing config');
      }
      config = existingConfig;
    } else {
      // Create new config
      config = {};
    }

    // Ensure mcpServers object exists
    if (!config.mcpServers) {
      config.mcpServers = {};
    }

    // Add or update the MCP server
    config.mcpServers[serverName] = serverConfig;

    // Write updated config
    const configContent = JSON.stringify(config, null, 2);
    fs.writeFileSync(configPath, configContent, 'utf-8');

    // Validate the written config
    if (!validateConfig(configPath)) {
      if (backupPath) {
        rollbackConfig(configPath, backupPath);
      }
      throw new Error('Config validation failed after write');
    }

    return { success: true, backupPath };
  } catch (error) {
    // Attempt rollback if we have a backup
    if (backupPath && fs.existsSync(configPath)) {
      try {
        rollbackConfig(configPath, backupPath);
      } catch (rollbackError) {
        // Rollback failed, but we still want to report the original error
      }
    }

    return {
      success: false,
      backupPath,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Check if a server already exists in the config
 */
export function serverExists(configPath: string, serverName: string): boolean {
  try {
    const config = readConfig(configPath);
    if (!config || !config.mcpServers) {
      return false;
    }
    return serverName in config.mcpServers;
  } catch (error) {
    return false;
  }
}

/**
 * Check if config file is writable
 */
export function isConfigWritable(configPath: string): boolean {
  try {
    const configDir = path.dirname(configPath);

    // If file exists, check if it's writable
    if (fs.existsSync(configPath)) {
      fs.accessSync(configPath, fs.constants.W_OK);
      return true;
    }

    // If file doesn't exist, check if directory is writable
    if (fs.existsSync(configDir)) {
      fs.accessSync(configDir, fs.constants.W_OK);
      return true;
    }

    // Directory doesn't exist, check if we can create it
    return true;
  } catch (error) {
    return false;
  }
}
