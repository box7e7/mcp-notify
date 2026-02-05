// src/services/qr-generator.ts
// Generates QR codes as PNG files for reliable scanning

import QRCode from "qrcode";
import { writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";

export interface QRCodeResult {
  filePath: string;
  url: string;
}

/**
 * Generate a QR code PNG file for reliable scanning
 */
export async function generateQRCodeFile(url: string): Promise<string> {
  const filePath = join(tmpdir(), `mcp-notify-qr-${Date.now()}.png`);

  await QRCode.toFile(filePath, url, {
    type: "png",
    width: 400,
    margin: 2,
    errorCorrectionLevel: "M",
  });

  return filePath;
}

/**
 * Generate QR code as a string (for terminal display)
 */
export async function generateQRCodeString(url: string): Promise<string> {
  return QRCode.toString(url, {
    type: "terminal",
    small: true,
    errorCorrectionLevel: "M",
  });
}

/**
 * Format the pairing display for terminal
 */
export async function formatPairingDisplay(
  qrUrl: string,
  manualCode: string,
  expiresAt: Date
): Promise<string> {
  // Generate PNG file for reliable scanning
  const qrFilePath = await generateQRCodeFile(qrUrl);

  // Also generate terminal version as backup
  let terminalQR = "";
  try {
    terminalQR = await generateQRCodeString(qrUrl);
  } catch {
    // Terminal QR is optional
  }

  const timeRemaining = Math.max(
    0,
    Math.floor((expiresAt.getTime() - Date.now()) / 1000 / 60)
  );

  return `
Pair your device with the MCP Notify app:

QR Code saved to: ${qrFilePath}
Open this file and scan it with your phone's camera.

Manual code: ${manualCode}

${terminalQR ? `Terminal QR (if visible):\n${terminalQR}` : ""}
Waiting for scan... (expires in ${timeRemaining} minutes)

Don't have the app? Download from the App Store.
`.trim();
}

/**
 * Format the pairing success message
 */
export function formatPairingSuccess(deviceName: string): string {
  return `
Device paired successfully!

Device: ${deviceName}
You can now receive notifications on this device.

Try it: Ask me to "send a test notification"
`.trim();
}

/**
 * Format the already paired message
 */
export function formatAlreadyPaired(
  devices: Array<{ name: string; paired_at: string }>
): string {
  const deviceList = devices
    .map((d) => `  - ${d.name} (paired ${formatDate(d.paired_at)})`)
    .join("\n");

  return `
Current devices:
${deviceList}

To add another device, say "pair another device"
`.trim();
}

/**
 * Format a date for display
 */
function formatDate(isoDate: string): string {
  const date = new Date(isoDate);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
