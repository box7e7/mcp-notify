// tests/credentials.test.ts

import { CredentialStore } from "../src/services/credentials.js";
import fs from "fs/promises";
import path from "path";
import os from "os";

describe("CredentialStore", () => {
  let store: CredentialStore;
  const testDir = path.join(os.tmpdir(), ".mcp-notify-test-" + Date.now());

  beforeEach(async () => {
    store = new CredentialStore();
    // Override the config dir for testing
    (store as any).configDir = testDir;
    (store as any).credentialsFile = path.join(testDir, "credentials.json");
    (store as any).pairingStateFile = path.join(testDir, "pairing_state.json");
  });

  afterEach(async () => {
    try {
      await fs.rm(testDir, { recursive: true });
    } catch {
      // Ignore errors
    }
  });

  test("isPaired returns false when no credentials", async () => {
    expect(await store.isPaired()).toBe(false);
  });

  test("save and load credentials", async () => {
    const creds = {
      api_key: "mn_live_test123",
      user_id: "user123",
      created_at: new Date().toISOString(),
      devices: [],
    };

    await store.save(creds);
    const loaded = await store.load();

    expect(loaded).toEqual(creds);
    expect(await store.isPaired()).toBe(true);
  });

  test("getApiKey returns key when paired", async () => {
    await store.save({
      api_key: "mn_live_test123",
      user_id: "user123",
      created_at: new Date().toISOString(),
      devices: [],
    });

    expect(await store.getApiKey()).toBe("mn_live_test123");
  });

  test("getApiKey returns null when not paired", async () => {
    expect(await store.getApiKey()).toBeNull();
  });

  test("addDevice adds a device to credentials", async () => {
    await store.save({
      api_key: "mn_live_test123",
      user_id: "user123",
      created_at: new Date().toISOString(),
      devices: [],
    });

    await store.addDevice({
      id: "device1",
      name: "iPhone",
      platform: "ios",
      paired_at: new Date().toISOString(),
    });

    const loaded = await store.load();
    expect(loaded?.devices).toHaveLength(1);
    expect(loaded?.devices[0].name).toBe("iPhone");
  });

  test("addDevice does not add duplicate devices", async () => {
    await store.save({
      api_key: "mn_live_test123",
      user_id: "user123",
      created_at: new Date().toISOString(),
      devices: [],
    });

    const device = {
      id: "device1",
      name: "iPhone",
      platform: "ios" as const,
      paired_at: new Date().toISOString(),
    };

    await store.addDevice(device);
    await store.addDevice(device);

    const loaded = await store.load();
    expect(loaded?.devices).toHaveLength(1);
  });

  test("removeDevice removes a device", async () => {
    await store.save({
      api_key: "mn_live_test123",
      user_id: "user123",
      created_at: new Date().toISOString(),
      devices: [
        {
          id: "device1",
          name: "iPhone",
          platform: "ios",
          paired_at: new Date().toISOString(),
        },
      ],
    });

    await store.removeDevice("device1");

    const loaded = await store.load();
    expect(loaded?.devices).toHaveLength(0);
  });

  test("clear removes credentials", async () => {
    await store.save({
      api_key: "mn_live_test123",
      user_id: "user123",
      created_at: new Date().toISOString(),
      devices: [],
    });

    await store.clear();

    expect(await store.isPaired()).toBe(false);
    expect(await store.load()).toBeNull();
  });

  test("savePairingState and loadPairingState", async () => {
    const state = {
      pairing_token: "token123",
      manual_code: "NOTIFY-ABC123",
      expires_at: new Date(Date.now() + 300000).toISOString(),
    };

    await store.savePairingState(state);
    const loaded = await store.loadPairingState();

    expect(loaded).toEqual(state);
  });

  test("clearPairingState removes pairing state", async () => {
    const state = {
      pairing_token: "token123",
      manual_code: "NOTIFY-ABC123",
      expires_at: new Date(Date.now() + 300000).toISOString(),
    };

    await store.savePairingState(state);
    await store.clearPairingState();

    expect(await store.loadPairingState()).toBeNull();
  });
});
