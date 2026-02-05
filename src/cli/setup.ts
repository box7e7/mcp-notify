#!/usr/bin/env node

import { checkbox, confirm, select } from '@inquirer/prompts';
import chalk from 'chalk';
import { detectPlatform, getPlatformDetails } from './platform-detector.js';
import { updateConfig, serverExists } from './config-manager.js';
import {
  isClaudeCodeInstalled,
  addMcpServer,
  importFromClaudeDesktop,
  verifyMcpServer,
  canImportFromClaudeDesktop,
} from './claude-code-manager.js';

interface SetupResult {
  configured: string[];
  skipped: string[];
  failed: Array<{ client: string; error: string }>;
}

const MCP_SERVER_CONFIG = {
  command: 'npx',
  args: ['-y', 'mcp-notification'],
};

async function main() {
  console.clear();
  console.log(chalk.bold.cyan('\n🔔 MCP Notification Setup Wizard\n'));
  console.log(chalk.gray('This wizard will configure your AI clients to use MCP Notification.\n'));

  // Detect platform and clients
  console.log(chalk.blue('Detecting your system...'));
  const platform = detectPlatform();
  console.log(chalk.gray(`Platform: ${getPlatformDetails()}\n`));

  // Build list of available clients
  const availableClients: Array<{ name: string; value: string; description: string }> = [];

  if (platform.clients.claudeDesktop.detected) {
    availableClients.push({
      name: 'Claude Desktop',
      value: 'claudeDesktop',
      description: 'Desktop application',
    });
  }

  if (platform.clients.claudeCode.detected) {
    availableClients.push({
      name: 'Claude Code CLI',
      value: 'claudeCode',
      description: 'Command-line tool',
    });
  }

  if (platform.clients.cursor.detected) {
    availableClients.push({
      name: 'Cursor',
      value: 'cursor',
      description: 'AI code editor',
    });
  }

  if (platform.clients.windsurf.detected) {
    availableClients.push({
      name: 'Windsurf',
      value: 'windsurf',
      description: 'AI code editor by Codeium',
    });
  }

  if (availableClients.length === 0) {
    console.log(chalk.yellow('\n⚠️  No supported AI clients detected.\n'));
    console.log(chalk.gray('Supported clients:'));
    console.log(chalk.gray('  • Claude Desktop'));
    console.log(chalk.gray('  • Claude Code CLI'));
    console.log(chalk.gray('  • Cursor'));
    console.log(chalk.gray('  • Windsurf\n'));
    console.log(chalk.gray('Install a supported client and run this setup again.\n'));
    process.exit(0);
  }

  console.log(chalk.green(`Found ${availableClients.length} client(s):\n`));
  availableClients.forEach((client) => {
    console.log(chalk.gray(`  ✓ ${client.name} - ${client.description}`));
  });
  console.log();

  // Ask which clients to configure
  const selectedClients = await checkbox({
    message: 'Which clients would you like to configure?',
    choices: [
      ...availableClients,
      { name: chalk.gray('Skip - I\'ll configure manually'), value: 'skip' },
    ],
  });

  if (selectedClients.length === 0 || selectedClients.includes('skip')) {
    console.log(chalk.yellow('\n⚠️  Setup cancelled. No clients configured.\n'));
    console.log(chalk.gray('To configure manually, see: https://github.com/box7e7/mcp-notify#readme\n'));
    process.exit(0);
  }

  // Configuration results
  const results: SetupResult = {
    configured: [],
    skipped: [],
    failed: [],
  };

  // Configure each selected client
  for (const clientKey of selectedClients) {
    console.log(chalk.bold.blue(`\n━━━ Configuring ${availableClients.find(c => c.value === clientKey)?.name} ━━━\n`));

    if (clientKey === 'claudeDesktop') {
      await configureClaudeDesktop(platform, results);
    } else if (clientKey === 'claudeCode') {
      await configureClaudeCode(platform, results);
    } else if (clientKey === 'cursor') {
      await configureCursor(platform, results);
    } else if (clientKey === 'windsurf') {
      await configureWindsurf(platform, results);
    }
  }

  // Display final results
  console.log(chalk.bold.cyan('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(chalk.bold.cyan('Setup Complete!'));
  console.log(chalk.bold.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n'));

  if (results.configured.length > 0) {
    console.log(chalk.green('✓ Successfully configured:\n'));
    results.configured.forEach((client) => {
      console.log(chalk.green(`  • ${client}`));
    });
    console.log();
  }

  if (results.failed.length > 0) {
    console.log(chalk.red('✗ Failed to configure:\n'));
    results.failed.forEach(({ client, error }) => {
      console.log(chalk.red(`  • ${client}: ${error}`));
    });
    console.log();
  }

  if (results.configured.length > 0) {
    console.log(chalk.bold('Next Steps:\n'));
    results.configured.forEach((client) => {
      if (client === 'Claude Desktop') {
        console.log(chalk.gray(`  • Restart Claude Desktop`));
      } else if (client === 'Claude Code CLI') {
        console.log(chalk.gray(`  • Start a new session with 'claude'`));
      } else if (client === 'Cursor') {
        console.log(chalk.gray(`  • Restart Cursor`));
      } else if (client === 'Windsurf') {
        console.log(chalk.gray(`  • Restart Windsurf`));
      }
    });
    console.log();
    console.log(chalk.gray('  Then say: "pair my phone" to get started!\n'));
  }

  console.log(chalk.gray('For help and documentation:'));
  console.log(chalk.gray('  https://github.com/box7e7/mcp-notify#readme\n'));
}

async function configureClaudeDesktop(platform: ReturnType<typeof detectPlatform>, results: SetupResult) {
  const configPath = platform.clients.claudeDesktop.configPath!;

  // Check if server already exists
  if (serverExists(configPath, 'notify')) {
    const overwrite = await confirm({
      message: 'MCP Notification is already configured. Overwrite?',
      default: false,
    });

    if (!overwrite) {
      console.log(chalk.yellow('  ⊘ Skipped (already configured)\n'));
      results.skipped.push('Claude Desktop');
      return;
    }
  }

  // Update config
  const result = updateConfig(configPath, 'notify', MCP_SERVER_CONFIG);

  if (result.success) {
    console.log(chalk.green('  ✓ Configuration updated successfully!'));
    if (result.backupPath) {
      console.log(chalk.gray(`  Backup created: ${result.backupPath}`));
    }
    results.configured.push('Claude Desktop');
  } else {
    console.log(chalk.red(`  ✗ Failed: ${result.error}`));
    results.failed.push({ client: 'Claude Desktop', error: result.error || 'Unknown error' });
  }
}

async function configureClaudeCode(platform: ReturnType<typeof detectPlatform>, results: SetupResult) {
  if (!isClaudeCodeInstalled()) {
    console.log(chalk.red('  ✗ Claude Code CLI not found in PATH\n'));
    results.failed.push({ client: 'Claude Code CLI', error: 'CLI not found' });
    return;
  }

  // Check if we can import from Claude Desktop
  const canImport = canImportFromClaudeDesktop();

  let method: 'add' | 'import' = 'add';

  if (canImport) {
    method = await select({
      message: 'How would you like to configure Claude Code?',
      choices: [
        { name: 'Use \'claude mcp add\' command (recommended)', value: 'add' },
        { name: 'Import from Claude Desktop', value: 'import' },
      ],
    });
  }

  if (method === 'import') {
    console.log(chalk.gray('\n  Executing: claude mcp add-from-claude-desktop\n'));
    const result = importFromClaudeDesktop();

    if (result.success) {
      console.log(chalk.green('  ✓ Imported from Claude Desktop successfully!'));
      results.configured.push('Claude Code CLI');
    } else {
      console.log(chalk.red(`  ✗ Import failed: ${result.error}`));
      results.failed.push({ client: 'Claude Code CLI', error: result.error || 'Import failed' });
    }
  } else {
    console.log(chalk.gray('\n  Executing: claude mcp add --transport stdio --scope user notify -- npx -y mcp-notification\n'));
    const result = addMcpServer('user');

    if (result.success) {
      console.log(chalk.green('  ✓ MCP server added successfully!'));

      // Verify the server was added
      console.log(chalk.gray('  Verifying configuration...'));
      const verifyResult = verifyMcpServer('notify');

      if (verifyResult.success) {
        console.log(chalk.green('  ✓ Server "notify" confirmed in Claude Code'));
        results.configured.push('Claude Code CLI');
      } else {
        console.log(chalk.yellow(`  ⚠ Could not verify server: ${verifyResult.error}`));
        results.configured.push('Claude Code CLI');
      }
    } else {
      console.log(chalk.red(`  ✗ Failed to add MCP server: ${result.error}`));
      results.failed.push({ client: 'Claude Code CLI', error: result.error || 'Unknown error' });
    }
  }
}

async function configureCursor(platform: ReturnType<typeof detectPlatform>, results: SetupResult) {
  const configPath = platform.clients.cursor.configPath!;

  // Check if server already exists
  if (serverExists(configPath, 'notify')) {
    const overwrite = await confirm({
      message: 'MCP Notification is already configured. Overwrite?',
      default: false,
    });

    if (!overwrite) {
      console.log(chalk.yellow('  ⊘ Skipped (already configured)\n'));
      results.skipped.push('Cursor');
      return;
    }
  }

  // Update config
  const result = updateConfig(configPath, 'notify', MCP_SERVER_CONFIG);

  if (result.success) {
    console.log(chalk.green('  ✓ Configuration updated successfully!'));
    if (result.backupPath) {
      console.log(chalk.gray(`  Backup created: ${result.backupPath}`));
    }
    results.configured.push('Cursor');
  } else {
    console.log(chalk.red(`  ✗ Failed: ${result.error}`));
    results.failed.push({ client: 'Cursor', error: result.error || 'Unknown error' });
  }
}

async function configureWindsurf(platform: ReturnType<typeof detectPlatform>, results: SetupResult) {
  const configPath = platform.clients.windsurf.configPath!;

  // Check if server already exists
  if (serverExists(configPath, 'notify')) {
    const overwrite = await confirm({
      message: 'MCP Notification is already configured. Overwrite?',
      default: false,
    });

    if (!overwrite) {
      console.log(chalk.yellow('  ⊘ Skipped (already configured)\n'));
      results.skipped.push('Windsurf');
      return;
    }
  }

  // Update config
  const result = updateConfig(configPath, 'notify', MCP_SERVER_CONFIG);

  if (result.success) {
    console.log(chalk.green('  ✓ Configuration updated successfully!'));
    if (result.backupPath) {
      console.log(chalk.gray(`  Backup created: ${result.backupPath}`));
    }
    console.log(chalk.gray('\n  💡 Tip: You can also add MCP servers via Windsurf\'s MCP Marketplace UI'));
    console.log(chalk.gray('     (Settings > Cascade > MCP Servers)\n'));
    results.configured.push('Windsurf');
  } else {
    console.log(chalk.red(`  ✗ Failed: ${result.error}`));
    results.failed.push({ client: 'Windsurf', error: result.error || 'Unknown error' });
  }
}

// Run the setup wizard
main().catch((error) => {
  console.error(chalk.red('\n✗ Setup failed:'), error);
  process.exit(1);
});
