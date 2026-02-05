import { describe, test, expect, beforeEach, afterEach } from '@jest/globals';
import fs from 'fs';
import path from 'path';
import os from 'os';
import {
  readConfig,
  backupConfig,
  validateConfig,
  rollbackConfig,
  updateConfig,
  serverExists,
  isConfigWritable,
} from '../../src/cli/config-manager';

describe('Config Manager', () => {
  let testDir: string;
  let testConfigPath: string;

  beforeEach(() => {
    // Create a temporary test directory
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-notify-test-'));
    testConfigPath = path.join(testDir, 'config.json');
  });

  afterEach(() => {
    // Clean up test directory
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });

  describe('readConfig', () => {
    test('should return null for non-existent file', () => {
      const result = readConfig(testConfigPath);
      expect(result).toBeNull();
    });

    test('should read valid JSON config', () => {
      const testConfig = { mcpServers: { test: { command: 'echo' } } };
      fs.writeFileSync(testConfigPath, JSON.stringify(testConfig));

      const result = readConfig(testConfigPath);
      expect(result).toEqual(testConfig);
    });

    test('should throw error for invalid JSON', () => {
      fs.writeFileSync(testConfigPath, 'invalid json');

      expect(() => readConfig(testConfigPath)).toThrow();
    });
  });

  describe('backupConfig', () => {
    test('should create backup file', () => {
      const testConfig = { mcpServers: {} };
      fs.writeFileSync(testConfigPath, JSON.stringify(testConfig));

      const backupPath = backupConfig(testConfigPath);

      expect(fs.existsSync(backupPath)).toBe(true);
      expect(backupPath).toContain('.backup.');
    });

    test('should throw error if file does not exist', () => {
      expect(() => backupConfig(testConfigPath)).toThrow();
    });
  });

  describe('validateConfig', () => {
    test('should return true for valid JSON', () => {
      const testConfig = { mcpServers: {} };
      fs.writeFileSync(testConfigPath, JSON.stringify(testConfig));

      expect(validateConfig(testConfigPath)).toBe(true);
    });

    test('should return false for invalid JSON', () => {
      fs.writeFileSync(testConfigPath, 'invalid json');

      expect(validateConfig(testConfigPath)).toBe(false);
    });
  });

  describe('rollbackConfig', () => {
    test('should restore config from backup', () => {
      const originalConfig = { mcpServers: { original: true } };
      const modifiedConfig = { mcpServers: { modified: true } };

      fs.writeFileSync(testConfigPath, JSON.stringify(originalConfig));
      const backupPath = backupConfig(testConfigPath);

      fs.writeFileSync(testConfigPath, JSON.stringify(modifiedConfig));

      rollbackConfig(testConfigPath, backupPath);

      const restoredConfig = readConfig(testConfigPath);
      expect(restoredConfig).toEqual(originalConfig);
    });
  });

  describe('updateConfig', () => {
    test('should create new config file with MCP server', () => {
      const serverConfig = { command: 'npx', args: ['-y', 'mcp-notification'] };

      const result = updateConfig(testConfigPath, 'notify', serverConfig);

      expect(result.success).toBe(true);
      expect(fs.existsSync(testConfigPath)).toBe(true);

      const config = readConfig(testConfigPath);
      expect(config?.mcpServers?.notify).toEqual(serverConfig);
    });

    test('should update existing config file', () => {
      const existingConfig = {
        mcpServers: { existing: { command: 'echo' } },
        otherSetting: 'value',
      };
      fs.writeFileSync(testConfigPath, JSON.stringify(existingConfig));

      const serverConfig = { command: 'npx', args: ['-y', 'mcp-notification'] };
      const result = updateConfig(testConfigPath, 'notify', serverConfig);

      expect(result.success).toBe(true);
      expect(result.backupPath).toBeDefined();

      const config = readConfig(testConfigPath);
      expect(config?.mcpServers?.notify).toEqual(serverConfig);
      expect(config?.mcpServers?.existing).toEqual({ command: 'echo' });
      expect(config?.otherSetting).toBe('value');
    });

    test('should create parent directory if needed', () => {
      const nestedPath = path.join(testDir, 'nested', 'dir', 'config.json');
      const serverConfig = { command: 'npx', args: ['-y', 'mcp-notification'] };

      const result = updateConfig(nestedPath, 'notify', serverConfig);

      expect(result.success).toBe(true);
      expect(fs.existsSync(nestedPath)).toBe(true);
    });
  });

  describe('serverExists', () => {
    test('should return false for non-existent file', () => {
      expect(serverExists(testConfigPath, 'notify')).toBe(false);
    });

    test('should return false if server not in config', () => {
      const config = { mcpServers: { other: { command: 'echo' } } };
      fs.writeFileSync(testConfigPath, JSON.stringify(config));

      expect(serverExists(testConfigPath, 'notify')).toBe(false);
    });

    test('should return true if server exists in config', () => {
      const config = {
        mcpServers: { notify: { command: 'npx', args: ['-y', 'mcp-notification'] } },
      };
      fs.writeFileSync(testConfigPath, JSON.stringify(config));

      expect(serverExists(testConfigPath, 'notify')).toBe(true);
    });
  });

  describe('isConfigWritable', () => {
    test('should return true for writable directory', () => {
      expect(isConfigWritable(testConfigPath)).toBe(true);
    });

    test('should return true for existing writable file', () => {
      fs.writeFileSync(testConfigPath, '{}');
      expect(isConfigWritable(testConfigPath)).toBe(true);
    });
  });
});
