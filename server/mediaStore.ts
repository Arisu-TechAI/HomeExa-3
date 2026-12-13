import crypto from "crypto";
import fs from "fs";
import path from "path";
import zlib from "zlib";
import {
  DATABASE_JSON_PATH,
  loadDatabaseJsonSync,
  saveDatabaseJsonSync,
  type DatabaseMediaEntry,
} from "../src/data/seedData.js";
import type { MediaFileMetadata } from "../src/types/marketplace.js";
import { isReadOnlyOnlineMode } from "./runtimeMode.js";

export type MediaPurpose =
  | "avatar"
  | "provider_document"
  | "service_image"
  | "completion_proof"
  | "review_photo"
  | "gallery";

export type MediaAccessScope = "public" | "restricted";

export interface StoredMediaRecord {
  id: string;
  ownerUserId: string;
  purpose: MediaPurpose;
  accessScope: MediaAccessScope;
  originalName: string;
  mimeType: string;
  originalBytes: number;
  storedBytes: number;
  buffer: Buffer;
  createdAt: string;
}

export interface EmbeddedBackupImage {
  path: string;
  filename: string;
  mimeType: string;
  base64: string;
}

export interface EmbeddedBackupMediaRow {
  id: string;
  ownerUserId: string;
  purpose: MediaPurpose;
  accessScope: MediaAccessScope;
  originalName: string;
  mimeType: string;
  originalBytes: number;
  storedBytes: number;
  compression: string;
  contentBase64: string;
  createdAt: string;
}

export interface MediaMetadataAdapter {
  getAll(): DatabaseMediaEntry[];
  findById(id: string): DatabaseMediaEntry | undefined;
  upsert(entry: DatabaseMediaEntry): void;
  replaceAll(entries: DatabaseMediaEntry[], scopeFilter?: "public" | "all"): void;
}

let boundAdapter: MediaMetadataAdapter | null = null;

export function bindMediaMetadataAdapter(adapter: MediaMetadataAdapter): void {
  boundAdapter = adapter;
}

function getMetadataAdapter(): MediaMetadataAdapter {
  if (boundAdapter) return boundAdapter;
  return {
    getAll() {
      const { state } = loadDatabaseJsonSync(DATABASE_JSON_PATH);
      return state.mediaFilesMetadata;
    },
    findById(id: string) {
      const { state } = loadDatabaseJsonSync(DATABASE_JSON_PATH);
      return state.mediaFilesMetadata.find((m) => m.id === id);
    },
    upsert(entry: DatabaseMediaEntry) {
      const { state } = loadDatabaseJsonSync(DATABASE_JSON_PATH);
      const idx = state.mediaFilesMetadata.findIndex((m) => m.id === entry.id);
      if (idx >= 0) {
        state.mediaFilesMetadata[idx] = entry;
      } else {
        state.mediaFilesMetadata.unshift(entry);
      }
      saveDatabaseJsonSync(state, DATABASE_JSON_PATH);
    },
    replaceAll(entries: DatabaseMediaEntry[], scopeFilter: "public" | "all" = "all") {
      const { state } = loadDatabaseJsonSync(DATABASE_JSON_PATH);
      if (scopeFilter === "public") {
        const restricted = state.mediaFilesMetadata.filter((m) => m.accessScope === "restricted");
        state.mediaFilesMetadata = [...entries, ...restricted];
      } else {
        state.mediaFilesMetadata = [...entries];
      }
      saveDatabaseJsonSync(state, DATABASE_JSON_PATH);
    },
  };
}

const ALLOWED_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

const IMAGE_EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const DOC_EXT_BY_MIME: Record<string, string> = {
  ...IMAGE_EXT_BY_MIME,
  "application/pdf": ".pdf",
};

const MIME_BY_IMAGE_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

const MAX_RAW_FILE_BYTES = 5 * 1024 * 1024;

export function getPublicUploadsDir(): string {
  return path.join(process.cwd(), "public", "uploads");
}

export function ensurePublicUploadsDir(): string {
  const dir = getPublicUploadsDir();
  if (!isReadOnlyOnlineMode()) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function getRestrictedUploadsDir(): string {
  return path.join(process.cwd(), "src", "data", "restricted-uploads");
}

export function ensureRestrictedUploadsDir(): string {
  const dir = getRestrictedUploadsDir();
  if (!isReadOnlyOnlineMode()) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function resolveConfinedUploadPath(filename: string): string | null {
  const trimmed = filename.trim();
  if (!trimmed || trimmed.includes("..") || trimmed.includes("/") || trimmed.includes("\\")) {
    return null;
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,180}$/.test(trimmed)) {
    return null;
  }
  const ext = path.extname(trimmed).toLowerCase();
  if (!MIME_BY_IMAGE_EXT[ext]) {
    return null;
  }
  const uploadsDir = path.resolve(getPublicUploadsDir());
  const resolved = path.resolve(uploadsDir, trimmed);
  if (!resolved.startsWith(uploadsDir + path.sep)) {
    return null;
  }
  return resolved;
}

function resolveRestrictedFilePath(filename: string): string | null {
  const trimmed = filename.trim();
  if (!trimmed || trimmed.includes("..") || trimmed.includes("/") || trimmed.includes("\\")) {
    return null;
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,180}$/.test(trimmed)) {
    return null;
  }
  const dir = path.resolve(getRestrictedUploadsDir());
  const resolved = path.resolve(dir, trimmed);
  if (!resolved.startsWith(dir + path.sep)) {
    return null;
  }
  return resolved;
}

export function parseBase64DataUrl(
  dataUrl: string,
): { mimeType: string; buffer: Buffer } | null {
  const trimmed = dataUrl.trim();
  if (/^blob:/i.test(trimmed)) return null;
  const match = /^data:([a-z0-9.+/-]+);base64,([A-Za-z0-9+/=]+)$/i.exec(trimmed);
  if (!match) return null;
  const mimeType = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  if (!ALLOWED_MIMES.has(mimeType)) return null;
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length === 0 || buffer.length > MAX_RAW_FILE_BYTES) return null;
  return { mimeType, buffer };
}

export async function saveDataUrlToPublicUpload(input: {
  dataUrl: string;
  ownerUserId: string;
  purpose: Exclude<MediaPurpose, "provider_document">;
  originalName?: string;
}): Promise<{
  id: string;
  filename: string;
  url: string;
  originalBytes: number;
  storedBytes: number;
  mimeType: string;
} | null> {
  if (isReadOnlyOnlineMode()) return null;
  const parsed = parseBase64DataUrl(input.dataUrl);
  if (!parsed) return null;
  const ext = IMAGE_EXT_BY_MIME[parsed.mimeType];
  if (!ext) return null;

  const uniqueToken = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  const safePrefix = input.purpose.replace(/[^a-z0-9_-]/gi, "");
  const filename = `${safePrefix}-${uniqueToken}${ext}`;
  const uploadsDir = ensurePublicUploadsDir();
  const targetPath = resolveConfinedUploadPath(filename);
  if (!targetPath || !targetPath.startsWith(path.resolve(uploadsDir) + path.sep)) {
    return null;
  }

  fs.writeFileSync(targetPath, parsed.buffer);

  const originalBytes = parsed.buffer.length;
  const id = `file-${uniqueToken}`;
  const now = new Date().toISOString();

  getMetadataAdapter().upsert({
    id,
    ownerUserId: input.ownerUserId,
    purpose: input.purpose,
    accessScope: "public",
    originalName: filename,
    storageFilename: filename,
    url: `/uploads/${filename}`,
    mimeType: parsed.mimeType,
    originalBytes,
    storedBytes: originalBytes,
    compression: "disk",
    createdAt: now,
  });

  return {
    id,
    filename,
    url: `/uploads/${filename}`,
    originalBytes,
    storedBytes: originalBytes,
    mimeType: parsed.mimeType,
  };
}

export async function saveDataUrlToMediaFile(input: {
  dataUrl: string;
  ownerUserId: string;
  purpose: MediaPurpose;
  accessScope: MediaAccessScope;
  originalName: string;
}): Promise<{
  id: string;
  url: string;
  originalBytes: number;
  storedBytes: number;
  mimeType: string;
} | null> {
  if (isReadOnlyOnlineMode()) return null;
  if (input.accessScope === "public" && input.purpose !== "provider_document") {
    const pub = await saveDataUrlToPublicUpload({
      dataUrl: input.dataUrl,
      ownerUserId: input.ownerUserId,
      purpose: input.purpose,
      originalName: input.originalName,
    });
    if (!pub) return null;
    return {
      id: pub.id,
      url: pub.url,
      originalBytes: pub.originalBytes,
      storedBytes: pub.storedBytes,
      mimeType: pub.mimeType,
    };
  }

  const parsed = parseBase64DataUrl(input.dataUrl);
  if (!parsed) return null;

  const uniqueToken = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  const id = `file-${uniqueToken}`;
  const ext = DOC_EXT_BY_MIME[parsed.mimeType] || ".bin";
  const storageFilename = `${id}${ext}`;
  const cleanName = input.originalName.trim().slice(0, 200) || `${input.purpose}-${id}${ext}`;
  const now = new Date().toISOString();

  ensureRestrictedUploadsDir();
  const targetPath = resolveRestrictedFilePath(storageFilename);
  if (!targetPath) return null;
  fs.writeFileSync(targetPath, parsed.buffer);

  const originalBytes = parsed.buffer.length;
  getMetadataAdapter().upsert({
    id,
    ownerUserId: input.ownerUserId,
    purpose: input.purpose,
    accessScope: input.accessScope,
    originalName: cleanName,
    storageFilename,
    url: `/api/files/${id}`,
    mimeType: parsed.mimeType,
    originalBytes,
    storedBytes: originalBytes,
    compression: "disk",
    createdAt: now,
  });

  return {
    id,
    url: `/api/files/${id}`,
    originalBytes,
    storedBytes: originalBytes,
    mimeType: parsed.mimeType,
  };
}

export async function getMediaFileById(id: string): Promise<StoredMediaRecord | null> {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) return null;
  const meta = getMetadataAdapter().findById(id);
  if (!meta) return null;

  const candidateName = meta.storageFilename || meta.originalName;
  const diskPath =
    meta.accessScope === "restricted"
      ? resolveRestrictedFilePath(candidateName)
      : resolveConfinedUploadPath(candidateName);

  if (!diskPath || !fs.existsSync(diskPath)) {
    return null;
  }

  try {
    const buffer = fs.readFileSync(diskPath);
    return {
      id: meta.id,
      ownerUserId: meta.ownerUserId,
      purpose: meta.purpose,
      accessScope: meta.accessScope,
      originalName: meta.originalName,
      mimeType: meta.mimeType,
      originalBytes: buffer.length,
      storedBytes: buffer.length,
      buffer,
      createdAt: meta.createdAt,
    };
  } catch {
    return null;
  }
}

export async function listMediaFilesMetadata(
  limit = 100,
  offset = 0,
): Promise<MediaFileMetadata[]> {
  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
  const safeOffset = Math.max(Number(offset) || 0, 0);
  const all = [...getMetadataAdapter().getAll()].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  return all.slice(safeOffset, safeOffset + safeLimit).map((row) => ({
    id: String(row.id),
    ownerUserId: String(row.ownerUserId),
    purpose: row.purpose,
    accessScope: row.accessScope,
    originalName: String(row.originalName),
    mimeType: String(row.mimeType),
    originalBytes: Number(row.originalBytes),
    storedBytes: Number(row.storedBytes),
    compression: String(row.compression || "disk"),
    createdAt: String(row.createdAt),
  }));
}

export function collectEmbeddedPublicImages(): EmbeddedBackupImage[] {
  const uploadsDir = getPublicUploadsDir();
  if (!fs.existsSync(uploadsDir)) return [];

  const entries = fs.readdirSync(uploadsDir, { withFileTypes: true });
  const images: EmbeddedBackupImage[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || entry.name.startsWith(".")) continue;
    const resolved = resolveConfinedUploadPath(entry.name);
    if (!resolved) continue;
    const ext = path.extname(entry.name).toLowerCase();
    const mimeType = MIME_BY_IMAGE_EXT[ext];
    if (!mimeType) continue;
    try {
      const buf = fs.readFileSync(resolved);
      if (buf.length === 0 || buf.length > MAX_RAW_FILE_BYTES) continue;
      images.push({
        path: `/uploads/${entry.name}`,
        filename: entry.name,
        mimeType,
        base64: buf.toString("base64"),
      });
    } catch {
      // Skip unreadable file
    }
  }

  return images;
}

export function restorePublicImageFromBase64(input: {
  filename?: string;
  path?: string;
  mimeType?: string;
  base64: string;
}): string | null {
  if (isReadOnlyOnlineMode()) return null;
  if (typeof input.base64 !== "string" || !input.base64.trim()) return null;

  let rawBase64 = input.base64.trim();
  let detectedMime = input.mimeType?.toLowerCase();
  if (rawBase64.startsWith("data:")) {
    const parsed = parseBase64DataUrl(rawBase64);
    if (!parsed || !IMAGE_EXT_BY_MIME[parsed.mimeType]) return null;
    rawBase64 = parsed.buffer.toString("base64");
    detectedMime = parsed.mimeType;
  }

  const candidateName =
    input.filename?.trim() ||
    (typeof input.path === "string" && input.path.startsWith("/uploads/")
      ? input.path.slice("/uploads/".length).trim()
      : "");

  const resolved = resolveConfinedUploadPath(candidateName);
  if (!resolved) return null;

  const ext = path.extname(candidateName).toLowerCase();
  const expectedMime = MIME_BY_IMAGE_EXT[ext];
  if (!expectedMime) return null;
  if (detectedMime && detectedMime !== "image/jpg" && !IMAGE_EXT_BY_MIME[detectedMime]) {
    return null;
  }

  const buffer = Buffer.from(rawBase64, "base64");
  if (buffer.length === 0 || buffer.length > MAX_RAW_FILE_BYTES) return null;

  ensurePublicUploadsDir();
  fs.writeFileSync(resolved, buffer);
  return `/uploads/${candidateName}`;
}

export function restoreBackupMediaEntryToDisk(
  row: Partial<EmbeddedBackupMediaRow>,
): DatabaseMediaEntry | null {
  if (!row || typeof row.id !== "string" || typeof row.mimeType !== "string") {
    return null;
  }
  const now = new Date().toISOString();
  const scope: MediaAccessScope = row.accessScope === "restricted" ? "restricted" : "public";
  const purpose: MediaPurpose = row.purpose || (scope === "restricted" ? "provider_document" : "gallery");
  const originalName = String(row.originalName || row.id);

  let rawBuffer: Buffer | null = null;
  if (typeof row.contentBase64 === "string" && row.contentBase64.trim().length > 0) {
    try {
      const decoded = Buffer.from(row.contentBase64, "base64");
      rawBuffer = row.compression === "gzip" ? zlib.gunzipSync(decoded) : decoded;
    } catch {
      rawBuffer = null;
    }
  }

  if (scope === "public") {
    const targetName =
      resolveConfinedUploadPath(originalName)
        ? originalName
        : `${purpose}-${row.id.replace(/^file-/, "")}${IMAGE_EXT_BY_MIME[row.mimeType] || ".jpg"}`;
    const targetPath = resolveConfinedUploadPath(targetName);
    if (
      !isReadOnlyOnlineMode() &&
      targetPath &&
      rawBuffer &&
      rawBuffer.length > 0 &&
      rawBuffer.length <= MAX_RAW_FILE_BYTES
    ) {
      ensurePublicUploadsDir();
      fs.writeFileSync(targetPath, rawBuffer);
    }
    const byteSize = rawBuffer?.length || Number(row.originalBytes || 0);
    return {
      id: String(row.id),
      ownerUserId: String(row.ownerUserId || "system"),
      purpose,
      accessScope: "public",
      originalName,
      storageFilename: targetName,
      url: `/uploads/${targetName}`,
      mimeType: String(row.mimeType),
      originalBytes: byteSize,
      storedBytes: byteSize,
      compression: "disk",
      createdAt: String(row.createdAt || now),
    };
  }

  const ext = DOC_EXT_BY_MIME[row.mimeType.toLowerCase()] || path.extname(originalName) || ".bin";
  const storageFilename = `${row.id}${ext}`;
  const restrictedPath = resolveRestrictedFilePath(storageFilename);
  if (
    restrictedPath &&
    rawBuffer &&
    rawBuffer.length > 0 &&
    rawBuffer.length <= MAX_RAW_FILE_BYTES
  ) {
    ensureRestrictedUploadsDir();
    fs.writeFileSync(restrictedPath, rawBuffer);
  }
  const byteSize = rawBuffer?.length || Number(row.originalBytes || 0);
  return {
    id: String(row.id),
    ownerUserId: String(row.ownerUserId || "system"),
    purpose,
    accessScope: "restricted",
    originalName,
    storageFilename,
    url: `/api/files/${row.id}`,
    mimeType: String(row.mimeType),
    originalBytes: byteSize,
    storedBytes: byteSize,
    compression: "disk",
    createdAt: String(row.createdAt || now),
  };
}

export async function collectAllMediaRowsForBackup(
  includeRestricted: boolean,
): Promise<EmbeddedBackupMediaRow[]> {
  const entries = getMetadataAdapter()
    .getAll()
    .filter((entry) => includeRestricted || entry.accessScope === "public")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const rows: EmbeddedBackupMediaRow[] = [];
  for (const entry of entries) {
    const candidateName = entry.storageFilename || entry.originalName;
    const diskPath =
      entry.accessScope === "restricted"
        ? resolveRestrictedFilePath(candidateName)
        : resolveConfinedUploadPath(candidateName);
    if (!diskPath || !fs.existsSync(diskPath)) continue;

    try {
      const buf = fs.readFileSync(diskPath);
      rows.push({
        id: String(entry.id),
        ownerUserId: String(entry.ownerUserId),
        purpose: entry.purpose,
        accessScope: entry.accessScope,
        originalName: String(entry.originalName),
        mimeType: String(entry.mimeType),
        originalBytes: buf.length,
        storedBytes: buf.length,
        compression: "none",
        contentBase64: buf.toString("base64"),
        createdAt: String(entry.createdAt),
      });
    } catch {
      // Skip unreadable file
    }
  }
  return rows;
}
