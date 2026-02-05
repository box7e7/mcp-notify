# MCP Notify - Issues & Fixes Log

## Issue Tracker

| ID | Issue | Status | Date Fixed |
|----|-------|--------|------------|
| #001 | `get_setup_status` shows stale device count after unpair | Fixed | 2026-02-01 |

---

## #001: `get_setup_status` Shows Stale Device Count After Unpair

### Problem

The `get_setup_status` tool continued to report "set up with 1 device(s)" even after the user unpaired their device from the mobile app.

### Root Cause

The function was reading the device count from the **local cache** (`~/.mcp-notify/credentials.json`) instead of querying the **server's actual device count**.

```
Timeline of bug:
1. User pairs device → local cache stores device info
2. User unpairs from mobile app → server removes device
3. Local cache still contains old device entry (STALE)
4. get_setup_status reads local cache → reports "1 device(s)" (WRONG)
```

### File Affected

`src/tools/pairing.tools.ts` - `handleGetSetupStatus()` function (lines 188-233)

### Before (Buggy Code)

```typescript
const creds = await credentialStore.load();
const deviceCount = creds?.devices.length || 0;  // ← Reading from LOCAL cache

// ...
return `
MCP Notify is set up and ready!
Devices: ${deviceCount} paired  // ← Shows stale count
...
```

### After (Fixed Code)

```typescript
const quota = await apiClient.getQuota();
const serverDeviceCount = quota.devices.registered;  // ← Reading from SERVER

// If no devices on server, user has unpaired - clear local credentials
if (serverDeviceCount === 0) {
  await credentialStore.clear();
  return `No devices paired. The device was unpaired...`;
}

return `
MCP Notify is set up and ready!
Devices: ${serverDeviceCount} paired  // ← Shows accurate count
...
```

### Changes Made

1. **Use server device count**: Changed from `creds?.devices.length` to `quota.devices.registered`
2. **Auto-clear on unpair**: When server reports 0 devices, clear local credentials and prompt re-pairing
3. **Handle 401 errors**: Clear credentials when API key is revoked

### Testing

1. Pair a device using `pair_device`
2. Unpair from the mobile app
3. Run `get_setup_status`
4. Should now show "No devices paired" instead of "1 device(s)"

---

## Future Issues

_Document new issues here as they are discovered._

<!--
Template:

## #XXX: Issue Title

### Problem
Description of the issue.

### Root Cause
Why the issue occurred.

### File Affected
`src/path/to/file.ts` - function name

### Before (Buggy Code)
```typescript
// code
```

### After (Fixed Code)
```typescript
// code
```

### Changes Made
1. Change 1
2. Change 2

### Testing
Steps to verify the fix.
-->
