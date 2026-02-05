// src/services/credentials.ts
// Manages local credential storage in ~/.mcp-notify/

import fs from "fs/promises";
import path from "path";
import os from "os";

export interface StoredCredentials {
  api_key: string;
  user_id: string;
  created_at: string;
  devices: Array<{
    id: string;
    name: string;
    platform: "ios" | "android";
    paired_at: string;
  }>;
}

export interface PairingState {
  pairing_token: string;
  manual_code: string;
  expires_at: string;
}

export class CredentialStore {
  private readonly configDir: string;
  private readonly credentialsFile: string;
  private readonly pairingStateFile: string;

  constructor() {
    this.configDir = path.join(os.homedir(), ".mcp-notify");
    this.credentialsFile = path.join(this.configDir, "credentials.json");
    this.pairingStateFile = path.join(this.configDir, "pairing_state.json");
  }

  /**
   * Ensure the config directory exists
   */
  async ensureDir(): Promise<void> {
    try {
      await fs.mkdir(this.configDir, { recursive: true, mode: 0o700 });
    } catch (error: unknown) {
      const err = error as NodeJS.ErrnoException;
      if (err.code !== "EEXIST") {
        throw error;
      }
    }
  }

  /**
   * Check if credentials exist
   */
  async isPaired(): Promise<boolean> {
    try {
      await fs.access(this.credentialsFile);
      const creds = await this.load();
      return !!creds?.api_key;
    } catch {
      return false;
    }
  }

  /**
   * Load stored credentials
   */
  async load(): Promise<StoredCredentials | null> {
    try {
      const data = await fs.readFile(this.credentialsFile, "utf-8");
      return JSON.parse(data);
    } catch {
      return null;
    }
  }

  /**
   * Save credentials
   */
  async save(credentials: StoredCredentials): Promise<void> {
    await this.ensureDir();
    await fs.writeFile(
      this.credentialsFile,
      JSON.stringify(credentials, null, 2),
      { mode: 0o600 } // Read/write only for owner
    );
  }

  /**
   * Get the API key
   */
  async getApiKey(): Promise<string | null> {
    const creds = await this.load();
    return creds?.api_key || null;
  }

  /**
   * Add a device to the stored credentials
   */
  async addDevice(device: StoredCredentials["devices"][0]): Promise<void> {
    const creds = await this.load();
    if (creds) {
      // Avoid duplicates
      const existing = creds.devices.find((d) => d.id === device.id);
      if (!existing) {
        creds.devices.push(device);
        await this.save(creds);
      }
    }
  }

  /**
   * Remove a device
   */
  async removeDevice(deviceId: string): Promise<void> {
    const creds = await this.load();
    if (creds) {
      creds.devices = creds.devices.filter((d) => d.id !== deviceId);
      await this.save(creds);
    }
  }

  /**
   * Clear all credentials (for logout/reset)
   */
  async clear(): Promise<void> {
    try {
      await fs.unlink(this.credentialsFile);
    } catch {
      // Ignore if doesn't exist
    }
  }

  /**
   * Save temporary pairing state (used during QR pairing)
   */
  async savePairingState(state: PairingState): Promise<void> {
    await this.ensureDir();
    await fs.writeFile(
      this.pairingStateFile,
      JSON.stringify(state, null, 2),
      { mode: 0o600 }
    );
  }

  /**
   * Load pairing state
   */
  async loadPairingState(): Promise<PairingState | null> {
    try {
      const data = await fs.readFile(this.pairingStateFile, "utf-8");
      return JSON.parse(data);
    } catch {
      return null;
    }
  }

  /**
   * Clear pairing state
   */
  async clearPairingState(): Promise<void> {
    try {
      await fs.unlink(this.pairingStateFile);
    } catch {
      // Ignore if doesn't exist
    }
  }

  /**
   * Get the config directory path (for display to users)
   */
  getConfigDir(): string {
    return this.configDir;
  }

  /**
   * Check if there's a pending pairing session and finalize it if complete.
   * This is used to auto-finalize pairing when the user tries to send a notification
   * immediately after scanning the QR code, without explicitly calling check_pairing_status.
   *
   * @returns The API key if pairing was finalized, null otherwise
   */
  async tryFinalizePendingPairing(apiClient: {
    getPairingStatus: (token: string) => Promise<{
      status: "pending" | "completed" | "expired";
      api_key?: string;
      user_id?: string;
      device_id?: string;
      device_name?: string;
    }>;
    setApiKey: (key: string) => void;
  }): Promise<string | null> {
    // Check if there's a pending pairing session
    const pairingState = await this.loadPairingState();
    if (!pairingState) {
      return null;
    }

    try {
      // Check status with backend
      const status = await apiClient.getPairingStatus(pairingState.pairing_token);

      if (status.status === "completed" && status.api_key) {
        // Pairing completed! Save the credentials
        await this.save({
          api_key: status.api_key,
          user_id: status.user_id || "",
          created_at: new Date().toISOString(),
          devices: [
            {
              id: status.device_id || "",
              name: status.device_name || "Unknown Device",
              platform: "ios",
              paired_at: new Date().toISOString(),
            },
          ],
        });

        // Set API key for future requests
        apiClient.setApiKey(status.api_key);

        // Clear pairing state
        await this.clearPairingState();

        return status.api_key;
      }

      if (status.status === "expired") {
        // Clean up expired pairing state
        await this.clearPairingState();
      }

      return null;
    } catch {
      // If check fails, don't block the user - just return null
      return null;
    }
  }
}
