import { describe, test, expect } from '@jest/globals';
import { detectPlatform, getPlatformDetails } from '../../src/cli/platform-detector';

describe('Platform Detector', () => {
  describe('detectPlatform', () => {
    test('should detect platform information', () => {
      const platform = detectPlatform();

      expect(platform).toHaveProperty('os');
      expect(platform).toHaveProperty('homeDir');
      expect(platform).toHaveProperty('clients');
      expect(['darwin', 'win32', 'linux', 'unknown']).toContain(platform.os);
    });

    test('should detect all client configurations', () => {
      const platform = detectPlatform();

      expect(platform.clients).toHaveProperty('claudeDesktop');
      expect(platform.clients).toHaveProperty('claudeCode');
      expect(platform.clients).toHaveProperty('cursor');
      expect(platform.clients).toHaveProperty('windsurf');

      // Each client should have required properties
      Object.values(platform.clients).forEach((client) => {
        expect(client).toHaveProperty('name');
        expect(client).toHaveProperty('detected');
        expect(typeof client.detected).toBe('boolean');
      });
    });

    test('should set correct config paths', () => {
      const platform = detectPlatform();

      // All clients except claudeCode should have a configPath
      expect(platform.clients.claudeDesktop.configPath).toBeDefined();
      expect(platform.clients.cursor.configPath).toBeDefined();
      expect(platform.clients.windsurf.configPath).toBeDefined();

      // Claude Code should use CLI commands
      expect(platform.clients.claudeCode.usesCliCommand).toBe(true);
    });
  });

  describe('getPlatformDetails', () => {
    test('should return platform name', () => {
      const details = getPlatformDetails();

      expect(typeof details).toBe('string');
      expect(details.length).toBeGreaterThan(0);
      expect(['macOS', 'Windows', 'Linux', 'Unknown OS']).toContain(details);
    });
  });
});
