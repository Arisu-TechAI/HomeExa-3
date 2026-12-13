import fs from "fs";
import path from "path";
import { APP_CONFIG } from "../../appConfig.js";
import { hashSecret, type SessionRecord, type StoredUser } from "../../server/crypto.js";
import { isReadOnlyOnlineMode } from "../../server/runtimeMode.js";
import type {
  ActivityLogEntry,
  BookingOrder,
  GalleryDocumentationItem,
  MarketplaceService,
  MediaFileMetadata,
  OrderNotification,
  ProviderAdminMessage,
  ProviderProfile,
  ServiceCategory,
} from "../types/marketplace.js";

export interface AdminCredentialRecord {
  username?: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  claimedAt: string;
  passwordUpdatedViaReset?: boolean;
}

export interface AdminProfileRecord {
  username?: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  avatarUrl?: string;
  emailUpdatedAt?: string;
  createdAt?: string;
}

export interface PasswordResetChallengeRecord {
  email: string;
  targetType: "user" | "admin";
  userId: string;
  role: "customer" | "provider" | "admin";
  codeHash: string;
  codeSalt: string;
  expiresAt: number;
  attempts: number;
  createdAt: string;
}

export interface DatabaseSessionRecord extends SessionRecord {
  createdAt: string;
}

export interface DatabaseMediaEntry extends MediaFileMetadata {
  storageFilename?: string;
  url?: string;
}

export interface DatabaseSystemMetaEntry {
  value: string;
  updatedAt: string;
}

export interface DatabaseJsonState {
  version: number;
  users: StoredUser[];
  adminCredential: AdminCredentialRecord | null;
  adminProfile: AdminProfileRecord | null;
  sessions: DatabaseSessionRecord[];
  passwordResetChallenges: PasswordResetChallengeRecord[];
  categories: ServiceCategory[];
  providers: ProviderProfile[];
  services: MarketplaceService[];
  orders: BookingOrder[];
  notifications: OrderNotification[];
  providerChats: ProviderAdminMessage[];
  galleryItems: GalleryDocumentationItem[];
  mediaFilesMetadata: DatabaseMediaEntry[];
  activityLogs: ActivityLogEntry[];
  systemMeta: Record<string, DatabaseSystemMetaEntry>;
}

export const DATABASE_JSON_PATH = path.resolve(process.cwd(), "src", "data", "database.json");

export function createInitialDatabaseSeed(): DatabaseJsonState {
  const now = new Date().toISOString();

  const withDefaultPassword = (user: StoredUser): StoredUser => {
    const { hash, salt } = hashSecret("123456");
    return {
      ...user,
      passwordHash: hash,
      passwordSalt: salt,
    };
  };

  const seedUsers: StoredUser[] = [
    {
      id: "cust-siti",
      username: "siti",
      name: "Siti Rahma",
      email: "siti.rahma@homeexa.id",
      phone: "081288991122",
      address: "Apartemen Pakubuwono View Tower A Lt. 12, Jakarta Selatan",
      role: "customer",
      customerStatus: "active",
      createdAt: now,
    },
    {
      id: "cust-dimas",
      username: "dimas",
      name: "Dimas Pratama",
      email: "dimas.pratama@homeexa.id",
      phone: "081377665544",
      address: "Jl. Kemang Timur No. 48, Jakarta Selatan",
      role: "customer",
      customerStatus: "active",
      createdAt: now,
    },
    {
      id: "prov-user-regina",
      username: "regina",
      name: "Regina Putri",
      email: "regina.putri@homeexa.id",
      phone: "081122334455",
      address: "Kebayoran Baru, Jakarta Selatan",
      role: "provider",
      createdAt: now,
    },
    {
      id: "prov-user-tanya",
      username: "tanya",
      name: "Tanya Larasati",
      email: "tanya.larasati@homeexa.id",
      phone: "081233445566",
      address: "Menteng, Jakarta Pusat",
      role: "provider",
      createdAt: now,
    },
    {
      id: "prov-user-bagas",
      username: "bagas",
      name: "Bagas Santoso",
      email: "bagas.santoso@homeexa.id",
      phone: "081566778899",
      address: "Pondok Indah, Jakarta Selatan",
      role: "provider",
      createdAt: now,
    },
    {
      id: "prov-user-hendra",
      username: "hendra",
      name: "Hendra Kusuma",
      email: "hendra.kusuma@homeexa.id",
      phone: "081788990011",
      address: "BSD City, Tangerang Selatan",
      role: "provider",
      createdAt: now,
    },
  ];
  const users: StoredUser[] = seedUsers.map(withDefaultPassword);

  const providers: ProviderProfile[] = [
    {
      id: "prov-regina",
      userId: "prov-user-regina",
      displayName: "Regina Putri",
      categoryId: "home-cleaning",
      specialty: "Deep Home & Apartment Cleaning",
      experienceYears: 5,
      hourlyRate: 120000,
      serviceArea: "Jakarta Selatan & Pusat",
      bio: "Spesialis perawatan kebersihan interior apartemen dan hunian modern dengan peralatan ramah lingkungan bersertifikat.",
      avatarUrl: "/src/assets/images/provider_portrait_regina_1796803096807.jpg",
      rating: 5.0,
      reviewCount: 142,
      available: true,
      verificationStatus: "approved",
      documentName: "sertifikat_kebersihan_regina.pdf",
      documentType: "application/pdf",
      updatedAt: now,
    },
    {
      id: "prov-tanya",
      userId: "prov-user-tanya",
      displayName: "Tanya Larasati",
      categoryId: "ironing-laundry",
      specialty: "Executive Ironing, Wardrobe & Linen Care",
      experienceYears: 4,
      hourlyRate: 110000,
      serviceArea: "Jakarta Pusat & Selatan",
      bio: "Berpengalaman menata lemari pakaian keluarga dan menyetrika tekstil halus dengan standar perhotelan.",
      avatarUrl: "/src/assets/images/service_ironing_laundry_1796803097203.jpg",
      rating: 4.8,
      reviewCount: 98,
      available: true,
      verificationStatus: "approved",
      documentName: "sertifikat_garment_tanya.pdf",
      documentType: "application/pdf",
      updatedAt: now,
    },
    {
      id: "prov-bagas",
      userId: "prov-user-bagas",
      displayName: "Bagas Santoso",
      categoryId: "ac-maintenance",
      specialty: "Teknisi AC Split & Inverter Bersertifikat",
      experienceYears: 6,
      hourlyRate: 145000,
      serviceArea: "Jabodetabek",
      bio: "Teknisi pendingin udara bersertifikat BNSP untuk perawatan berkala, pencucian unit, dan kalibrasi refrigeran.",
      avatarUrl: "/src/assets/images/service_ac_maintenance_1796803097457.jpg",
      rating: 4.9,
      reviewCount: 186,
      available: true,
      verificationStatus: "approved",
      documentName: "lisensi_teknisi_bagas.pdf",
      documentType: "application/pdf",
      updatedAt: now,
    },
    {
      id: "prov-hendra",
      userId: "prov-user-hendra",
      displayName: "Hendra Kusuma",
      categoryId: "balcony-garden",
      specialty: "Balcony, Glass & Outdoor Detailing",
      experienceYears: 3,
      hourlyRate: 135000,
      serviceArea: "Jakarta Barat & Tangerang Selatan",
      bio: "Menangani pembersihan kaca balkon, dek kayu, dan perawatan tanaman hias area outdoor apartemen.",
      avatarUrl: "/src/assets/images/service_balcony_cleaning_1796803095807.jpg",
      rating: 4.7,
      reviewCount: 41,
      available: true,
      verificationStatus: "pending_verification",
      documentName: "ktp_dan_sertifikat_hendra.jpg",
      documentType: "image/jpeg",
      updatedAt: now,
    },
  ];

  const categories: ServiceCategory[] = APP_CONFIG.categories.map((cat) => ({ ...cat }));
  const services: MarketplaceService[] = APP_CONFIG.products.map((prod) => ({
    ...prod,
    active: true,
    addOns: prod.addOns.map((a) => ({ ...a })),
  }));

  const orders: BookingOrder[] = [
    {
      id: "HX-2026-1041",
      customerId: "cust-siti",
      customerName: "Siti Rahma",
      customerPhone: "081288991122",
      providerId: "prov-regina",
      providerName: "Regina Putri",
      serviceId: "srv-home-cleaning",
      serviceName: "Signature Home Cleaning",
      categoryId: "home-cleaning",
      bookingDate: "2026-12-10",
      timePeriod: "Morning",
      timeSlot: "08:00 am",
      hours: 2,
      address: "Apartemen Pakubuwono View Tower A Lt. 12, Jakarta Selatan",
      notes: "Fokus ruang keluarga dan balkon depan.",
      selectedAddOns: [{ id: "addon-balcony", name: "Balcony Cleaning", price: 65000 }],
      baseSubtotal: 240000,
      addOnsSubtotal: 65000,
      platformFee: 15250,
      totalAmount: 320250,
      paymentMethod: "QRIS Instan",
      status: "completed",
      completionProofUrl: "/assets/aistudio/Gambar_1_090f4dfa.jpeg",
      completionNote:
        "Area ruang keluarga, kaca jendela, dan balkon selesai dibersihkan menyeluruh.",
      completedAt: now,
      ratingGiven: 5,
      reviewComment: "Pengerjaan sangat rapi, bersih menyeluruh, dan datang tepat waktu.",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "HX-2026-1042",
      customerId: "cust-dimas",
      customerName: "Dimas Pratama",
      customerPhone: "081377665544",
      providerId: "prov-regina",
      providerName: "Regina Putri",
      serviceId: "srv-home-cleaning",
      serviceName: "Signature Home Cleaning",
      categoryId: "home-cleaning",
      bookingDate: "2026-12-12",
      timePeriod: "Morning",
      timeSlot: "09:00 am",
      hours: 2,
      address: "Jl. Kemang Timur No. 48, Jakarta Selatan",
      notes: "Mohon bawa cairan pembersih kayu netral.",
      selectedAddOns: [],
      baseSubtotal: 240000,
      addOnsSubtotal: 0,
      platformFee: 12000,
      totalAmount: 252000,
      paymentMethod: "Virtual Account BCA",
      status: "waiting_provider",
      createdAt: now,
      updatedAt: now,
    },
  ];

  const notifications: OrderNotification[] = [
    {
      id: "notif-1",
      userId: "prov-user-regina",
      title: "Pesanan Baru Masuk",
      message: "Dimas Pratama memesan Signature Home Cleaning untuk 2026-12-12 pukul 09:00 am.",
      type: "info",
      read: false,
      createdAt: now,
    },
  ];

  const providerChats: ProviderAdminMessage[] = [
    {
      id: "pchat-1",
      providerId: "prov-hendra",
      senderRole: "provider",
      senderUserId: "prov-user-hendra",
      senderName: "Hendra Kusuma",
      message:
        "Halo Admin, saya sudah mengunggah KTP dan sertifikat keahlian untuk layanan Teras & Luar Ruangan. Mohon informasikan jika ada dokumen tambahan yang diperlukan.",
      createdAt: now,
    },
  ];

  const galleryItems: GalleryDocumentationItem[] = [
    {
      id: "gal-doc-HX-2026-1041",
      title: "Signature Home Cleaning · Regina Putri",
      category: "Kebersihan Rumah",
      categoryId: "home-cleaning",
      caption: "Area ruang keluarga, kaca jendela, dan balkon selesai dibersihkan menyeluruh.",
      image: "/assets/aistudio/Gambar_1_090f4dfa.jpeg",
      providerName: "Regina Putri",
      serviceName: "Signature Home Cleaning",
      createdAt: now,
      isWorkDocumentation: true,
    },
    ...APP_CONFIG.gallery.map((item) => ({
      ...item,
      isWorkDocumentation: false,
      createdAt: now,
    })),
  ];

  return {
    version: 2,
    users,
    adminCredential: null,
    adminProfile: null,
    sessions: [],
    passwordResetChallenges: [],
    categories,
    providers,
    services,
    orders,
    notifications,
    providerChats,
    galleryItems,
    mediaFilesMetadata: [],
    activityLogs: [],
    systemMeta: {
      initial_seed_completed: {
        value: "true",
        updatedAt: now,
      },
      storage_engine: {
        value: "json-file",
        updatedAt: now,
      },
    },
  };
}

export function normalizeDatabaseState(raw: Partial<DatabaseJsonState>): DatabaseJsonState {
  const now = new Date().toISOString();
  return {
    version: typeof raw.version === "number" ? raw.version : 2,
    users: Array.isArray(raw.users) ? raw.users : [],
    adminCredential: raw.adminCredential ?? null,
    adminProfile: raw.adminProfile ?? null,
    sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    passwordResetChallenges: Array.isArray(raw.passwordResetChallenges)
      ? raw.passwordResetChallenges
      : [],
    categories: Array.isArray(raw.categories) ? raw.categories : [],
    providers: Array.isArray(raw.providers) ? raw.providers : [],
    services: Array.isArray(raw.services) ? raw.services : [],
    orders: Array.isArray(raw.orders) ? raw.orders : [],
    notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
    providerChats: Array.isArray(raw.providerChats) ? raw.providerChats : [],
    galleryItems: Array.isArray(raw.galleryItems) ? raw.galleryItems : [],
    mediaFilesMetadata: Array.isArray(raw.mediaFilesMetadata) ? raw.mediaFilesMetadata : [],
    activityLogs: Array.isArray(raw.activityLogs) ? raw.activityLogs : [],
    systemMeta:
      raw.systemMeta && typeof raw.systemMeta === "object"
        ? raw.systemMeta
        : {
            initial_seed_completed: { value: "true", updatedAt: now },
            storage_engine: { value: "json-file", updatedAt: now },
          },
  };
}

export function saveDatabaseJsonSync(
  state: DatabaseJsonState,
  dbPath: string = DATABASE_JSON_PATH,
): void {
  if (isReadOnlyOnlineMode()) {
    return;
  }
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(dbPath, JSON.stringify(state, null, 2), "utf-8");
}

export function saveDatabase(
  state: DatabaseJsonState,
  dbPath: string = DATABASE_JSON_PATH,
): void {
  if (isReadOnlyOnlineMode()) {
    return;
  }
  saveDatabaseJsonSync(state, dbPath);
}

export function loadDatabaseJsonSync(
  dbPath: string = DATABASE_JSON_PATH,
): { state: DatabaseJsonState; initializedFromSeed: boolean } {
  if (fs.existsSync(dbPath)) {
    try {
      const rawText = fs.readFileSync(dbPath, "utf-8").trim();
      if (rawText.length > 0) {
        const parsed = JSON.parse(rawText) as Partial<DatabaseJsonState>;
        if (
          parsed &&
          typeof parsed === "object" &&
          Array.isArray(parsed.users) &&
          Array.isArray(parsed.categories) &&
          (parsed.users.length > 0 || parsed.categories.length > 0)
        ) {
          return { state: normalizeDatabaseState(parsed), initializedFromSeed: false };
        }
      }
    } catch (err) {
      console.warn(
        `[HomeExa DB] Gagal membaca ${dbPath}, membuat ulang seed awal:`,
        err instanceof Error ? err.message : err,
      );
    }
  }

  const seeded = createInitialDatabaseSeed();
  if (!isReadOnlyOnlineMode()) {
    saveDatabaseJsonSync(seeded, dbPath);
  }
  return { state: seeded, initializedFromSeed: !isReadOnlyOnlineMode() };
}
