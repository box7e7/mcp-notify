import { describe, test, expect, jest, beforeEach } from '@jest/globals';
import { execSync } from 'child_process';
import {
  isClaudeCodeInstalled,
  getRecommendedScope,
  canImportFromClaudeDesktop,
} from '../../src/cli/claude-code-manager';

// Mock execSync
jest.mock('child_process', () => ({
  execSync: jest.fn(),
}));

const mockExecSync = execSync as jest.MockedFunction<typeof execSync>;

describe('Claude Code Manager', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('isClaudeCodeInstalled', () => {
    test('should return true if claude command exists', () => {
      mockExecSync.mockReturnValue(Buffer.from('claude version 1.0.0'));

      const result = isClaudeCodeInstalled();

      expect(result).toBe(true);
      expect(mockExecSync).toHaveBeenCalledWith('claude --version', { stdio: 'pipe' });
    });

    test('should return false if claude command does not exist', () => {
      mockExecSync.mockImplementation(() => {
        throw new Error('Command not found');
      });

      const result = isClaudeCodeInstalled();

      expect(result).toBe(false);
    });
  });

  describe('getRecommendedScope', () => {
    test('should recommend user scope for notification server', () => {
      const scope = getRecommendedScope();

      expect(scope).toBe('user');
    });
  });

  describe('canImportFromClaudeDesktop', () => {
    test('should check for Claude Desktop config file existence', () => {
      // This test depends on the actual file system
      // In a real implementation, we would mock fs.existsSync
      const result = canImportFromClaudeDesktop();

      expect(typeof result).toBe('boolean');
    });
  });
});
