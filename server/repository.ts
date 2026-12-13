import crypto from "crypto";
import { APP_CONFIG } from "../appConfig.js";
import {
  DATABASE_JSON_PATH,
  loadDatabaseJsonSync,
  saveDatabase,
  type AdminCredentialRecord,
  type AdminProfileRecord,
  type DatabaseJsonState,
  type DatabaseMediaEntry,
  type PasswordResetChallengeRecord,
} from "../src/data/seedData.js";
import type {
  ActivityLogEntry,
  BookingOrder,
  GalleryDocumentationItem,
  MarketplaceService,
  MediaFileMetadata,
  OrderNotification,
  ProviderAdminMessage,
  ProviderProfile,
  PublicUser,
  ServiceCategory,
  StorageSummary,
  UserRole,
} from "../src/types/marketplace.js";
import { hashSecret, type SessionRecord, type StoredUser } from "./crypto.js";
import { db } from "./db.js";
import {
  bindMediaMetadataAdapter,
  collectAllMediaRowsForBackup,
  collectEmbeddedPublicImages,
  listMediaFilesMetadata,
  restoreBackupMediaEntryToDisk,
  restorePublicImageFromBase64,
  saveDataUrlToMediaFile,
  saveDataUrlToPublicUpload,
  type EmbeddedBackupImage,
  type EmbeddedBackupMediaRow,
} from "./mediaStore.js";
import { isReadOnlyOnlineMode } from "./runtimeMode.js";

export type { AdminCredentialRecord, AdminProfileRecord, PasswordResetChallengeRecord };

class MarketplaceRepository {
  private state: DatabaseJsonState | null = null;
  private readyPromise: Promise<void> | null = null;

  private ensureStateSync(): DatabaseJsonState {
    if (this.state) return this.state;

    const { state, initializedFromSeed } = loadDatabaseJsonSync(DATABASE_JSON_PATH);
    this.state = state;

    if (initializedFromSeed) {
      const info = db.getInfo();
      this.state.activityLogs.unshift({
        id: `act-${crypto.randomUUID().slice(0, 12)}`,
        actorUserId: "system",
        actorRole: "system",
        actorName: "Sistem HomeExa",
        action: "SYSTEM_SEED_DATA",
        entityType: "database",
        entityId: info.dialect,
        summary: `Inisialisasi data awal HomeExa ke ${info.mode} selesai.`,
        metadata: {
          users: this.state.users.length,
          providers: this.state.providers.length,
          services: this.state.services.length,
          orders: this.state.orders.length,
        },
        createdAt: new Date().toISOString(),
      });
      this.persistSync();
    }

    return this.state;
  }

  saveDatabase(): void {
    if (!this.state || isReadOnlyOnlineMode()) return;
    saveDatabase(this.state, DATABASE_JSON_PATH);
  }

  private persistSync(): void {
    if (isReadOnlyOnlineMode()) return;
    this.saveDatabase();
  }

  registerMediaAdapter(): void {
    bindMediaMetadataAdapter({
      getAll: () => this.ensureStateSync().mediaFilesMetadata,
      findById: (id: string) =>
        this.ensureStateSync().mediaFilesMetadata.find((m) => m.id === id),
      upsert: (entry: DatabaseMediaEntry) => {
        const state = this.ensureStateSync();
        const idx = state.mediaFilesMetadata.findIndex((m) => m.id === entry.id);
        if (idx >= 0) {
          state.mediaFilesMetadata[idx] = entry;
        } else {
          state.mediaFilesMetadata.unshift(entry);
        }
        this.persistSync();
      },
      replaceAll: (entries: DatabaseMediaEntry[], scopeFilter: "public" | "all" = "all") => {
        const state = this.ensureStateSync();
        if (scopeFilter === "public") {
          const restricted = state.mediaFilesMetadata.filter(
            (m) => m.accessScope === "restricted",
          );
          state.mediaFilesMetadata = [...entries, ...restricted];
        } else {
          state.mediaFilesMetadata = [...entries];
        }
        this.persistSync();
      },
    });
  }

  async init(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;
    this.readyPromise = Promise.resolve().then(async () => {
      await db.init();
      const state = this.ensureStateSync();

      if (isReadOnlyOnlineMode()) {
        return;
      }

      // Convert any leftover inline data: images into physical files in public/uploads/
      let sanitizedAny = false;
      for (const user of state.users) {
        if (user.avatarUrl?.startsWith("data:")) {
          const saved = await saveDataUrlToPublicUpload({
            dataUrl: user.avatarUrl,
            ownerUserId: user.id,
            purpose: "avatar",
            originalName: `avatar-${user.id}`,
          });
          user.avatarUrl = saved?.url;
          sanitizedAny = true;
        }
      }
      if (state.adminProfile?.avatarUrl?.startsWith("data:")) {
        const saved = await saveDataUrlToPublicUpload({
          dataUrl: state.adminProfile.avatarUrl,
          ownerUserId: "admin-root",
          purpose: "avatar",
          originalName: "avatar-admin",
        });
        state.adminProfile.avatarUrl = saved?.url;
        sanitizedAny = true;
      }
      for (const prov of state.providers) {
        if (prov.avatarUrl?.startsWith("data:")) {
          const saved = await saveDataUrlToPublicUpload({
            dataUrl: prov.avatarUrl,
            ownerUserId: prov.userId,
            purpose: "avatar",
            originalName: `provider-avatar-${prov.id}`,
          });
          prov.avatarUrl =
            saved?.url ?? "/src/assets/images/provider_portrait_regina_1796803096807.jpg";
          sanitizedAny = true;
        }
        if (prov.documentPreview?.startsWith("data:")) {
          const saved = await saveDataUrlToMediaFile({
            dataUrl: prov.documentPreview,
            ownerUserId: prov.userId,
            purpose: "provider_document",
            accessScope: "restricted",
            originalName: prov.documentName,
          });
          prov.documentPreview = saved?.url;
          sanitizedAny = true;
        }
      }
      for (const srv of state.services) {
        if (srv.image?.startsWith("data:")) {
          const saved = await saveDataUrlToPublicUpload({
            dataUrl: srv.image,
            ownerUserId: "system",
            purpose: "service_image",
            originalName: `service-${srv.id}`,
          });
          srv.image = saved?.url ?? "/assets/aistudio/Gambar_1_090f4dfa.jpeg";
          sanitizedAny = true;
        }
      }
      for (const order of state.orders) {
        if (order.completionProofUrl?.startsWith("data:")) {
          const saved = await saveDataUrlToPublicUpload({
            dataUrl: order.completionProofUrl,
            ownerUserId: order.providerId,
            purpose: "completion_proof",
            originalName: `proof-${order.id}`,
          });
          order.completionProofUrl = saved?.url;
          sanitizedAny = true;
        }
        if (order.reviewPhotoUrl?.startsWith("data:")) {
          const saved = await saveDataUrlToPublicUpload({
            dataUrl: order.reviewPhotoUrl,
            ownerUserId: order.customerId,
            purpose: "review_photo",
            originalName: `review-${order.id}`,
          });
          order.reviewPhotoUrl = saved?.url;
          sanitizedAny = true;
        }
      }
      for (const gal of state.galleryItems) {
        if (gal.image?.startsWith("data:")) {
          const saved = await saveDataUrlToPublicUpload({
            dataUrl: gal.image,
            ownerUserId: "system",
            purpose: "gallery",
            originalName: `gallery-${gal.id}`,
          });
          gal.image = saved?.url ?? "/assets/aistudio/Gambar_1_090f4dfa.jpeg";
          sanitizedAny = true;
        }
      }

      if (!state.systemMeta.initial_seed_completed) {
        state.systemMeta.initial_seed_completed = {
          value: "true",
          updatedAt: new Date().toISOString(),
        };
        sanitizedAny = true;
      }

      if (sanitizedAny) {
        this.persistSync();
      }

      const info = db.getInfo();
      await this.recordActivity({
        actorUserId: "system",
        actorRole: "system",
        actorName: "Sistem HomeExa",
        action: "SYSTEM_DB_READY",
        entityType: "database",
        entityId: info.dialect,
        summary: `Server HomeExa terhubung ke ${info.mode}.`,
        metadata: {
          dialect: info.dialect,
          mode: info.mode,
          externalConnected: info.externalConnected,
          sslEnabled: info.sslEnabled,
        },
      });
    });
    return this.readyPromise;
  }

  async getSystemMeta(key: string): Promise<string | null> {
    await this.init();
    const entry = this.ensureStateSync().systemMeta[key];
    return entry ? entry.value : null;
  }

  async setSystemMeta(key: string, value: string): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    state.systemMeta[key] = {
      value,
      updatedAt: new Date().toISOString(),
    };
    this.persistSync();
  }

  toPublicUser(user: StoredUser): PublicUser {
    const {
      password,
      passwordHash,
      passwordSalt: _ps,
      ...publicFields
    } = user;
    return {
      ...publicFields,
      hasPassword: Boolean(passwordHash || password),
    };
  }

  async getAdminCredential(): Promise<AdminCredentialRecord | null> {
    await this.init();
    const cred = this.ensureStateSync().adminCredential;
    return cred ? { ...cred } : null;
  }

  async upsertAdminCredential(cred: AdminCredentialRecord): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    state.adminCredential = {
      ...cred,
      email: cred.email.toLowerCase(),
      passwordUpdatedViaReset: Boolean(cred.passwordUpdatedViaReset),
    };
    this.persistSync();
  }

  async getAdminProfile(): Promise<AdminProfileRecord | null> {
    await this.init();
    const profile = this.ensureStateSync().adminProfile;
    return profile ? { ...profile } : null;
  }

  async upsertAdminProfile(profile: AdminProfileRecord): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    state.adminProfile = {
      ...profile,
      email: profile.email.toLowerCase(),
      createdAt: profile.createdAt ?? state.adminProfile?.createdAt ?? new Date().toISOString(),
    };
    this.persistSync();
  }

  async getAdminPublicUser(): Promise<PublicUser> {
    const [profile, cred] = await Promise.all([
      this.getAdminProfile(),
      this.getAdminCredential(),
    ]);
    return {
      id: "admin-root",
      username: profile?.username ?? cred?.username ?? "admin",
      name: profile?.name ?? "Administrator HomeExa",
      email: profile?.email ?? cred?.email ?? "admin@homeexa.id",
      phone: profile?.phone ?? "-",
      address: profile?.address ?? "Kantor Pusat HomeExa",
      avatarUrl: profile?.avatarUrl,
      emailUpdatedAt: profile?.emailUpdatedAt,
      role: "admin",
      hasPassword: Boolean(cred || (process.env.ADMIN_PASSCODE?.trim()?.length ?? 0) > 0),
      createdAt: profile?.createdAt ?? cred?.claimedAt ?? new Date().toISOString(),
    };
  }

  // Users
  async listUsers(): Promise<StoredUser[]> {
    await this.init();
    return [...this.ensureStateSync().users]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((u) => ({ ...u }));
  }

  async findUserById(id: string): Promise<StoredUser | null> {
    await this.init();
    const found = this.ensureStateSync().users.find((u) => u.id === id);
    return found ? { ...found } : null;
  }

  async findUserByIdentifier(identifier: string): Promise<StoredUser | null> {
    await this.init();
    const norm = identifier.trim().toLowerCase();
    const found = this.ensureStateSync().users.find(
      (u) =>
        u.email.toLowerCase() === norm ||
        (u.username && u.username.toLowerCase() === norm),
    );
    return found ? { ...found } : null;
  }

  async isUsernameTaken(username: string, excludeUserId?: string): Promise<boolean> {
    await this.init();
    const norm = username.trim().toLowerCase();
    if (!norm) return false;
    return this.ensureStateSync().users.some(
      (u) => u.username && u.username.toLowerCase() === norm && u.id !== excludeUserId,
    );
  }

  async isEmailTaken(email: string, excludeUserId?: string): Promise<boolean> {
    await this.init();
    const norm = email.trim().toLowerCase();
    return this.ensureStateSync().users.some(
      (u) => u.email.toLowerCase() === norm && u.id !== excludeUserId,
    );
  }

  async createUser(user: StoredUser): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    state.users.unshift({
      ...user,
      email: user.email.toLowerCase(),
    });
    this.persistSync();
  }

  async updateUser(user: StoredUser): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    const idx = state.users.findIndex((u) => u.id === user.id);
    if (idx >= 0) {
      const existing = state.users[idx];
      const nextHash =
        user.passwordHash !== undefined ? user.passwordHash : existing.passwordHash;
      const nextSalt =
        user.passwordSalt !== undefined ? user.passwordSalt : existing.passwordSalt;
      state.users[idx] = {
        ...user,
        ...(nextHash !== undefined ? { passwordHash: nextHash } : {}),
        ...(nextSalt !== undefined ? { passwordSalt: nextSalt } : {}),
        email: user.email.toLowerCase(),
      };
      this.persistSync();
    }
  }

  // Sessions
  async createSession(userId: string, role: UserRole): Promise<string> {
    await this.init();
    const state = this.ensureStateSync();
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = Date.now() + 1000 * 60 * 60 * 24 * 30;
    const nowMs = Date.now();
    state.sessions = state.sessions.filter((s) => s.expiresAt > nowMs);
    state.sessions.push({
      token,
      userId,
      role,
      expiresAt,
      createdAt: new Date().toISOString(),
    });
    this.persistSync();
    return token;
  }

  async getSession(token: string | undefined): Promise<SessionRecord | null> {
    if (!token) return null;
    await this.init();
    const state = this.ensureStateSync();
    const found = state.sessions.find((s) => s.token === token);
    if (!found) return null;
    if (Date.now() > found.expiresAt) {
      state.sessions = state.sessions.filter((s) => s.token !== token);
      this.persistSync();
      return null;
    }
    return {
      token: found.token,
      userId: found.userId,
      role: found.role,
      expiresAt: found.expiresAt,
    };
  }

  async revokeSession(token: string | undefined): Promise<void> {
    if (!token) return;
    await this.init();
    const state = this.ensureStateSync();
    const before = state.sessions.length;
    state.sessions = state.sessions.filter((s) => s.token !== token);
    if (state.sessions.length !== before) {
      this.persistSync();
    }
  }

  async revokeUserSessions(userId: string): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    const before = state.sessions.length;
    state.sessions = state.sessions.filter((s) => s.userId !== userId);
    if (state.sessions.length !== before) {
      this.persistSync();
    }
  }

  // Password reset challenges
  async savePasswordResetChallenge(
    challenge: PasswordResetChallengeRecord,
  ): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    const email = challenge.email.toLowerCase();
    state.passwordResetChallenges = state.passwordResetChallenges.filter(
      (c) => c.email.toLowerCase() !== email,
    );
    state.passwordResetChallenges.push({
      ...challenge,
      email,
    });
    this.persistSync();
  }

  async getPasswordResetChallenge(
    email: string,
  ): Promise<PasswordResetChallengeRecord | null> {
    await this.init();
    const norm = email.toLowerCase();
    const found = this.ensureStateSync().passwordResetChallenges.find(
      (c) => c.email.toLowerCase() === norm,
    );
    return found ? { ...found } : null;
  }

  async incrementPasswordResetAttempts(email: string): Promise<number> {
    await this.init();
    const state = this.ensureStateSync();
    const norm = email.toLowerCase();
    const found = state.passwordResetChallenges.find((c) => c.email.toLowerCase() === norm);
    const nextAttempts = (found?.attempts ?? 0) + 1;
    if (found) {
      found.attempts = nextAttempts;
      this.persistSync();
    }
    return nextAttempts;
  }

  async deletePasswordResetChallenge(email: string): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    const norm = email.toLowerCase();
    const before = state.passwordResetChallenges.length;
    state.passwordResetChallenges = state.passwordResetChallenges.filter(
      (c) => c.email.toLowerCase() !== norm,
    );
    if (state.passwordResetChallenges.length !== before) {
      this.persistSync();
    }
  }

  // Categories
  async listCategories(onlyActive = false): Promise<ServiceCategory[]> {
    await this.init();
    const cats = this.ensureStateSync().categories;
    const filtered = onlyActive ? cats.filter((c) => Boolean(c.active)) : cats;
    return filtered.map((c) => ({ ...c }));
  }

  async findCategoryById(id: string): Promise<ServiceCategory | null> {
    await this.init();
    const found = this.ensureStateSync().categories.find((c) => c.id === id);
    return found ? { ...found } : null;
  }

  async createCategory(cat: ServiceCategory): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    state.categories.push({ ...cat });
    this.persistSync();
  }

  async updateCategory(cat: ServiceCategory): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    const idx = state.categories.findIndex((c) => c.id === cat.id);
    if (idx >= 0) {
      state.categories[idx] = { ...cat };
      this.persistSync();
    }
  }

  // Providers
  async listProviders(): Promise<ProviderProfile[]> {
    await this.init();
    return [...this.ensureStateSync().providers]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((p) => ({ ...p }));
  }

  async findProviderById(id: string): Promise<ProviderProfile | null> {
    await this.init();
    const found = this.ensureStateSync().providers.find((p) => p.id === id);
    return found ? { ...found } : null;
  }

  async findProviderByUserId(userId: string): Promise<ProviderProfile | null> {
    await this.init();
    const found = this.ensureStateSync().providers.find((p) => p.userId === userId);
    return found ? { ...found } : null;
  }

  async createProvider(prov: ProviderProfile): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    state.providers.unshift({ ...prov });
    this.persistSync();
  }

  async updateProvider(prov: ProviderProfile): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    const idx = state.providers.findIndex((p) => p.id === prov.id);
    if (idx >= 0) {
      state.providers[idx] = { ...prov };
      this.persistSync();
    }
  }

  // Services
  async listServices(): Promise<MarketplaceService[]> {
    await this.init();
    return this.ensureStateSync().services.map((s) => ({
      ...s,
      addOns: (s.addOns ?? []).map((a) => ({ ...a })),
    }));
  }

  async findServiceById(id: string): Promise<MarketplaceService | null> {
    await this.init();
    const found = this.ensureStateSync().services.find((s) => s.id === id);
    return found
      ? { ...found, addOns: (found.addOns ?? []).map((a) => ({ ...a })) }
      : null;
  }

  async createService(srv: MarketplaceService): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    state.services.push({
      ...srv,
      addOns: (srv.addOns ?? []).map((a) => ({ ...a })),
    });
    this.persistSync();
  }

  async updateService(srv: MarketplaceService): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    const idx = state.services.findIndex((s) => s.id === srv.id);
    if (idx >= 0) {
      state.services[idx] = {
        ...srv,
        addOns: (srv.addOns ?? []).map((a) => ({ ...a })),
      };
      this.persistSync();
    }
  }

  async deleteService(id: string): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    const before = state.services.length;
    state.services = state.services.filter((s) => s.id !== id);
    if (state.services.length !== before) {
      this.persistSync();
    }
  }

  // Orders
  async listOrders(): Promise<BookingOrder[]> {
    await this.init();
    return [...this.ensureStateSync().orders]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((o) => ({
        ...o,
        selectedAddOns: (o.selectedAddOns ?? []).map((a) => ({ ...a })),
      }));
  }

  async listOrdersByCustomer(customerId: string): Promise<BookingOrder[]> {
    await this.init();
    return [...this.ensureStateSync().orders]
      .filter((o) => o.customerId === customerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((o) => ({
        ...o,
        selectedAddOns: (o.selectedAddOns ?? []).map((a) => ({ ...a })),
      }));
  }

  async listOrdersByProvider(providerId: string): Promise<BookingOrder[]> {
    await this.init();
    return [...this.ensureStateSync().orders]
      .filter((o) => o.providerId === providerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((o) => ({
        ...o,
        selectedAddOns: (o.selectedAddOns ?? []).map((a) => ({ ...a })),
      }));
  }

  async findOrderById(id: string): Promise<BookingOrder | null> {
    await this.init();
    const found = this.ensureStateSync().orders.find((o) => o.id === id);
    return found
      ? {
          ...found,
          selectedAddOns: (found.selectedAddOns ?? []).map((a) => ({ ...a })),
        }
      : null;
  }

  async createOrder(order: BookingOrder): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    state.orders.unshift({
      ...order,
      selectedAddOns: (order.selectedAddOns ?? []).map((a) => ({ ...a })),
    });
    this.persistSync();
  }

  async updateOrder(order: BookingOrder): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    const idx = state.orders.findIndex((o) => o.id === order.id);
    if (idx >= 0) {
      state.orders[idx] = {
        ...order,
        selectedAddOns: (order.selectedAddOns ?? []).map((a) => ({ ...a })),
      };
      this.persistSync();
    }
  }

  // Notifications
  async listNotificationsByUser(userId: string): Promise<OrderNotification[]> {
    await this.init();
    return [...this.ensureStateSync().notifications]
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((n) => ({ ...n }));
  }

  async addNotification(
    userId: string,
    title: string,
    message: string,
    type: OrderNotification["type"],
  ): Promise<OrderNotification> {
    await this.init();
    const state = this.ensureStateSync();
    const entry: OrderNotification = {
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      userId,
      title,
      message,
      type,
      read: false,
      createdAt: new Date().toISOString(),
    };
    state.notifications.unshift(entry);
    this.persistSync();
    return entry;
  }

  async markNotificationsRead(userId: string): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    let changed = false;
    for (const notif of state.notifications) {
      if (notif.userId === userId && !notif.read) {
        notif.read = true;
        changed = true;
      }
    }
    if (changed) {
      this.persistSync();
    }
  }

  // Provider <-> Admin chats
  async listProviderChats(providerId?: string): Promise<ProviderAdminMessage[]> {
    await this.init();
    const chats = this.ensureStateSync().providerChats;
    const filtered = providerId
      ? chats.filter((c) => c.providerId === providerId)
      : chats;
    return [...filtered]
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((c) => ({ ...c }));
  }

  async countProviderChats(providerId: string): Promise<number> {
    await this.init();
    return this.ensureStateSync().providerChats.filter((c) => c.providerId === providerId).length;
  }

  async getProviderChatCountsMap(): Promise<Record<string, number>> {
    await this.init();
    const map: Record<string, number> = {};
    for (const chat of this.ensureStateSync().providerChats) {
      map[chat.providerId] = (map[chat.providerId] ?? 0) + 1;
    }
    return map;
  }

  async addProviderChat(entry: ProviderAdminMessage): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    state.providerChats.push({ ...entry });
    this.persistSync();
  }

  // Gallery
  async listGalleryItems(): Promise<GalleryDocumentationItem[]> {
    await this.init();
    return [...this.ensureStateSync().galleryItems]
      .sort((a, b) => {
        const docDiff = Number(Boolean(b.isWorkDocumentation)) - Number(Boolean(a.isWorkDocumentation));
        if (docDiff !== 0) return docDiff;
        return String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""));
      })
      .map((g) => ({ ...g }));
  }

  async addGalleryItem(item: GalleryDocumentationItem): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    state.galleryItems.unshift({
      ...item,
      createdAt: item.createdAt ?? new Date().toISOString(),
      isWorkDocumentation: Boolean(item.isWorkDocumentation),
    });
    this.persistSync();
  }

  async findGalleryItemById(id: string): Promise<GalleryDocumentationItem | null> {
    await this.init();
    const found = this.ensureStateSync().galleryItems.find((g) => g.id === id);
    return found ? { ...found } : null;
  }

  async deleteGalleryItem(id: string): Promise<void> {
    await this.init();
    const state = this.ensureStateSync();
    const before = state.galleryItems.length;
    state.galleryItems = state.galleryItems.filter((g) => g.id !== id);
    if (state.galleryItems.length !== before) {
      this.persistSync();
    }
  }

  // Activity Audit Logs
  async recordActivity(input: {
    actorUserId: string;
    actorRole: ActivityLogEntry["actorRole"];
    actorName: string;
    action: string;
    entityType: string;
    entityId: string;
    summary: string;
    metadata?: Record<string, unknown>;
  }): Promise<ActivityLogEntry> {
    const entry: ActivityLogEntry = {
      id: `act-${crypto.randomUUID().slice(0, 12)}`,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      actorName: input.actorName,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      summary: input.summary,
      metadata: input.metadata,
      createdAt: new Date().toISOString(),
    };
    const state = this.ensureStateSync();
    state.activityLogs.unshift(entry);
    if (state.activityLogs.length > 2000) {
      state.activityLogs = state.activityLogs.slice(0, 2000);
    }
    this.persistSync();
    return entry;
  }

  async listActivityLogs(options?: {
    role?: string;
    action?: string;
    query?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ logs: ActivityLogEntry[]; total: number; hasMore: boolean }> {
    await this.init();
    const limit = Math.min(Math.max(Number(options?.limit ?? 100), 1), 500);
    const offset = Math.max(Number(options?.offset ?? 0), 0);

    let filtered = [...this.ensureStateSync().activityLogs].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );

    if (options?.role && options.role !== "all") {
      const targetRole = options.role.trim();
      filtered = filtered.filter((l) => l.actorRole === targetRole);
    }
    if (options?.action && options.action !== "all") {
      const targetAction = options.action.trim();
      filtered = filtered.filter((l) => l.action === targetAction);
    }
    if (options?.query && options.query.trim()) {
      const q = options.query.trim().toLowerCase();
      filtered = filtered.filter(
        (l) =>
          l.summary.toLowerCase().includes(q) ||
          l.actorName.toLowerCase().includes(q) ||
          l.entityId.toLowerCase().includes(q) ||
          l.action.toLowerCase().includes(q),
      );
    }

    const total = filtered.length;
    const logs = filtered.slice(offset, offset + limit).map((l) => ({ ...l }));
    return {
      logs,
      total,
      hasMore: offset + logs.length < total,
    };
  }

  async getStorageSummary(): Promise<StorageSummary> {
    await this.init();
    const info = db.getInfo();
    const state = this.ensureStateSync();
    let totalOriginalBytes = 0;
    let totalStoredBytes = 0;
    for (const mf of state.mediaFilesMetadata) {
      totalOriginalBytes += Number(mf.originalBytes || 0);
      totalStoredBytes += Number(mf.storedBytes || 0);
    }
    return {
      dialect: info.dialect,
      mode: info.mode,
      externalConnected: info.externalConnected,
      sslEnabled: info.sslEnabled,
      ...(info.lastConnectionError ? { lastConnectionError: info.lastConnectionError } : {}),
      totalFiles: state.mediaFilesMetadata.length,
      totalOriginalBytes,
      totalStoredBytes,
      totalActivityLogs: state.activityLogs.length,
    };
  }

  async exportMarketplaceSnapshot(options?: {
    includeRestrictedMedia?: boolean;
  }): Promise<Record<string, unknown>> {
    await this.init();
    const includeRestricted = Boolean(options?.includeRestrictedMedia);
    const state = this.ensureStateSync();
    const [
      users,
      adminProfile,
      categories,
      providers,
      services,
      orders,
      providerChats,
      galleryItems,
      mediaFiles,
      embeddedMediaFiles,
      activityResult,
      storage,
    ] = await Promise.all([
      this.listUsers(),
      this.getAdminProfile(),
      this.listCategories(false),
      this.listProviders(),
      this.listServices(),
      this.listOrders(),
      this.listProviderChats(),
      this.listGalleryItems(),
      listMediaFilesMetadata(500, 0),
      collectAllMediaRowsForBackup(includeRestricted),
      this.listActivityLogs({ limit: 500, offset: 0 }),
      this.getStorageSummary(),
    ]);

    const notifications = [...state.notifications]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((n) => ({ ...n }));
    const embeddedImages = collectEmbeddedPublicImages();

    return {
      version: 2,
      exportedAt: new Date().toISOString(),
      brand: APP_CONFIG.brandName,
      storage,
      counts: {
        users: users.length,
        categories: categories.length,
        providers: providers.length,
        services: services.length,
        orders: orders.length,
        notifications: notifications.length,
        providerChats: providerChats.length,
        galleryItems: galleryItems.length,
        mediaFiles: mediaFiles.length,
        embeddedImages: embeddedImages.length,
        activityLogs: activityResult.total,
      },
      data: {
        users: includeRestricted
          ? users.map((u) => ({ ...u }))
          : users.map((u) => this.toPublicUser(u)),
        ...(includeRestricted && state.adminCredential
          ? { adminCredential: { ...state.adminCredential } }
          : {}),
        adminProfile,
        categories,
        providers,
        services,
        orders,
        notifications,
        providerChats,
        galleryItems,
        mediaFilesMetadata: mediaFiles,
        activityLogs: activityResult.logs,
      },
      embeddedImages,
      embeddedMediaFiles,
    };
  }

  async getSandboxBaselineSnapshot(): Promise<{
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
  }> {
    await this.init();
    const state = this.ensureStateSync();
    const [adminPublicUser, storage] = await Promise.all([
      this.getAdminPublicUser(),
      this.getStorageSummary(),
    ]);
    return {
      readOnlyOnline: isReadOnlyOnlineMode(),
      authConfig: {
        hasEnvAdminPasscode: Boolean(
          process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0,
        ),
        adminClaimed: Boolean(state.adminCredential),
      },
      adminPublicUser: structuredClone(adminPublicUser),
      storage: structuredClone(storage),
      data: {
        users: state.users.map((u) => structuredClone(this.toPublicUser(u))),
        categories: state.categories.map((c) => structuredClone(c)),
        providers: state.providers.map((p) => structuredClone(p)),
        services: state.services.map((s) => structuredClone(s)),
        orders: state.orders.map((o) => structuredClone(o)),
        notifications: state.notifications.map((n) => structuredClone(n)),
        providerChats: state.providerChats.map((c) => structuredClone(c)),
        galleryItems: state.galleryItems.map((g) => structuredClone(g)),
        mediaFilesMetadata: state.mediaFilesMetadata.map((m) => structuredClone(m)),
        activityLogs: state.activityLogs.map((a) => structuredClone(a)),
      },
    };
  }

  async importMarketplaceBackup(
    rawPayload: unknown,
    actor: { userId: string; role: UserRole; name: string },
  ): Promise<{
    counts: Record<string, number>;
    restoredImagesCount: number;
  }> {
    await this.init();
    if (!rawPayload || typeof rawPayload !== "object") {
      throw new Error("Format file backup JSON tidak valid.");
    }
    const payload = rawPayload as {
      data?: Record<string, unknown>;
      embeddedImages?: unknown;
      embeddedMediaFiles?: unknown;
    };
    const data = payload.data;
    if (!data || typeof data !== "object") {
      throw new Error("Struktur 'data' tidak ditemukan di dalam file backup JSON.");
    }

    const users = Array.isArray(data.users) ? (data.users as Array<Partial<StoredUser>>) : null;
    const categories = Array.isArray(data.categories)
      ? (data.categories as ServiceCategory[])
      : null;
    const providers = Array.isArray(data.providers)
      ? (data.providers as ProviderProfile[])
      : null;
    const services = Array.isArray(data.services)
      ? (data.services as MarketplaceService[])
      : null;
    const orders = Array.isArray(data.orders) ? (data.orders as BookingOrder[]) : null;

    if (!users || !categories || !providers || !services || !orders) {
      throw new Error(
        "File backup tidak lengkap. Pastikan berisi users, categories, providers, services, dan orders.",
      );
    }

    const notifications = Array.isArray(data.notifications)
      ? (data.notifications as OrderNotification[])
      : [];
    const providerChats = Array.isArray(data.providerChats)
      ? (data.providerChats as ProviderAdminMessage[])
      : [];
    const galleryItems = Array.isArray(data.galleryItems)
      ? (data.galleryItems as GalleryDocumentationItem[])
      : [];
    const adminProfile =
      data.adminProfile && typeof data.adminProfile === "object"
        ? (data.adminProfile as AdminProfileRecord)
        : null;
    const importedAdminCredential =
      data.adminCredential && typeof data.adminCredential === "object"
        ? (data.adminCredential as AdminCredentialRecord)
        : null;

    let restoredImagesCount = 0;
    if (Array.isArray(payload.embeddedImages)) {
      for (const item of payload.embeddedImages as Partial<EmbeddedBackupImage>[]) {
        if (!item || typeof item !== "object" || typeof item.base64 !== "string") continue;
        const restoredPath = restorePublicImageFromBase64({
          filename: typeof item.filename === "string" ? item.filename : undefined,
          path: typeof item.path === "string" ? item.path : undefined,
          mimeType: typeof item.mimeType === "string" ? item.mimeType : undefined,
          base64: item.base64,
        });
        if (restoredPath) {
          restoredImagesCount += 1;
        }
      }
    }

    const resolveImportedImage = async (
      rawUrl: unknown,
      ownerUserId: string,
      purpose: "avatar" | "service_image" | "completion_proof" | "review_photo" | "gallery",
    ): Promise<string | undefined> => {
      if (typeof rawUrl !== "string") return undefined;
      const trimmed = rawUrl.trim();
      if (!trimmed || /^blob:/i.test(trimmed)) return undefined;
      if (trimmed.startsWith("data:")) {
        const saved = await saveDataUrlToPublicUpload({
          dataUrl: trimmed,
          ownerUserId,
          purpose,
        });
        if (saved) {
          restoredImagesCount += 1;
          return saved.url;
        }
        return undefined;
      }
      if (trimmed.startsWith("/") && !trimmed.includes("..")) {
        return trimmed;
      }
      return undefined;
    };

    const state = this.ensureStateSync();
    const now = new Date().toISOString();

    // Preserve password hashes/salts from imported backup or existing database state
    const credsById = new Map<string, { hash?: string; salt?: string; password?: string }>();
    const credsByEmail = new Map<string, { hash?: string; salt?: string; password?: string }>();
    for (const u of state.users) {
      const pair = { hash: u.passwordHash, salt: u.passwordSalt, password: u.password };
      credsById.set(u.id, pair);
      credsByEmail.set(u.email.toLowerCase(), pair);
    }

    const nextMediaEntries: DatabaseMediaEntry[] = [];
    if (Array.isArray(payload.embeddedMediaFiles)) {
      for (const mf of payload.embeddedMediaFiles as Partial<EmbeddedBackupMediaRow>[]) {
        if (actor.role !== "admin" && mf?.accessScope === "restricted") continue;
        const entry = restoreBackupMediaEntryToDisk(mf);
        if (entry) {
          nextMediaEntries.push(entry);
        }
      }
      if (actor.role === "admin") {
        state.mediaFilesMetadata = nextMediaEntries;
      } else {
        const restricted = state.mediaFilesMetadata.filter((m) => m.accessScope === "restricted");
        state.mediaFilesMetadata = [...nextMediaEntries, ...restricted];
      }
    }

    const nextUsers: StoredUser[] = [];
    for (const u of users) {
      if (!u || !u.id || !u.email || !u.name) continue;
      const emailLower = String(u.email).trim().toLowerCase();
      const existingCred = credsById.get(String(u.id)) ?? credsByEmail.get(emailLower);
      const resolvedAvatar = await resolveImportedImage(u.avatarUrl, String(u.id), "avatar");
      let resolvedHash: string | undefined;
      let resolvedSalt: string | undefined;
      let resolvedPlainPassword: string | undefined;
      if (typeof u.passwordHash === "string" && u.passwordHash.trim()) {
        resolvedHash = u.passwordHash.trim();
        resolvedSalt = typeof u.passwordSalt === "string" ? u.passwordSalt : "";
      } else if (typeof u.password === "string" && u.password.length > 0) {
        const hashed = hashSecret(u.password);
        resolvedHash = hashed.hash;
        resolvedSalt = hashed.salt;
      } else {
        resolvedHash = existingCred?.hash;
        resolvedSalt = existingCred?.salt;
        if (!resolvedHash && existingCred?.password) {
          resolvedPlainPassword = existingCred.password;
        }
      }
      nextUsers.push({
        id: String(u.id),
        username: u.username ? String(u.username) : undefined,
        name: String(u.name),
        email: emailLower,
        phone: String(u.phone ?? ""),
        address: String(u.address ?? ""),
        avatarUrl: resolvedAvatar,
        emailUpdatedAt: u.emailUpdatedAt ? String(u.emailUpdatedAt) : undefined,
        role: u.role === "provider" || u.role === "admin" ? u.role : "customer",
        customerStatus: u.customerStatus ?? undefined,
        ...(resolvedPlainPassword ? { password: resolvedPlainPassword } : {}),
        ...(resolvedHash ? { passwordHash: resolvedHash, passwordSalt: resolvedSalt ?? "" } : {}),
        createdAt: String(u.createdAt || now),
      });
    }

    if (
      importedAdminCredential &&
      importedAdminCredential.email &&
      importedAdminCredential.passwordHash &&
      (actor.role === "admin" || !state.adminCredential)
    ) {
      state.adminCredential = {
        username: importedAdminCredential.username
          ? String(importedAdminCredential.username)
          : undefined,
        email: String(importedAdminCredential.email).trim().toLowerCase(),
        passwordHash: String(importedAdminCredential.passwordHash),
        passwordSalt: String(importedAdminCredential.passwordSalt ?? ""),
        claimedAt: String(importedAdminCredential.claimedAt || now),
        passwordUpdatedViaReset: Boolean(importedAdminCredential.passwordUpdatedViaReset),
      };
    }

    if (adminProfile && adminProfile.name && adminProfile.email) {
      const resolvedAdminAvatar = await resolveImportedImage(
        adminProfile.avatarUrl,
        "admin-root",
        "avatar",
      );
      state.adminProfile = {
        username: adminProfile.username ? String(adminProfile.username) : undefined,
        name: String(adminProfile.name),
        email: String(adminProfile.email).trim().toLowerCase(),
        phone: String(adminProfile.phone ?? "-"),
        address: String(adminProfile.address ?? "Kantor Pusat HomeExa"),
        avatarUrl: resolvedAdminAvatar,
        emailUpdatedAt: adminProfile.emailUpdatedAt
          ? String(adminProfile.emailUpdatedAt)
          : undefined,
        createdAt: String(adminProfile.createdAt || now),
      };
    }

    const nextCategories: ServiceCategory[] = [];
    for (const cat of categories) {
      if (!cat || !cat.id || !cat.name) continue;
      nextCategories.push({
        id: String(cat.id),
        name: String(cat.name),
        slug: String(cat.slug || cat.id),
        summary: String(cat.summary ?? ""),
        active: Boolean(cat.active ?? true),
      });
    }

    const nextProviders: ProviderProfile[] = [];
    for (const prov of providers) {
      if (!prov || !prov.id || !prov.userId) continue;
      const resolvedAvatar =
        (await resolveImportedImage(prov.avatarUrl, String(prov.userId), "avatar")) ??
        "/src/assets/images/provider_portrait_regina_1796803096807.jpg";
      const safeDocPreview =
        typeof prov.documentPreview === "string" &&
        !prov.documentPreview.includes("..") &&
        !/^blob:/i.test(prov.documentPreview) &&
        !prov.documentPreview.startsWith("data:")
          ? prov.documentPreview
          : undefined;
      nextProviders.push({
        id: String(prov.id),
        userId: String(prov.userId),
        displayName: String(prov.displayName),
        categoryId: String(prov.categoryId),
        specialty: String(prov.specialty ?? ""),
        experienceYears: Number(prov.experienceYears ?? 1),
        hourlyRate: Number(prov.hourlyRate ?? 100000),
        serviceArea: String(prov.serviceArea ?? ""),
        bio: String(prov.bio ?? ""),
        avatarUrl: resolvedAvatar,
        rating: Number(prov.rating ?? 5),
        reviewCount: Number(prov.reviewCount ?? 0),
        available: Boolean(prov.available ?? true),
        verificationStatus: prov.verificationStatus ?? "pending_verification",
        rejectionReason: prov.rejectionReason ?? undefined,
        documentName: String(prov.documentName ?? "dokumen.pdf"),
        documentType: String(prov.documentType ?? "application/pdf"),
        documentPreview: safeDocPreview,
        updatedAt: String(prov.updatedAt || now),
      });
    }

    const nextServices: MarketplaceService[] = [];
    for (const srv of services) {
      if (!srv || !srv.id || !srv.name) continue;
      const resolvedImage =
        (await resolveImportedImage(srv.image, "system", "service_image")) ??
        "/assets/aistudio/Gambar_1_090f4dfa.jpeg";
      nextServices.push({
        id: String(srv.id),
        categoryId: String(srv.categoryId),
        providerId: srv.providerId ? String(srv.providerId) : undefined,
        location: srv.location ? String(srv.location) : undefined,
        name: String(srv.name),
        price: Number(srv.price ?? 100000),
        unit: String(srv.unit ?? "jam"),
        durationHours: Number(srv.durationHours ?? 2),
        rating: Number(srv.rating ?? 5),
        reviewCount: Number(srv.reviewCount ?? 0),
        description: String(srv.description ?? ""),
        image: resolvedImage,
        active: Boolean(srv.active ?? true),
        addOns: Array.isArray(srv.addOns) ? srv.addOns : [],
      });
    }

    const nextOrders: BookingOrder[] = [];
    for (const order of orders) {
      if (!order || !order.id || !order.customerId) continue;
      const resolvedProof = await resolveImportedImage(
        order.completionProofUrl,
        String(order.providerId),
        "completion_proof",
      );
      const resolvedReviewPhoto = await resolveImportedImage(
        order.reviewPhotoUrl,
        String(order.customerId),
        "review_photo",
      );
      nextOrders.push({
        id: String(order.id),
        customerId: String(order.customerId),
        customerName: String(order.customerName ?? ""),
        customerPhone: String(order.customerPhone ?? ""),
        providerId: String(order.providerId ?? ""),
        providerName: String(order.providerName ?? ""),
        serviceId: String(order.serviceId ?? ""),
        serviceName: String(order.serviceName ?? ""),
        categoryId: String(order.categoryId ?? ""),
        bookingDate: String(order.bookingDate ?? ""),
        timePeriod: (order.timePeriod ?? "Morning") as BookingOrder["timePeriod"],
        timeSlot: String(order.timeSlot ?? "08:00 am"),
        hours: Number(order.hours ?? 1),
        address: String(order.address ?? ""),
        ...(order.locationCoords ? { locationCoords: order.locationCoords } : {}),
        notes: String(order.notes ?? ""),
        selectedAddOns: Array.isArray(order.selectedAddOns) ? order.selectedAddOns : [],
        baseSubtotal: Number(order.baseSubtotal ?? 0),
        addOnsSubtotal: Number(order.addOnsSubtotal ?? 0),
        platformFee: Number(order.platformFee ?? 0),
        totalAmount: Number(order.totalAmount ?? 0),
        paymentMethod: String(order.paymentMethod ?? "QRIS Instan"),
        status: (order.status ?? "waiting_provider") as BookingOrder["status"],
        rejectionReason: order.rejectionReason ?? undefined,
        completionProofUrl: resolvedProof,
        completionNote: order.completionNote ?? undefined,
        completedAt: order.completedAt ?? undefined,
        ratingGiven: order.ratingGiven ?? undefined,
        reviewComment: order.reviewComment ?? undefined,
        reviewPhotoUrl: resolvedReviewPhoto,
        createdAt: String(order.createdAt || now),
        updatedAt: String(order.updatedAt || now),
      });
    }

    const nextNotifications: OrderNotification[] = notifications
      .filter((n) => n && n.id && n.userId)
      .map((n) => ({
        id: String(n.id),
        userId: String(n.userId),
        title: String(n.title ?? ""),
        message: String(n.message ?? ""),
        type: (n.type ?? "info") as OrderNotification["type"],
        read: Boolean(n.read),
        createdAt: String(n.createdAt || now),
      }));

    const nextChats: ProviderAdminMessage[] = providerChats
      .filter((c) => c && c.id && c.providerId)
      .map((c) => ({
        id: String(c.id),
        providerId: String(c.providerId),
        senderRole: c.senderRole === "admin" ? "admin" : "provider",
        senderUserId: String(c.senderUserId ?? ""),
        senderName: String(c.senderName ?? ""),
        message: String(c.message ?? ""),
        createdAt: String(c.createdAt || now),
      }));

    const nextGallery: GalleryDocumentationItem[] = [];
    for (const gal of galleryItems) {
      if (!gal || !gal.id || !gal.title) continue;
      const resolvedGalImg =
        (await resolveImportedImage(gal.image, "system", "gallery")) ??
        "/assets/aistudio/Gambar_1_090f4dfa.jpeg";
      nextGallery.push({
        id: String(gal.id),
        title: String(gal.title),
        category: String(gal.category ?? "Dokumentasi Layanan"),
        categoryId: gal.categoryId ? String(gal.categoryId) : undefined,
        caption: String(gal.caption ?? ""),
        image: resolvedGalImg,
        providerName: gal.providerName ? String(gal.providerName) : undefined,
        serviceName: gal.serviceName ? String(gal.serviceName) : undefined,
        createdAt: String(gal.createdAt || now),
        isWorkDocumentation: Boolean(gal.isWorkDocumentation),
      });
    }

    state.users = nextUsers;
    state.categories = nextCategories;
    state.providers = nextProviders;
    state.services = nextServices;
    state.orders = nextOrders;
    state.notifications = nextNotifications;
    state.providerChats = nextChats;
    state.galleryItems = nextGallery;
    state.systemMeta.initial_seed_completed = { value: "true", updatedAt: now };
    state.systemMeta.last_backup_restore_at = { value: now, updatedAt: now };
    state.systemMeta.storage_engine = { value: "json-file", updatedAt: now };

    await this.recordActivity({
      actorUserId: actor.userId,
      actorRole: actor.role,
      actorName: actor.name,
      action: "BACKUP_RESTORE",
      entityType: "database",
      entityId: "json",
      summary: `${actor.name} memulihkan database JSON permanen & aset gambar dari file backup JSON.`,
      metadata: {
        users: nextUsers.length,
        providers: nextProviders.length,
        services: nextServices.length,
        orders: nextOrders.length,
        galleryItems: nextGallery.length,
        restoredImagesCount,
      },
    });

    this.persistSync();

    return {
      restoredImagesCount,
      counts: {
        users: nextUsers.length,
        categories: nextCategories.length,
        providers: nextProviders.length,
        services: nextServices.length,
        orders: nextOrders.length,
        galleryItems: nextGallery.length,
      },
    };
  }
}

export const repo = new MarketplaceRepository();
repo.registerMediaAdapter();
export { hashSecret };
