import { APP_CONFIG } from "../../appConfig.js";
import type {
  ActivityLogEntry,
  BookingOrder,
  GalleryDocumentationItem,
  MarketplaceService,
  MediaFileMetadata,
  OrderNotification,
  OrderStatus,
  ProviderAdminMessage,
  ProviderProfile,
  PublicUser,
  ServiceCategory,
  StorageSummary,
  TimePeriod,
  UserRole,
} from "../types/marketplace";
import {
  calculateBookingTotal,
  canChangeEmail,
  canTransitionOrderStatus,
  computeAdminMetrics,
  formatRemainingCooldown,
  isSafeAvatarUrl,
  sanitizeDocumentPreview,
  sanitizeImageDataUrl,
  sanitizeLocationCoords,
  validateProfileUpdateInput,
  validateProviderChatMessage,
  validateRegistrationInput,
} from "./marketplaceRules";

export const SANDBOX_DB_STORAGE_KEY = "homeexa_sandbox_db_v1";
export const SANDBOX_SESSION_STORAGE_KEY = "homeexa_sandbox_session_v1";
const SANDBOX_MARKER_TOKEN = "sandbox-session";

interface SandboxResetChallenge {
  email: string;
  userId: string;
  role: UserRole;
  code: string;
  expiresAt: number;
}

export interface SandboxDbState {
  readOnlyOnline: true;
  authConfig: {
    hasEnvAdminPasscode: boolean;
    adminClaimed: boolean;
  };
  adminPublicUser: PublicUser;
  baselineUserIdentifiers: Record<string, string>;
  baselineAdminIdentifiers: string[];
  userLocalPasswords: Record<string, string>;
  adminLocalPassword?: string;
  resetChallenges: SandboxResetChallenge[];
  storage: StorageSummary;
  users: PublicUser[];
  categories: ServiceCategory[];
  providers: ProviderProfile[];
  services: MarketplaceService[];
  orders: BookingOrder[];
  notifications: OrderNotification[];
  providerChats: ProviderAdminMessage[];
  galleryItems: GalleryDocumentationItem[];
  mediaFilesMetadata: MediaFileMetadata[];
  activityLogs: ActivityLogEntry[];
}

export interface SandboxActiveSession {
  userId: string;
  role: UserRole;
}

interface BaselineSnapshotPayload {
  readOnlyOnline: boolean;
  authConfig: {
    hasEnvAdminPasscode: boolean;
    adminClaimed: boolean;
  };
  adminPublicUser: PublicUser;
  storage: StorageSummary;
  data: {
    users: PublicUser[];
    categories: ServiceCategory[];
    providers: ProviderProfile[];
    services: MarketplaceService[];
    orders: BookingOrder[];
    notifications: OrderNotification[];
    providerChats: ProviderAdminMessage[];
    galleryItems: GalleryDocumentationItem[];
    mediaFilesMetadata: MediaFileMetadata[];
    activityLogs: ActivityLogEntry[];
  };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

let serverReportedReadOnly: boolean | null = null;
let baselineInitPromise: Promise<SandboxDbState> | null = null;

export function setServerReportedReadOnly(flag: boolean): void {
  serverReportedReadOnly = flag;
}

export function isSandboxOnlineMode(): boolean {
  if (serverReportedReadOnly !== null) {
    return serverReportedReadOnly;
  }
  const viteProd =
    typeof import.meta !== "undefined" &&
    Boolean((import.meta as { env?: { PROD?: boolean } }).env?.PROD);
  return viteProd;
}

export function resetSandboxRuntimeForTests(): void {
  serverReportedReadOnly = null;
  baselineInitPromise = null;
}

function getBrowserSessionStorage(): StorageLike | null {
  if (typeof window !== "undefined" && window.sessionStorage) {
    return window.sessionStorage;
  }
  return null;
}

function createId(prefix: string): string {
  const randomPart =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${randomPart}`;
}

function maskEmailAddress(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

export function buildSandboxStateFromBaseline(
  baseline: BaselineSnapshotPayload,
): SandboxDbState {
  const baselineUserIdentifiers: Record<string, string> = {};
  for (const u of baseline.data.users) {
    baselineUserIdentifiers[u.id] = u.email.toLowerCase();
  }
  const baselineAdminIdentifiers = [
    baseline.adminPublicUser.email.toLowerCase(),
    ...(baseline.adminPublicUser.username
      ? [baseline.adminPublicUser.username.toLowerCase()]
      : []),
  ];

  return {
    readOnlyOnline: true,
    authConfig: { ...baseline.authConfig },
    adminPublicUser: structuredClone(baseline.adminPublicUser),
    baselineUserIdentifiers,
    baselineAdminIdentifiers,
    userLocalPasswords: {},
    resetChallenges: [],
    storage: {
      ...baseline.storage,
      mode: "Sandbox Session Browser (sessionStorage)",
    },
    users: structuredClone(baseline.data.users),
    categories: structuredClone(baseline.data.categories),
    providers: structuredClone(baseline.data.providers),
    services: structuredClone(baseline.data.services),
    orders: structuredClone(baseline.data.orders),
    notifications: structuredClone(baseline.data.notifications),
    providerChats: structuredClone(baseline.data.providerChats),
    galleryItems: structuredClone(baseline.data.galleryItems),
    mediaFilesMetadata: structuredClone(baseline.data.mediaFilesMetadata),
    activityLogs: structuredClone(baseline.data.activityLogs),
  };
}

function readSandboxDb(storage: StorageLike | null): SandboxDbState | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(SANDBOX_DB_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SandboxDbState>;
    if (
      parsed &&
      Array.isArray(parsed.users) &&
      Array.isArray(parsed.categories) &&
      Array.isArray(parsed.providers) &&
      Array.isArray(parsed.services) &&
      Array.isArray(parsed.orders)
    ) {
      return parsed as SandboxDbState;
    }
  } catch {
    return null;
  }
  return null;
}

function writeSandboxDb(db: SandboxDbState, storage: StorageLike | null): void {
  if (!storage) return;
  try {
    storage.setItem(SANDBOX_DB_STORAGE_KEY, JSON.stringify(db));
  } catch {
    throw new Error(
      "Kapasitas penyimpanan sementara browser (sessionStorage) penuh. Hapus foto berukuran besar atau buka tab sesi baru.",
    );
  }
}

function readSandboxSession(storage: StorageLike | null): SandboxActiveSession | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(SANDBOX_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SandboxActiveSession>;
    if (
      parsed &&
      typeof parsed.userId === "string" &&
      (parsed.role === "customer" || parsed.role === "provider" || parsed.role === "admin")
    ) {
      return { userId: parsed.userId, role: parsed.role };
    }
  } catch {
    return null;
  }
  return null;
}

function writeSandboxSession(
  session: SandboxActiveSession | null,
  storage: StorageLike | null,
): void {
  if (!storage) return;
  if (!session) {
    storage.removeItem(SANDBOX_SESSION_STORAGE_KEY);
    return;
  }
  storage.setItem(SANDBOX_SESSION_STORAGE_KEY, JSON.stringify(session));
}

async function ensureSandboxDb(
  storage: StorageLike | null = getBrowserSessionStorage(),
): Promise<SandboxDbState> {
  const existing = readSandboxDb(storage);
  if (existing) return existing;

  if (!baselineInitPromise) {
    baselineInitPromise = fetch("/api/sandbox/baseline", {
      method: "GET",
      credentials: "include",
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error("Gagal mengambil data baseline marketplace.");
        }
        const baseline = (await res.json()) as BaselineSnapshotPayload;
        const fresh = buildSandboxStateFromBaseline(baseline);
        writeSandboxDb(fresh, storage);
        return fresh;
      })
      .finally(() => {
        baselineInitPromise = null;
      });
  }

  return baselineInitPromise;
}

function pushActivity(
  db: SandboxDbState,
  input: Omit<ActivityLogEntry, "id" | "createdAt">,
): void {
  db.activityLogs.unshift({
    id: createId("act"),
    createdAt: new Date().toISOString(),
    ...input,
  });
  if (db.activityLogs.length > 300) {
    db.activityLogs = db.activityLogs.slice(0, 300);
  }
}

function pushNotification(
  db: SandboxDbState,
  userId: string,
  title: string,
  message: string,
  type: OrderNotification["type"] = "info",
): void {
  db.notifications.unshift({
    id: createId("notif"),
    userId,
    title,
    message,
    type,
    read: false,
    createdAt: new Date().toISOString(),
  });
}

function listNotificationsForUser(db: SandboxDbState, userId: string): OrderNotification[] {
  return db.notifications
    .filter((n) => n.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function findUserByIdentifier(db: SandboxDbState, rawIdentifier: string): PublicUser | undefined {
  const clean = rawIdentifier.trim().toLowerCase();
  return db.users.find(
    (u) =>
      u.email.toLowerCase() === clean ||
      (u.username && u.username.toLowerCase() === clean),
  );
}

function isEmailTaken(db: SandboxDbState, email: string, excludeUserId?: string): boolean {
  const lower = email.trim().toLowerCase();
  return db.users.some((u) => u.id !== excludeUserId && u.email.toLowerCase() === lower);
}

function isUsernameTaken(db: SandboxDbState, username: string, excludeUserId?: string): boolean {
  const lower = username.trim().toLowerCase();
  if (!lower) return false;
  if (
    db.adminPublicUser.username?.toLowerCase() === lower &&
    excludeUserId !== "admin-root"
  ) {
    return true;
  }
  return db.users.some(
    (u) => u.id !== excludeUserId && u.username?.toLowerCase() === lower,
  );
}

function isAdminIdentifierMatch(db: SandboxDbState, rawIdentifier: string): boolean {
  const clean = rawIdentifier.trim().toLowerCase();
  return (
    clean === db.adminPublicUser.email.toLowerCase() ||
    (Boolean(db.adminPublicUser.username) &&
      clean === db.adminPublicUser.username?.toLowerCase()) ||
    db.baselineAdminIdentifiers.includes(clean)
  );
}

function getAuthenticatedSandboxUser(
  db: SandboxDbState,
  storage: StorageLike | null,
): PublicUser | null {
  const session = readSandboxSession(storage);
  if (!session) return null;
  if (session.role === "admin") {
    return db.adminPublicUser;
  }
  return db.users.find((u) => u.id === session.userId) ?? null;
}

function buildBootstrapPayload(db: SandboxDbState) {
  const activeProviders = db.providers.filter((p) => p.verificationStatus === "approved");
  const providerAreaById = new Map(db.providers.map((p) => [p.id, p.serviceArea]));
  const servicesWithLocation = db.services
    .filter((s) => s.active)
    .map((s) => ({
      ...s,
      location:
        s.location ||
        (s.providerId ? providerAreaById.get(s.providerId) : undefined) ||
        "Jabodetabek",
    }));
  const completedReviews = db.orders
    .filter((o) => o.status === "completed" && o.ratingGiven && o.reviewComment)
    .slice(0, 8)
    .map((o) => ({
      id: o.id,
      name: o.customerName,
      role: `${o.serviceName} · ${o.providerName}`,
      rating: o.ratingGiven ?? 5,
      quote: o.reviewComment ?? "",
      photoUrl: o.reviewPhotoUrl,
    }));

  return {
    readOnlyOnline: true,
    categories: db.categories.filter((c) => c.active),
    services: servicesWithLocation,
    providers: activeProviders,
    reviews: completedReviews,
    galleryItems:
      db.galleryItems.length > 0
        ? db.galleryItems
        : APP_CONFIG.gallery.map((g) => ({ ...g, isWorkDocumentation: false })),
    authConfig: { ...db.authConfig },
  };
}

export async function exportSandboxBackupSnapshot(
  storage: StorageLike | null = getBrowserSessionStorage(),
): Promise<Record<string, unknown>> {
  const db = await ensureSandboxDb(storage);
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    brand: APP_CONFIG.brandName,
    storage: {
      ...db.storage,
      totalFiles: db.mediaFilesMetadata.length,
      totalActivityLogs: db.activityLogs.length,
    },
    counts: {
      users: db.users.length,
      categories: db.categories.length,
      providers: db.providers.length,
      services: db.services.length,
      orders: db.orders.length,
      notifications: db.notifications.length,
      providerChats: db.providerChats.length,
      galleryItems: db.galleryItems.length,
      mediaFiles: db.mediaFilesMetadata.length,
      embeddedImages: 0,
      activityLogs: db.activityLogs.length,
    },
    data: {
      users: db.users,
      adminProfile: {
        username: db.adminPublicUser.username,
        name: db.adminPublicUser.name,
        email: db.adminPublicUser.email,
        phone: db.adminPublicUser.phone,
        address: db.adminPublicUser.address,
        avatarUrl: db.adminPublicUser.avatarUrl,
        emailUpdatedAt: db.adminPublicUser.emailUpdatedAt,
        createdAt: db.adminPublicUser.createdAt,
      },
      categories: db.categories,
      providers: db.providers,
      services: db.services,
      orders: db.orders,
      notifications: db.notifications,
      providerChats: db.providerChats,
      galleryItems: db.galleryItems,
      mediaFilesMetadata: db.mediaFilesMetadata,
      activityLogs: db.activityLogs,
    },
    embeddedImages: [],
    embeddedMediaFiles: [],
  };
}

export async function executeSandboxApiRequest<T>(
  url: string,
  options: {
    method?: string;
    body?: unknown;
  } = {},
  deps: {
    storage?: StorageLike | null;
    verifyServerCredentials?: (identifier: string, password: string) => Promise<{
      ok: boolean;
      error?: string;
      status?: number;
      user?: PublicUser;
      provider?: ProviderProfile;
      notifications?: OrderNotification[];
    }>;
    verifyServerPassword?: (identifier: string, password: string) => Promise<boolean>;
  } = {},
): Promise<T> {
  const storage = deps.storage !== undefined ? deps.storage : getBrowserSessionStorage();
  const method = (options.method ?? "GET").toUpperCase();
  const parsedUrl = new URL(url, "http://sandbox.local");
  const path = parsedUrl.pathname;
  const body = (options.body ?? {}) as Record<string, unknown>;

  const db = await ensureSandboxDb(storage);

  // 1. Public bootstrap
  if (method === "GET" && path === "/api/bootstrap") {
    return buildBootstrapPayload(db) as T;
  }

  // 2. Auth session check & logout
  if (method === "GET" && path === "/api/auth/me") {
    const user = getAuthenticatedSandboxUser(db, storage);
    if (!user) {
      throw new Error("Sesi tidak valid atau telah berakhir.");
    }
    const provider =
      user.role === "provider"
        ? db.providers.find((p) => p.userId === user.id)
        : undefined;
    const notifications = listNotificationsForUser(db, user.id);
    return {
      token: SANDBOX_MARKER_TOKEN,
      user,
      provider,
      notifications,
    } as T;
  }

  if (method === "POST" && path === "/api/auth/logout") {
    const user = getAuthenticatedSandboxUser(db, storage);
    writeSandboxSession(null, storage);
    if (user) {
      pushActivity(db, {
        actorUserId: user.id,
        actorRole: user.role,
        actorName: user.name,
        action: "AUTH_LOGOUT",
        entityType: "session",
        entityId: user.id,
        summary: `${user.name} keluar dari sesi sandbox.`,
      });
      writeSandboxDb(db, storage);
    }
    return { ok: true } as T;
  }

  // 3. Login (verifies local sandbox overrides first, then falls back read-only to server)
  if (method === "POST" && path === "/api/auth/login") {
    const rawIdentifier = String(body.identifier ?? body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (!rawIdentifier || !password) {
      throw new Error("Email/username dan kata sandi wajib diisi.");
    }

    if (isAdminIdentifierMatch(db, rawIdentifier)) {
      if (db.adminLocalPassword !== undefined) {
        if (db.adminLocalPassword !== password) {
          throw new Error("Kredensial Admin tidak sesuai.");
        }
        writeSandboxSession({ userId: "admin-root", role: "admin" }, storage);
        return {
          token: SANDBOX_MARKER_TOKEN,
          user: db.adminPublicUser,
          notifications: [],
        } as T;
      }

      const verifyRes = deps.verifyServerCredentials
        ? await deps.verifyServerCredentials(
            db.baselineAdminIdentifiers[0] ?? rawIdentifier,
            password,
          )
        : await fetch("/api/auth/login", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Requested-With": "XMLHttpRequest",
            },
            credentials: "include",
            body: JSON.stringify({
              identifier: db.baselineAdminIdentifiers[0] ?? rawIdentifier,
              password,
            }),
          }).then(async (r) => {
            const payload = (await r.json().catch(() => ({}))) as { error?: string; user?: PublicUser };
            return { ok: r.ok, status: r.status, error: payload.error, user: payload.user };
          });

      if (!verifyRes.ok) {
        throw new Error(verifyRes.error || "Kredensial Admin tidak sesuai.");
      }

      writeSandboxSession({ userId: "admin-root", role: "admin" }, storage);
      pushActivity(db, {
        actorUserId: "admin-root",
        actorRole: "admin",
        actorName: db.adminPublicUser.name,
        action: "AUTH_LOGIN",
        entityType: "session",
        entityId: "admin-root",
        summary: `${db.adminPublicUser.name} masuk ke Dashboard Admin (sesi sandbox).`,
      });
      writeSandboxDb(db, storage);
      return {
        token: SANDBOX_MARKER_TOKEN,
        user: db.adminPublicUser,
        notifications: [],
      } as T;
    }

    const existingUser = findUserByIdentifier(db, rawIdentifier);
    if (!existingUser) {
      throw new Error("Email/username atau kata sandi salah.");
    }

    const localOverridePass = db.userLocalPasswords[existingUser.id];
    if (localOverridePass !== undefined) {
      if (localOverridePass !== password) {
        throw new Error("Email/username atau kata sandi salah.");
      }
    } else if (db.baselineUserIdentifiers[existingUser.id]) {
      const serverLookup = db.baselineUserIdentifiers[existingUser.id];
      const verifyRes = deps.verifyServerCredentials
        ? await deps.verifyServerCredentials(serverLookup, password)
        : await fetch("/api/auth/login", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Requested-With": "XMLHttpRequest",
            },
            credentials: "include",
            body: JSON.stringify({ identifier: serverLookup, password }),
          }).then(async (r) => {
            const payload = (await r.json().catch(() => ({}))) as { error?: string };
            return { ok: r.ok, status: r.status, error: payload.error };
          });

      if (!verifyRes.ok) {
        throw new Error(verifyRes.error || "Email/username atau kata sandi salah.");
      }
    } else {
      throw new Error("Email/username atau kata sandi salah.");
    }

    if (existingUser.role === "customer" && existingUser.customerStatus === "suspended") {
      throw new Error("Akun Customer Anda sedang dinonaktifkan oleh Admin.");
    }

    const provider =
      existingUser.role === "provider"
        ? db.providers.find((p) => p.userId === existingUser.id)
        : undefined;
    writeSandboxSession({ userId: existingUser.id, role: existingUser.role }, storage);
    pushActivity(db, {
      actorUserId: existingUser.id,
      actorRole: existingUser.role,
      actorName: existingUser.name,
      action: "AUTH_LOGIN",
      entityType: "session",
      entityId: existingUser.id,
      summary: `${existingUser.name} (${existingUser.role}) masuk ke sesi sandbox.`,
    });
    writeSandboxDb(db, storage);
    return {
      token: SANDBOX_MARKER_TOKEN,
      user: existingUser,
      provider,
      notifications: listNotificationsForUser(db, existingUser.id),
    } as T;
  }

  // 4. Register (kept strictly inside visitor sessionStorage; images kept as Data URLs)
  if (method === "POST" && path === "/api/auth/register") {
    const role = body.role;
    if (role !== "customer" && role !== "provider") {
      throw new Error("Jenis akun harus Customer atau Provider.");
    }

    const errors = validateRegistrationInput({
      role,
      name: String(body.name ?? ""),
      email: String(body.email ?? ""),
      phone: String(body.phone ?? ""),
      password: String(body.password ?? ""),
      address: String(body.address ?? ""),
      specialty: body.specialty ? String(body.specialty) : undefined,
      categoryId: body.categoryId ? String(body.categoryId) : undefined,
      experienceYears: body.experienceYears !== undefined ? Number(body.experienceYears) : undefined,
      hourlyRate: body.hourlyRate !== undefined ? Number(body.hourlyRate) : undefined,
      documentName: body.documentName ? String(body.documentName) : undefined,
    });
    if (errors.length > 0) {
      throw new Error(errors[0]);
    }

    const normalizedEmail = String(body.email).trim().toLowerCase();
    const cleanUsername = String(body.username ?? "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, "");

    if (isEmailTaken(db, normalizedEmail) || normalizedEmail === db.adminPublicUser.email.toLowerCase()) {
      throw new Error("Email sudah terdaftar. Silakan masuk melalui halaman Login.");
    }
    if (cleanUsername && isUsernameTaken(db, cleanUsername)) {
      throw new Error("Username sudah digunakan akun lain.");
    }

    const userId = createId("usr");
    const now = new Date().toISOString();
    const newUser: PublicUser = {
      id: userId,
      username: cleanUsername || undefined,
      name: String(body.name).trim(),
      email: normalizedEmail,
      phone: String(body.phone).trim(),
      address: String(body.address).trim(),
      role,
      customerStatus: role === "customer" ? "active" : undefined,
      hasPassword: true,
      createdAt: now,
    };

    db.users.push(newUser);
    db.userLocalPasswords[userId] = String(body.password);

    let providerProfile: ProviderProfile | undefined;
    if (role === "provider") {
      const safePreview = sanitizeDocumentPreview(body.documentPreview);
      providerProfile = {
        id: createId("prov"),
        userId,
        displayName: newUser.name,
        categoryId: String(body.categoryId),
        specialty: String(body.specialty).trim(),
        experienceYears: Number(body.experienceYears),
        hourlyRate: Number(body.hourlyRate),
        serviceArea: String(body.serviceArea || newUser.address).trim(),
        bio: String(body.bio || `${body.specialty} berpengalaman dan terverifikasi.`).trim(),
        avatarUrl: "/src/assets/images/provider_portrait_regina_1796803096807.jpg",
        rating: 5.0,
        reviewCount: 0,
        available: true,
        verificationStatus: "pending_verification",
        documentName: String(body.documentName).trim(),
        documentType: String(body.documentType || "application/pdf"),
        documentPreview: safePreview,
        updatedAt: now,
      };
      db.providers.push(providerProfile);
      pushNotification(
        db,
        userId,
        "Pendaftaran Terkirim",
        "Dokumen dan profil Anda sedang menunggu pemeriksaan Admin HomeExa.",
        "info",
      );
    }

    pushActivity(db, {
      actorUserId: userId,
      actorRole: role,
      actorName: newUser.name,
      action: "AUTH_REGISTER",
      entityType: role === "provider" ? "provider" : "user",
      entityId: providerProfile?.id ?? userId,
      summary:
        role === "provider"
          ? `${newUser.name} mendaftar sebagai Penyedia Jasa (${providerProfile?.specialty}) di sesi sandbox.`
          : `${newUser.name} mendaftar sebagai Customer baru di sesi sandbox.`,
      metadata: { email: normalizedEmail, role },
    });

    writeSandboxSession({ userId, role }, storage);
    writeSandboxDb(db, storage);

    return {
      token: SANDBOX_MARKER_TOKEN,
      user: newUser,
      provider: providerProfile,
      notifications: listNotificationsForUser(db, userId),
      message:
        role === "customer"
          ? "Akun Customer berhasil dibuat di sesi sandbox."
          : "Pendaftaran Penyedia Jasa terkirim (sesi sandbox).",
      role,
      verificationStatus: providerProfile?.verificationStatus,
      email: normalizedEmail,
    } as T;
  }

  // 5. Admin first-run claim
  if (method === "POST" && path === "/api/auth/admin-claim") {
    if (db.authConfig.hasEnvAdminPasscode || db.authConfig.adminClaimed) {
      throw new Error("Akun Admin sudah diklaim sebelumnya.");
    }
    const cleanPassword = String(body.password ?? "");
    if (cleanPassword.length < 6) {
      throw new Error("Kata sandi Admin minimal 6 karakter.");
    }
    const cleanUsername = String(body.username || "admin").trim().toLowerCase();
    const cleanEmail = String(body.email || "admin@homeexa.id").trim().toLowerCase();
    const cleanName = String(body.name || "Administrator HomeExa").trim();

    db.authConfig.adminClaimed = true;
    db.adminLocalPassword = cleanPassword;
    db.adminPublicUser = {
      ...db.adminPublicUser,
      username: cleanUsername,
      email: cleanEmail,
      name: cleanName,
      hasPassword: true,
    };
    writeSandboxSession({ userId: "admin-root", role: "admin" }, storage);
    writeSandboxDb(db, storage);
    return {
      token: SANDBOX_MARKER_TOKEN,
      user: db.adminPublicUser,
      notifications: [],
    } as T;
  }

  // 6. Forgot password flow (isolated in sessionStorage)
  if (method === "POST" && path === "/api/auth/forgot-password/request") {
    const rawIdentifier = String(body.identifier ?? "").trim().toLowerCase();
    if (!rawIdentifier) {
      throw new Error("Masukkan email atau username terdaftar.");
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = Date.now() + 15 * 60_000;

    if (isAdminIdentifierMatch(db, rawIdentifier)) {
      db.resetChallenges = [
        ...db.resetChallenges.filter((c) => c.userId !== "admin-root"),
        {
          email: db.adminPublicUser.email.toLowerCase(),
          userId: "admin-root",
          role: "admin",
          code,
          expiresAt,
        },
      ];
      writeSandboxDb(db, storage);
      return {
        email: db.adminPublicUser.email,
        maskedEmail: maskEmailAddress(db.adminPublicUser.email),
        previewCode: code,
        expiresInMinutes: 15,
      } as T;
    }

    const user = findUserByIdentifier(db, rawIdentifier);
    if (!user) {
      throw new Error("Email atau username tidak ditemukan di database sesi.");
    }
    db.resetChallenges = [
      ...db.resetChallenges.filter((c) => c.userId !== user.id),
      {
        email: user.email.toLowerCase(),
        userId: user.id,
        role: user.role,
        code,
        expiresAt,
      },
    ];
    writeSandboxDb(db, storage);
    return {
      email: user.email,
      maskedEmail: maskEmailAddress(user.email),
      previewCode: code,
      expiresInMinutes: 15,
    } as T;
  }

  if (method === "POST" && path === "/api/auth/forgot-password/reset") {
    const cleanEmail = String(body.email ?? "").trim().toLowerCase();
    const cleanCode = String(body.code ?? "").trim();
    const cleanNew = String(body.newPassword ?? "");
    const cleanConfirm = String(body.confirmPassword ?? "");

    if (cleanNew.length < 6) {
      throw new Error("Password baru minimal 6 karakter.");
    }
    if (cleanNew !== cleanConfirm) {
      throw new Error("Konfirmasi password baru tidak cocok.");
    }

    const challenge = db.resetChallenges.find(
      (c) => c.email.toLowerCase() === cleanEmail && c.code === cleanCode,
    );
    if (!challenge || challenge.expiresAt < Date.now()) {
      throw new Error("Kode verifikasi salah atau sudah kedaluwarsa.");
    }

    if (challenge.role === "admin") {
      db.adminLocalPassword = cleanNew;
      db.adminPublicUser.hasPassword = true;
    } else {
      db.userLocalPasswords[challenge.userId] = cleanNew;
      const targetUser = db.users.find((u) => u.id === challenge.userId);
      if (targetUser) targetUser.hasPassword = true;
    }
    db.resetChallenges = db.resetChallenges.filter((c) => c.userId !== challenge.userId);
    writeSandboxDb(db, storage);
    return {
      ok: true,
      email: challenge.email,
      message: "Password baru disimpan untuk sesi sandbox browser Anda.",
    } as T;
  }

  // Authenticated routes
  const activeUser = getAuthenticatedSandboxUser(db, storage);
  if (!activeUser) {
    throw new Error("Silakan masuk terlebih dahulu untuk melanjutkan.");
  }

  // 7. Notifications read
  if (method === "POST" && path === "/api/notifications/read") {
    for (const notif of db.notifications) {
      if (notif.userId === activeUser.id) notif.read = true;
    }
    writeSandboxDb(db, storage);
    return { ok: true } as T;
  }

  // 8. Account profile & password update (Data URLs stored directly in sessionStorage)
  if (method === "PUT" && path === "/api/account/profile") {
    const cleanUsername =
      typeof body.username === "string"
        ? body.username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "")
        : undefined;
    const cleanName = String(body.name ?? "").trim();
    const cleanEmail = String(body.email ?? "").trim().toLowerCase();
    const cleanPhone = String(body.phone ?? "").trim();
    const cleanAddress = String(body.address ?? "").trim();
    const avatarUrl = body.avatarUrl;

    const validationErrors = validateProfileUpdateInput({
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      address: cleanAddress,
      role: activeUser.role,
    });
    if (validationErrors.length > 0) {
      throw new Error(validationErrors[0]);
    }

    if (avatarUrl !== undefined && typeof avatarUrl !== "string") {
      throw new Error("Format foto profil tidak valid.");
    }
    if (typeof avatarUrl === "string" && !isSafeAvatarUrl(avatarUrl)) {
      throw new Error(
        "Foto profil harus berupa file gambar PNG, JPG, WEBP, atau GIF maksimal 1,5 MB.",
      );
    }

    const isEmailChanging = cleanEmail !== activeUser.email.toLowerCase();
    if (cleanUsername && isUsernameTaken(db, cleanUsername, activeUser.id)) {
      throw new Error("Username tersebut sudah digunakan oleh akun lain.");
    }

    if (isEmailChanging) {
      const cooldown = canChangeEmail(activeUser.emailUpdatedAt);
      if (!cooldown.allowed) {
        throw new Error(
          `Email hanya dapat diubah setiap 1x24 jam. Anda dapat mengganti email kembali dalam ${formatRemainingCooldown(cooldown.remainingMs)}.`,
        );
      }
      const collidesWithAdmin =
        activeUser.role !== "admin" && cleanEmail === db.adminPublicUser.email.toLowerCase();
      if (isEmailTaken(db, cleanEmail, activeUser.id) || collidesWithAdmin) {
        throw new Error("Alamat email tersebut sudah digunakan oleh akun lain.");
      }
    }

    const resolvedAvatarUrl =
      typeof avatarUrl === "string" ? avatarUrl.trim() || undefined : activeUser.avatarUrl;
    const now = new Date().toISOString();

    if (activeUser.role === "admin") {
      db.adminPublicUser = {
        ...db.adminPublicUser,
        username: cleanUsername || db.adminPublicUser.username,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        address: cleanAddress,
        avatarUrl: resolvedAvatarUrl,
        emailUpdatedAt: isEmailChanging ? now : db.adminPublicUser.emailUpdatedAt,
      };
      pushActivity(db, {
        actorUserId: "admin-root",
        actorRole: "admin",
        actorName: cleanName,
        action: "PROFILE_UPDATE",
        entityType: "admin",
        entityId: "admin-root",
        summary: `${cleanName} memperbarui profil akun Admin (sesi sandbox).`,
      });
      writeSandboxDb(db, storage);
      return { user: db.adminPublicUser } as T;
    }

    const userRecord = db.users.find((u) => u.id === activeUser.id);
    if (!userRecord) {
      throw new Error("Akun pengguna tidak ditemukan.");
    }
    userRecord.name = cleanName;
    if (cleanUsername !== undefined) {
      userRecord.username = cleanUsername || undefined;
    }
    userRecord.phone = cleanPhone;
    userRecord.address = cleanAddress;
    if (typeof avatarUrl === "string") {
      userRecord.avatarUrl = resolvedAvatarUrl;
    }
    if (isEmailChanging) {
      userRecord.email = cleanEmail;
      userRecord.emailUpdatedAt = now;
    }

    let updatedProvider: ProviderProfile | undefined;
    if (userRecord.role === "provider") {
      updatedProvider = db.providers.find((p) => p.userId === userRecord.id);
      if (updatedProvider) {
        updatedProvider.displayName = cleanName;
        if (typeof avatarUrl === "string") {
          updatedProvider.avatarUrl =
            resolvedAvatarUrl || "/src/assets/images/provider_portrait_regina_1796803096807.jpg";
        }
        updatedProvider.updatedAt = now;
      }
    }

    pushActivity(db, {
      actorUserId: userRecord.id,
      actorRole: userRecord.role,
      actorName: userRecord.name,
      action: "PROFILE_UPDATE",
      entityType: "user",
      entityId: userRecord.id,
      summary: `${userRecord.name} memperbarui profil akun (sesi sandbox).`,
    });
    writeSandboxDb(db, storage);
    return { user: userRecord, provider: updatedProvider } as T;
  }

  if (method === "PUT" && path === "/api/account/password") {
    const cleanCurrent = String(body.currentPassword ?? "");
    const cleanNew = String(body.newPassword ?? "");
    const cleanConfirm = String(body.confirmPassword ?? "");
    if (cleanNew.length < 6) {
      throw new Error("Password baru minimal 6 karakter.");
    }
    if (cleanNew !== cleanConfirm) {
      throw new Error("Konfirmasi password baru tidak cocok.");
    }

    if (activeUser.hasPassword) {
      const localPass =
        activeUser.role === "admin"
          ? db.adminLocalPassword
          : db.userLocalPasswords[activeUser.id];
      if (localPass !== undefined) {
        if (localPass !== cleanCurrent) {
          throw new Error("Password saat ini tidak sesuai.");
        }
      } else {
        const baselineId =
          activeUser.role === "admin"
            ? db.baselineAdminIdentifiers[0] ?? activeUser.email
            : db.baselineUserIdentifiers[activeUser.id] ?? activeUser.email;
        const matched = deps.verifyServerPassword
          ? await deps.verifyServerPassword(baselineId, cleanCurrent)
          : await fetch("/api/auth/verify-password", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Requested-With": "XMLHttpRequest",
              },
              credentials: "include",
              body: JSON.stringify({ identifier: baselineId, password: cleanCurrent }),
            })
              .then((r) => r.json() as Promise<{ valid?: boolean }>)
              .then((d) => Boolean(d.valid))
              .catch(() => false);
        if (!matched) {
          throw new Error("Password saat ini tidak sesuai.");
        }
      }
    }

    if (activeUser.role === "admin") {
      db.adminLocalPassword = cleanNew;
      db.adminPublicUser.hasPassword = true;
    } else {
      db.userLocalPasswords[activeUser.id] = cleanNew;
      const targetUser = db.users.find((u) => u.id === activeUser.id);
      if (targetUser) targetUser.hasPassword = true;
    }
    writeSandboxDb(db, storage);
    return {
      ok: true,
      user: activeUser.role === "admin" ? db.adminPublicUser : activeUser,
      message: "Password diperbarui untuk sesi sandbox browser Anda (tidak mengubah database master).",
    } as T;
  }

  // 9. Customer bookings & reviews
  if (method === "GET" && path === "/api/bookings/mine") {
    const orders = db.orders
      .filter((o) => o.customerId === activeUser.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return {
      orders,
      notifications: listNotificationsForUser(db, activeUser.id),
    } as T;
  }

  if (method === "POST" && path === "/api/bookings") {
    if (activeUser.role !== "customer") {
      throw new Error("Hanya akun Customer yang dapat membuat pesanan.");
    }
    if (activeUser.customerStatus === "suspended") {
      throw new Error("Akun Customer Anda sedang dinonaktifkan.");
    }
    const service = db.services.find((s) => s.id === String(body.serviceId ?? ""));
    if (!service || !service.active) {
      throw new Error("Layanan yang dipilih tidak tersedia.");
    }

    const approvedProviders = db.providers.filter(
      (p) => p.verificationStatus === "approved" && p.available,
    );
    let chosenProvider: ProviderProfile | undefined;
    if (body.providerId && body.providerId !== "anyone") {
      chosenProvider = approvedProviders.find((p) => p.id === String(body.providerId));
    } else {
      chosenProvider =
        approvedProviders.find((p) => p.categoryId === service.categoryId) ??
        approvedProviders[0];
    }
    if (!chosenProvider) {
      throw new Error("Belum ada Penyedia Jasa terverifikasi yang tersedia.");
    }

    const safeHours = Math.max(1, Math.min(8, Number(body.hours ?? service.durationHours)));
    const selectedIds = Array.isArray(body.selectedAddOnIds)
      ? body.selectedAddOnIds.map(String)
      : [];
    const selectedAddOns = service.addOns.filter((a) => selectedIds.includes(a.id));
    const breakdown = calculateBookingTotal(service.price, safeHours, selectedAddOns);
    const cleanAddress = String(body.address ?? "").trim();
    if (cleanAddress.length < 6) {
      throw new Error("Mohon lengkapi alamat kunjungan minimal 6 karakter.");
    }

    const coords = sanitizeLocationCoords(body.locationCoords);
    const now = new Date().toISOString();
    const order: BookingOrder = {
      id: `ORD-${Math.floor(100000 + Math.random() * 900000)}`,
      customerId: activeUser.id,
      customerName: activeUser.name,
      customerPhone: activeUser.phone,
      providerId: chosenProvider.id,
      providerName: chosenProvider.displayName,
      serviceId: service.id,
      serviceName: service.name,
      categoryId: service.categoryId,
      bookingDate: String(body.bookingDate ?? now.slice(0, 10)),
      timePeriod: (body.timePeriod as TimePeriod) ?? "Morning",
      timeSlot: String(body.timeSlot ?? "08:00 am"),
      hours: safeHours,
      address: cleanAddress,
      ...(coords ? { locationCoords: coords } : {}),
      notes: String(body.notes ?? "").trim(),
      selectedAddOns,
      baseSubtotal: breakdown.baseSubtotal,
      addOnsSubtotal: breakdown.addOnsSubtotal,
      platformFee: breakdown.platformFee,
      totalAmount: breakdown.totalAmount,
      paymentMethod: String(body.paymentMethod ?? "QRIS Instan"),
      status: "pending_payment",
      createdAt: now,
      updatedAt: now,
    };

    db.orders.unshift(order);
    pushActivity(db, {
      actorUserId: activeUser.id,
      actorRole: "customer",
      actorName: activeUser.name,
      action: "ORDER_CREATE",
      entityType: "order",
      entityId: order.id,
      summary: `${activeUser.name} membuat pesanan ${order.serviceName} (${order.id}) di sesi sandbox.`,
    });
    writeSandboxDb(db, storage);
    return { order } as T;
  }

  const payMatch = /^\/api\/bookings\/([^/]+)\/pay$/.exec(path);
  if (method === "POST" && payMatch) {
    const order = db.orders.find((o) => o.id === payMatch[1]);
    if (!order || order.customerId !== activeUser.id) {
      throw new Error("Pesanan tidak ditemukan.");
    }
    const simulateFailure = Boolean(body.simulateFailure);
    const now = new Date().toISOString();
    if (body.paymentMethod) {
      order.paymentMethod = String(body.paymentMethod);
    }
    if (simulateFailure) {
      order.status = "payment_failed";
      order.updatedAt = now;
      writeSandboxDb(db, storage);
      throw new Error("Pembayaran gagal diproses (simulasi). Silakan ulangi pembayaran.");
    }
    if (!canTransitionOrderStatus(order.status, "waiting_provider")) {
      throw new Error("Status pesanan tidak dapat dibayar pada tahap ini.");
    }
    order.status = "waiting_provider";
    order.updatedAt = now;
    const provider = db.providers.find((p) => p.id === order.providerId);
    if (provider) {
      pushNotification(
        db,
        provider.userId,
        "Pesanan Baru Masuk",
        `${order.customerName} memesan ${order.serviceName} pada ${order.bookingDate} (${order.timeSlot}).`,
        "info",
      );
    }
    pushNotification(
      db,
      activeUser.id,
      "Pembayaran Berhasil",
      `Pesanan ${order.id} telah diteruskan ke ${order.providerName}.`,
      "success",
    );
    writeSandboxDb(db, storage);
    return { order } as T;
  }

  const reassignMatch = /^\/api\/bookings\/([^/]+)\/reassign$/.exec(path);
  if (method === "POST" && reassignMatch) {
    const order = db.orders.find((o) => o.id === reassignMatch[1]);
    if (!order || order.customerId !== activeUser.id) {
      throw new Error("Pesanan tidak ditemukan.");
    }
    if (order.status !== "rejected_by_provider") {
      throw new Error("Pesanan hanya dapat dialihkan setelah ditolak oleh penyedia sebelumnya.");
    }
    const nextProvider = db.providers.find(
      (p) => p.id === String(body.providerId ?? "") && p.verificationStatus === "approved",
    );
    if (!nextProvider) {
      throw new Error("Penyedia jasa pengganti tidak valid.");
    }
    order.providerId = nextProvider.id;
    order.providerName = nextProvider.displayName;
    order.rejectionReason = undefined;
    order.status = "waiting_provider";
    order.updatedAt = new Date().toISOString();
    pushNotification(
      db,
      nextProvider.userId,
      "Pesanan Pengalihan Masuk",
      `${order.customerName} memilih Anda untuk ${order.serviceName}.`,
      "info",
    );
    writeSandboxDb(db, storage);
    return { order } as T;
  }

  const cancelMatch = /^\/api\/bookings\/([^/]+)\/cancel$/.exec(path);
  if (method === "PATCH" && cancelMatch) {
    const order = db.orders.find((o) => o.id === cancelMatch[1]);
    if (!order || order.customerId !== activeUser.id) {
      throw new Error("Pesanan tidak ditemukan.");
    }
    if (!canTransitionOrderStatus(order.status, "cancelled")) {
      throw new Error("Pesanan yang sudah selesai atau sedang dikerjakan tidak dapat dibatalkan.");
    }
    order.status = "cancelled";
    order.updatedAt = new Date().toISOString();
    writeSandboxDb(db, storage);
    return { order } as T;
  }

  const reviewMatch = /^\/api\/bookings\/([^/]+)\/review$/.exec(path);
  if (method === "POST" && reviewMatch) {
    const order = db.orders.find((o) => o.id === reviewMatch[1]);
    if (!order || order.customerId !== activeUser.id) {
      throw new Error("Pesanan tidak ditemukan.");
    }
    if (order.status !== "completed") {
      throw new Error("Ulasan hanya dapat dikirim setelah layanan berstatus selesai.");
    }
    const ratingVal = Math.max(1, Math.min(5, Number(body.rating ?? 5)));
    order.ratingGiven = ratingVal;
    order.reviewComment = String(body.comment ?? "").trim() || "Pelayanan memuaskan dan rapi.";
    if (body.reviewPhotoUrl) {
      const safePhoto = sanitizeImageDataUrl(body.reviewPhotoUrl);
      if (safePhoto) {
        order.reviewPhotoUrl = safePhoto;
      }
    }
    order.updatedAt = new Date().toISOString();

    const completedWithRatings = db.orders.filter(
      (o) => o.providerId === order.providerId && typeof o.ratingGiven === "number",
    );
    const provider = db.providers.find((p) => p.id === order.providerId);
    if (provider && completedWithRatings.length > 0) {
      const avg =
        completedWithRatings.reduce((sum, o) => sum + (o.ratingGiven ?? 5), 0) /
        completedWithRatings.length;
      provider.rating = Number(avg.toFixed(1));
      provider.reviewCount = completedWithRatings.length;
    }
    writeSandboxDb(db, storage);
    return { order } as T;
  }

  // 10. Provider workspace endpoints
  if (method === "GET" && path === "/api/provider/dashboard") {
    if (activeUser.role !== "provider") {
      throw new Error("Hanya akun Penyedia Jasa yang dapat mengakses dashboard ini.");
    }
    const provider = db.providers.find((p) => p.userId === activeUser.id);
    if (!provider) {
      throw new Error("Profil Penyedia Jasa tidak ditemukan.");
    }
    const orders = db.orders
      .filter((o) => o.providerId === provider.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const services = db.services.filter((s) => s.providerId === provider.id);
    const chatCount = db.providerChats.filter((c) => c.providerId === provider.id).length;
    return {
      provider,
      orders,
      services,
      categories: db.categories,
      notifications: listNotificationsForUser(db, activeUser.id),
      chatCount,
    } as T;
  }

  if (method === "POST" && path === "/api/provider/resubmit") {
    if (activeUser.role !== "provider") {
      throw new Error("Akses ditolak.");
    }
    const provider = db.providers.find((p) => p.userId === activeUser.id);
    if (!provider) {
      throw new Error("Profil Penyedia Jasa tidak ditemukan.");
    }
    provider.categoryId = String(body.categoryId || provider.categoryId);
    provider.specialty = String(body.specialty || provider.specialty).trim();
    provider.experienceYears = Number(body.experienceYears ?? provider.experienceYears);
    provider.hourlyRate = Number(body.hourlyRate ?? provider.hourlyRate);
    provider.serviceArea = String(body.serviceArea || provider.serviceArea).trim();
    provider.bio = String(body.bio || provider.bio).trim();
    if (body.documentName) {
      provider.documentName = String(body.documentName).trim();
    }
    if (body.documentType) {
      provider.documentType = String(body.documentType);
    }
    const safeDoc = sanitizeDocumentPreview(body.documentPreview);
    if (safeDoc) {
      provider.documentPreview = safeDoc;
    }
    provider.verificationStatus = "pending_verification";
    provider.rejectionReason = undefined;
    provider.updatedAt = new Date().toISOString();
    writeSandboxDb(db, storage);
    return { provider } as T;
  }

  if (method === "PUT" && path === "/api/provider/profile") {
    if (activeUser.role !== "provider") {
      throw new Error("Akses ditolak.");
    }
    const provider = db.providers.find((p) => p.userId === activeUser.id);
    if (!provider) {
      throw new Error("Profil Penyedia Jasa tidak ditemukan.");
    }
    if (body.avatarUrl !== undefined && typeof body.avatarUrl === "string") {
      if (!isSafeAvatarUrl(body.avatarUrl)) {
        throw new Error("Format foto profil tidak valid.");
      }
      provider.avatarUrl =
        body.avatarUrl.trim() || "/src/assets/images/provider_portrait_regina_1796803096807.jpg";
      activeUser.avatarUrl = body.avatarUrl.trim() || undefined;
    }
    if (body.displayName) {
      provider.displayName = String(body.displayName).trim();
      activeUser.name = provider.displayName;
    }
    if (body.specialty) provider.specialty = String(body.specialty).trim();
    if (body.hourlyRate !== undefined) provider.hourlyRate = Number(body.hourlyRate);
    if (body.serviceArea) provider.serviceArea = String(body.serviceArea).trim();
    if (body.bio !== undefined) provider.bio = String(body.bio).trim();
    if (typeof body.available === "boolean") provider.available = body.available;
    provider.updatedAt = new Date().toISOString();
    writeSandboxDb(db, storage);
    return { provider, user: activeUser } as T;
  }

  if (method === "POST" && path === "/api/provider/services") {
    if (activeUser.role !== "provider") {
      throw new Error("Akses ditolak.");
    }
    const provider = db.providers.find((p) => p.userId === activeUser.id);
    if (!provider || provider.verificationStatus !== "approved") {
      throw new Error("Akun Mitra harus terverifikasi Admin terlebih dahulu untuk menambah layanan.");
    }
    const newService: MarketplaceService = {
      id: createId("srv"),
      categoryId: String(body.categoryId || provider.categoryId),
      providerId: provider.id,
      location: String(body.location || provider.serviceArea).trim(),
      name: String(body.name ?? "").trim(),
      price: Math.max(25000, Number(body.price ?? provider.hourlyRate)),
      unit: String(body.unit ?? "jam"),
      durationHours: Number(body.durationHours ?? 2),
      rating: provider.rating || 5,
      reviewCount: 0,
      description: String(body.description ?? "").trim(),
      image:
        sanitizeImageDataUrl(body.image) ||
        "/assets/aistudio/Gambar_1_090f4dfa.jpeg",
      active: true,
      addOns: [],
    };
    db.services.unshift(newService);
    writeSandboxDb(db, storage);
    return { service: newService } as T;
  }

  const provServiceMatch = /^\/api\/provider\/services\/([^/]+)$/.exec(path);
  if (provServiceMatch && (method === "PATCH" || method === "DELETE")) {
    if (activeUser.role !== "provider") {
      throw new Error("Akses ditolak.");
    }
    const provider = db.providers.find((p) => p.userId === activeUser.id);
    const serviceIdx = db.services.findIndex(
      (s) => s.id === provServiceMatch[1] && s.providerId === provider?.id,
    );
    if (serviceIdx < 0) {
      throw new Error("Layanan tidak ditemukan.");
    }
    if (method === "DELETE") {
      db.services.splice(serviceIdx, 1);
      writeSandboxDb(db, storage);
      return { ok: true } as T;
    }
    const srv = db.services[serviceIdx];
    if (body.name !== undefined) srv.name = String(body.name).trim();
    if (body.categoryId !== undefined) srv.categoryId = String(body.categoryId);
    if (body.location !== undefined) srv.location = String(body.location).trim();
    if (body.price !== undefined) srv.price = Math.max(25000, Number(body.price));
    if (body.unit !== undefined) srv.unit = String(body.unit);
    if (body.description !== undefined) srv.description = String(body.description).trim();
    if (typeof body.active === "boolean") srv.active = body.active;
    if (typeof body.image === "string") {
      const safeDataUrl = sanitizeImageDataUrl(body.image);
      if (safeDataUrl) {
        srv.image = safeDataUrl;
      } else if (isSafeAvatarUrl(body.image)) {
        srv.image = body.image.trim();
      }
    }
    writeSandboxDb(db, storage);
    return { service: srv } as T;
  }

  const provOrderMatch = /^\/api\/provider\/orders\/([^/]+)$/.exec(path);
  if (method === "PATCH" && provOrderMatch) {
    if (activeUser.role !== "provider") {
      throw new Error("Akses ditolak.");
    }
    const provider = db.providers.find((p) => p.userId === activeUser.id);
    const order = db.orders.find(
      (o) => o.id === provOrderMatch[1] && o.providerId === provider?.id,
    );
    if (!order || !provider) {
      throw new Error("Pesanan tidak ditemukan.");
    }
    const nextStatus = body.status as OrderStatus;
    if (!canTransitionOrderStatus(order.status, nextStatus)) {
      throw new Error("Transisi status pesanan tidak diizinkan.");
    }
    const now = new Date().toISOString();
    order.status = nextStatus;
    order.updatedAt = now;
    if (nextStatus === "rejected_by_provider") {
      order.rejectionReason = String(body.rejectionReason ?? "Jadwal penyedia penuh.").trim();
      pushNotification(
        db,
        order.customerId,
        "Pesanan Ditolak Penyedia",
        `${provider.displayName} menolak pesanan ${order.id}: ${order.rejectionReason}`,
        "warning",
      );
    } else if (nextStatus === "accepted") {
      pushNotification(
        db,
        order.customerId,
        "Pesanan Diterima",
        `${provider.displayName} telah menerima pesanan ${order.serviceName}.`,
        "success",
      );
    } else if (nextStatus === "in_progress") {
      pushNotification(
        db,
        order.customerId,
        "Layanan Sedang Dikerjakan",
        `${provider.displayName} telah tiba dan memulai pengerjaan.`,
        "info",
      );
    } else if (nextStatus === "completed") {
      const safeProof = sanitizeImageDataUrl(body.completionProofUrl);
      if (safeProof) {
        order.completionProofUrl = safeProof;
        const cat = db.categories.find((c) => c.id === order.categoryId);
        db.galleryItems.unshift({
          id: createId("gal"),
          title: `${order.serviceName} · ${provider.displayName}`,
          category: cat?.name ?? "Dokumentasi Layanan",
          categoryId: order.categoryId,
          caption: String(body.completionNote ?? "Pekerjaan selesai dengan rapi.").trim(),
          image: safeProof,
          providerName: provider.displayName,
          serviceName: order.serviceName,
          createdAt: now,
          isWorkDocumentation: true,
        });
      }
      order.completionNote = String(body.completionNote ?? "").trim() || undefined;
      order.completedAt = now;
      pushNotification(
        db,
        order.customerId,
        "Layanan Selesai",
        `Pesanan ${order.id} selesai. Silakan berikan rating dan ulasan Anda.`,
        "success",
      );
    }
    writeSandboxDb(db, storage);
    return { order } as T;
  }

  // 11. Provider <-> Admin chat
  const chatMatch = /^\/api\/provider-chats\/([^/]+)$/.exec(path);
  if (chatMatch) {
    const provider = db.providers.find((p) => p.id === chatMatch[1]);
    if (!provider) {
      throw new Error("Data Penyedia Jasa tidak ditemukan.");
    }
    const isAuthorized =
      activeUser.role === "admin" ||
      (activeUser.role === "provider" && provider.userId === activeUser.id);
    if (!isAuthorized) {
      throw new Error("Anda tidak memiliki akses ke ruang chat ini.");
    }
    if (method === "GET") {
      const messages = db.providerChats
        .filter((c) => c.providerId === provider.id)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      return { provider, messages } as T;
    }
    if (method === "POST") {
      const msgErr = validateProviderChatMessage(body.message);
      if (msgErr) throw new Error(msgErr);
      const entry: ProviderAdminMessage = {
        id: createId("chat"),
        providerId: provider.id,
        senderRole: activeUser.role === "admin" ? "admin" : "provider",
        senderUserId: activeUser.id,
        senderName: activeUser.role === "admin" ? activeUser.name : provider.displayName,
        message: String(body.message).trim(),
        createdAt: new Date().toISOString(),
      };
      db.providerChats.push(entry);
      if (activeUser.role === "admin") {
        pushNotification(
          db,
          provider.userId,
          "Pesan Baru dari Admin HomeExa",
          entry.message.slice(0, 120),
          "info",
        );
      }
      writeSandboxDb(db, storage);
      return { message: entry } as T;
    }
  }

  // 12. Admin workspace endpoints
  if (path.startsWith("/api/admin/")) {
    if (activeUser.role !== "admin") {
      throw new Error("Akses khusus Administrator HomeExa.");
    }

    if (method === "GET" && path === "/api/admin/overview") {
      const customers = db.users.filter((u) => u.role === "customer");
      const providerChatCounts: Record<string, number> = {};
      for (const msg of db.providerChats) {
        providerChatCounts[msg.providerId] = (providerChatCounts[msg.providerId] ?? 0) + 1;
      }
      return {
        customers,
        providers: db.providers,
        categories: db.categories,
        services: db.services,
        orders: db.orders.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        galleryItems: db.galleryItems,
        report: computeAdminMetrics(db.orders, db.users, db.providers, db.categories),
        providerChatCounts,
        storage: {
          ...db.storage,
          totalFiles: db.mediaFilesMetadata.length,
          totalActivityLogs: db.activityLogs.length,
        },
      } as T;
    }

    if (method === "GET" && path === "/api/admin/activity-logs") {
      const limit = Number(parsedUrl.searchParams.get("limit") || 40);
      const offset = Number(parsedUrl.searchParams.get("offset") || 0);
      const roleFilter = parsedUrl.searchParams.get("role") || "all";
      const q = (parsedUrl.searchParams.get("query") || "").trim().toLowerCase();
      let filtered = [...db.activityLogs];
      if (roleFilter !== "all") {
        filtered = filtered.filter((l) => l.actorRole === roleFilter);
      }
      if (q) {
        filtered = filtered.filter(
          (l) =>
            l.summary.toLowerCase().includes(q) ||
            l.actorName.toLowerCase().includes(q) ||
            l.action.toLowerCase().includes(q),
        );
      }
      const logs = filtered.slice(offset, offset + limit);
      return {
        logs,
        total: filtered.length,
        hasMore: offset + logs.length < filtered.length,
        storage: {
          ...db.storage,
          totalFiles: db.mediaFilesMetadata.length,
          totalActivityLogs: db.activityLogs.length,
        },
        mediaFiles: db.mediaFilesMetadata.slice(0, 100),
      } as T;
    }

    if (method === "POST" && path === "/api/admin/database/test") {
      return {
        ok: true,
        dialect: db.storage.dialect,
        mode: "Sandbox Session Browser (read-only master database.json)",
        externalConnected: false,
        sslEnabled: false,
        latencyMs: 2,
        checkedAt: new Date().toISOString(),
      } as T;
    }

    const verifyProvMatch = /^\/api\/admin\/providers\/([^/]+)\/verify$/.exec(path);
    if (method === "PATCH" && verifyProvMatch) {
      const provider = db.providers.find((p) => p.id === verifyProvMatch[1]);
      if (!provider) throw new Error("Mitra tidak ditemukan.");
      const status = body.status as ProviderProfile["verificationStatus"];
      provider.verificationStatus = status;
      provider.rejectionReason =
        status === "rejected"
          ? String(body.rejectionReason ?? "Dokumen belum memenuhi syarat.").trim()
          : undefined;
      provider.updatedAt = new Date().toISOString();
      pushNotification(
        db,
        provider.userId,
        status === "approved" ? "Akun Mitra Disetujui" : "Verifikasi Perlu Revisi",
        status === "approved"
          ? "Selamat! Akun Anda aktif dan siap menerima pesanan."
          : provider.rejectionReason || "Silakan periksa kembali dokumen Anda.",
        status === "approved" ? "success" : "warning",
      );
      writeSandboxDb(db, storage);
      return { provider } as T;
    }

    const customerMatch = /^\/api\/admin\/customers\/([^/]+)$/.exec(path);
    if (method === "PATCH" && customerMatch) {
      const customer = db.users.find(
        (u) => u.id === customerMatch[1] && u.role === "customer",
      );
      if (!customer) throw new Error("Akun Customer tidak ditemukan.");
      customer.customerStatus = body.status === "suspended" ? "suspended" : "active";
      writeSandboxDb(db, storage);
      return { customer } as T;
    }

    if (method === "POST" && path === "/api/admin/categories") {
      const name = String(body.name ?? "").trim();
      const summary = String(body.summary ?? "").trim();
      if (!name) throw new Error("Nama kategori wajib diisi.");
      const slug = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const category: ServiceCategory = {
        id: slug || createId("cat"),
        name,
        slug: slug || createId("cat"),
        summary,
        active: true,
      };
      db.categories.push(category);
      writeSandboxDb(db, storage);
      return { category } as T;
    }

    const catMatch = /^\/api\/admin\/categories\/([^/]+)$/.exec(path);
    if (method === "PATCH" && catMatch) {
      const cat = db.categories.find((c) => c.id === catMatch[1]);
      if (!cat) throw new Error("Kategori tidak ditemukan.");
      if (body.name !== undefined) cat.name = String(body.name).trim();
      if (body.summary !== undefined) cat.summary = String(body.summary).trim();
      if (typeof body.active === "boolean") cat.active = body.active;
      writeSandboxDb(db, storage);
      return { category: cat } as T;
    }

    if (method === "POST" && path === "/api/admin/services") {
      const srv: MarketplaceService = {
        id: createId("srv"),
        categoryId: String(body.categoryId || db.categories[0]?.id || "home-cleaning"),
        providerId: body.providerId ? String(body.providerId) : undefined,
        location: String(body.location || "Jabodetabek").trim(),
        name: String(body.name ?? "").trim(),
        price: Math.max(25000, Number(body.price ?? 125000)),
        unit: String(body.unit ?? "jam"),
        durationHours: 2,
        rating: 5.0,
        reviewCount: 0,
        description: String(body.description ?? "").trim(),
        image:
          sanitizeImageDataUrl(body.image) ||
          "/assets/aistudio/Gambar_1_090f4dfa.jpeg",
        active: true,
        addOns: [],
      };
      db.services.unshift(srv);
      writeSandboxDb(db, storage);
      return { service: srv } as T;
    }

    const adminSrvMatch = /^\/api\/admin\/services\/([^/]+)$/.exec(path);
    if (adminSrvMatch && (method === "PATCH" || method === "DELETE")) {
      const idx = db.services.findIndex((s) => s.id === adminSrvMatch[1]);
      if (idx < 0) throw new Error("Layanan tidak ditemukan.");
      if (method === "DELETE") {
        db.services.splice(idx, 1);
        writeSandboxDb(db, storage);
        return { ok: true } as T;
      }
      const srv = db.services[idx];
      if (body.name !== undefined) srv.name = String(body.name).trim();
      if (body.categoryId !== undefined) srv.categoryId = String(body.categoryId);
      if (body.providerId !== undefined) srv.providerId = body.providerId ? String(body.providerId) : undefined;
      if (body.location !== undefined) srv.location = String(body.location).trim();
      if (body.price !== undefined) srv.price = Math.max(25000, Number(body.price));
      if (body.unit !== undefined) srv.unit = String(body.unit);
      if (body.description !== undefined) srv.description = String(body.description).trim();
      if (typeof body.active === "boolean") srv.active = body.active;
      if (typeof body.image === "string") {
        const safeDataUrl = sanitizeImageDataUrl(body.image);
        if (safeDataUrl) {
          srv.image = safeDataUrl;
        } else if (isSafeAvatarUrl(body.image)) {
          srv.image = body.image.trim();
        }
      }
      writeSandboxDb(db, storage);
      return { service: srv } as T;
    }

    if (method === "POST" && path === "/api/admin/gallery") {
      const safeImage = sanitizeImageDataUrl(body.image);
      if (!safeImage) {
        throw new Error("Pilih file gambar galeri yang valid (JPG/PNG/WEBP/GIF).");
      }
      const item: GalleryDocumentationItem = {
        id: createId("gal"),
        title: String(body.title ?? "").trim(),
        categoryId: body.categoryId ? String(body.categoryId) : undefined,
        category: String(body.category ?? "Dokumentasi Layanan"),
        caption: String(body.caption ?? "").trim(),
        image: safeImage,
        createdAt: new Date().toISOString(),
        isWorkDocumentation: false,
      };
      db.galleryItems.unshift(item);
      writeSandboxDb(db, storage);
      return { item } as T;
    }

    const galMatch = /^\/api\/admin\/gallery\/([^/]+)$/.exec(path);
    if (method === "DELETE" && galMatch) {
      db.galleryItems = db.galleryItems.filter((g) => g.id !== galMatch[1]);
      writeSandboxDb(db, storage);
      return { ok: true } as T;
    }
  }

  // 13. Backup import into sessionStorage sandbox (zero disk writes)
  if (method === "POST" && path === "/api/backup/import") {
    const data = body.data as Record<string, unknown> | undefined;
    if (
      !data ||
      !Array.isArray(data.users) ||
      !Array.isArray(data.categories) ||
      !Array.isArray(data.providers) ||
      !Array.isArray(data.services) ||
      !Array.isArray(data.orders)
    ) {
      throw new Error("Struktur file backup JSON tidak valid.");
    }

    const embeddedByPath = new Map<string, string>();
    if (Array.isArray(body.embeddedImages)) {
      for (const img of body.embeddedImages as Array<{
        path?: string;
        mimeType?: string;
        base64?: string;
      }>) {
        if (img?.path && img?.base64) {
          const dataUrl = img.base64.startsWith("data:")
            ? img.base64
            : `data:${img.mimeType || "image/jpeg"};base64,${img.base64}`;
          embeddedByPath.set(img.path, dataUrl);
        }
      }
    }

    const resolveUrl = (raw: unknown): string | undefined => {
      if (typeof raw !== "string" || !raw.trim()) return undefined;
      return embeddedByPath.get(raw.trim()) ?? raw.trim();
    };

    db.users = (data.users as PublicUser[]).map((u) => ({
      ...u,
      avatarUrl: resolveUrl(u.avatarUrl),
    }));
    db.categories = data.categories as ServiceCategory[];
    db.providers = (data.providers as ProviderProfile[]).map((p) => ({
      ...p,
      avatarUrl: resolveUrl(p.avatarUrl) || p.avatarUrl,
    }));
    db.services = (data.services as MarketplaceService[]).map((s) => ({
      ...s,
      image: resolveUrl(s.image) || s.image,
    }));
    db.orders = (data.orders as BookingOrder[]).map((o) => ({
      ...o,
      completionProofUrl: resolveUrl(o.completionProofUrl),
      reviewPhotoUrl: resolveUrl(o.reviewPhotoUrl),
    }));
    if (Array.isArray(data.galleryItems)) {
      db.galleryItems = (data.galleryItems as GalleryDocumentationItem[]).map((g) => ({
        ...g,
        image: resolveUrl(g.image) || g.image,
      }));
    }
    if (Array.isArray(data.notifications)) {
      db.notifications = data.notifications as OrderNotification[];
    }
    if (Array.isArray(data.providerChats)) {
      db.providerChats = data.providerChats as ProviderAdminMessage[];
    }
    writeSandboxDb(db, storage);
    return {
      ok: true,
      restoredImagesCount: embeddedByPath.size,
      message: "Data backup berhasil dipulihkan sementara di sessionStorage browser Anda.",
    } as T;
  }

  throw new Error(`Endpoint tidak didukung dalam mode sandbox (${method} ${path}).`);
}
