import jsQR from "jsqr";
import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import type { Credential, ScannedPage } from "../types";

export const HEDERA_MIRROR = "https://testnet.mirrornode.hedera.com";
export const HCS_ESTIMATED_COST_USD = "$0.0001";

/** Build a HashScan Testnet link for an HCS Topic ID */
export function hashscanTopicUrl(topicId: string): string {
  return `https://hashscan.io/testnet/topic/${topicId}`;
}

/** Build a HashScan Testnet link for a Hedera Transaction ID (0.0.x@sec.nano -> 0.0.x-sec-nano) */
export function hashscanTxUrl(txId: string): string {
  const formatted = txId.replace(/@(\d+)\.(\d+)$/, "-$1-$2");
  return `https://hashscan.io/testnet/transaction/${formatted}`;
}

/** Generate a realistic Hedera-format Transaction ID & Consensus Timestamp for preview mode */
export function createPreviewHcsReceipt(accountOrTopicId: string): {
  txId: string;
  consensusTimestamp: string;
} {
  const nowSec = Math.floor(Date.now() / 1000);
  const nanos = String(Math.floor(Math.random() * 900_000_000) + 100_000_000);
  return {
    txId: `${accountOrTopicId}@${nowSec}.${nanos}`,
    consensusTimestamp: new Date(nowSec * 1000).toISOString(),
  };
}

/**
 * Per-issuer independent key management (ECDSA P-256 via Web Crypto).
 * Each university admin generates their own key pair so every credential hash
 * is cryptographically tied to that specific issuer rather than one shared server key.
 */
export async function generateIssuerKeyPair(): Promise<{
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
  keyFingerprint: string;
}> {
  const kp = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"]
  );
  const publicKeyJwk = await crypto.subtle.exportKey("jwk", kp.publicKey);
  const privateKeyJwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
  const fpFull = await sha256Hex(canonicalJson(publicKeyJwk));
  return {
    publicKeyJwk,
    privateKeyJwk,
    keyFingerprint: fpFull.slice(0, 16).toUpperCase(),
  };
}

/** Sign the credential SHA-256 hash using the issuer's private key */
export async function signHashWithIssuerKey(
  hashHex: string,
  privateKeyJwk: JsonWebKey
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "jwk",
    privateKeyJwk,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    new TextEncoder().encode(hashHex)
  );
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Verify the issuer's ECDSA signature against the credential hash and public key */
export async function verifyIssuerSignature(
  hashHex: string,
  signatureHex?: string,
  publicKeyJwk?: JsonWebKey
): Promise<boolean> {
  if (!signatureHex || !publicKeyJwk) return false;
  try {
    const key = await crypto.subtle.importKey(
      "jwk",
      publicKeyJwk,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"]
    );
    const sigBytes = new Uint8Array(
      signatureHex.match(/.{1,2}/g)?.map((byte) => parseInt(byte, 16)) ?? []
    );
    return crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      sigBytes,
      new TextEncoder().encode(hashHex)
    );
  } catch {
    return false;
  }
}

export function randomHex(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Canonical JSON serializer matching src/lib.js / trustpass.js identically */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(record[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/** Real SHA-256 fingerprint using the browser Web Crypto API */
export async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Compute the on-chain hash excluding private-only fields like grade/nationalId */
export async function computeCredentialHash(payload: {
  id: string;
  type: string;
  issuer: { name: string; topic: string };
  holder: string;
  claims: { degree: string; year: number };
  salt: string;
  issuedAt: string;
}): Promise<string> {
  return sha256Hex(canonicalJson(payload));
}

/** Read real HCS topic messages from Hedera public Testnet Mirror Node */
export interface MirrorEvent {
  t?: string;
  h?: string;
  seq: number;
  consensusTimestamp?: string;
}

/**
 * Mirror Node Verification Query:
 * Reads real HCS messages directly from Hedera's public Testnet Mirror Node
 * so verification never depends on a single private database or fake receipt.
 */
export async function readHederaTopic(topicId: string): Promise<MirrorEvent[]> {
  const cleanId = topicId.trim();
  if (!/^0\.0\.\d+$/.test(cleanId)) {
    throw new Error("Invalid Hedera Topic ID format (expected 0.0.123456).");
  }
  const url = `${HEDERA_MIRROR}/api/v1/topics/${cleanId}/messages?limit=100&order=asc`;
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Mirror Node returned HTTP ${resp.status} for topic ${cleanId}`);
  }
  const data = await resp.json();
  const events: MirrorEvent[] = [];
  for (const m of data.messages ?? []) {
    try {
      // Base64-decode the HCS message payload submitted via TopicMessageSubmitTransaction
      const decoded = atob(m.message);
      const parsed = JSON.parse(decoded);
      events.push({
        t: parsed.t,
        h: parsed.h,
        seq: m.sequence_number,
        consensusTimestamp: m.consensus_timestamp,
      });
    } catch {
      // Ignore non-JSON messages
    }
  }
  return events;
}

/** Generate a real crisp QR code PNG data URL */
export async function generateQrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 320,
    margin: 2,
    color: { dark: "#0B0F17", light: "#FFFFFF" },
    errorCorrectionLevel: "M",
  });
}

/** Apply CamScanner-style visual enhancement filters to a captured photo */
export async function processScanImage(
  dataUrl: string,
  filter: "original" | "bw" | "crisp"
): Promise<{ processedDataUrl: string; detectedQr: string | null }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1400;
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas unavailable"));
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      const imageData = ctx.getImageData(0, 0, width, height);

      // Scan QR on the original contrast pixels first
      const qr = jsQR(imageData.data, width, height, { inversionAttempts: "attemptBoth" });
      const detectedQr = qr?.data ?? null;

      if (filter !== "original") {
        const d = imageData.data;
        for (let i = 0; i < d.length; i += 4) {
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          if (filter === "bw") {
            const enhanced = lum > 158 ? 255 : lum < 92 ? 12 : Math.round(((lum - 92) / 66) * 243 + 12);
            d[i] = enhanced;
            d[i + 1] = enhanced;
            d[i + 2] = enhanced;
          } else {
            // Crisp document color lift
            const lift = (v: number) => Math.min(255, Math.max(0, Math.round((v - 115) * 1.45 + 145)));
            d[i] = lift(d[i]);
            d[i + 1] = lift(d[i + 1]);
            d[i + 2] = lift(d[i + 2]);
          }
        }
        ctx.putImageData(imageData, 0, 0);
      }

      resolve({
        processedDataUrl: canvas.toDataURL("image/jpeg", 0.9),
        detectedQr,
      });
    };
    img.onerror = () => reject(new Error("Failed to read image"));
    img.src = dataUrl;
  });
}

/** Export scanned pages into a real multi-page downloadable PDF */
export function downloadPagesAsPdf(pages: ScannedPage[], filename = "trustpass-scan.pdf"): void {
  if (pages.length === 0) return;
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 10;

  pages.forEach((p, idx) => {
    if (idx > 0) pdf.addPage();
    pdf.setFillColor(255, 255, 255);
    pdf.rect(0, 0, pageW, pageH, "F");
    pdf.addImage(p.processedDataUrl, "JPEG", margin, margin, pageW - margin * 2, pageH - margin * 2 - 8, undefined, "FAST");
    pdf.setFontSize(8);
    pdf.setTextColor(120, 125, 135);
    pdf.text(`Scanned with TrustPass · Page ${idx + 1} of ${pages.length}`, margin, pageH - 4);
  });

  pdf.save(filename);
}

/** Export a sleek official-looking TrustPass PDF Certificate with embedded QR code */
export async function downloadCredentialPdf(
  cred: Credential,
  disclosed: { degree: boolean; issuer: boolean; year: boolean },
  qrPayload: string
): Promise<void> {
  const qrDataUrl = await generateQrDataUrl(qrPayload);
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const w = pdf.internal.pageSize.getWidth();
  const h = pdf.internal.pageSize.getHeight();

  // Crisp monochrome institutional frame
  pdf.setFillColor(255, 255, 255);
  pdf.rect(0, 0, w, h, "F");

  pdf.setDrawColor(11, 15, 23);
  pdf.setLineWidth(0.9);
  pdf.rect(12, 12, w - 24, h - 24);
  pdf.setDrawColor(210, 214, 222);
  pdf.setLineWidth(0.3);
  pdf.rect(15, 15, w - 30, h - 30);

  // Header
  pdf.setTextColor(11, 15, 23);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(22);
  pdf.text("TrustPass", 24, 34);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10);
  pdf.setTextColor(100, 108, 122);
  pdf.text("Proof Over Promises · Verifiable Credential Extract", 24, 41);

  // Selective disclosure badge line
  pdf.setDrawColor(225, 228, 234);
  pdf.line(24, 49, w - 24, 49);

  pdf.setTextColor(100, 108, 122);
  pdf.setFontSize(9);
  pdf.text("CREDENTIAL HOLDER", 24, 66);
  pdf.setTextColor(11, 15, 23);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(20);
  pdf.text(cred.holder, 24, 76);

  pdf.setTextColor(100, 108, 122);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.text("DISCLOSED CREDENTIAL", 24, 94);
  pdf.setTextColor(11, 15, 23);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.text(disclosed.degree ? cred.claims.degree : "[Withheld by student]", 24, 104);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(12);
  pdf.setTextColor(55, 65, 81);
  const metaParts: string[] = [];
  if (disclosed.issuer) metaParts.push(`Issuer: ${cred.issuer.name}`);
  if (disclosed.year) metaParts.push(`Year: ${cred.claims.year}`);
  pdf.text(metaParts.length ? metaParts.join("   ·   ") : "Issuer & year withheld by student", 24, 114);

  pdf.setFontSize(8.5);
  pdf.setTextColor(120, 126, 138);
  pdf.text("Grades and national ID remain strictly hidden inside the student wallet.", 24, 126);

  // Hash & registry proof footer
  pdf.setFillColor(246, 247, 249);
  pdf.rect(24, 142, 178, 34, "F");
  pdf.setFont("courier", "normal");
  pdf.setFontSize(8.5);
  pdf.setTextColor(31, 41, 55);
  pdf.text(`SHA-256 Hash: ${cred.hash.slice(0, 48)}`, 29, 152);
  pdf.text(`              ${cred.hash.slice(48)}`, 29, 158);
  pdf.text(`Registry ID:  ${cred.issuer.topic} (${cred.revoked ? "REVOKED" : "ACTIVE"})`, 29, 166);
  pdf.text(`Issued At:    ${cred.issuedAt}`, 29, 172);

  // Real scannable QR code on the right
  pdf.addImage(qrDataUrl, "PNG", w - 82, 62, 54, 54);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(90, 98, 112);
  pdf.text("Scan in TrustPass to verify", w - 55, 122, { align: "center" });

  pdf.save(`TrustPass-${cred.holder.replace(/\s+/g, "-")}-${cred.claims.year}.pdf`);
}
