# Beginner's Guide: MCP Notification Setup

## What is npm and Package Publishing?

**npm (Node Package Manager)** is like an app store for JavaScript code. Developers publish packages (reusable code) to npm, and other developers can install them globally on their computer or in their projects.

**Publishing to npm** means uploading your package so anyone can install it with a simple command like `npm install package-name`.

## How Users Will Install Your MCP Server

After you publish `mcp-notification` to npm, here's what users will do:

```bash
# Step 1: Install the package globally on their computer
npm install -g mcp-notification

# Step 2: Run the setup wizard (which we'll build)
mcp-notification setup

# Step 3: That's it! The wizard configures everything automatically
```

## What Happens Behind the Scenes

### 1. Installation
When users run `npm install -g mcp-notification`:
- npm downloads your package from the npm registry
- Installs it globally on their computer
- Creates a command `mcp-notification` they can run from anywhere

### 2. Setup Wizard
When users run `mcp-notification setup`:
- Your CLI tool detects where Claude Desktop/Cursor is installed
- Finds their config file (e.g., `~/.claude/claude_desktop_config.json`)
- Automatically adds your MCP server to the config
- No manual JSON editing required!

### 3. MCP Server Connection
When users restart Claude Desktop:
- Claude Desktop reads the config file
- Sees your `mcp-notification` server listed
- Runs the command `npx mcp-notification` to start your server
- Your server connects via stdio (standard input/output)
- Claude can now use your notification tools!

## Publishing Your Package to npm (For You as Developer)

Here's the complete workflow for publishing your package:

### First Time Setup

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

### Updating Your Package Later

```bash
# 1. Make your code changes
# 2. Update version in package.json (e.g., 2.0.0 -> 2.1.0)
# 3. Build and publish
npm run build
npm publish
```

## How MCP Servers Work with Claude Desktop

### The Connection Flow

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

## What Makes This Easy for Users?

### Before (Manual Setup - Current State)
```bash
# User has to manually find and edit config file
open ~/.claude/claude_desktop_config.json
# User copies/pastes JSON configuration
# User might make syntax errors
# User needs to know where config file is located
```

### After (Automated Setup - What We're Building)
```bash
npm install -g mcp-notification
mcp-notification setup
# Done! Everything configured automatically
```

## The Three Installation Methods We're Supporting

After implementation, users will have three options:

### Method 1: Automated (Easiest - Recommended)
```bash
npm install -g mcp-notification  # Install once
mcp-notification setup            # Auto-configure
```
**Best for**: Everyone, especially non-technical users

### Method 2: Manual Configuration
```bash
# User manually edits ~/.claude/claude_desktop_config.json
# Adds the MCP server config by hand
```
**Best for**: Developers who want full control

### Method 3: npx On-Demand (No Installation)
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

## Summary: Your Role vs User's Role

### You (Package Developer)
1. Build the MCP server (already done!)
2. Add CLI setup wizard (what we're implementing)
3. Publish to npm: `npm publish`
4. Share package name: "mcp-notification"

### Users (Customers)
1. Install: `npm install -g mcp-notification`
2. Setup: `mcp-notification setup`
3. Restart Claude Desktop
4. Start using: "pair my phone", "notify me when done"

## Platform-Specific Configuration Paths

### Claude Desktop
- **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`
- **Linux**: `~/.config/Claude/claude_desktop_config.json`

### Cursor
- **Global macOS**: `~/Library/Application Support/Cursor/User/globalStorage/mcp.json`
- **Global Windows**: `%APPDATA%\Cursor\User\globalStorage\mcp.json`
- **Global Linux**: `~/.config/Cursor/User/globalStorage/mcp.json`
- **Project**: `.cursor/mcp.json` (all platforms)

## Troubleshooting

### Package not found after installation
```bash
# Check if npm global bin is in your PATH
npm config get prefix

# Manually add to PATH if needed (macOS/Linux)
export PATH="$PATH:$(npm config get prefix)/bin"
```

### Config file not found
- Make sure Claude Desktop or Cursor is installed
- Check that you're running the setup wizard with proper permissions
- Manually verify the config file location for your platform

### Permission errors
```bash
# On macOS/Linux, you might need to fix npm permissions
sudo chown -R $(whoami) $(npm config get prefix)/{lib/node_modules,bin,share}
```

### MCP server not connecting
1. Restart Claude Desktop/Cursor completely
2. Check the config file was updated correctly
3. Look for error messages in Claude Desktop developer console
4. Run `mcp-notification` directly to test the server

## Need Help?

- Documentation: https://mcpnotify.dev/docs
- GitHub Issues: https://github.com/yourusername/mcp-notify/issues
- Mobile App: Download from App Store or Google Play
