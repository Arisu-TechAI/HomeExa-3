import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { saveDatabaseJsonSync } from "../data/seedData";
import {
  buildSandboxStateFromBaseline,
  executeSandboxApiRequest,
  exportSandboxBackupSnapshot,
  SANDBOX_DB_STORAGE_KEY,
  type StorageLike,
} from "./sandboxStore";
import { createInitialDatabaseSeed } from "../data/seedData";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key, value) {
      map.set(key, value);
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

function seedMemorySandboxStorage(storage: StorageLike) {
  const seed = createInitialDatabaseSeed();
  const sandboxState = buildSandboxStateFromBaseline({
    readOnlyOnline: true,
    authConfig: { hasEnvAdminPasscode: false, adminClaimed: true },
    adminPublicUser: {
      id: "admin-root",
      username: "admin",
      name: "Administrator HomeExa",
      email: "admin@homeexa.id",
      phone: "-",
      address: "Kantor Pusat HomeExa",
      role: "admin",
      hasPassword: true,
      createdAt: "2026-12-01T00:00:00.000Z",
    },
    storage: {
      dialect: "json",
      mode: "Sandbox",
      externalConnected: false,
      sslEnabled: false,
      totalFiles: 0,
      totalOriginalBytes: 0,
      totalStoredBytes: 0,
      totalActivityLogs: 0,
    },
    data: {
      users: seed.users.map((u) => ({
        id: u.id,
        username: u.username,
        name: u.name,
        email: u.email,
        phone: u.phone,
        address: u.address,
        avatarUrl: u.avatarUrl,
        role: u.role,
        customerStatus: u.customerStatus,
        hasPassword: true,
        createdAt: u.createdAt,
      })),
      categories: seed.categories,
      providers: seed.providers,
      services: seed.services,
      orders: seed.orders,
      notifications: seed.notifications,
      providerChats: seed.providerChats,
      galleryItems: seed.galleryItems,
      mediaFilesMetadata: seed.mediaFilesMetadata,
      activityLogs: seed.activityLogs,
    },
  });
  storage.setItem(SANDBOX_DB_STORAGE_KEY, JSON.stringify(sandboxState));
}

test("saveDatabaseJsonSync refuses disk writes when NODE_ENV === 'production'", () => {
  const prevEnv = process.env.NODE_ENV;
  const tmpPath = `/tmp/homeexa-readonly-test-${Date.now()}.json`;
  try {
    process.env.NODE_ENV = "production";
    saveDatabaseJsonSync(createInitialDatabaseSeed(), tmpPath);
    assert.equal(fs.existsSync(tmpPath), false);
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (fs.existsSync(tmpPath)) {
      fs.unlinkSync(tmpPath);
    }
  }
});

test("sandboxStore isolates visitor mutations per storage instance and keeps Data URLs", async () => {
  const visitorA = createMemoryStorage();
  const visitorB = createMemoryStorage();
  seedMemorySandboxStorage(visitorA);
  seedMemorySandboxStorage(visitorB);

  const registerPayload = await executeSandboxApiRequest<{
    user: { id: string; email: string };
  }>(
    "/api/auth/register",
    {
      method: "POST",
      body: {
        role: "customer",
        username: "penguji.a",
        name: "Penguji Online A",
        email: "penguji.a@example.com",
        phone: "081234567890",
        address: "Jl. Sudirman No. 10, Jakarta",
        password: "Password123",
      },
    },
    { storage: visitorA },
  );
  assert.equal(registerPayload.user.email, "penguji.a@example.com");

  const dataUrlAvatar = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
  const updatedProfile = await executeSandboxApiRequest<{
    user: { avatarUrl?: string; name: string };
  }>(
    "/api/account/profile",
    {
      method: "PUT",
      body: {
        name: "Penguji Online A Edited",
        email: "penguji.a@example.com",
        phone: "081234567890",
        address: "Jl. Sudirman No. 10, Jakarta",
        avatarUrl: dataUrlAvatar,
      },
    },
    { storage: visitorA },
  );
  assert.equal(updatedProfile.user.avatarUrl, dataUrlAvatar);

  // Visitor B must remain unaffected by Visitor A's registration
  await assert.rejects(
    () =>
      executeSandboxApiRequest(
        "/api/auth/login",
        {
          method: "POST",
          body: { identifier: "penguji.a@example.com", password: "Password123" },
        },
        {
          storage: visitorB,
          verifyServerCredentials: async () => ({ ok: false, error: "Not found" }),
        },
      ),
    /Email\/username atau kata sandi salah/,
  );

  // Visitor A can create a booking with Google Maps coords
  const bookingRes = await executeSandboxApiRequest<{
    order: { id: string; locationCoords?: { lat: number; lng: number } };
  }>(
    "/api/bookings",
    {
      method: "POST",
      body: {
        serviceId: "srv-home-cleaning",
        providerId: "anyone",
        bookingDate: "2026-12-20",
        timePeriod: "Morning",
        timeSlot: "08:00 am",
        hours: 2,
        address: "Apartemen Sudirman Tower B, Jakarta Selatan",
        locationCoords: { lat: -6.2088, lng: 106.8219 },
        selectedAddOnIds: [],
      },
    },
    { storage: visitorA },
  );
  assert.deepEqual(bookingRes.order.locationCoords, { lat: -6.2088, lng: 106.8219 });

  const backup = (await exportSandboxBackupSnapshot(visitorA)) as {
    data: { users: Array<{ email: string }> };
  };
  assert.ok(backup.data.users.some((u) => u.email === "penguji.a@example.com"));
});
