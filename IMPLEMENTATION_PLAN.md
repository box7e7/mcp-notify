# Implementation Plan: Easy Installation for MCP Notification

## Beginner's Guide: How This Works

### What is npm and Package Publishing?

**npm (Node Package Manager)** is like an app store for JavaScript code. Developers publish packages (reusable code) to npm, and other developers can install them globally on their computer or in their projects.

**Publishing to npm** means uploading your package so anyone can install it with a simple command like `npm install package-name`.

### How Users Will Install Your MCP Server

After you publish `mcp-notification` to npm, here's what users will do:

```bash
# Step 1: Install the package globally on their computer
npm install -g mcp-notification

# Step 2: Run the setup wizard (which we'll build)
mcp-notification setup

# Step 3: That's it! The wizard configures everything automatically
```

### What Happens Behind the Scenes

1. **Installation**: When users run `npm install -g mcp-notification`:
   - npm downloads your package from the npm registry
   - Installs it globally on their computer
   - Creates a command `mcp-notification` they can run from anywhere

2. **Setup Wizard**: When users run `mcp-notification setup`:
   - Your CLI tool detects which AI clients are installed (Claude Desktop, Claude Code, Cursor, Windsurf)
   - Finds their config files or uses appropriate CLI commands
   - Automatically adds your MCP server to each selected client
   - No manual JSON editing or complex commands required!

3. **MCP Server Connection**: When users restart Claude Desktop:
   - Claude Desktop reads the config file
   - Sees your `mcp-notification` server listed
   - Runs the command `npx mcp-notification` to start your server
   - Your server connects via stdio (standard input/output)
   - Claude can now use your notification tools!

### Publishing Your Package to npm (For You as Developer)

Here's the complete workflow for publishing your package:

#### First Time Setup

```bash
# 1. Make sure you're logged in to npm (you already did this!)
npm whoami  # Should show: box7e7

# 2. Navigate to your project
cd /Users/mehdi/mcp-notify-implementation-plan/mcp-notify

# 3. Make sure package.json is correct
# - name: "mcp-notification"
# - version: "2.0.0"
# - All fields are filled out

# 4. Build your TypeScript code
npm run build  # Creates dist/ folder with compiled JavaScript

# 5. Test locally before publishing (optional but recommended)
npm link  # Creates global symlink for testing
mcp-notification setup  # Test your setup wizard

# 6. Publish to npm
npm publish

# That's it! Your package is now live on npm
```

#### Updating Your Package Later

```bash
# 1. Make your code changes
# 2. Update version in package.json (e.g., 2.0.0 -> 2.1.0)
# 3. Build and publish
npm run build
npm publish
```

### How MCP Servers Work with Claude Desktop

**The Connection Flow:**

1. **User starts Claude Desktop**
2. **Claude reads config file** (`~/.claude/claude_desktop_config.json`)
3. **Config tells Claude about MCP servers:**
   ```json
   {
     "mcpServers": {
       "notify": {
         "command": "npx",
         "args": ["-y", "mcp-notification"]
       }
     }
   }
   ```
4. **Claude runs the command**: `npx -y mcp-notification`
   - `npx` downloads and runs your package (always uses latest version)
   - `-y` flag skips confirmation prompts
5. **Your server starts** and communicates with Claude via stdio (text input/output)
6. **Claude lists your tools** (pair_device, send_notification, etc.)
7. **User can now use your tools** by saying things like "pair my phone" or "send me a notification"

### What Makes This Easy for Users?

**Before (Manual Setup - Current State):**
```bash
# User has to manually find and edit config file
open ~/.claude/claude_desktop_config.json
# User copies/pastes JSON configuration
# User might make syntax errors
# User needs to know where config file is located
```

**After (Automated Setup - What We're Building):**
```bash
npm install -g mcp-notification
mcp-notification setup
# Done! Everything configured automatically
```

### The Three Installation Methods We're Supporting

After implementation, users will have three options:

#### Method 1: Automated (Easiest - Recommended)
```bash
npm install -g mcp-notification  # Install once
mcp-notification setup            # Auto-configure
```
**Best for**: Everyone, especially non-technical users

#### Method 2: Manual Configuration
```bash
# User manually edits ~/.claude/claude_desktop_config.json
# Adds the MCP server config by hand
```
**Best for**: Developers who want full control

#### Method 3: npx On-Demand (No Installation)
```bash
# User adds this to config:
{
  "mcpServers": {
    "notify": {
      "command": "npx",
      "args": ["-y", "mcp-notification"]
    }
  }
}
```
**Best for**: Users who don't want to install globally, always uses latest version

### Summary: Your Role vs User's Role

**You (Package Developer):**
1. Build the MCP server (already done!)
2. Add CLI setup wizard (what we're implementing)
3. Publish to npm: `npm publish`
4. Share package name: "mcp-notification"

**Users (Customers):**
1. Install: `npm install -g mcp-notification`
2. Setup: `mcp-notification setup`
3. Restart Claude Desktop
4. Start using: "pair my phone", "notify me when done"

---

## Overview

Transform the MCP Notify server into an easy-to-install package using the `mcp-notification` name with an interactive CLI setup wizard that automatically configures Claude Desktop, Claude Code (CLI), Cursor, and Windsurf for users.

## Supported AI Clients

The setup wizard will support automatic configuration for four AI clients:

1. **Claude Desktop** - Desktop application (JSON config file)
2. **Claude Code** - CLI tool (via `claude mcp add` command)
3. **Cursor** - AI code editor (JSON config file)
4. **Windsurf** - AI code editor by Codeium (JSON config file + UI marketplace)

Each client has unique configuration requirements, so the wizard adapts its approach accordingly.

## User Decisions

- **Package Name**: `mcp-notification` (consolidate with existing published package)
- **Installation Priority**: CLI Setup Wizard (interactive terminal-based auto-configuration)

## Goals

1. Rename package from `mcp-notify` to `mcp-notification` to match existing npm package
2. Create interactive CLI setup wizard for automatic configuration across multiple platforms:
   - Claude Desktop (JSON file modification)
   - Claude Code CLI (via `claude mcp add` command)
   - Cursor (JSON file modification)
   - Windsurf (JSON file modification)
3. Make installation process user-friendly: install globally, run setup, start using
4. Maintain backward compatibility with manual npx installation method

## Architecture Changes

### Package Structure Updates

**Current State:**
- Package name: `mcp-notify` v0.1.0 (unpublished)
- Published packages: `mcp-notification` v1.0.0, `mcpnotify-dev` v1.0.0
- Manual configuration required

**Target State:**
- Package name: `mcp-notification` v2.0.0
- Interactive CLI setup wizard
- Both `mcp-notification` and `mcp-notify` bin commands (compatibility)
- Automatic config file management

## Implementation Steps

### Phase 1: Package Restructuring

**File: package.json**
- Change `name` from `mcp-notify` to `mcp-notification`
- Update version to `2.0.0`
- Add both bin commands: `mcp-notification` and `mcp-notify` (for compatibility)
- Add new dependencies:
  - `@inquirer/prompts` ^8.0.0 (interactive prompts)
  - `chalk` ^5.3.0 (colored terminal output)
- Add scripts:
  - `setup`: Run the setup wizard
  - `postinstall`: Show helpful next-steps message
- Update repository URL and metadata

**Complete package.json for Publishing:**
```json
{
  "name": "mcp-notification",
  "version": "2.0.0",
  "description": "Push notifications for AI developers via MCP - Get notifications from Claude Desktop, Claude Code, Cursor, and Windsurf on your mobile device",
  "author": "box7e7",
  "license": "MIT",
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "bin": {
    "mcp-notification": "./dist/index.js",
    "mcp-notify": "./dist/index.js"
  },
  "files": [
    "dist/**/*",
    "README.md",
    "LICENSE"
  ],
  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch",
    "start": "node dist/index.js",
    "setup": "node dist/cli/setup.js",
    "test": "node --experimental-vm-modules node_modules/jest/bin/jest.js",
    "prepublishOnly": "npm run build",
    "clean": "rm -rf dist"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.0.0",
    "qrcode": "^1.5.4",
    "qrcode-terminal": "^0.12.0",
    "@inquirer/prompts": "^8.0.0",
    "chalk": "^5.3.0"
  },
  "devDependencies": {
    "@types/jest": "^29.0.0",
    "@types/node": "^20.0.0",
    "@types/qrcode": "^1.5.6",
    "@types/qrcode-terminal": "^0.12.0",
    "jest": "^29.0.0",
    "ts-jest": "^29.0.0",
    "typescript": "^5.0.0"
  },
  "engines": {
    "node": ">=20.0.0"
  },
  "keywords": [
    "mcp",
    "mcp-server",
    "notifications",
    "push-notifications",
    "claude",
    "claude-desktop",
    "claude-code",
    "cursor",
    "windsurf",
    "ai",
    "ai-tools",
    "developer-tools",
    "mobile-notifications",
    "apns",
    "model-context-protocol"
  ],
  "repository": {
    "type": "git",
    "url": "https://github.com/box7e7/mcp-notify.git"
  },
  "homepage": "https://github.com/box7e7/mcp-notify#readme",
  "bugs": {
    "url": "https://github.com/box7e7/mcp-notify/issues"
  }
}
```

**Key Changes from Current Version:**
- ✅ Package name: `mcp-notify` → `mcp-notification`
- ✅ Version: `0.1.0` → `2.0.0`
- ✅ Author: `Your Name` → `box7e7`
- ✅ Bin commands: Added both `mcp-notification` and `mcp-notify`
- ✅ Dependencies: Added `@inquirer/prompts` and `chalk`
- ✅ Scripts: Added `setup` script
- ✅ Files: Added `LICENSE` to published files
- ✅ Keywords: Added more relevant search terms
- ✅ Repository: Updated with actual GitHub URL
- ✅ Added `homepage` and `bugs` fields

### Phase 2: CLI Infrastructure

**New File: src/cli/platform-detector.ts**
- Detect operating system (macOS, Windows, Linux)
- Find Claude Desktop config location per platform:
  - macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
  - Windows: `%APPDATA%\Claude\claude_desktop_config.json`
  - Linux: `~/.config/Claude/claude_desktop_config.json`
- Find Claude Code (CLI) config locations:
  - User scope: `~/.claude.json` (cross-project, persistent)
  - Project scope: `.mcp.json` (team-shared, in project root)
  - Check if `claude` command is available in PATH
- Find Cursor config locations:
  - Global macOS: `~/Library/Application Support/Cursor/User/globalStorage/mcp.json`
  - Global Windows: `%APPDATA%\Cursor\User\globalStorage\mcp.json`
  - Global Linux: `~/.config/Cursor/User/globalStorage/mcp.json`
  - Project: `.cursor/mcp.json` in current directory
- Find Windsurf config location:
  - All platforms: `~/.codeium/windsurf/mcp_config.json`
- Check if clients are installed and available

**New File: src/cli/config-manager.ts**
- Safe JSON file modification utilities (for Claude Desktop, Cursor, Windsurf)
- Functions:
  - `readConfig(path)`: Parse JSON config file
  - `backupConfig(path)`: Create timestamped backup
  - `updateConfig(path, mcpServer)`: Merge new MCP server config
  - `validateConfig(path)`: Ensure valid JSON
  - `rollbackConfig(path, backupPath)`: Restore from backup on error
- Strategy: Read → Backup → Modify → Validate → Write (or Rollback)

**New File: src/cli/claude-code-manager.ts**
- Handles Claude Code configuration via CLI commands (not direct file modification)
- Functions:
  - `isClaudeCodeInstalled()`: Check if `claude` command exists in PATH
  - `addMcpServer()`: Execute `claude mcp add` command with proper arguments
  - `importFromClaudeDesktop()`: Execute `claude mcp add-from-claude-desktop`
  - `listMcpServers()`: Execute `claude mcp list` to verify configuration
  - `getMcpServerDetails(name)`: Execute `claude mcp get <name>` to check if server exists
- Platform handling: Automatically add `cmd /c` wrapper on Windows

**New File: src/cli/setup.ts**
- Main setup wizard implementation using @inquirer/prompts
- Flow:
  1. Welcome message with overview
  2. Detect installed clients (Claude Desktop, Claude Code, Cursor, Windsurf)
  3. Present detected clients for configuration
  4. Handle each client type appropriately:
     - Claude Desktop: Backup and modify JSON config
     - Claude Code: Use `claude mcp add` CLI command OR offer to import from Claude Desktop
     - Cursor: Backup and modify JSON config
     - Windsurf: Backup and modify JSON config, suggest UI marketplace option
  5. Confirm before modifying config files
  6. Backup and update config files
  7. Test connection (optional)
  8. Offer to start pairing flow
  9. Display success message with next steps per client

**New File: src/cli/postinstall.ts**
- Non-intrusive post-install message
- Guide users to run `mcp-notification setup`
- Should NOT modify files automatically (npm best practice)

### Phase 3: Setup Wizard User Experience

**Installation Flow:**
```bash
# User installs globally
npm install -g mcp-notification

# Post-install message appears:
✓ MCP Notification installed successfully!

Next steps:
  Run: mcp-notification setup

# User runs setup
mcp-notification setup

# Interactive wizard:
Welcome to MCP Notification Setup!

This wizard will configure your AI clients to use MCP Notification.

? Which clients would you like to configure? (Select multiple with space)
  ❯ ◉ Claude Desktop (detected)
    ◯ Claude Code CLI (detected - 'claude' command available)
    ◯ Cursor (not detected)
    ◉ Windsurf (detected at ~/.codeium/windsurf/)
    ◯ Skip - I'll configure manually

# If Claude Desktop selected:
Claude Desktop Configuration
Creating backup: claude_desktop_config.json.backup.2026-02-01-123456
✓ Configuration updated successfully!

# If Claude Code selected:
Claude Code Configuration
? How would you like to configure Claude Code?
  ❯ Use 'claude mcp add' command (recommended)
    Import from Claude Desktop (detected)

# If "Use claude mcp add" selected:
Executing: claude mcp add --transport stdio --scope user notify -- npx -y mcp-notification
✓ MCP server added successfully!
Verifying: claude mcp list
✓ Server "notify" confirmed in Claude Code

# If Windsurf selected:
Windsurf Configuration
Creating backup: mcp_config.json.backup.2026-02-01-123456
✓ Configuration updated successfully!

💡 Tip: You can also add MCP servers via Windsurf's MCP Marketplace UI
   (Settings > Cascade > MCP Servers)

# Final steps:
? Would you like to pair your mobile device now? (Y/n)

[Displays QR code]
Scan this QR code with the MCP Notify mobile app...

✓ Setup complete!

Next steps per client:
  Claude Desktop: Restart and say "pair my phone"
  Claude Code: Start a new session with 'claude'
  Cursor: Restart Cursor
  Windsurf: Restart Windsurf

For help: https://mcpnotify.dev/docs
```

### Phase 4: Configuration Update Logic

**MCP Server Config to Add:**
```json
{
  "mcpServers": {
    "notify": {
      "command": "npx",
      "args": ["-y", "mcp-notification"]
    }
  }
}
```

**Safe Modification Process:**
1. Check if config file exists
2. If exists: Parse JSON and backup
3. If not exists: Create parent directory and new config
4. Merge `notify` server into `mcpServers` object
5. Preserve all existing servers and settings
6. Write formatted JSON (2-space indent)
7. Validate by re-parsing
8. On error: Rollback to backup and show error message

**Error Handling:**
- File not writable: Show manual instructions
- Invalid JSON in existing config: Offer to fix or show manual steps
- Backup creation fails: Warn user and ask to proceed
- Config merge conflicts: Ask user to choose or skip

### Phase 5: Documentation Updates

**File: README.md**

Update with three installation methods:

**Method 1: Automated Setup (Recommended)**
```bash
npm install -g mcp-notification
mcp-notification setup
```

**Method 2: Manual Configuration**
```bash
# Add to ~/.claude/claude_desktop_config.json:
{
  "mcpServers": {
    "notify": {
      "command": "npx",
      "args": ["-y", "mcp-notification"]
    }
  }
}
```

**Method 3: npx On-Demand**
```bash
# Use directly without installation
# Add to config with: "npx -y mcp-notification"
```

Include:
- Quick start guide
- Troubleshooting section
- Migration guide from old package names
- Links to mobile app and documentation

**New Directory and File: docs/beginner-guide.md**

First create the docs directory, then create comprehensive beginner's guide with sections:

1. **What is npm and Package Publishing?**
   - Explain npm as an app store for code
   - How publishing works
   - What users will do to install

2. **How Users Will Install Your MCP Server**
   - Step-by-step installation commands
   - What happens at each step
   - Expected output and next steps

3. **What Happens Behind the Scenes**
   - npm installation process
   - Setup wizard flow
   - MCP server connection to Claude Desktop

4. **Publishing Your Package to npm (For Developers)**
   - First-time setup commands
   - Publishing workflow
   - Updating packages later

5. **How MCP Servers Work with Claude Desktop**
   - Config file structure
   - Connection flow diagram
   - Tool availability in Claude

6. **The Three Installation Methods**
   - Automated setup (recommended)
   - Manual configuration (advanced)
   - npx on-demand (no install)
   - When to use each method

7. **Summary: Developer vs User Responsibilities**
   - Clear separation of roles
   - What you do once (build & publish)
   - What users do (install & use)

### Phase 6: TypeScript Build Configuration

**Update: tsconfig.json**
- Ensure `src/cli/**/*.ts` files are included in build
- Output to `dist/cli/` directory
- Maintain ES module compatibility

**Update: package.json files array**
```json
{
  "files": [
    "dist/**/*",
    "README.md",
    "LICENSE"
  ]
}
```

### Phase 7: Testing Strategy

**New File: tests/cli/config-manager.test.ts**
- Test config file detection
- Test safe JSON modification
- Test backup/rollback mechanism
- Test merge logic with existing servers
- Test error handling (invalid JSON, missing files, permissions)

**New File: tests/cli/platform-detector.test.ts**
- Test OS detection
- Test config path resolution per platform
- Mock file system for cross-platform testing

**Manual Testing Checklist:**
- Fresh install on macOS, Windows, Linux
- Setup with existing Claude Desktop config
- Setup with no existing config
- Setup with malformed config
- Rollback on error scenarios
- Both bin commands work (`mcp-notification` and `mcp-notify`)

## Critical Files

### Files to Modify

1. **package.json** - Rename package, add dependencies, add scripts
2. **README.md** - Update installation instructions, add setup wizard method
3. **tsconfig.json** - Ensure CLI files are compiled

### New Directories to Create

1. **src/cli/** - CLI infrastructure directory
2. **tests/cli/** - CLI tests directory
3. **docs/** - Documentation directory

### New Files to Create

1. **src/cli/setup.ts** - Main setup wizard (interactive prompts, orchestration)
2. **src/cli/config-manager.ts** - Config file manipulation for Claude Desktop/Cursor/Windsurf (backup, merge, validate)
3. **src/cli/claude-code-manager.ts** - Claude Code configuration via CLI commands
4. **src/cli/platform-detector.ts** - OS detection and config path resolution for all platforms
5. **src/cli/postinstall.ts** - Post-install message script
6. **tests/cli/config-manager.test.ts** - Config manager tests
7. **tests/cli/claude-code-manager.test.ts** - Claude Code manager tests
8. **tests/cli/platform-detector.test.ts** - Platform detector tests
9. **docs/beginner-guide.md** - Complete beginner's guide (npm publishing, MCP servers, user installation) ✅ Already created

## Backward Compatibility

**Migration Strategy:**
- Keep `mcp-notify` as bin alias (both commands work)
- Deprecate `mcpnotify-dev` package with notice pointing to `mcp-notification`
- Update `mcp-notification` v1.0.0 → v2.0.0 with breaking changes note
- Document migration path in CHANGELOG.md
- Existing manual npx installations continue to work

**Deprecation Notice for mcpnotify-dev:**
```json
{
  "deprecated": "This package has been consolidated into 'mcp-notification'. Please use 'npm install -g mcp-notification' instead."
}
```

## Platform-Specific Config Paths

### Claude Desktop
- **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`
- **Linux**: `~/.config/Claude/claude_desktop_config.json`

### Claude Code (CLI)
- **User scope** (all platforms): `~/.claude.json`
- **Project scope** (all platforms): `.mcp.json` in project root
- **Configuration method**: Use `claude mcp add` CLI command or `claude mcp add-from-claude-desktop` to import

### Cursor
- **Global macOS**: `~/Library/Application Support/Cursor/User/globalStorage/mcp.json`
- **Global Windows**: `%APPDATA%\Cursor\User\globalStorage\mcp.json`
- **Global Linux**: `~/.config/Cursor/User/globalStorage/mcp.json`
- **Project**: `.cursor/mcp.json` (all platforms)

### Windsurf
- **All platforms**: `~/.codeium/windsurf/mcp_config.json`
- **Alternative**: Users can install via MCP Marketplace UI in Windsurf settings

## Platform-Specific Configuration Strategies

### Claude Desktop, Cursor, Windsurf (JSON File Approach)
All three use JSON configuration files with the same `mcpServers` structure:
```json
{
  "mcpServers": {
    "notify": {
      "command": "npx",
      "args": ["-y", "mcp-notification"]
    }
  }
}
```
**Strategy**: Backup → Read → Merge → Validate → Write

### Claude Code (CLI Command Approach)
Unique: Has built-in CLI commands for managing MCP servers. Two options:

**Option 1: Direct CLI command** (Recommended)
```bash
claude mcp add --transport stdio --scope user notify -- npx -y mcp-notification
```
**Benefits**:
- Official supported method
- Handles all file management automatically
- Cross-platform compatible
- No manual JSON editing

**Option 2: Import from Claude Desktop**
```bash
claude mcp add-from-claude-desktop
```
**Benefits**:
- If user already has Claude Desktop configured, one command imports all servers
- Simplest for users who use both Claude Desktop and Claude Code

**Setup Wizard Strategy for Claude Code**:
1. Check if `claude` command is available in PATH
2. If available, offer choice:
   - Use `claude mcp add` directly
   - Import from Claude Desktop (if Desktop is also detected)
3. Execute chosen command via child process
4. Verify success by running `claude mcp list` and checking for "notify" server

**Windows-specific handling**: On native Windows (not WSL), stdio servers using `npx` need `cmd /c` wrapper:
```bash
claude mcp add --transport stdio --scope user notify -- cmd /c npx -y mcp-notification
```

## Key Implementation Differences Summary

| Client | Method | Config File | Backup Needed | Special Handling |
|--------|--------|-------------|---------------|------------------|
| **Claude Desktop** | JSON modification | `~/Library/.../claude_desktop_config.json` | Yes | Standard JSON merge |
| **Claude Code** | CLI command | `~/.claude.json` or `.mcp.json` | No (handled by CLI) | Execute `claude mcp add` via child process |
| **Cursor** | JSON modification | `.cursor/mcp.json` | Yes | Standard JSON merge |
| **Windsurf** | JSON modification | `~/.codeium/windsurf/mcp_config.json` | Yes | Standard JSON merge, suggest UI alternative |

**Code Architecture**:
- `config-manager.ts`: Handles Claude Desktop, Cursor, Windsurf (3 clients, same approach)
- `claude-code-manager.ts`: Handles Claude Code only (1 client, unique approach)
- `platform-detector.ts`: Detects all 4 clients
- `setup.ts`: Orchestrates configuration using appropriate manager based on client type

## Dependencies to Add

```json
{
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.0.0",
    "qrcode": "^1.5.4",
    "qrcode-terminal": "^0.12.0",
    "@inquirer/prompts": "^8.0.0",
    "chalk": "^5.3.0"
  }
}
```

## Success Criteria

✅ User can install with: `npm install -g mcp-notification`
✅ Setup wizard detects all four clients: Claude Desktop, Claude Code, Cursor, and Windsurf
✅ Claude Desktop/Cursor/Windsurf: Config files are safely modified with backups
✅ Claude Code: Uses official `claude mcp add` CLI command
✅ Both `mcp-notification` and `mcp-notify` commands work
✅ Manual npx installation still supported
✅ Works on macOS, Windows, and Linux
✅ Windows-specific handling for Claude Code (`cmd /c` wrapper)
✅ Clear error messages when setup fails
✅ Documentation is updated with all methods for all platforms
✅ Tests cover config modification edge cases and CLI command execution

## Verification Steps

After implementation, test the complete flow:

1. **Fresh Installation**
   ```bash
   npm install -g mcp-notification
   mcp-notification setup
   ```
   - Verify setup wizard runs
   - Verify platform detection works for all four clients

2. **Test Each Client Configuration**

   **Claude Desktop:**
   - Verify config file is updated at correct location
   - Verify backup is created
   - Restart Claude Desktop
   - Check that "notify" server appears in MCP servers list
   - Run `get_setup_status` tool to verify connection

   **Claude Code:**
   - Verify `claude mcp add` command executes successfully
   - Run `claude mcp list` to verify "notify" server is listed
   - Test import from Claude Desktop option (if both installed)
   - Verify Windows `cmd /c` wrapper is used on native Windows

   **Cursor:**
   - Verify config file is updated at correct location
   - Verify backup is created
   - Restart Cursor
   - Check that "notify" server is available

   **Windsurf:**
   - Verify config file is updated at `~/.codeium/windsurf/mcp_config.json`
   - Verify backup is created
   - Restart Windsurf
   - Check that "notify" server is available

3. **Test Pairing Flow**
   - Say "pair my phone" in each client
   - Verify QR code is generated
   - Complete pairing with mobile app

4. **Send Test Notification**
   - Say "send me a test notification" in each client
   - Verify notification appears on mobile device

5. **Cross-Platform Testing**
   - Test on macOS (all clients)
   - Test on Windows (Claude Desktop, Claude Code, Cursor, Windsurf)
   - Test on Linux (Claude Desktop, Claude Code, Cursor)

6. **Edge Cases**
   - Test with existing configs for each client
   - Test with no clients installed
   - Test with malformed config files
   - Test rollback on error for JSON-based clients
   - Test Claude Code command failure scenarios
   - Test multiple client selection (configure 2+ clients in one run)

## Timeline Estimate

- **Phase 1** (Package restructuring): 1 day
- **Phase 2** (CLI infrastructure): 2-3 days
- **Phase 3** (Setup wizard UX): 2 days
- **Phase 4** (Config update logic): 2 days
- **Phase 5** (Documentation): 1 day
- **Phase 6** (Build configuration): 0.5 days
- **Phase 7** (Testing): 1-2 days

**Total**: 9-11 days (approximately 2 weeks)

## Future Enhancements (Post-v2.0.0)

- Desktop Extension (.mcpb) for one-click installation in Claude Desktop
- Setup wizard improvements (health checks, connection testing)
- Uninstall command to clean up configs
- Update checker and auto-update prompts
- Analytics/telemetry for improvement insights (opt-in)

## Risk Mitigation

**Risk**: Config file corruption
- **Mitigation**: Always backup before modification, validate JSON before/after, rollback on error

**Risk**: Permission issues on config files
- **Mitigation**: Check write permissions first, show manual instructions if needed

**Risk**: Platform differences
- **Mitigation**: Test on all major platforms, use Node.js path utilities, handle platform-specific edge cases

**Risk**: Breaking existing installations
- **Mitigation**: Keep bin aliases, support both package names temporarily, clear migration docs
