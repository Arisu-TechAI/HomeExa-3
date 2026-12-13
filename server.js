// server.ts
import { GoogleGenAI } from "@google/genai";
import crypto4 from "crypto";
import "dotenv/config";
import express from "express";
import fs4 from "fs";
import http from "http";
import path4 from "path";
import { fileURLToPath } from "url";

// appConfig.js
var APP_CONFIG = {
  brandName: "HomeExa",
  businessType: "Platform marketplace digital",
  tagline: "Smart Solutions for Every Home",
  description: "Platform marketplace digital yang menghubungkan pelanggan dengan penyedia berbagai jasa rumah tangga secara praktis dan mudah.",
  themeColor: {
    primary: "#6cddff",
    // Light Cyan
    primaryStrong: "#00B4F0",
    // High Contrast Sky Cyan
    accent: "#fcfdff",
    // Ghost White
    bgLight: "#FAF8F5"
    // Warm Neutral Ivory
  },
  contact: {
    whatsapp: "0812345678910",
    email: "homeexa@ac.id",
    address: "Jl. Sambaliung No. 9, Sempaja Selatan, Kec. Samarinda Utara, Kota Samarinda, Kalimantan Timur"
  },
  heroImage: "/assets/images/hero_sinta_homeexa.jpg",
  categories: [
    {
      id: "home-cleaning",
      name: "Home Cleaning",
      slug: "home-cleaning",
      summary: "Perawatan kebersihan menyeluruh untuk ruang tamu, kamar tidur, dapur, dan kamar mandi.",
      active: true
    },
    {
      id: "ac-maintenance",
      name: "Service & Maintenance",
      slug: "ac-maintenance",
      summary: "Servis berkala, cuci AC split, isi freon, dan diagnosa perangkat rumah tangga.",
      active: true
    },
    {
      id: "balcony-garden",
      name: "Teras & Luar Ruangan",
      slug: "balcony-garden",
      summary: "Pembersihan teras, kaca balkon, dan penataan area taman apartemen maupun rumah.",
      active: true
    },
    {
      id: "ironing-laundry",
      name: "Laundry",
      slug: "ironing-laundry",
      summary: "Setrika uap presisi, pelipatan pakaian rapi, dan perawatan tekstil rumah tangga.",
      active: true
    }
  ],
  products: [
    {
      id: "srv-home-cleaning",
      categoryId: "home-cleaning",
      providerId: "prov-regina",
      location: "Jakarta Selatan & Pusat",
      name: "Signature Home Cleaning",
      price: 12e4,
      unit: "jam",
      durationHours: 2,
      rating: 4.9,
      reviewCount: 18,
      description: "Pembersihan menyeluruh ruang keluarga, kamar tidur, kaca jendela, dan sanitasi permukaan sentuh dengan peralatan ramah lingkungan.",
      image: "/assets/aistudio/Gambar_1_090f4dfa.jpeg",
      addOns: [
        { id: "addon-balcony", name: "Balcony Cleaning", price: 65e3 },
        { id: "addon-fridge", name: "Inside Fridge & Oven", price: 55e3 },
        { id: "addon-ironing", name: "Ironing & Folding (1 Jam)", price: 6e4 }
      ]
    },
    {
      id: "srv-ac-maintenance",
      categoryId: "ac-maintenance",
      providerId: "prov-bagas",
      location: "Jabodetabek",
      name: "Precision AC Maintenance",
      price: 145e3,
      unit: "unit",
      durationHours: 1,
      rating: 4.8,
      reviewCount: 15,
      description: "Pencucian unit indoor dan outdoor bertekanan terukur, pengecekan tekanan refrigeran, dan sterilisasi filter udara.",
      image: "/assets/aistudio/gambar_2_8c3bc53d.jpeg",
      addOns: [
        { id: "addon-freon", name: "Top-Up Refrigerant R32", price: 95e3 },
        { id: "addon-drain", name: "Pembersihan Pipa Pembuangan", price: 45e3 }
      ]
    },
    {
      id: "srv-balcony-care",
      categoryId: "balcony-garden",
      providerId: "prov-hendra",
      location: "Jakarta Barat & Tangerang Selatan",
      name: "Balcony & Glass Detailing",
      price: 135e3,
      unit: "jam",
      durationHours: 2,
      rating: 4.9,
      reviewCount: 12,
      description: "Pembersihan kaca geser, lantai dek kayu atau keramik balkon, serta perapian area tanaman hias agar kembali asri.",
      image: "/assets/aistudio/gambar_6_ed9639c9.jpeg",
      addOns: [
        { id: "addon-plant-care", name: "Nutrisi & Pemangkasan Tanaman", price: 5e4 },
        { id: "addon-glass-coat", name: "Anti-Rain Glass Coating", price: 7e4 }
      ]
    },
    {
      id: "srv-ironing-folding",
      categoryId: "ironing-laundry",
      providerId: "prov-tanya",
      location: "Jakarta Pusat & Selatan",
      name: "Executive Ironing & Folding",
      price: 11e4,
      unit: "jam",
      durationHours: 2,
      rating: 4.8,
      reviewCount: 14,
      description: "Layanan setrika uap di rumah untuk kemeja kerja, linen, dan pakaian keluarga dengan teknik pelipatan standar hotel.",
      image: "/assets/aistudio/gambar_3_e825938a.jpeg",
      addOns: [
        { id: "addon-wardrobe", name: "Penataan Lemari Pakaian", price: 6e4 },
        { id: "addon-steam-curtain", name: "Steaming Tirai Ruang Tamu", price: 85e3 }
      ]
    }
  ],
  gallery: [
    {
      id: "gal-1",
      title: "Living Space Sanitization",
      category: "Home Cleaning",
      caption: "Pembersihan detail meja kayu, sofa, dan jendela panoramik dengan standar higienis tinggi.",
      image: "/assets/aistudio/Gambar_1_090f4dfa.jpeg"
    },
    {
      id: "gal-2",
      title: "Climate System Calibration",
      category: "Service & Maintenance",
      caption: "Teknisi bersertifikat memeriksa suhu keluaran dan kebersihan evaporator AC hunian modern.",
      image: "/assets/aistudio/gambar_2_8c3bc53d.jpeg"
    },
    {
      id: "gal-3",
      title: "Terrace & Glass Restoration",
      category: "Teras & Luar Ruangan",
      caption: "Area balkon bebas debu dengan kaca geser jernih dan tata tanaman yang tertata rapi.",
      image: "/assets/aistudio/gambar_6_ed9639c9.jpeg"
    },
    {
      id: "gal-4",
      title: "Garment Steam & Fold",
      category: "Laundry",
      caption: "Pakaian kerja dan handuk keluarga tersusun rapi menggunakan teknik setrika uap aman serat.",
      image: "/assets/aistudio/gambar_3_e825938a.jpeg"
    }
  ],
  testimonials: [
    {
      id: "testi-1",
      name: "Nadia Kusuma",
      role: "Pemilik Apartemen Sudirman Suites",
      rating: 5,
      quote: "Sebelum memakai HomeExa saya kesulitan mencari mitra kebersihan yang tepat waktu. Setelah beralih ke penjadwalan mitra terverifikasi di HomeExa, apartemen selalu bersih rapi dalam 2 jam tanpa perlu mengawasi berulang."
    },
    {
      id: "testi-2",
      name: "Rendra Wijaya",
      role: "Kepala Operasional Keluarga, Kemang",
      rating: 5,
      quote: "Booking servis AC dan pembersihan balkon kini cukup lewat satu form terpadu. Rincian harga transparan sejak awal dan teknisi datang sesuai slot pagi yang dipilih."
    },
    {
      id: "testi-3",
      name: "Clarissa Tan",
      role: "Arsitek Interior, Jakarta Barat",
      rating: 4.9,
      quote: "Fitur pilih profesional favorit sangat membantu karena kami bisa memesan ulang mitra yang sudah memahami material kayu dan marmer di rumah."
    }
  ],
  faq: [
    {
      id: "faq-1",
      question: "Bagaimana HomeExa memverifikasi penyedia jasa rumah tangga?",
      answer: "Setiap calon penyedia jasa wajib mengunggah dokumen identitas, portofolio keahlian, serta melewati proses pemeriksaan dan persetujuan Admin sebelum akun diaktifkan untuk menerima pesanan pelanggan."
    },
    {
      id: "faq-2",
      question: "Apakah pelanggan dapat memilih jadwal dan profesional tertentu?",
      answer: "Ya. Pada form pemesanan, pelanggan dapat memilih tanggal kunjungan, sesi waktu (Pagi, Siang, Malam), layanan tambahan, serta memilih mitra profesional terverifikasi atau opsi Anyone untuk penugasan tercepat."
    },
    {
      id: "faq-3",
      question: "Bagaimana jika pesanan ditolak oleh penyedia jasa atau pembayaran terkendala?",
      answer: "Jika pembayaran gagal, Anda dapat langsung mengulangi pembayaran pada layar checkout. Jika penyedia jasa menolak pesanan, sistem mengirimkan notifikasi instan agar Anda dapat memilih penyedia lain atau membatalkan pesanan."
    }
  ]
};

// server/crypto.ts
import bcrypt from "bcryptjs";
import crypto from "crypto";
function hashSecret(secret, salt) {
  const effectiveSalt = salt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(secret, effectiveSalt, 64).toString("hex");
  return { hash, salt: effectiveSalt };
}
function verifySecret(secret, expectedHash, salt) {
  if (!expectedHash) return false;
  if (expectedHash.startsWith("$2")) {
    return bcrypt.compareSync(secret, expectedHash);
  }
  if (!salt) return false;
  const { hash } = hashSecret(secret, salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// server/db.ts
import fs2 from "fs";
import path2 from "path";

// src/data/seedData.ts
import fs from "fs";
import path from "path";
var DATABASE_JSON_PATH = path.resolve(process.cwd(), "src", "data", "database.json");
function createInitialDatabaseSeed() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const withDefaultPassword = (user) => {
    const { hash, salt } = hashSecret("123456");
    return {
      ...user,
      passwordHash: hash,
      passwordSalt: salt
    };
  };
  const seedUsers = [
    {
      id: "cust-siti",
      username: "siti",
      name: "Siti Rahma",
      email: "siti.rahma@homeexa.id",
      phone: "081288991122",
      address: "Apartemen Pakubuwono View Tower A Lt. 12, Jakarta Selatan",
      role: "customer",
      customerStatus: "active",
      createdAt: now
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
      createdAt: now
    },
    {
      id: "prov-user-regina",
      username: "regina",
      name: "Regina Putri",
      email: "regina.putri@homeexa.id",
      phone: "081122334455",
      address: "Kebayoran Baru, Jakarta Selatan",
      role: "provider",
      createdAt: now
    },
    {
      id: "prov-user-tanya",
      username: "tanya",
      name: "Tanya Larasati",
      email: "tanya.larasati@homeexa.id",
      phone: "081233445566",
      address: "Menteng, Jakarta Pusat",
      role: "provider",
      createdAt: now
    },
    {
      id: "prov-user-bagas",
      username: "bagas",
      name: "Bagas Santoso",
      email: "bagas.santoso@homeexa.id",
      phone: "081566778899",
      address: "Pondok Indah, Jakarta Selatan",
      role: "provider",
      createdAt: now
    },
    {
      id: "prov-user-hendra",
      username: "hendra",
      name: "Hendra Kusuma",
      email: "hendra.kusuma@homeexa.id",
      phone: "081788990011",
      address: "BSD City, Tangerang Selatan",
      role: "provider",
      createdAt: now
    }
  ];
  const users = seedUsers.map(withDefaultPassword);
  const providers = [
    {
      id: "prov-regina",
      userId: "prov-user-regina",
      displayName: "Regina Putri",
      categoryId: "home-cleaning",
      specialty: "Deep Home & Apartment Cleaning",
      experienceYears: 5,
      hourlyRate: 12e4,
      serviceArea: "Jakarta Selatan & Pusat",
      bio: "Spesialis perawatan kebersihan interior apartemen dan hunian modern dengan peralatan ramah lingkungan bersertifikat.",
      avatarUrl: "/src/assets/images/provider_portrait_regina_1796803096807.jpg",
      rating: 5,
      reviewCount: 142,
      available: true,
      verificationStatus: "approved",
      documentName: "sertifikat_kebersihan_regina.pdf",
      documentType: "application/pdf",
      updatedAt: now
    },
    {
      id: "prov-tanya",
      userId: "prov-user-tanya",
      displayName: "Tanya Larasati",
      categoryId: "ironing-laundry",
      specialty: "Executive Ironing, Wardrobe & Linen Care",
      experienceYears: 4,
      hourlyRate: 11e4,
      serviceArea: "Jakarta Pusat & Selatan",
      bio: "Berpengalaman menata lemari pakaian keluarga dan menyetrika tekstil halus dengan standar perhotelan.",
      avatarUrl: "/src/assets/images/service_ironing_laundry_1796803097203.jpg",
      rating: 4.8,
      reviewCount: 98,
      available: true,
      verificationStatus: "approved",
      documentName: "sertifikat_garment_tanya.pdf",
      documentType: "application/pdf",
      updatedAt: now
    },
    {
      id: "prov-bagas",
      userId: "prov-user-bagas",
      displayName: "Bagas Santoso",
      categoryId: "ac-maintenance",
      specialty: "Teknisi AC Split & Inverter Bersertifikat",
      experienceYears: 6,
      hourlyRate: 145e3,
      serviceArea: "Jabodetabek",
      bio: "Teknisi pendingin udara bersertifikat BNSP untuk perawatan berkala, pencucian unit, dan kalibrasi refrigeran.",
      avatarUrl: "/src/assets/images/service_ac_maintenance_1796803097457.jpg",
      rating: 4.9,
      reviewCount: 186,
      available: true,
      verificationStatus: "approved",
      documentName: "lisensi_teknisi_bagas.pdf",
      documentType: "application/pdf",
      updatedAt: now
    },
    {
      id: "prov-hendra",
      userId: "prov-user-hendra",
      displayName: "Hendra Kusuma",
      categoryId: "balcony-garden",
      specialty: "Balcony, Glass & Outdoor Detailing",
      experienceYears: 3,
      hourlyRate: 135e3,
      serviceArea: "Jakarta Barat & Tangerang Selatan",
      bio: "Menangani pembersihan kaca balkon, dek kayu, dan perawatan tanaman hias area outdoor apartemen.",
      avatarUrl: "/src/assets/images/service_balcony_cleaning_1796803095807.jpg",
      rating: 4.7,
      reviewCount: 41,
      available: true,
      verificationStatus: "pending_verification",
      documentName: "ktp_dan_sertifikat_hendra.jpg",
      documentType: "image/jpeg",
      updatedAt: now
    }
  ];
  const categories = APP_CONFIG.categories.map((cat) => ({ ...cat }));
  const services = APP_CONFIG.products.map((prod) => ({
    ...prod,
    active: true,
    addOns: prod.addOns.map((a) => ({ ...a }))
  }));
  const orders = [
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
      selectedAddOns: [{ id: "addon-balcony", name: "Balcony Cleaning", price: 65e3 }],
      baseSubtotal: 24e4,
      addOnsSubtotal: 65e3,
      platformFee: 15250,
      totalAmount: 320250,
      paymentMethod: "QRIS Instan",
      status: "completed",
      completionProofUrl: "/assets/aistudio/Gambar_1_090f4dfa.jpeg",
      completionNote: "Area ruang keluarga, kaca jendela, dan balkon selesai dibersihkan menyeluruh.",
      completedAt: now,
      ratingGiven: 5,
      reviewComment: "Pengerjaan sangat rapi, bersih menyeluruh, dan datang tepat waktu.",
      createdAt: now,
      updatedAt: now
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
      baseSubtotal: 24e4,
      addOnsSubtotal: 0,
      platformFee: 12e3,
      totalAmount: 252e3,
      paymentMethod: "Virtual Account BCA",
      status: "waiting_provider",
      createdAt: now,
      updatedAt: now
    }
  ];
  const notifications = [
    {
      id: "notif-1",
      userId: "prov-user-regina",
      title: "Pesanan Baru Masuk",
      message: "Dimas Pratama memesan Signature Home Cleaning untuk 2026-12-12 pukul 09:00 am.",
      type: "info",
      read: false,
      createdAt: now
    }
  ];
  const providerChats = [
    {
      id: "pchat-1",
      providerId: "prov-hendra",
      senderRole: "provider",
      senderUserId: "prov-user-hendra",
      senderName: "Hendra Kusuma",
      message: "Halo Admin, saya sudah mengunggah KTP dan sertifikat keahlian untuk layanan Teras & Luar Ruangan. Mohon informasikan jika ada dokumen tambahan yang diperlukan.",
      createdAt: now
    }
  ];
  const galleryItems = [
    {
      id: "gal-doc-HX-2026-1041",
      title: "Signature Home Cleaning \xB7 Regina Putri",
      category: "Kebersihan Rumah",
      categoryId: "home-cleaning",
      caption: "Area ruang keluarga, kaca jendela, dan balkon selesai dibersihkan menyeluruh.",
      image: "/assets/aistudio/Gambar_1_090f4dfa.jpeg",
      providerName: "Regina Putri",
      serviceName: "Signature Home Cleaning",
      createdAt: now,
      isWorkDocumentation: true
    },
    ...APP_CONFIG.gallery.map((item) => ({
      ...item,
      isWorkDocumentation: false,
      createdAt: now
    }))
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
        updatedAt: now
      },
      storage_engine: {
        value: "json-file",
        updatedAt: now
      }
    }
  };
}
function normalizeDatabaseState(raw) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return {
    version: typeof raw.version === "number" ? raw.version : 2,
    users: Array.isArray(raw.users) ? raw.users : [],
    adminCredential: raw.adminCredential ?? null,
    adminProfile: raw.adminProfile ?? null,
    sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    passwordResetChallenges: Array.isArray(raw.passwordResetChallenges) ? raw.passwordResetChallenges : [],
    categories: Array.isArray(raw.categories) ? raw.categories : [],
    providers: Array.isArray(raw.providers) ? raw.providers : [],
    services: Array.isArray(raw.services) ? raw.services : [],
    orders: Array.isArray(raw.orders) ? raw.orders : [],
    notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
    providerChats: Array.isArray(raw.providerChats) ? raw.providerChats : [],
    galleryItems: Array.isArray(raw.galleryItems) ? raw.galleryItems : [],
    mediaFilesMetadata: Array.isArray(raw.mediaFilesMetadata) ? raw.mediaFilesMetadata : [],
    activityLogs: Array.isArray(raw.activityLogs) ? raw.activityLogs : [],
    systemMeta: raw.systemMeta && typeof raw.systemMeta === "object" ? raw.systemMeta : {
      initial_seed_completed: { value: "true", updatedAt: now },
      storage_engine: { value: "json-file", updatedAt: now }
    }
  };
}
function saveDatabaseJsonSync(state, dbPath = DATABASE_JSON_PATH) {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(dbPath, JSON.stringify(state, null, 2), "utf-8");
}
function saveDatabase(state, dbPath = DATABASE_JSON_PATH) {
  saveDatabaseJsonSync(state, dbPath);
}
function loadDatabaseJsonSync(dbPath = DATABASE_JSON_PATH) {
  if (fs.existsSync(dbPath)) {
    try {
      const rawText = fs.readFileSync(dbPath, "utf-8").trim();
      if (rawText.length > 0) {
        const parsed = JSON.parse(rawText);
        if (parsed && typeof parsed === "object" && Array.isArray(parsed.users) && Array.isArray(parsed.categories) && (parsed.users.length > 0 || parsed.categories.length > 0)) {
          return { state: normalizeDatabaseState(parsed), initializedFromSeed: false };
        }
      }
    } catch (err) {
      console.warn(
        `[HomeExa DB] Gagal membaca ${dbPath}, membuat ulang seed awal:`,
        err instanceof Error ? err.message : err
      );
    }
  }
  const seeded = createInitialDatabaseSeed();
  saveDatabaseJsonSync(seeded, dbPath);
  return { state: seeded, initializedFromSeed: true };
}

// server/db.ts
var DatabaseManager = class {
  constructor() {
    this.dialect = "json";
    this.externalConnected = false;
    this.sslEnabled = false;
    this.initPromise = null;
  }
  getDisplayMode() {
    const rel = path2.relative(process.cwd(), DATABASE_JSON_PATH) || "src/data/database.json";
    return `JSON Permanen (${rel})`;
  }
  getInfo() {
    return {
      dialect: this.dialect,
      mode: this.getDisplayMode(),
      externalConnected: this.externalConnected,
      sslEnabled: this.sslEnabled
    };
  }
  async init() {
    if (this.initPromise) return this.initPromise;
    this.initPromise = Promise.resolve().then(() => {
      loadDatabaseJsonSync(DATABASE_JSON_PATH);
    });
    return this.initPromise;
  }
  async ping() {
    const start = Date.now();
    const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
    try {
      await this.init();
      const exists = fs2.existsSync(DATABASE_JSON_PATH);
      if (!exists) {
        throw new Error("File database src/data/database.json tidak ditemukan.");
      }
      const raw = fs2.readFileSync(DATABASE_JSON_PATH, "utf-8");
      JSON.parse(raw);
      return {
        ok: true,
        dialect: this.dialect,
        mode: this.getDisplayMode(),
        externalConnected: this.externalConnected,
        sslEnabled: this.sslEnabled,
        latencyMs: Math.max(1, Date.now() - start),
        checkedAt
      };
    } catch (err) {
      return {
        ok: false,
        dialect: this.dialect,
        mode: this.getDisplayMode(),
        externalConnected: this.externalConnected,
        sslEnabled: this.sslEnabled,
        latencyMs: Math.max(1, Date.now() - start),
        checkedAt,
        error: err instanceof Error ? err.message : "Gagal memeriksa file src/data/database.json."
      };
    }
  }
  async close() {
    this.initPromise = null;
  }
};
var db = new DatabaseManager();

// server/mediaStore.ts
import crypto2 from "crypto";
import fs3 from "fs";
import path3 from "path";
import zlib from "zlib";
var boundAdapter = null;
function bindMediaMetadataAdapter(adapter) {
  boundAdapter = adapter;
}
function getMetadataAdapter() {
  if (boundAdapter) return boundAdapter;
  return {
    getAll() {
      const { state } = loadDatabaseJsonSync(DATABASE_JSON_PATH);
      return state.mediaFilesMetadata;
    },
    findById(id) {
      const { state } = loadDatabaseJsonSync(DATABASE_JSON_PATH);
      return state.mediaFilesMetadata.find((m) => m.id === id);
    },
    upsert(entry) {
      const { state } = loadDatabaseJsonSync(DATABASE_JSON_PATH);
      const idx = state.mediaFilesMetadata.findIndex((m) => m.id === entry.id);
      if (idx >= 0) {
        state.mediaFilesMetadata[idx] = entry;
      } else {
        state.mediaFilesMetadata.unshift(entry);
      }
      saveDatabaseJsonSync(state, DATABASE_JSON_PATH);
    },
    replaceAll(entries, scopeFilter = "all") {
      const { state } = loadDatabaseJsonSync(DATABASE_JSON_PATH);
      if (scopeFilter === "public") {
        const restricted = state.mediaFilesMetadata.filter((m) => m.accessScope === "restricted");
        state.mediaFilesMetadata = [...entries, ...restricted];
      } else {
        state.mediaFilesMetadata = [...entries];
      }
      saveDatabaseJsonSync(state, DATABASE_JSON_PATH);
    }
  };
}
var ALLOWED_MIMES = /* @__PURE__ */ new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "application/pdf"
]);
var IMAGE_EXT_BY_MIME = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif"
};
var DOC_EXT_BY_MIME = {
  ...IMAGE_EXT_BY_MIME,
  "application/pdf": ".pdf"
};
var MIME_BY_IMAGE_EXT = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif"
};
var MAX_RAW_FILE_BYTES = 5 * 1024 * 1024;
function getPublicUploadsDir() {
  return path3.join(process.cwd(), "public", "uploads");
}
function ensurePublicUploadsDir() {
  const dir = getPublicUploadsDir();
  fs3.mkdirSync(dir, { recursive: true });
  return dir;
}
function getRestrictedUploadsDir() {
  return path3.join(process.cwd(), "src", "data", "restricted-uploads");
}
function ensureRestrictedUploadsDir() {
  const dir = getRestrictedUploadsDir();
  fs3.mkdirSync(dir, { recursive: true });
  return dir;
}
function resolveConfinedUploadPath(filename) {
  const trimmed = filename.trim();
  if (!trimmed || trimmed.includes("..") || trimmed.includes("/") || trimmed.includes("\\")) {
    return null;
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,180}$/.test(trimmed)) {
    return null;
  }
  const ext = path3.extname(trimmed).toLowerCase();
  if (!MIME_BY_IMAGE_EXT[ext]) {
    return null;
  }
  const uploadsDir = path3.resolve(getPublicUploadsDir());
  const resolved = path3.resolve(uploadsDir, trimmed);
  if (!resolved.startsWith(uploadsDir + path3.sep)) {
    return null;
  }
  return resolved;
}
function resolveRestrictedFilePath(filename) {
  const trimmed = filename.trim();
  if (!trimmed || trimmed.includes("..") || trimmed.includes("/") || trimmed.includes("\\")) {
    return null;
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,180}$/.test(trimmed)) {
    return null;
  }
  const dir = path3.resolve(getRestrictedUploadsDir());
  const resolved = path3.resolve(dir, trimmed);
  if (!resolved.startsWith(dir + path3.sep)) {
    return null;
  }
  return resolved;
}
function parseBase64DataUrl(dataUrl) {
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
async function saveDataUrlToPublicUpload(input) {
  const parsed = parseBase64DataUrl(input.dataUrl);
  if (!parsed) return null;
  const ext = IMAGE_EXT_BY_MIME[parsed.mimeType];
  if (!ext) return null;
  const uniqueToken = crypto2.randomUUID().replace(/-/g, "").slice(0, 16);
  const safePrefix = input.purpose.replace(/[^a-z0-9_-]/gi, "");
  const filename = `${safePrefix}-${uniqueToken}${ext}`;
  const uploadsDir = ensurePublicUploadsDir();
  const targetPath = resolveConfinedUploadPath(filename);
  if (!targetPath || !targetPath.startsWith(path3.resolve(uploadsDir) + path3.sep)) {
    return null;
  }
  fs3.writeFileSync(targetPath, parsed.buffer);
  const originalBytes = parsed.buffer.length;
  const id = `file-${uniqueToken}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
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
    createdAt: now
  });
  return {
    id,
    filename,
    url: `/uploads/${filename}`,
    originalBytes,
    storedBytes: originalBytes,
    mimeType: parsed.mimeType
  };
}
async function saveDataUrlToMediaFile(input) {
  if (input.accessScope === "public" && input.purpose !== "provider_document") {
    const pub = await saveDataUrlToPublicUpload({
      dataUrl: input.dataUrl,
      ownerUserId: input.ownerUserId,
      purpose: input.purpose,
      originalName: input.originalName
    });
    if (!pub) return null;
    return {
      id: pub.id,
      url: pub.url,
      originalBytes: pub.originalBytes,
      storedBytes: pub.storedBytes,
      mimeType: pub.mimeType
    };
  }
  const parsed = parseBase64DataUrl(input.dataUrl);
  if (!parsed) return null;
  const uniqueToken = crypto2.randomUUID().replace(/-/g, "").slice(0, 16);
  const id = `file-${uniqueToken}`;
  const ext = DOC_EXT_BY_MIME[parsed.mimeType] || ".bin";
  const storageFilename = `${id}${ext}`;
  const cleanName = input.originalName.trim().slice(0, 200) || `${input.purpose}-${id}${ext}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  ensureRestrictedUploadsDir();
  const targetPath = resolveRestrictedFilePath(storageFilename);
  if (!targetPath) return null;
  fs3.writeFileSync(targetPath, parsed.buffer);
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
    createdAt: now
  });
  return {
    id,
    url: `/api/files/${id}`,
    originalBytes,
    storedBytes: originalBytes,
    mimeType: parsed.mimeType
  };
}
async function getMediaFileById(id) {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) return null;
  const meta = getMetadataAdapter().findById(id);
  if (!meta) return null;
  const candidateName = meta.storageFilename || meta.originalName;
  const diskPath = meta.accessScope === "restricted" ? resolveRestrictedFilePath(candidateName) : resolveConfinedUploadPath(candidateName);
  if (!diskPath || !fs3.existsSync(diskPath)) {
    return null;
  }
  try {
    const buffer = fs3.readFileSync(diskPath);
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
      createdAt: meta.createdAt
    };
  } catch {
    return null;
  }
}
async function listMediaFilesMetadata(limit = 100, offset = 0) {
  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
  const safeOffset = Math.max(Number(offset) || 0, 0);
  const all = [...getMetadataAdapter().getAll()].sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt)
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
    createdAt: String(row.createdAt)
  }));
}
function collectEmbeddedPublicImages() {
  const uploadsDir = getPublicUploadsDir();
  if (!fs3.existsSync(uploadsDir)) return [];
  const entries = fs3.readdirSync(uploadsDir, { withFileTypes: true });
  const images = [];
  for (const entry of entries) {
    if (!entry.isFile() || entry.name.startsWith(".")) continue;
    const resolved = resolveConfinedUploadPath(entry.name);
    if (!resolved) continue;
    const ext = path3.extname(entry.name).toLowerCase();
    const mimeType = MIME_BY_IMAGE_EXT[ext];
    if (!mimeType) continue;
    try {
      const buf = fs3.readFileSync(resolved);
      if (buf.length === 0 || buf.length > MAX_RAW_FILE_BYTES) continue;
      images.push({
        path: `/uploads/${entry.name}`,
        filename: entry.name,
        mimeType,
        base64: buf.toString("base64")
      });
    } catch {
    }
  }
  return images;
}
function restorePublicImageFromBase64(input) {
  if (typeof input.base64 !== "string" || !input.base64.trim()) return null;
  let rawBase64 = input.base64.trim();
  let detectedMime = input.mimeType?.toLowerCase();
  if (rawBase64.startsWith("data:")) {
    const parsed = parseBase64DataUrl(rawBase64);
    if (!parsed || !IMAGE_EXT_BY_MIME[parsed.mimeType]) return null;
    rawBase64 = parsed.buffer.toString("base64");
    detectedMime = parsed.mimeType;
  }
  const candidateName = input.filename?.trim() || (typeof input.path === "string" && input.path.startsWith("/uploads/") ? input.path.slice("/uploads/".length).trim() : "");
  const resolved = resolveConfinedUploadPath(candidateName);
  if (!resolved) return null;
  const ext = path3.extname(candidateName).toLowerCase();
  const expectedMime = MIME_BY_IMAGE_EXT[ext];
  if (!expectedMime) return null;
  if (detectedMime && detectedMime !== "image/jpg" && !IMAGE_EXT_BY_MIME[detectedMime]) {
    return null;
  }
  const buffer = Buffer.from(rawBase64, "base64");
  if (buffer.length === 0 || buffer.length > MAX_RAW_FILE_BYTES) return null;
  ensurePublicUploadsDir();
  fs3.writeFileSync(resolved, buffer);
  return `/uploads/${candidateName}`;
}
function restoreBackupMediaEntryToDisk(row) {
  if (!row || typeof row.id !== "string" || typeof row.mimeType !== "string") {
    return null;
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const scope = row.accessScope === "restricted" ? "restricted" : "public";
  const purpose = row.purpose || (scope === "restricted" ? "provider_document" : "gallery");
  const originalName = String(row.originalName || row.id);
  let rawBuffer = null;
  if (typeof row.contentBase64 === "string" && row.contentBase64.trim().length > 0) {
    try {
      const decoded = Buffer.from(row.contentBase64, "base64");
      rawBuffer = row.compression === "gzip" ? zlib.gunzipSync(decoded) : decoded;
    } catch {
      rawBuffer = null;
    }
  }
  if (scope === "public") {
    const targetName = resolveConfinedUploadPath(originalName) ? originalName : `${purpose}-${row.id.replace(/^file-/, "")}${IMAGE_EXT_BY_MIME[row.mimeType] || ".jpg"}`;
    const targetPath = resolveConfinedUploadPath(targetName);
    if (targetPath && rawBuffer && rawBuffer.length > 0 && rawBuffer.length <= MAX_RAW_FILE_BYTES) {
      ensurePublicUploadsDir();
      fs3.writeFileSync(targetPath, rawBuffer);
    }
    const byteSize2 = rawBuffer?.length || Number(row.originalBytes || 0);
    return {
      id: String(row.id),
      ownerUserId: String(row.ownerUserId || "system"),
      purpose,
      accessScope: "public",
      originalName,
      storageFilename: targetName,
      url: `/uploads/${targetName}`,
      mimeType: String(row.mimeType),
      originalBytes: byteSize2,
      storedBytes: byteSize2,
      compression: "disk",
      createdAt: String(row.createdAt || now)
    };
  }
  const ext = DOC_EXT_BY_MIME[row.mimeType.toLowerCase()] || path3.extname(originalName) || ".bin";
  const storageFilename = `${row.id}${ext}`;
  const restrictedPath = resolveRestrictedFilePath(storageFilename);
  if (restrictedPath && rawBuffer && rawBuffer.length > 0 && rawBuffer.length <= MAX_RAW_FILE_BYTES) {
    ensureRestrictedUploadsDir();
    fs3.writeFileSync(restrictedPath, rawBuffer);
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
    createdAt: String(row.createdAt || now)
  };
}
async function collectAllMediaRowsForBackup(includeRestricted) {
  const entries = getMetadataAdapter().getAll().filter((entry) => includeRestricted || entry.accessScope === "public").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const rows = [];
  for (const entry of entries) {
    const candidateName = entry.storageFilename || entry.originalName;
    const diskPath = entry.accessScope === "restricted" ? resolveRestrictedFilePath(candidateName) : resolveConfinedUploadPath(candidateName);
    if (!diskPath || !fs3.existsSync(diskPath)) continue;
    try {
      const buf = fs3.readFileSync(diskPath);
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
        createdAt: String(entry.createdAt)
      });
    } catch {
    }
  }
  return rows;
}

// server/repository.ts
import crypto3 from "crypto";
var MarketplaceRepository = class {
  constructor() {
    this.state = null;
    this.readyPromise = null;
  }
  ensureStateSync() {
    if (this.state) return this.state;
    const { state, initializedFromSeed } = loadDatabaseJsonSync(DATABASE_JSON_PATH);
    this.state = state;
    if (initializedFromSeed) {
      const info = db.getInfo();
      this.state.activityLogs.unshift({
        id: `act-${crypto3.randomUUID().slice(0, 12)}`,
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
          orders: this.state.orders.length
        },
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      this.persistSync();
    }
    return this.state;
  }
  saveDatabase() {
    if (!this.state) return;
    saveDatabase(this.state, DATABASE_JSON_PATH);
  }
  persistSync() {
    this.saveDatabase();
  }
  registerMediaAdapter() {
    bindMediaMetadataAdapter({
      getAll: () => this.ensureStateSync().mediaFilesMetadata,
      findById: (id) => this.ensureStateSync().mediaFilesMetadata.find((m) => m.id === id),
      upsert: (entry) => {
        const state = this.ensureStateSync();
        const idx = state.mediaFilesMetadata.findIndex((m) => m.id === entry.id);
        if (idx >= 0) {
          state.mediaFilesMetadata[idx] = entry;
        } else {
          state.mediaFilesMetadata.unshift(entry);
        }
        this.persistSync();
      },
      replaceAll: (entries, scopeFilter = "all") => {
        const state = this.ensureStateSync();
        if (scopeFilter === "public") {
          const restricted = state.mediaFilesMetadata.filter(
            (m) => m.accessScope === "restricted"
          );
          state.mediaFilesMetadata = [...entries, ...restricted];
        } else {
          state.mediaFilesMetadata = [...entries];
        }
        this.persistSync();
      }
    });
  }
  async init() {
    if (this.readyPromise) return this.readyPromise;
    this.readyPromise = Promise.resolve().then(async () => {
      await db.init();
      const state = this.ensureStateSync();
      let sanitizedAny = false;
      for (const user of state.users) {
        if (user.avatarUrl?.startsWith("data:")) {
          const saved = await saveDataUrlToPublicUpload({
            dataUrl: user.avatarUrl,
            ownerUserId: user.id,
            purpose: "avatar",
            originalName: `avatar-${user.id}`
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
          originalName: "avatar-admin"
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
            originalName: `provider-avatar-${prov.id}`
          });
          prov.avatarUrl = saved?.url ?? "/src/assets/images/provider_portrait_regina_1796803096807.jpg";
          sanitizedAny = true;
        }
        if (prov.documentPreview?.startsWith("data:")) {
          const saved = await saveDataUrlToMediaFile({
            dataUrl: prov.documentPreview,
            ownerUserId: prov.userId,
            purpose: "provider_document",
            accessScope: "restricted",
            originalName: prov.documentName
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
            originalName: `service-${srv.id}`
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
            originalName: `proof-${order.id}`
          });
          order.completionProofUrl = saved?.url;
          sanitizedAny = true;
        }
        if (order.reviewPhotoUrl?.startsWith("data:")) {
          const saved = await saveDataUrlToPublicUpload({
            dataUrl: order.reviewPhotoUrl,
            ownerUserId: order.customerId,
            purpose: "review_photo",
            originalName: `review-${order.id}`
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
            originalName: `gallery-${gal.id}`
          });
          gal.image = saved?.url ?? "/assets/aistudio/Gambar_1_090f4dfa.jpeg";
          sanitizedAny = true;
        }
      }
      if (!state.systemMeta.initial_seed_completed) {
        state.systemMeta.initial_seed_completed = {
          value: "true",
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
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
          sslEnabled: info.sslEnabled
        }
      });
    });
    return this.readyPromise;
  }
  async getSystemMeta(key) {
    await this.init();
    const entry = this.ensureStateSync().systemMeta[key];
    return entry ? entry.value : null;
  }
  async setSystemMeta(key, value) {
    await this.init();
    const state = this.ensureStateSync();
    state.systemMeta[key] = {
      value,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.persistSync();
  }
  toPublicUser(user) {
    const {
      password,
      passwordHash,
      passwordSalt: _ps,
      ...publicFields
    } = user;
    return {
      ...publicFields,
      hasPassword: Boolean(passwordHash || password)
    };
  }
  async getAdminCredential() {
    await this.init();
    const cred = this.ensureStateSync().adminCredential;
    return cred ? { ...cred } : null;
  }
  async upsertAdminCredential(cred) {
    await this.init();
    const state = this.ensureStateSync();
    state.adminCredential = {
      ...cred,
      email: cred.email.toLowerCase(),
      passwordUpdatedViaReset: Boolean(cred.passwordUpdatedViaReset)
    };
    this.persistSync();
  }
  async getAdminProfile() {
    await this.init();
    const profile = this.ensureStateSync().adminProfile;
    return profile ? { ...profile } : null;
  }
  async upsertAdminProfile(profile) {
    await this.init();
    const state = this.ensureStateSync();
    state.adminProfile = {
      ...profile,
      email: profile.email.toLowerCase(),
      createdAt: profile.createdAt ?? state.adminProfile?.createdAt ?? (/* @__PURE__ */ new Date()).toISOString()
    };
    this.persistSync();
  }
  async getAdminPublicUser() {
    const [profile, cred] = await Promise.all([
      this.getAdminProfile(),
      this.getAdminCredential()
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
      createdAt: profile?.createdAt ?? cred?.claimedAt ?? (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  // Users
  async listUsers() {
    await this.init();
    return [...this.ensureStateSync().users].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((u) => ({ ...u }));
  }
  async findUserById(id) {
    await this.init();
    const found = this.ensureStateSync().users.find((u) => u.id === id);
    return found ? { ...found } : null;
  }
  async findUserByIdentifier(identifier) {
    await this.init();
    const norm = identifier.trim().toLowerCase();
    const found = this.ensureStateSync().users.find(
      (u) => u.email.toLowerCase() === norm || u.username && u.username.toLowerCase() === norm
    );
    return found ? { ...found } : null;
  }
  async isUsernameTaken(username, excludeUserId) {
    await this.init();
    const norm = username.trim().toLowerCase();
    if (!norm) return false;
    return this.ensureStateSync().users.some(
      (u) => u.username && u.username.toLowerCase() === norm && u.id !== excludeUserId
    );
  }
  async isEmailTaken(email, excludeUserId) {
    await this.init();
    const norm = email.trim().toLowerCase();
    return this.ensureStateSync().users.some(
      (u) => u.email.toLowerCase() === norm && u.id !== excludeUserId
    );
  }
  async createUser(user) {
    await this.init();
    const state = this.ensureStateSync();
    state.users.unshift({
      ...user,
      email: user.email.toLowerCase()
    });
    this.persistSync();
  }
  async updateUser(user) {
    await this.init();
    const state = this.ensureStateSync();
    const idx = state.users.findIndex((u) => u.id === user.id);
    if (idx >= 0) {
      const existing = state.users[idx];
      const nextHash = user.passwordHash !== void 0 ? user.passwordHash : existing.passwordHash;
      const nextSalt = user.passwordSalt !== void 0 ? user.passwordSalt : existing.passwordSalt;
      state.users[idx] = {
        ...user,
        ...nextHash !== void 0 ? { passwordHash: nextHash } : {},
        ...nextSalt !== void 0 ? { passwordSalt: nextSalt } : {},
        email: user.email.toLowerCase()
      };
      this.persistSync();
    }
  }
  // Sessions
  async createSession(userId, role) {
    await this.init();
    const state = this.ensureStateSync();
    const token = crypto3.randomBytes(32).toString("hex");
    const expiresAt = Date.now() + 1e3 * 60 * 60 * 24 * 30;
    const nowMs = Date.now();
    state.sessions = state.sessions.filter((s) => s.expiresAt > nowMs);
    state.sessions.push({
      token,
      userId,
      role,
      expiresAt,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    this.persistSync();
    return token;
  }
  async getSession(token) {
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
      expiresAt: found.expiresAt
    };
  }
  async revokeSession(token) {
    if (!token) return;
    await this.init();
    const state = this.ensureStateSync();
    const before = state.sessions.length;
    state.sessions = state.sessions.filter((s) => s.token !== token);
    if (state.sessions.length !== before) {
      this.persistSync();
    }
  }
  async revokeUserSessions(userId) {
    await this.init();
    const state = this.ensureStateSync();
    const before = state.sessions.length;
    state.sessions = state.sessions.filter((s) => s.userId !== userId);
    if (state.sessions.length !== before) {
      this.persistSync();
    }
  }
  // Password reset challenges
  async savePasswordResetChallenge(challenge) {
    await this.init();
    const state = this.ensureStateSync();
    const email = challenge.email.toLowerCase();
    state.passwordResetChallenges = state.passwordResetChallenges.filter(
      (c) => c.email.toLowerCase() !== email
    );
    state.passwordResetChallenges.push({
      ...challenge,
      email
    });
    this.persistSync();
  }
  async getPasswordResetChallenge(email) {
    await this.init();
    const norm = email.toLowerCase();
    const found = this.ensureStateSync().passwordResetChallenges.find(
      (c) => c.email.toLowerCase() === norm
    );
    return found ? { ...found } : null;
  }
  async incrementPasswordResetAttempts(email) {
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
  async deletePasswordResetChallenge(email) {
    await this.init();
    const state = this.ensureStateSync();
    const norm = email.toLowerCase();
    const before = state.passwordResetChallenges.length;
    state.passwordResetChallenges = state.passwordResetChallenges.filter(
      (c) => c.email.toLowerCase() !== norm
    );
    if (state.passwordResetChallenges.length !== before) {
      this.persistSync();
    }
  }
  // Categories
  async listCategories(onlyActive = false) {
    await this.init();
    const cats = this.ensureStateSync().categories;
    const filtered = onlyActive ? cats.filter((c) => Boolean(c.active)) : cats;
    return filtered.map((c) => ({ ...c }));
  }
  async findCategoryById(id) {
    await this.init();
    const found = this.ensureStateSync().categories.find((c) => c.id === id);
    return found ? { ...found } : null;
  }
  async createCategory(cat) {
    await this.init();
    const state = this.ensureStateSync();
    state.categories.push({ ...cat });
    this.persistSync();
  }
  async updateCategory(cat) {
    await this.init();
    const state = this.ensureStateSync();
    const idx = state.categories.findIndex((c) => c.id === cat.id);
    if (idx >= 0) {
      state.categories[idx] = { ...cat };
      this.persistSync();
    }
  }
  // Providers
  async listProviders() {
    await this.init();
    return [...this.ensureStateSync().providers].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((p) => ({ ...p }));
  }
  async findProviderById(id) {
    await this.init();
    const found = this.ensureStateSync().providers.find((p) => p.id === id);
    return found ? { ...found } : null;
  }
  async findProviderByUserId(userId) {
    await this.init();
    const found = this.ensureStateSync().providers.find((p) => p.userId === userId);
    return found ? { ...found } : null;
  }
  async createProvider(prov) {
    await this.init();
    const state = this.ensureStateSync();
    state.providers.unshift({ ...prov });
    this.persistSync();
  }
  async updateProvider(prov) {
    await this.init();
    const state = this.ensureStateSync();
    const idx = state.providers.findIndex((p) => p.id === prov.id);
    if (idx >= 0) {
      state.providers[idx] = { ...prov };
      this.persistSync();
    }
  }
  // Services
  async listServices() {
    await this.init();
    return this.ensureStateSync().services.map((s) => ({
      ...s,
      addOns: (s.addOns ?? []).map((a) => ({ ...a }))
    }));
  }
  async findServiceById(id) {
    await this.init();
    const found = this.ensureStateSync().services.find((s) => s.id === id);
    return found ? { ...found, addOns: (found.addOns ?? []).map((a) => ({ ...a })) } : null;
  }
  async createService(srv) {
    await this.init();
    const state = this.ensureStateSync();
    state.services.push({
      ...srv,
      addOns: (srv.addOns ?? []).map((a) => ({ ...a }))
    });
    this.persistSync();
  }
  async updateService(srv) {
    await this.init();
    const state = this.ensureStateSync();
    const idx = state.services.findIndex((s) => s.id === srv.id);
    if (idx >= 0) {
      state.services[idx] = {
        ...srv,
        addOns: (srv.addOns ?? []).map((a) => ({ ...a }))
      };
      this.persistSync();
    }
  }
  async deleteService(id) {
    await this.init();
    const state = this.ensureStateSync();
    const before = state.services.length;
    state.services = state.services.filter((s) => s.id !== id);
    if (state.services.length !== before) {
      this.persistSync();
    }
  }
  // Orders
  async listOrders() {
    await this.init();
    return [...this.ensureStateSync().orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((o) => ({
      ...o,
      selectedAddOns: (o.selectedAddOns ?? []).map((a) => ({ ...a }))
    }));
  }
  async listOrdersByCustomer(customerId) {
    await this.init();
    return [...this.ensureStateSync().orders].filter((o) => o.customerId === customerId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((o) => ({
      ...o,
      selectedAddOns: (o.selectedAddOns ?? []).map((a) => ({ ...a }))
    }));
  }
  async listOrdersByProvider(providerId) {
    await this.init();
    return [...this.ensureStateSync().orders].filter((o) => o.providerId === providerId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((o) => ({
      ...o,
      selectedAddOns: (o.selectedAddOns ?? []).map((a) => ({ ...a }))
    }));
  }
  async findOrderById(id) {
    await this.init();
    const found = this.ensureStateSync().orders.find((o) => o.id === id);
    return found ? {
      ...found,
      selectedAddOns: (found.selectedAddOns ?? []).map((a) => ({ ...a }))
    } : null;
  }
  async createOrder(order) {
    await this.init();
    const state = this.ensureStateSync();
    state.orders.unshift({
      ...order,
      selectedAddOns: (order.selectedAddOns ?? []).map((a) => ({ ...a }))
    });
    this.persistSync();
  }
  async updateOrder(order) {
    await this.init();
    const state = this.ensureStateSync();
    const idx = state.orders.findIndex((o) => o.id === order.id);
    if (idx >= 0) {
      state.orders[idx] = {
        ...order,
        selectedAddOns: (order.selectedAddOns ?? []).map((a) => ({ ...a }))
      };
      this.persistSync();
    }
  }
  // Notifications
  async listNotificationsByUser(userId) {
    await this.init();
    return [...this.ensureStateSync().notifications].filter((n) => n.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((n) => ({ ...n }));
  }
  async addNotification(userId, title, message, type) {
    await this.init();
    const state = this.ensureStateSync();
    const entry = {
      id: `notif-${crypto3.randomUUID().slice(0, 8)}`,
      userId,
      title,
      message,
      type,
      read: false,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    state.notifications.unshift(entry);
    this.persistSync();
    return entry;
  }
  async markNotificationsRead(userId) {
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
  async listProviderChats(providerId) {
    await this.init();
    const chats = this.ensureStateSync().providerChats;
    const filtered = providerId ? chats.filter((c) => c.providerId === providerId) : chats;
    return [...filtered].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((c) => ({ ...c }));
  }
  async countProviderChats(providerId) {
    await this.init();
    return this.ensureStateSync().providerChats.filter((c) => c.providerId === providerId).length;
  }
  async getProviderChatCountsMap() {
    await this.init();
    const map = {};
    for (const chat of this.ensureStateSync().providerChats) {
      map[chat.providerId] = (map[chat.providerId] ?? 0) + 1;
    }
    return map;
  }
  async addProviderChat(entry) {
    await this.init();
    const state = this.ensureStateSync();
    state.providerChats.push({ ...entry });
    this.persistSync();
  }
  // Gallery
  async listGalleryItems() {
    await this.init();
    return [...this.ensureStateSync().galleryItems].sort((a, b) => {
      const docDiff = Number(Boolean(b.isWorkDocumentation)) - Number(Boolean(a.isWorkDocumentation));
      if (docDiff !== 0) return docDiff;
      return String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""));
    }).map((g) => ({ ...g }));
  }
  async addGalleryItem(item) {
    await this.init();
    const state = this.ensureStateSync();
    state.galleryItems.unshift({
      ...item,
      createdAt: item.createdAt ?? (/* @__PURE__ */ new Date()).toISOString(),
      isWorkDocumentation: Boolean(item.isWorkDocumentation)
    });
    this.persistSync();
  }
  async findGalleryItemById(id) {
    await this.init();
    const found = this.ensureStateSync().galleryItems.find((g) => g.id === id);
    return found ? { ...found } : null;
  }
  async deleteGalleryItem(id) {
    await this.init();
    const state = this.ensureStateSync();
    const before = state.galleryItems.length;
    state.galleryItems = state.galleryItems.filter((g) => g.id !== id);
    if (state.galleryItems.length !== before) {
      this.persistSync();
    }
  }
  // Activity Audit Logs
  async recordActivity(input) {
    const entry = {
      id: `act-${crypto3.randomUUID().slice(0, 12)}`,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      actorName: input.actorName,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      summary: input.summary,
      metadata: input.metadata,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const state = this.ensureStateSync();
    state.activityLogs.unshift(entry);
    if (state.activityLogs.length > 2e3) {
      state.activityLogs = state.activityLogs.slice(0, 2e3);
    }
    this.persistSync();
    return entry;
  }
  async listActivityLogs(options) {
    await this.init();
    const limit = Math.min(Math.max(Number(options?.limit ?? 100), 1), 500);
    const offset = Math.max(Number(options?.offset ?? 0), 0);
    let filtered = [...this.ensureStateSync().activityLogs].sort(
      (a, b) => b.createdAt.localeCompare(a.createdAt)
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
        (l) => l.summary.toLowerCase().includes(q) || l.actorName.toLowerCase().includes(q) || l.entityId.toLowerCase().includes(q) || l.action.toLowerCase().includes(q)
      );
    }
    const total = filtered.length;
    const logs = filtered.slice(offset, offset + limit).map((l) => ({ ...l }));
    return {
      logs,
      total,
      hasMore: offset + logs.length < total
    };
  }
  async getStorageSummary() {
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
      ...info.lastConnectionError ? { lastConnectionError: info.lastConnectionError } : {},
      totalFiles: state.mediaFilesMetadata.length,
      totalOriginalBytes,
      totalStoredBytes,
      totalActivityLogs: state.activityLogs.length
    };
  }
  async exportMarketplaceSnapshot(options) {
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
      storage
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
      this.getStorageSummary()
    ]);
    const notifications = [...state.notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((n) => ({ ...n }));
    const embeddedImages = collectEmbeddedPublicImages();
    return {
      version: 2,
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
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
        activityLogs: activityResult.total
      },
      data: {
        users: includeRestricted ? users.map((u) => ({ ...u })) : users.map((u) => this.toPublicUser(u)),
        ...includeRestricted && state.adminCredential ? { adminCredential: { ...state.adminCredential } } : {},
        adminProfile,
        categories,
        providers,
        services,
        orders,
        notifications,
        providerChats,
        galleryItems,
        mediaFilesMetadata: mediaFiles,
        activityLogs: activityResult.logs
      },
      embeddedImages,
      embeddedMediaFiles
    };
  }
  async importMarketplaceBackup(rawPayload, actor) {
    await this.init();
    if (!rawPayload || typeof rawPayload !== "object") {
      throw new Error("Format file backup JSON tidak valid.");
    }
    const payload = rawPayload;
    const data = payload.data;
    if (!data || typeof data !== "object") {
      throw new Error("Struktur 'data' tidak ditemukan di dalam file backup JSON.");
    }
    const users = Array.isArray(data.users) ? data.users : null;
    const categories = Array.isArray(data.categories) ? data.categories : null;
    const providers = Array.isArray(data.providers) ? data.providers : null;
    const services = Array.isArray(data.services) ? data.services : null;
    const orders = Array.isArray(data.orders) ? data.orders : null;
    if (!users || !categories || !providers || !services || !orders) {
      throw new Error(
        "File backup tidak lengkap. Pastikan berisi users, categories, providers, services, dan orders."
      );
    }
    const notifications = Array.isArray(data.notifications) ? data.notifications : [];
    const providerChats = Array.isArray(data.providerChats) ? data.providerChats : [];
    const galleryItems = Array.isArray(data.galleryItems) ? data.galleryItems : [];
    const adminProfile = data.adminProfile && typeof data.adminProfile === "object" ? data.adminProfile : null;
    const importedAdminCredential = data.adminCredential && typeof data.adminCredential === "object" ? data.adminCredential : null;
    let restoredImagesCount = 0;
    if (Array.isArray(payload.embeddedImages)) {
      for (const item of payload.embeddedImages) {
        if (!item || typeof item !== "object" || typeof item.base64 !== "string") continue;
        const restoredPath = restorePublicImageFromBase64({
          filename: typeof item.filename === "string" ? item.filename : void 0,
          path: typeof item.path === "string" ? item.path : void 0,
          mimeType: typeof item.mimeType === "string" ? item.mimeType : void 0,
          base64: item.base64
        });
        if (restoredPath) {
          restoredImagesCount += 1;
        }
      }
    }
    const resolveImportedImage = async (rawUrl, ownerUserId, purpose) => {
      if (typeof rawUrl !== "string") return void 0;
      const trimmed = rawUrl.trim();
      if (!trimmed || /^blob:/i.test(trimmed)) return void 0;
      if (trimmed.startsWith("data:")) {
        const saved = await saveDataUrlToPublicUpload({
          dataUrl: trimmed,
          ownerUserId,
          purpose
        });
        if (saved) {
          restoredImagesCount += 1;
          return saved.url;
        }
        return void 0;
      }
      if (trimmed.startsWith("/") && !trimmed.includes("..")) {
        return trimmed;
      }
      return void 0;
    };
    const state = this.ensureStateSync();
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const credsById = /* @__PURE__ */ new Map();
    const credsByEmail = /* @__PURE__ */ new Map();
    for (const u of state.users) {
      const pair = { hash: u.passwordHash, salt: u.passwordSalt, password: u.password };
      credsById.set(u.id, pair);
      credsByEmail.set(u.email.toLowerCase(), pair);
    }
    const nextMediaEntries = [];
    if (Array.isArray(payload.embeddedMediaFiles)) {
      for (const mf of payload.embeddedMediaFiles) {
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
    const nextUsers = [];
    for (const u of users) {
      if (!u || !u.id || !u.email || !u.name) continue;
      const emailLower = String(u.email).trim().toLowerCase();
      const existingCred = credsById.get(String(u.id)) ?? credsByEmail.get(emailLower);
      const resolvedAvatar = await resolveImportedImage(u.avatarUrl, String(u.id), "avatar");
      let resolvedHash;
      let resolvedSalt;
      let resolvedPlainPassword;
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
        username: u.username ? String(u.username) : void 0,
        name: String(u.name),
        email: emailLower,
        phone: String(u.phone ?? ""),
        address: String(u.address ?? ""),
        avatarUrl: resolvedAvatar,
        emailUpdatedAt: u.emailUpdatedAt ? String(u.emailUpdatedAt) : void 0,
        role: u.role === "provider" || u.role === "admin" ? u.role : "customer",
        customerStatus: u.customerStatus ?? void 0,
        ...resolvedPlainPassword ? { password: resolvedPlainPassword } : {},
        ...resolvedHash ? { passwordHash: resolvedHash, passwordSalt: resolvedSalt ?? "" } : {},
        createdAt: String(u.createdAt || now)
      });
    }
    if (importedAdminCredential && importedAdminCredential.email && importedAdminCredential.passwordHash && (actor.role === "admin" || !state.adminCredential)) {
      state.adminCredential = {
        username: importedAdminCredential.username ? String(importedAdminCredential.username) : void 0,
        email: String(importedAdminCredential.email).trim().toLowerCase(),
        passwordHash: String(importedAdminCredential.passwordHash),
        passwordSalt: String(importedAdminCredential.passwordSalt ?? ""),
        claimedAt: String(importedAdminCredential.claimedAt || now),
        passwordUpdatedViaReset: Boolean(importedAdminCredential.passwordUpdatedViaReset)
      };
    }
    if (adminProfile && adminProfile.name && adminProfile.email) {
      const resolvedAdminAvatar = await resolveImportedImage(
        adminProfile.avatarUrl,
        "admin-root",
        "avatar"
      );
      state.adminProfile = {
        username: adminProfile.username ? String(adminProfile.username) : void 0,
        name: String(adminProfile.name),
        email: String(adminProfile.email).trim().toLowerCase(),
        phone: String(adminProfile.phone ?? "-"),
        address: String(adminProfile.address ?? "Kantor Pusat HomeExa"),
        avatarUrl: resolvedAdminAvatar,
        emailUpdatedAt: adminProfile.emailUpdatedAt ? String(adminProfile.emailUpdatedAt) : void 0,
        createdAt: String(adminProfile.createdAt || now)
      };
    }
    const nextCategories = [];
    for (const cat of categories) {
      if (!cat || !cat.id || !cat.name) continue;
      nextCategories.push({
        id: String(cat.id),
        name: String(cat.name),
        slug: String(cat.slug || cat.id),
        summary: String(cat.summary ?? ""),
        active: Boolean(cat.active ?? true)
      });
    }
    const nextProviders = [];
    for (const prov of providers) {
      if (!prov || !prov.id || !prov.userId) continue;
      const resolvedAvatar = await resolveImportedImage(prov.avatarUrl, String(prov.userId), "avatar") ?? "/src/assets/images/provider_portrait_regina_1796803096807.jpg";
      const safeDocPreview = typeof prov.documentPreview === "string" && !prov.documentPreview.includes("..") && !/^blob:/i.test(prov.documentPreview) && !prov.documentPreview.startsWith("data:") ? prov.documentPreview : void 0;
      nextProviders.push({
        id: String(prov.id),
        userId: String(prov.userId),
        displayName: String(prov.displayName),
        categoryId: String(prov.categoryId),
        specialty: String(prov.specialty ?? ""),
        experienceYears: Number(prov.experienceYears ?? 1),
        hourlyRate: Number(prov.hourlyRate ?? 1e5),
        serviceArea: String(prov.serviceArea ?? ""),
        bio: String(prov.bio ?? ""),
        avatarUrl: resolvedAvatar,
        rating: Number(prov.rating ?? 5),
        reviewCount: Number(prov.reviewCount ?? 0),
        available: Boolean(prov.available ?? true),
        verificationStatus: prov.verificationStatus ?? "pending_verification",
        rejectionReason: prov.rejectionReason ?? void 0,
        documentName: String(prov.documentName ?? "dokumen.pdf"),
        documentType: String(prov.documentType ?? "application/pdf"),
        documentPreview: safeDocPreview,
        updatedAt: String(prov.updatedAt || now)
      });
    }
    const nextServices = [];
    for (const srv of services) {
      if (!srv || !srv.id || !srv.name) continue;
      const resolvedImage = await resolveImportedImage(srv.image, "system", "service_image") ?? "/assets/aistudio/Gambar_1_090f4dfa.jpeg";
      nextServices.push({
        id: String(srv.id),
        categoryId: String(srv.categoryId),
        providerId: srv.providerId ? String(srv.providerId) : void 0,
        location: srv.location ? String(srv.location) : void 0,
        name: String(srv.name),
        price: Number(srv.price ?? 1e5),
        unit: String(srv.unit ?? "jam"),
        durationHours: Number(srv.durationHours ?? 2),
        rating: Number(srv.rating ?? 5),
        reviewCount: Number(srv.reviewCount ?? 0),
        description: String(srv.description ?? ""),
        image: resolvedImage,
        active: Boolean(srv.active ?? true),
        addOns: Array.isArray(srv.addOns) ? srv.addOns : []
      });
    }
    const nextOrders = [];
    for (const order of orders) {
      if (!order || !order.id || !order.customerId) continue;
      const resolvedProof = await resolveImportedImage(
        order.completionProofUrl,
        String(order.providerId),
        "completion_proof"
      );
      const resolvedReviewPhoto = await resolveImportedImage(
        order.reviewPhotoUrl,
        String(order.customerId),
        "review_photo"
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
        timePeriod: order.timePeriod ?? "Morning",
        timeSlot: String(order.timeSlot ?? "08:00 am"),
        hours: Number(order.hours ?? 1),
        address: String(order.address ?? ""),
        ...order.locationCoords ? { locationCoords: order.locationCoords } : {},
        notes: String(order.notes ?? ""),
        selectedAddOns: Array.isArray(order.selectedAddOns) ? order.selectedAddOns : [],
        baseSubtotal: Number(order.baseSubtotal ?? 0),
        addOnsSubtotal: Number(order.addOnsSubtotal ?? 0),
        platformFee: Number(order.platformFee ?? 0),
        totalAmount: Number(order.totalAmount ?? 0),
        paymentMethod: String(order.paymentMethod ?? "QRIS Instan"),
        status: order.status ?? "waiting_provider",
        rejectionReason: order.rejectionReason ?? void 0,
        completionProofUrl: resolvedProof,
        completionNote: order.completionNote ?? void 0,
        completedAt: order.completedAt ?? void 0,
        ratingGiven: order.ratingGiven ?? void 0,
        reviewComment: order.reviewComment ?? void 0,
        reviewPhotoUrl: resolvedReviewPhoto,
        createdAt: String(order.createdAt || now),
        updatedAt: String(order.updatedAt || now)
      });
    }
    const nextNotifications = notifications.filter((n) => n && n.id && n.userId).map((n) => ({
      id: String(n.id),
      userId: String(n.userId),
      title: String(n.title ?? ""),
      message: String(n.message ?? ""),
      type: n.type ?? "info",
      read: Boolean(n.read),
      createdAt: String(n.createdAt || now)
    }));
    const nextChats = providerChats.filter((c) => c && c.id && c.providerId).map((c) => ({
      id: String(c.id),
      providerId: String(c.providerId),
      senderRole: c.senderRole === "admin" ? "admin" : "provider",
      senderUserId: String(c.senderUserId ?? ""),
      senderName: String(c.senderName ?? ""),
      message: String(c.message ?? ""),
      createdAt: String(c.createdAt || now)
    }));
    const nextGallery = [];
    for (const gal of galleryItems) {
      if (!gal || !gal.id || !gal.title) continue;
      const resolvedGalImg = await resolveImportedImage(gal.image, "system", "gallery") ?? "/assets/aistudio/Gambar_1_090f4dfa.jpeg";
      nextGallery.push({
        id: String(gal.id),
        title: String(gal.title),
        category: String(gal.category ?? "Dokumentasi Layanan"),
        categoryId: gal.categoryId ? String(gal.categoryId) : void 0,
        caption: String(gal.caption ?? ""),
        image: resolvedGalImg,
        providerName: gal.providerName ? String(gal.providerName) : void 0,
        serviceName: gal.serviceName ? String(gal.serviceName) : void 0,
        createdAt: String(gal.createdAt || now),
        isWorkDocumentation: Boolean(gal.isWorkDocumentation)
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
        restoredImagesCount
      }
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
        galleryItems: nextGallery.length
      }
    };
  }
};
var repo = new MarketplaceRepository();
repo.registerMediaAdapter();

// src/utils/marketplaceRules.ts
var PLATFORM_FEE_RATE = 0.05;
function calculateBookingTotal(unitPrice, hours, selectedAddOns) {
  const safePrice = Math.max(0, Number.isFinite(unitPrice) ? unitPrice : 0);
  const safeHours = Math.max(1, Math.round(Number.isFinite(hours) ? hours : 1));
  const baseSubtotal = safePrice * safeHours;
  const addOnsSubtotal = selectedAddOns.reduce(
    (sum, item) => sum + Math.max(0, Number.isFinite(item.price) ? item.price : 0),
    0
  );
  const platformFee = Math.round((baseSubtotal + addOnsSubtotal) * PLATFORM_FEE_RATE);
  const totalAmount = baseSubtotal + addOnsSubtotal + platformFee;
  return {
    baseSubtotal,
    addOnsSubtotal,
    platformFee,
    totalAmount
  };
}
function validateRegistrationInput(input) {
  const errors = [];
  if (!input.name || input.name.trim().length < 2) {
    errors.push("Nama lengkap minimal 2 karakter.");
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!input.email || !emailRegex.test(input.email.trim())) {
    errors.push("Format alamat email tidak valid.");
  }
  if (!input.phone || input.phone.replace(/\D/g, "").length < 9) {
    errors.push("Nomor telepon atau WhatsApp minimal 9 digit.");
  }
  if (!input.password || input.password.length < 6) {
    errors.push("Kata sandi minimal 6 karakter.");
  }
  if (!input.address || input.address.trim().length < 6) {
    errors.push("Alamat lengkap minimal 6 karakter.");
  }
  if (input.role === "provider") {
    if (!input.specialty || input.specialty.trim().length < 3) {
      errors.push("Bidang keahlian penyedia jasa wajib diisi.");
    }
    if (!input.categoryId) {
      errors.push("Kategori layanan wajib dipilih.");
    }
    if (input.experienceYears === void 0 || !Number.isFinite(input.experienceYears) || input.experienceYears < 0) {
      errors.push("Pengalaman kerja (tahun) harus berupa angka valid.");
    }
    if (input.hourlyRate === void 0 || !Number.isFinite(input.hourlyRate) || input.hourlyRate < 25e3) {
      errors.push("Tarif jasa minimal Rp 25.000 per sesi/jam.");
    }
    if (!input.documentName || input.documentName.trim().length === 0) {
      errors.push("Dokumen pendukung (KTP/Sertifikat) wajib diunggah.");
    }
  }
  return errors;
}
var VALID_TRANSITIONS = {
  pending_payment: ["waiting_provider", "payment_failed", "cancelled"],
  payment_failed: ["waiting_provider", "payment_failed", "cancelled"],
  waiting_provider: ["accepted", "rejected_by_provider", "cancelled"],
  accepted: ["in_progress", "cancelled"],
  in_progress: ["completed"],
  completed: [],
  rejected_by_provider: ["waiting_provider", "cancelled"],
  cancelled: []
};
function canTransitionOrderStatus(from, to) {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}
function computeAdminMetrics(orders, users, providers, categories) {
  const paidOrders = orders.filter(
    (o) => o.status !== "pending_payment" && o.status !== "payment_failed" && o.status !== "cancelled"
  );
  const totalRevenue = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const completedOrders = orders.filter((o) => o.status === "completed").length;
  const activeOrders = orders.filter(
    (o) => o.status === "waiting_provider" || o.status === "accepted" || o.status === "in_progress"
  ).length;
  const rejectedOrCancelledOrders = orders.filter(
    (o) => o.status === "rejected_by_provider" || o.status === "cancelled"
  ).length;
  const totalCustomers = users.filter((u) => u.role === "customer").length;
  const approvedProviders = providers.filter(
    (p) => p.verificationStatus === "approved"
  ).length;
  const pendingProviders = providers.filter(
    (p) => p.verificationStatus === "pending_verification"
  ).length;
  const categoryBreakdown = categories.map((cat) => {
    const catOrders = paidOrders.filter((o) => o.categoryId === cat.id);
    return {
      categoryId: cat.id,
      categoryName: cat.name,
      orderCount: catOrders.length,
      revenue: catOrders.reduce((sum, o) => sum + o.totalAmount, 0)
    };
  });
  return {
    totalRevenue,
    totalOrders: orders.length,
    completedOrders,
    activeOrders,
    rejectedOrCancelledOrders,
    totalCustomers,
    approvedProviders,
    pendingProviders,
    categoryBreakdown
  };
}
var EMAIL_CHANGE_COOLDOWN_MS = 24 * 60 * 60 * 1e3;
function canChangeEmail(emailUpdatedAt, nowMs = Date.now()) {
  if (!emailUpdatedAt) {
    return { allowed: true, nextAvailableAt: null, remainingMs: 0 };
  }
  const lastMs = Date.parse(emailUpdatedAt);
  if (!Number.isFinite(lastMs)) {
    return { allowed: true, nextAvailableAt: null, remainingMs: 0 };
  }
  const elapsed = nowMs - lastMs;
  if (elapsed >= EMAIL_CHANGE_COOLDOWN_MS) {
    return { allowed: true, nextAvailableAt: null, remainingMs: 0 };
  }
  const remainingMs = EMAIL_CHANGE_COOLDOWN_MS - Math.max(0, elapsed);
  return {
    allowed: false,
    nextAvailableAt: new Date(lastMs + EMAIL_CHANGE_COOLDOWN_MS).toISOString(),
    remainingMs
  };
}
function formatRemainingCooldown(remainingMs) {
  if (remainingMs <= 0) return "sekarang";
  const totalMinutes = Math.ceil(remainingMs / 6e4);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) {
    return `${minutes} menit`;
  }
  if (minutes === 0) {
    return `${hours} jam`;
  }
  return `${hours} jam ${minutes} menit`;
}
function validateProfileUpdateInput(input) {
  const errors = [];
  if (!input.name || input.name.trim().length < 2) {
    errors.push("Nama akun minimal 2 karakter.");
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!input.email || !emailRegex.test(input.email.trim())) {
    errors.push("Format alamat email tidak valid.");
  }
  const trimmedPhone = (input.phone ?? "").trim();
  const isDefaultAdminDash = input.role === "admin" && trimmedPhone === "-";
  if (!isDefaultAdminDash && trimmedPhone.replace(/\D/g, "").length < 9) {
    errors.push("Nomor telepon minimal 9 digit.");
  }
  if (!input.address || input.address.trim().length < 4) {
    errors.push("Alamat utama minimal 4 karakter.");
  }
  return errors;
}
function isSafeStoredFileUrl(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes("..")) return false;
  return /^\/api\/files\/[a-zA-Z0-9_-]+$/.test(trimmed) || /^\/uploads\/[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(trimmed);
}
function isSafeAvatarUrl(value) {
  if (!value || value.trim() === "") return true;
  const trimmed = value.trim();
  if (trimmed.length > 15e5) return false;
  if (/^blob:/i.test(trimmed)) return false;
  if (isSafeStoredFileUrl(trimmed)) return true;
  if ((trimmed.startsWith("/src/assets/images/") || trimmed.startsWith("/assets/aistudio/")) && !trimmed.includes("..")) {
    return /^\/(?:src\/assets\/images|assets\/aistudio)\/[a-zA-Z0-9._-]+$/.test(trimmed);
  }
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed);
}
function sanitizeImageDataUrl(value, maxLength = 15e5) {
  if (typeof value !== "string") return void 0;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return void 0;
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed) ? trimmed : void 0;
}
function sanitizeDocumentPreview(value, maxLength = 28e5) {
  if (typeof value !== "string") return void 0;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return void 0;
  if (isSafeStoredFileUrl(trimmed)) return trimmed;
  const isAllowedDataUrl = /^data:(?:image\/(?:png|jpeg|jpg|webp|gif)|application\/pdf);base64,[A-Za-z0-9+/=]+$/i.test(
    trimmed
  );
  return isAllowedDataUrl ? trimmed : void 0;
}
function sanitizeLocationCoords(input) {
  if (!input || typeof input !== "object") return void 0;
  const candidate = input;
  const lat = Number(candidate.lat);
  const lng = Number(candidate.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return void 0;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return void 0;
  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6))
  };
}
function parseReverseGeocodePayload(payload) {
  if (!payload || typeof payload !== "object") {
    return { formattedAddress: null, placeId: null };
  }
  const data = payload;
  const first = Array.isArray(data.results) ? data.results[0] : void 0;
  if (!first || typeof first !== "object") {
    return { formattedAddress: null, placeId: null };
  }
  const formatted = typeof first.formattedAddress === "string" && first.formattedAddress.trim() ? first.formattedAddress.trim() : typeof first.formatted_address === "string" && first.formatted_address.trim() ? first.formatted_address.trim() : null;
  const placeId = typeof first.placeId === "string" && first.placeId.trim() ? first.placeId.trim() : typeof first.place_id === "string" && first.place_id.trim() ? first.place_id.trim() : null;
  return { formattedAddress: formatted, placeId };
}
function validateProviderChatMessage(message) {
  if (typeof message !== "string") {
    return "Pesan tidak boleh kosong.";
  }
  const trimmed = message.trim();
  if (trimmed.length === 0) {
    return "Pesan tidak boleh kosong.";
  }
  if (trimmed.length > 1e3) {
    return "Pesan maksimal 1.000 karakter.";
  }
  return null;
}

// server.ts
function readCliArg(flag) {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === flag && args[i + 1] && !args[i + 1].startsWith("--")) {
      return args[i + 1];
    }
    if (arg.startsWith(`${flag}=`)) {
      return arg.slice(flag.length + 1);
    }
  }
  return void 0;
}
var __dirname = path4.dirname(fileURLToPath(import.meta.url));
var cliPort = Number(readCliArg("--port"));
var PORT = Number.isFinite(cliPort) && cliPort > 0 ? cliPort : Number(process.env.PORT) || 3e3;
var HOST = readCliArg("--host") || process.env.HOST || "0.0.0.0";
var IS_PRODUCTION = process.env.NODE_ENV === "production";
var SESSION_COOKIE_NAME = "homeexa_session";
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
function maskEmailAddress(email) {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}
function extractBearerToken(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return void 0;
  return authHeader.slice(7).trim();
}
function extractSessionCookie(req) {
  const raw = req.headers.cookie;
  if (!raw) return void 0;
  const parts = raw.split(";");
  for (const part of parts) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === SESSION_COOKIE_NAME) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return void 0;
}
function isHttpsRequest(req) {
  const xfProto = String(req.headers["x-forwarded-proto"] ?? "");
  const origin = String(req.headers.origin ?? "");
  const referer = String(req.headers.referer ?? "");
  return req.secure || xfProto.includes("https") || origin.startsWith("https://") || referer.startsWith("https://");
}
function setSessionCookie(req, res, token) {
  const isHttps = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    isHttps ? "SameSite=None; Secure; Partitioned" : "SameSite=Lax"
  ];
  res.setHeader("Set-Cookie", attrs.join("; "));
}
function clearSessionCookie(req, res) {
  const isHttps = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "Max-Age=0",
    isHttps ? "SameSite=None; Secure; Partitioned" : "SameSite=Lax"
  ];
  res.setHeader("Set-Cookie", attrs.join("; "));
}
async function getAuthenticatedContext(req) {
  const token = extractBearerToken(req) || extractSessionCookie(req);
  const session = await repo.getSession(token);
  if (!session) return null;
  if (session.role === "admin") {
    return {
      session,
      user: await repo.getAdminPublicUser()
    };
  }
  const user = await repo.findUserById(session.userId);
  if (!user) return null;
  return { session, user: repo.toPublicUser(user) };
}
function isTrustedCookieMutation(req) {
  if (extractBearerToken(req)) return true;
  if (!extractSessionCookie(req)) return true;
  const xrw = req.headers["x-requested-with"];
  if (xrw === "XMLHttpRequest") return true;
  const origin = req.headers.origin;
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }
  return false;
}
async function startServer() {
  await repo.init();
  const app = express();
  app.set("trust proxy", 1);
  const defaultJsonParser = express.json({ limit: "15mb" });
  const backupJsonParser = express.json({ limit: "60mb" });
  app.use((req, res, next) => {
    if (req.path === "/api/backup/import") {
      backupJsonParser(req, res, next);
      return;
    }
    defaultJsonParser(req, res, next);
  });
  app.use(express.urlencoded({ extended: true, limit: "15mb" }));
  const publicUploadsDir = ensurePublicUploadsDir();
  app.use(
    "/uploads",
    express.static(publicUploadsDir, {
      maxAge: "7d",
      setHeaders: (res) => {
        res.setHeader("X-Content-Type-Options", "nosniff");
      }
    })
  );
  const srcAssetsDir = path4.join(process.cwd(), "src", "assets");
  if (fs4.existsSync(srcAssetsDir)) {
    app.use("/src/assets", express.static(srcAssetsDir, { maxAge: "7d" }));
  }
  app.use("/api", (req, res, next) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      if (!isTrustedCookieMutation(req)) {
        res.status(403).json({ error: "Permintaan lintas asal tidak diizinkan." });
        return;
      }
    }
    next();
  });
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      brand: APP_CONFIG.brandName,
      database: db.getInfo()
    });
  });
  app.get(
    "/api/files/:id",
    asyncHandler(async (req, res) => {
      const file = await getMediaFileById(req.params.id);
      if (!file) {
        res.status(404).json({ error: "File tidak ditemukan." });
        return;
      }
      if (file.accessScope === "restricted") {
        const ctx = await getAuthenticatedContext(req);
        if (!ctx || ctx.user.role !== "admin" && ctx.user.id !== file.ownerUserId) {
          res.status(403).json({ error: "Anda tidak memiliki akses ke dokumen ini." });
          return;
        }
        res.setHeader("Cache-Control", "private, max-age=3600");
      } else {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      }
      const safeFilename = file.originalName.replace(/[^a-zA-Z0-9._-]/g, "_") || file.id;
      res.setHeader("Content-Type", file.mimeType);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Disposition", `inline; filename="${safeFilename}"`);
      res.send(file.buffer);
    })
  );
  app.get(
    "/api/bootstrap",
    asyncHandler(async (_req, res) => {
      const [categories, allServices, allProviders, orders, galleryItems, adminCred] = await Promise.all([
        repo.listCategories(true),
        repo.listServices(),
        repo.listProviders(),
        repo.listOrders(),
        repo.listGalleryItems(),
        repo.getAdminCredential()
      ]);
      const activeProviders = allProviders.filter(
        (p) => p.verificationStatus === "approved"
      );
      const providerAreaById = new Map(allProviders.map((p) => [p.id, p.serviceArea]));
      const servicesWithLocation = allServices.filter((s) => s.active).map((s) => ({
        ...s,
        location: s.location || (s.providerId ? providerAreaById.get(s.providerId) : void 0) || "Jabodetabek"
      }));
      const completedReviews = orders.filter((o) => o.status === "completed" && o.ratingGiven && o.reviewComment).slice(0, 8).map((o) => ({
        id: o.id,
        name: o.customerName,
        role: `${o.serviceName} \xB7 ${o.providerName}`,
        rating: o.ratingGiven ?? 5,
        quote: o.reviewComment ?? "",
        photoUrl: o.reviewPhotoUrl
      }));
      const seedCompleted = await repo.getSystemMeta("initial_seed_completed");
      res.json({
        categories,
        services: servicesWithLocation,
        providers: activeProviders,
        reviews: completedReviews,
        galleryItems: seedCompleted === "true" || galleryItems.length > 0 ? galleryItems : APP_CONFIG.gallery.map((g) => ({ ...g, isWorkDocumentation: false })),
        authConfig: {
          hasEnvAdminPasscode: Boolean(
            process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0
          ),
          adminClaimed: Boolean(adminCred)
        }
      });
    })
  );
  app.post(
    "/api/auth/register",
    asyncHandler(async (req, res) => {
      const {
        role,
        username,
        name,
        email,
        phone,
        password,
        address,
        specialty,
        categoryId,
        experienceYears,
        hourlyRate,
        serviceArea,
        bio,
        documentName,
        documentType,
        documentPreview
      } = req.body ?? {};
      if (role !== "customer" && role !== "provider") {
        res.status(400).json({ error: "Jenis akun harus Customer atau Provider." });
        return;
      }
      const errors = validateRegistrationInput({
        role,
        name: String(name ?? ""),
        email: String(email ?? ""),
        phone: String(phone ?? ""),
        password: String(password ?? ""),
        address: String(address ?? ""),
        specialty: specialty ? String(specialty) : void 0,
        categoryId: categoryId ? String(categoryId) : void 0,
        experienceYears: experienceYears !== void 0 ? Number(experienceYears) : void 0,
        hourlyRate: hourlyRate !== void 0 ? Number(hourlyRate) : void 0,
        documentName: documentName ? String(documentName) : void 0
      });
      if (errors.length > 0) {
        res.status(400).json({ error: errors[0], errors });
        return;
      }
      const normalizedEmail = String(email).trim().toLowerCase();
      const cleanUsername = String(username ?? "").trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
      if (await repo.isEmailTaken(normalizedEmail)) {
        res.status(409).json({
          error: "Email sudah terdaftar. Silakan masuk melalui halaman Login."
        });
        return;
      }
      if (cleanUsername && await repo.isUsernameTaken(cleanUsername)) {
        res.status(409).json({ error: "Username sudah digunakan akun lain." });
        return;
      }
      const { hash, salt } = hashSecret(String(password));
      const userId = `usr-${crypto4.randomUUID().slice(0, 8)}`;
      const now = (/* @__PURE__ */ new Date()).toISOString();
      let storedDocumentUrl;
      if (role === "provider") {
        const safePreview = sanitizeDocumentPreview(documentPreview);
        storedDocumentUrl = safePreview;
        if (safePreview && safePreview.startsWith("data:")) {
          const savedFile = await saveDataUrlToMediaFile({
            dataUrl: safePreview,
            ownerUserId: userId,
            purpose: "provider_document",
            accessScope: "restricted",
            originalName: String(documentName).trim()
          });
          if (!savedFile) {
            res.status(400).json({
              error: "Dokumen verifikasi gagal dikompresi. Pastikan format PNG/JPG/WEBP/PDF maksimal 3 MB."
            });
            return;
          }
          storedDocumentUrl = savedFile.url;
        }
      }
      const newUser = {
        id: userId,
        username: cleanUsername || void 0,
        name: String(name).trim(),
        email: normalizedEmail,
        phone: String(phone).trim(),
        address: String(address).trim(),
        role,
        customerStatus: role === "customer" ? "active" : void 0,
        passwordHash: hash,
        passwordSalt: salt,
        createdAt: now
      };
      await repo.createUser(newUser);
      repo.saveDatabase();
      let providerProfile;
      if (role === "provider") {
        providerProfile = {
          id: `prov-${crypto4.randomUUID().slice(0, 8)}`,
          userId,
          displayName: String(name).trim(),
          categoryId: String(categoryId),
          specialty: String(specialty).trim(),
          experienceYears: Number(experienceYears),
          hourlyRate: Number(hourlyRate),
          serviceArea: String(serviceArea || address).trim(),
          bio: String(bio || `${specialty} berpengalaman dan terverifikasi.`).trim(),
          avatarUrl: "/src/assets/images/provider_portrait_regina_1796803096807.jpg",
          rating: 5,
          reviewCount: 0,
          available: true,
          verificationStatus: "pending_verification",
          documentName: String(documentName).trim(),
          documentType: String(documentType || "application/pdf"),
          documentPreview: storedDocumentUrl,
          updatedAt: now
        };
        await repo.createProvider(providerProfile);
        await repo.addNotification(
          userId,
          "Pendaftaran Terkirim",
          "Dokumen dan profil Anda sedang menunggu pemeriksaan Admin HomeExa.",
          "info"
        );
      }
      await repo.recordActivity({
        actorUserId: userId,
        actorRole: role,
        actorName: newUser.name,
        action: "AUTH_REGISTER",
        entityType: role === "provider" ? "provider" : "user",
        entityId: providerProfile?.id ?? userId,
        summary: role === "provider" ? `${newUser.name} mendaftar sebagai Penyedia Jasa (${providerProfile?.specialty}) dengan dokumen ${providerProfile?.documentName}.` : `${newUser.name} mendaftar sebagai Customer baru.`,
        metadata: { email: normalizedEmail, role }
      });
      const token = await repo.createSession(userId, role);
      setSessionCookie(req, res, token);
      const notifications = await repo.listNotificationsByUser(userId);
      res.status(201).json({
        token,
        user: repo.toPublicUser(newUser),
        provider: providerProfile,
        notifications,
        message: role === "customer" ? "Akun Customer berhasil dibuat." : "Pendaftaran Penyedia Jasa terkirim. Data sedang diperiksa Admin.",
        role,
        verificationStatus: providerProfile?.verificationStatus,
        email: normalizedEmail
      });
    })
  );
  app.post(
    "/api/auth/login",
    asyncHandler(async (req, res) => {
      const { identifier, email, password } = req.body ?? {};
      const rawIdentifier = String(identifier ?? email ?? "").trim().toLowerCase();
      if (!rawIdentifier || !password) {
        res.status(400).json({ error: "Email/username dan kata sandi wajib diisi." });
        return;
      }
      const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
      const [adminPublicUser, adminCred, adminProfile] = await Promise.all([
        repo.getAdminPublicUser(),
        repo.getAdminCredential(),
        repo.getAdminProfile()
      ]);
      const isAdminMatch = rawIdentifier === adminPublicUser.email.toLowerCase() || adminPublicUser.username && rawIdentifier === adminPublicUser.username.toLowerCase() || !adminProfile?.email && !adminCred?.email && (rawIdentifier === "admin@homeexa.id" || rawIdentifier === "admin");
      if (isAdminMatch) {
        let adminAuthenticated = false;
        if (adminCred?.passwordUpdatedViaReset) {
          adminAuthenticated = verifySecret(
            String(password),
            adminCred.passwordHash,
            adminCred.passwordSalt
          );
        } else if (envAdminPass && envAdminPass.length > 0) {
          const a = Buffer.from(String(password));
          const b = Buffer.from(envAdminPass);
          adminAuthenticated = a.length === b.length && crypto4.timingSafeEqual(a, b);
        } else if (adminCred) {
          adminAuthenticated = verifySecret(
            String(password),
            adminCred.passwordHash,
            adminCred.passwordSalt
          );
        } else {
          res.status(403).json({
            error: "Akun Admin belum diklaim. Gunakan tab Setup Admin untuk mengatur kata sandi Admin pertama kali."
          });
          return;
        }
        if (!adminAuthenticated) {
          res.status(401).json({ error: "Kredensial Admin tidak sesuai." });
          return;
        }
        const token2 = await repo.createSession("admin-root", "admin");
        setSessionCookie(req, res, token2);
        await repo.recordActivity({
          actorUserId: "admin-root",
          actorRole: "admin",
          actorName: adminPublicUser.name,
          action: "AUTH_LOGIN",
          entityType: "session",
          entityId: "admin-root",
          summary: `${adminPublicUser.name} masuk ke Dashboard Admin.`
        });
        res.json({
          token: token2,
          user: adminPublicUser,
          notifications: []
        });
        return;
      }
      const user = await repo.findUserByIdentifier(rawIdentifier);
      if (!user) {
        res.status(401).json({
          error: "Email/username atau kata sandi salah."
        });
        return;
      }
      if (!user.passwordHash && !user.password) {
        res.status(401).json({
          error: "Akun ini belum memiliki password tersimpan. Gunakan menu Lupa Password untuk membuat password permanen."
        });
        return;
      }
      let passwordMatched = false;
      if (user.passwordHash) {
        passwordMatched = verifySecret(
          String(password),
          user.passwordHash,
          user.passwordSalt ?? ""
        );
      } else if (user.password) {
        const a = Buffer.from(String(password));
        const b = Buffer.from(String(user.password));
        passwordMatched = a.length === b.length && crypto4.timingSafeEqual(a, b);
        if (passwordMatched) {
          const { hash, salt } = hashSecret(String(password));
          user.passwordHash = hash;
          user.passwordSalt = salt;
          delete user.password;
          await repo.updateUser(user);
          repo.saveDatabase();
        }
      }
      if (!passwordMatched) {
        res.status(401).json({ error: "Email/username atau kata sandi salah." });
        return;
      }
      if (user.role === "customer" && user.customerStatus === "suspended") {
        res.status(403).json({ error: "Akun Customer Anda sedang dinonaktifkan oleh Admin." });
        return;
      }
      const provider = user.role === "provider" ? await repo.findProviderByUserId(user.id) ?? void 0 : void 0;
      const token = await repo.createSession(user.id, user.role);
      setSessionCookie(req, res, token);
      const notifications = await repo.listNotificationsByUser(user.id);
      await repo.recordActivity({
        actorUserId: user.id,
        actorRole: user.role,
        actorName: user.name,
        action: "AUTH_LOGIN",
        entityType: "session",
        entityId: user.id,
        summary: `${user.name} (${user.role}) masuk ke akun.`
      });
      res.json({
        token,
        user: repo.toPublicUser(user),
        provider,
        notifications
      });
    })
  );
  app.post(
    "/api/auth/admin-claim",
    asyncHandler(async (req, res) => {
      const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
      if (envAdminPass && envAdminPass.length > 0) {
        res.status(403).json({
          error: "ADMIN_PASSCODE sudah dikonfigurasi di server. Silakan login menggunakan passcode tersebut."
        });
        return;
      }
      const existingCred = await repo.getAdminCredential();
      if (existingCred) {
        res.status(409).json({
          error: "Akun Admin sudah diklaim sebelumnya. Silakan login dengan kata sandi Admin Anda."
        });
        return;
      }
      const { username, email, name, password } = req.body ?? {};
      const cleanUsername = String(username || "admin").trim().toLowerCase();
      const cleanEmail = String(email || "admin@homeexa.id").trim().toLowerCase();
      const cleanName = String(name || "Administrator HomeExa").trim();
      const cleanPassword = String(password || "");
      if (cleanPassword.length < 6) {
        res.status(400).json({ error: "Kata sandi Admin minimal 6 karakter." });
        return;
      }
      const { hash, salt } = hashSecret(cleanPassword);
      const now = (/* @__PURE__ */ new Date()).toISOString();
      await repo.upsertAdminCredential({
        username: cleanUsername,
        email: cleanEmail,
        passwordHash: hash,
        passwordSalt: salt,
        claimedAt: now
      });
      await repo.upsertAdminProfile({
        username: cleanUsername,
        name: cleanName,
        email: cleanEmail,
        phone: "-",
        address: "Kantor Pusat HomeExa",
        createdAt: now
      });
      repo.saveDatabase();
      await repo.recordActivity({
        actorUserId: "admin-root",
        actorRole: "admin",
        actorName: cleanName,
        action: "ADMIN_CLAIM",
        entityType: "admin",
        entityId: "admin-root",
        summary: `Akun Admin pertama kali diklaim oleh ${cleanName} (${cleanEmail}).`
      });
      const token = await repo.createSession("admin-root", "admin");
      setSessionCookie(req, res, token);
      res.status(201).json({
        token,
        user: await repo.getAdminPublicUser(),
        notifications: []
      });
    })
  );
  app.post(
    "/api/auth/demo-session",
    asyncHandler(async (req, res) => {
      const { userId } = req.body ?? {};
      const user = await repo.findUserById(String(userId ?? ""));
      if (!user || user.role !== "customer" && user.role !== "provider") {
        res.status(404).json({ error: "Akun pratinjau tidak ditemukan." });
        return;
      }
      if (user.role === "customer" && user.customerStatus === "suspended") {
        res.status(403).json({ error: "Akun Customer sedang dinonaktifkan oleh Admin." });
        return;
      }
      const provider = user.role === "provider" ? await repo.findProviderByUserId(user.id) ?? void 0 : void 0;
      const token = await repo.createSession(user.id, user.role);
      setSessionCookie(req, res, token);
      const notifications = await repo.listNotificationsByUser(user.id);
      await repo.recordActivity({
        actorUserId: user.id,
        actorRole: user.role,
        actorName: user.name,
        action: "AUTH_DEMO_SESSION",
        entityType: "session",
        entityId: user.id,
        summary: `${user.name} (${user.role}) memulai sesi pratinjau.`
      });
      res.json({
        token,
        user: repo.toPublicUser(user),
        provider,
        notifications
      });
    })
  );
  app.post(
    "/api/auth/logout",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      await repo.revokeSession(extractBearerToken(req) || extractSessionCookie(req));
      clearSessionCookie(req, res);
      if (ctx) {
        await repo.recordActivity({
          actorUserId: ctx.user.id,
          actorRole: ctx.user.role,
          actorName: ctx.user.name,
          action: "AUTH_LOGOUT",
          entityType: "session",
          entityId: ctx.user.id,
          summary: `${ctx.user.name} keluar dari sesi.`
        });
      }
      res.json({ ok: true });
    })
  );
  app.get(
    "/api/auth/me",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx) {
        res.status(401).json({ error: "Sesi tidak valid atau telah berakhir." });
        return;
      }
      const provider = ctx.user.role === "provider" ? await repo.findProviderByUserId(ctx.user.id) ?? void 0 : void 0;
      const notifications = await repo.listNotificationsByUser(ctx.user.id);
      res.json({ token: ctx.session.token, user: ctx.user, provider, notifications });
    })
  );
  app.put(
    "/api/account/profile",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx) {
        res.status(401).json({ error: "Silakan masuk terlebih dahulu untuk memperbarui akun." });
        return;
      }
      const { username, name, email, phone, address, avatarUrl } = req.body ?? {};
      const cleanUsername = typeof username === "string" ? username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "") : void 0;
      const cleanName = String(name ?? "").trim();
      const cleanEmail = String(email ?? "").trim().toLowerCase();
      const cleanPhone = String(phone ?? "").trim();
      const cleanAddress = String(address ?? "").trim();
      const validationErrors = validateProfileUpdateInput({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        address: cleanAddress,
        role: ctx.user.role
      });
      if (validationErrors.length > 0) {
        res.status(400).json({ error: validationErrors[0], errors: validationErrors });
        return;
      }
      if (avatarUrl !== void 0 && typeof avatarUrl !== "string") {
        res.status(400).json({ error: "Format foto profil tidak valid." });
        return;
      }
      if (typeof avatarUrl === "string" && !isSafeAvatarUrl(avatarUrl)) {
        res.status(400).json({
          error: "Foto profil harus berupa file gambar PNG, JPG, WEBP, atau GIF maksimal 1,5 MB."
        });
        return;
      }
      const currentEmail = ctx.user.email.toLowerCase();
      const isEmailChanging = cleanEmail !== currentEmail;
      if (cleanUsername && await repo.isUsernameTaken(cleanUsername, ctx.user.id)) {
        res.status(409).json({ error: "Username tersebut sudah digunakan oleh akun lain." });
        return;
      }
      if (isEmailChanging) {
        const cooldown = canChangeEmail(ctx.user.emailUpdatedAt);
        if (!cooldown.allowed) {
          res.status(429).json({
            error: `Email hanya dapat diubah setiap 1x24 jam. Anda dapat mengganti email kembali dalam ${formatRemainingCooldown(cooldown.remainingMs)}.`,
            nextAvailableAt: cooldown.nextAvailableAt
          });
          return;
        }
        const adminEmail = (await repo.getAdminPublicUser()).email.toLowerCase();
        const emailExists = await repo.isEmailTaken(cleanEmail, ctx.user.id);
        const collidesWithAdmin = ctx.user.role !== "admin" && cleanEmail === adminEmail;
        if (emailExists || collidesWithAdmin) {
          res.status(409).json({ error: "Alamat email tersebut sudah digunakan oleh akun lain." });
          return;
        }
      }
      let resolvedAvatarUrl;
      if (typeof avatarUrl === "string") {
        const trimmedAvatar = avatarUrl.trim();
        if (trimmedAvatar.startsWith("data:")) {
          const savedAvatar = await saveDataUrlToPublicUpload({
            dataUrl: trimmedAvatar,
            ownerUserId: ctx.user.id,
            purpose: "avatar",
            originalName: `avatar-${ctx.user.id}`
          });
          if (!savedAvatar) {
            res.status(400).json({
              error: "Foto profil gagal diproses. Gunakan PNG/JPG/WEBP/GIF maksimal 5 MB."
            });
            return;
          }
          resolvedAvatarUrl = savedAvatar.url;
        } else {
          resolvedAvatarUrl = trimmedAvatar || void 0;
        }
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      if (ctx.user.role === "admin") {
        const baseAdmin = await repo.getAdminPublicUser();
        const existingCred = await repo.getAdminCredential();
        await repo.upsertAdminProfile({
          username: cleanUsername || baseAdmin.username,
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          address: cleanAddress,
          avatarUrl: typeof avatarUrl === "string" ? resolvedAvatarUrl : baseAdmin.avatarUrl,
          emailUpdatedAt: isEmailChanging ? now : baseAdmin.emailUpdatedAt,
          createdAt: baseAdmin.createdAt
        });
        if (existingCred && (isEmailChanging || cleanUsername)) {
          await repo.upsertAdminCredential({
            ...existingCred,
            email: isEmailChanging ? cleanEmail : existingCred.email,
            username: cleanUsername || existingCred.username
          });
        }
        await repo.recordActivity({
          actorUserId: "admin-root",
          actorRole: "admin",
          actorName: cleanName,
          action: "PROFILE_UPDATE",
          entityType: "admin",
          entityId: "admin-root",
          summary: `${cleanName} memperbarui profil akun Admin.`,
          metadata: {
            emailChanged: isEmailChanging,
            uploadedAvatar: Boolean(resolvedAvatarUrl?.startsWith("/uploads/"))
          }
        });
        res.json({ user: await repo.getAdminPublicUser() });
        return;
      }
      const user = await repo.findUserById(ctx.user.id);
      if (!user) {
        res.status(404).json({ error: "Akun pengguna tidak ditemukan." });
        return;
      }
      user.name = cleanName;
      if (cleanUsername !== void 0) {
        user.username = cleanUsername || void 0;
      }
      user.phone = cleanPhone;
      user.address = cleanAddress;
      if (typeof avatarUrl === "string") {
        user.avatarUrl = resolvedAvatarUrl;
      }
      if (isEmailChanging) {
        user.email = cleanEmail;
        user.emailUpdatedAt = now;
      }
      await repo.updateUser(user);
      let provider;
      if (user.role === "provider") {
        const foundProv = await repo.findProviderByUserId(user.id);
        if (foundProv) {
          foundProv.displayName = cleanName;
          if (typeof avatarUrl === "string") {
            foundProv.avatarUrl = resolvedAvatarUrl || "/src/assets/images/provider_portrait_regina_1796803096807.jpg";
          }
          foundProv.updatedAt = now;
          await repo.updateProvider(foundProv);
          provider = foundProv;
        }
      }
      await repo.recordActivity({
        actorUserId: user.id,
        actorRole: user.role,
        actorName: user.name,
        action: "PROFILE_UPDATE",
        entityType: "user",
        entityId: user.id,
        summary: `${user.name} memperbarui profil akun${isEmailChanging ? " dan alamat email" : ""}.`,
        metadata: { emailChanged: isEmailChanging }
      });
      res.json({ user: repo.toPublicUser(user), provider });
    })
  );
  app.put(
    "/api/account/password",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx) {
        res.status(401).json({ error: "Silakan masuk terlebih dahulu untuk mengubah kata sandi." });
        return;
      }
      const { currentPassword, newPassword, confirmPassword } = req.body ?? {};
      const cleanCurrent = String(currentPassword ?? "");
      const cleanNew = String(newPassword ?? "");
      const cleanConfirm = String(confirmPassword ?? "");
      if (cleanNew.length < 6) {
        res.status(400).json({ error: "Password baru minimal 6 karakter." });
        return;
      }
      if (cleanNew !== cleanConfirm) {
        res.status(400).json({ error: "Konfirmasi password baru tidak cocok." });
        return;
      }
      const { hash, salt } = hashSecret(cleanNew);
      const now = (/* @__PURE__ */ new Date()).toISOString();
      if (ctx.user.role === "admin") {
        const [adminCred, adminPublic] = await Promise.all([
          repo.getAdminCredential(),
          repo.getAdminPublicUser()
        ]);
        const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
        let currentValid = false;
        if (adminCred?.passwordUpdatedViaReset) {
          currentValid = verifySecret(cleanCurrent, adminCred.passwordHash, adminCred.passwordSalt);
        } else if (envAdminPass && envAdminPass.length > 0) {
          const a = Buffer.from(cleanCurrent);
          const b = Buffer.from(envAdminPass);
          currentValid = a.length === b.length && crypto4.timingSafeEqual(a, b);
        } else if (adminCred) {
          currentValid = verifySecret(cleanCurrent, adminCred.passwordHash, adminCred.passwordSalt);
        } else {
          currentValid = true;
        }
        if (!currentValid) {
          res.status(401).json({ error: "Password Admin saat ini tidak sesuai." });
          return;
        }
        await repo.upsertAdminCredential({
          username: adminCred?.username ?? adminPublic.username,
          email: adminPublic.email,
          passwordHash: hash,
          passwordSalt: salt,
          claimedAt: adminCred?.claimedAt ?? now,
          passwordUpdatedViaReset: true
        });
        repo.saveDatabase();
        await repo.recordActivity({
          actorUserId: "admin-root",
          actorRole: "admin",
          actorName: adminPublic.name,
          action: "PASSWORD_CHANGE",
          entityType: "admin",
          entityId: "admin-root",
          summary: `${adminPublic.name} memperbarui kata sandi Admin secara permanen ke src/data/database.json.`
        });
        res.json({
          ok: true,
          user: await repo.getAdminPublicUser(),
          message: "Password Admin berhasil diperbarui dan tersimpan permanen di src/data/database.json."
        });
        return;
      }
      const user = await repo.findUserById(ctx.user.id);
      if (!user) {
        res.status(404).json({ error: "Akun pengguna tidak ditemukan." });
        return;
      }
      if (user.passwordHash || user.password) {
        const currentOk = user.passwordHash ? verifySecret(cleanCurrent, user.passwordHash, user.passwordSalt ?? "") : (() => {
          const a = Buffer.from(cleanCurrent);
          const b = Buffer.from(String(user.password));
          return a.length === b.length && crypto4.timingSafeEqual(a, b);
        })();
        if (!cleanCurrent || !currentOk) {
          res.status(401).json({ error: "Password saat ini tidak sesuai." });
          return;
        }
      }
      user.passwordHash = hash;
      user.passwordSalt = salt;
      delete user.password;
      await repo.updateUser(user);
      repo.saveDatabase();
      await repo.recordActivity({
        actorUserId: user.id,
        actorRole: user.role,
        actorName: user.name,
        action: "PASSWORD_CHANGE",
        entityType: "user",
        entityId: user.id,
        summary: `${user.name} memperbarui kata sandi akun secara permanen ke src/data/database.json.`
      });
      res.json({
        ok: true,
        user: repo.toPublicUser(user),
        message: "Password berhasil disimpan secara permanen di src/data/database.json."
      });
    })
  );
  app.post(
    "/api/auth/forgot-password/request",
    asyncHandler(async (req, res) => {
      const { identifier, email } = req.body ?? {};
      const normalizedIdentifier = String(identifier ?? email ?? "").trim().toLowerCase();
      if (!normalizedIdentifier) {
        res.status(400).json({ error: "Masukkan email atau username akun Anda." });
        return;
      }
      const [adminUser, adminCred, adminProfile] = await Promise.all([
        repo.getAdminPublicUser(),
        repo.getAdminCredential(),
        repo.getAdminProfile()
      ]);
      const matchesAdmin = normalizedIdentifier === adminUser.email.toLowerCase() || adminUser.username && normalizedIdentifier === adminUser.username.toLowerCase() || !adminProfile?.email && !adminCred?.email && (normalizedIdentifier === "admin@homeexa.id" || normalizedIdentifier === "admin");
      let targetType = "user";
      let userId = "";
      let role = "customer";
      let resolvedEmail = normalizedIdentifier;
      let actorName = "Pengguna";
      if (matchesAdmin) {
        const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
        if (!adminCred && !(envAdminPass && envAdminPass.length > 0)) {
          res.status(403).json({
            error: "Akun Admin belum diklaim. Gunakan tab Setup Admin untuk membuat kata sandi Admin pertama kali."
          });
          return;
        }
        targetType = "admin";
        userId = "admin-root";
        role = "admin";
        resolvedEmail = adminUser.email.toLowerCase();
        actorName = adminUser.name;
      } else {
        const user = await repo.findUserByIdentifier(normalizedIdentifier);
        if (!user) {
          res.status(404).json({ error: "Email atau username akun tidak ditemukan di sistem HomeExa." });
          return;
        }
        if (user.role === "customer" && user.customerStatus === "suspended") {
          res.status(403).json({ error: "Akun Customer sedang dinonaktifkan oleh Admin." });
          return;
        }
        targetType = "user";
        userId = user.id;
        role = user.role;
        resolvedEmail = user.email.toLowerCase();
        actorName = user.name;
      }
      const verificationCode = String(crypto4.randomInt(1e5, 1e6));
      const { hash, salt } = hashSecret(verificationCode);
      await repo.savePasswordResetChallenge({
        email: resolvedEmail,
        targetType,
        userId,
        role,
        codeHash: hash,
        codeSalt: salt,
        expiresAt: Date.now() + 10 * 60 * 1e3,
        attempts: 0,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      await repo.recordActivity({
        actorUserId: userId,
        actorRole: role,
        actorName,
        action: "PASSWORD_RESET_REQUEST",
        entityType: targetType,
        entityId: userId,
        summary: `Permintaan kode reset kata sandi untuk ${maskEmailAddress(resolvedEmail)}.`
      });
      res.json({
        ok: true,
        role,
        email: resolvedEmail,
        maskedEmail: maskEmailAddress(resolvedEmail),
        previewCode: verificationCode,
        expiresInMinutes: 10
      });
    })
  );
  app.post(
    "/api/auth/forgot-password/reset",
    asyncHandler(async (req, res) => {
      const { email, code, newPassword, confirmPassword } = req.body ?? {};
      const normalizedEmail = String(email ?? "").trim().toLowerCase();
      const cleanCode = String(code ?? "").trim();
      const cleanPassword = String(newPassword ?? "");
      const cleanConfirm = String(confirmPassword ?? "");
      if (!normalizedEmail || !cleanCode) {
        res.status(400).json({ error: "Email dan kode verifikasi wajib diisi." });
        return;
      }
      if (cleanPassword.length < 6) {
        res.status(400).json({ error: "Password baru minimal 6 karakter." });
        return;
      }
      if (cleanPassword !== cleanConfirm) {
        res.status(400).json({ error: "Konfirmasi password baru tidak cocok." });
        return;
      }
      const challenge = await repo.getPasswordResetChallenge(normalizedEmail);
      if (!challenge) {
        res.status(400).json({
          error: "Permintaan reset password tidak ditemukan. Silakan minta kode verifikasi baru."
        });
        return;
      }
      if (Date.now() > challenge.expiresAt) {
        await repo.deletePasswordResetChallenge(normalizedEmail);
        res.status(400).json({
          error: "Kode verifikasi telah kedaluwarsa. Silakan minta kode baru."
        });
        return;
      }
      if (!verifySecret(cleanCode, challenge.codeHash, challenge.codeSalt)) {
        const attempts = await repo.incrementPasswordResetAttempts(normalizedEmail);
        if (attempts >= 5) {
          await repo.deletePasswordResetChallenge(normalizedEmail);
          res.status(429).json({
            error: "Terlalu banyak percobaan salah. Silakan minta kode verifikasi baru."
          });
          return;
        }
        res.status(400).json({ error: "Kode verifikasi 6 digit tidak sesuai." });
        return;
      }
      const { hash, salt } = hashSecret(cleanPassword);
      const now = (/* @__PURE__ */ new Date()).toISOString();
      let actorName = "Pengguna";
      if (challenge.targetType === "admin") {
        const [adminUser, existingCred] = await Promise.all([
          repo.getAdminPublicUser(),
          repo.getAdminCredential()
        ]);
        actorName = adminUser.name;
        await repo.upsertAdminCredential({
          username: existingCred?.username ?? adminUser.username,
          email: adminUser.email,
          passwordHash: hash,
          passwordSalt: salt,
          claimedAt: existingCred?.claimedAt ?? now,
          passwordUpdatedViaReset: true
        });
        repo.saveDatabase();
        await repo.revokeUserSessions("admin-root");
      } else {
        const user = await repo.findUserById(challenge.userId);
        if (!user) {
          await repo.deletePasswordResetChallenge(normalizedEmail);
          res.status(404).json({ error: "Akun pengguna tidak ditemukan." });
          return;
        }
        actorName = user.name;
        user.passwordHash = hash;
        user.passwordSalt = salt;
        delete user.password;
        await repo.updateUser(user);
        repo.saveDatabase();
        await repo.revokeUserSessions(user.id);
      }
      await repo.deletePasswordResetChallenge(normalizedEmail);
      await repo.recordActivity({
        actorUserId: challenge.userId,
        actorRole: challenge.role,
        actorName,
        action: "PASSWORD_RESET_COMPLETE",
        entityType: challenge.targetType,
        entityId: challenge.userId,
        summary: `Kata sandi akun ${actorName} berhasil diperbarui melalui verifikasi reset.`
      });
      res.json({
        ok: true,
        role: challenge.role,
        email: challenge.email,
        message: "Password berhasil diubah. Silakan masuk menggunakan password baru Anda."
      });
    })
  );
  app.post(
    "/api/notifications/read",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx) {
        res.status(401).json({ error: "Silakan login terlebih dahulu." });
        return;
      }
      await repo.markNotificationsRead(ctx.user.id);
      res.json({ ok: true });
    })
  );
  app.post(
    "/api/provider/resubmit",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "provider") {
        res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
        return;
      }
      const provider = await repo.findProviderByUserId(ctx.user.id);
      if (!provider) {
        res.status(404).json({ error: "Profil penyedia tidak ditemukan." });
        return;
      }
      const {
        specialty,
        categoryId,
        experienceYears,
        hourlyRate,
        serviceArea,
        bio,
        documentName,
        documentType,
        documentPreview
      } = req.body ?? {};
      if (!specialty || !categoryId || !documentName) {
        res.status(400).json({ error: "Keahlian, kategori, dan dokumen pendukung wajib dilengkapi." });
        return;
      }
      provider.specialty = String(specialty).trim();
      provider.categoryId = String(categoryId);
      provider.experienceYears = Number(experienceYears ?? provider.experienceYears);
      provider.hourlyRate = Number(hourlyRate ?? provider.hourlyRate);
      provider.serviceArea = String(serviceArea || provider.serviceArea).trim();
      provider.bio = String(bio || provider.bio).trim();
      provider.documentName = String(documentName).trim();
      provider.documentType = String(documentType || provider.documentType);
      const safeRevisionPreview = sanitizeDocumentPreview(documentPreview);
      if (safeRevisionPreview) {
        if (safeRevisionPreview.startsWith("data:")) {
          const savedFile = await saveDataUrlToMediaFile({
            dataUrl: safeRevisionPreview,
            ownerUserId: ctx.user.id,
            purpose: "provider_document",
            accessScope: "restricted",
            originalName: provider.documentName
          });
          if (!savedFile) {
            res.status(400).json({
              error: "Dokumen revisi gagal diproses. Gunakan gambar atau PDF maksimal 3 MB."
            });
            return;
          }
          provider.documentPreview = savedFile.url;
        } else {
          provider.documentPreview = safeRevisionPreview;
        }
      }
      provider.verificationStatus = "pending_verification";
      provider.rejectionReason = void 0;
      provider.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      await repo.updateProvider(provider);
      await repo.addNotification(
        ctx.user.id,
        "Perbaikan Data Terkirim",
        "Dokumen terbaru Anda telah dikirim ulang ke Admin untuk diverifikasi.",
        "info"
      );
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "provider",
        actorName: provider.displayName,
        action: "PROVIDER_RESUBMIT",
        entityType: "provider",
        entityId: provider.id,
        summary: `${provider.displayName} mengirim ulang data & dokumen (${provider.documentName}) untuk verifikasi Admin.`
      });
      res.json({ provider });
    })
  );
  app.post(
    "/api/bookings",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "customer") {
        res.status(403).json({ error: "Silakan login sebagai Customer untuk membuat pesanan." });
        return;
      }
      const {
        serviceId,
        providerId,
        bookingDate,
        timePeriod,
        timeSlot,
        hours,
        address,
        locationCoords,
        notes,
        selectedAddOnIds,
        paymentMethod
      } = req.body ?? {};
      const service = await repo.findServiceById(String(serviceId ?? ""));
      if (!service || !service.active) {
        res.status(404).json({ error: "Layanan tidak ditemukan atau tidak aktif." });
        return;
      }
      const allProviders = await repo.listProviders();
      const approvedProviders = allProviders.filter(
        (p) => p.verificationStatus === "approved" && p.available
      );
      let chosenProvider = approvedProviders.find((p) => p.id === providerId);
      if (!chosenProvider && providerId === "anyone") {
        chosenProvider = approvedProviders.find((p) => p.categoryId === service.categoryId) ?? approvedProviders[0];
      }
      if (!chosenProvider) {
        res.status(400).json({
          error: "Penyedia jasa yang dipilih belum tersedia atau belum terverifikasi."
        });
        return;
      }
      if (!bookingDate || !timeSlot || !address || String(address).trim().length < 6) {
        res.status(400).json({ error: "Tanggal, jam kunjungan, dan alamat lengkap wajib diisi." });
        return;
      }
      const validPeriods = ["Morning", "Afternoon", "Night"];
      const safePeriod = validPeriods.includes(timePeriod) ? timePeriod : "Morning";
      const addOnIdList = Array.isArray(selectedAddOnIds) ? selectedAddOnIds : [];
      const selectedAddOns = service.addOns.filter((a) => addOnIdList.includes(a.id));
      const safeHours = Math.max(1, Math.min(8, Number(hours) || service.durationHours || 2));
      const breakdown = calculateBookingTotal(service.price, safeHours, selectedAddOns);
      const safeCoords = sanitizeLocationCoords(locationCoords);
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const order = {
        id: `HX-${(/* @__PURE__ */ new Date()).getFullYear()}-${Math.floor(1e3 + Math.random() * 9e3)}`,
        customerId: ctx.user.id,
        customerName: ctx.user.name,
        customerPhone: ctx.user.phone,
        providerId: chosenProvider.id,
        providerName: chosenProvider.displayName,
        serviceId: service.id,
        serviceName: service.name,
        categoryId: service.categoryId,
        bookingDate: String(bookingDate),
        timePeriod: safePeriod,
        timeSlot: String(timeSlot),
        hours: safeHours,
        address: String(address).trim(),
        ...safeCoords ? { locationCoords: safeCoords } : {},
        notes: String(notes ?? "").trim(),
        selectedAddOns,
        baseSubtotal: breakdown.baseSubtotal,
        addOnsSubtotal: breakdown.addOnsSubtotal,
        platformFee: breakdown.platformFee,
        totalAmount: breakdown.totalAmount,
        paymentMethod: String(paymentMethod || "QRIS Instan"),
        status: "pending_payment",
        createdAt: now,
        updatedAt: now
      };
      await repo.createOrder(order);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "customer",
        actorName: ctx.user.name,
        action: "BOOKING_CREATE",
        entityType: "order",
        entityId: order.id,
        summary: `${ctx.user.name} membuat pesanan ${order.id} (${order.serviceName}) dengan penyedia ${chosenProvider.displayName}.`,
        metadata: { totalAmount: order.totalAmount, bookingDate: order.bookingDate }
      });
      res.status(201).json({ order });
    })
  );
  app.post(
    "/api/bookings/:id/pay",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "customer") {
        res.status(403).json({ error: "Akses ditolak." });
        return;
      }
      const order = await repo.findOrderById(req.params.id);
      if (!order || order.customerId !== ctx.user.id) {
        res.status(404).json({ error: "Pesanan tidak ditemukan." });
        return;
      }
      if (order.status !== "pending_payment" && order.status !== "payment_failed") {
        res.status(400).json({ error: "Pesanan ini tidak dalam status menunggu pembayaran." });
        return;
      }
      const { paymentMethod, simulateFailure } = req.body ?? {};
      if (paymentMethod) {
        order.paymentMethod = String(paymentMethod);
      }
      if (simulateFailure === true) {
        order.status = "payment_failed";
        order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        await repo.updateOrder(order);
        await repo.recordActivity({
          actorUserId: ctx.user.id,
          actorRole: "customer",
          actorName: ctx.user.name,
          action: "BOOKING_PAYMENT_FAILED",
          entityType: "order",
          entityId: order.id,
          summary: `Pembayaran pesanan ${order.id} (${order.paymentMethod}) gagal diproses.`
        });
        res.status(402).json({
          error: "Pembayaran gagal diproses oleh kanal pembayaran. Silakan ulangi pembayaran.",
          order
        });
        return;
      }
      order.status = "waiting_provider";
      order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      await repo.updateOrder(order);
      const provider = await repo.findProviderById(order.providerId);
      if (provider) {
        await repo.addNotification(
          provider.userId,
          "Pesanan Baru Masuk",
          `${order.customerName} memesan ${order.serviceName} (${order.bookingDate}, ${order.timeSlot}).`,
          "info"
        );
      }
      await repo.addNotification(
        ctx.user.id,
        "Pembayaran Berhasil",
        `Pesanan ${order.id} telah dibuat dan diteruskan ke ${order.providerName}.`,
        "success"
      );
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "customer",
        actorName: ctx.user.name,
        action: "BOOKING_PAID",
        entityType: "order",
        entityId: order.id,
        summary: `${ctx.user.name} menyelesaikan pembayaran Rp ${order.totalAmount.toLocaleString("id-ID")} untuk pesanan ${order.id}.`,
        metadata: { paymentMethod: order.paymentMethod, totalAmount: order.totalAmount }
      });
      res.json({ order });
    })
  );
  app.get(
    "/api/bookings/mine",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "customer") {
        res.status(403).json({ error: "Akses khusus Customer." });
        return;
      }
      const orders = await repo.listOrdersByCustomer(ctx.user.id);
      res.json({ orders });
    })
  );
  app.post(
    "/api/bookings/:id/reassign",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "customer") {
        res.status(403).json({ error: "Akses khusus Customer." });
        return;
      }
      const { providerId } = req.body ?? {};
      const order = await repo.findOrderById(req.params.id);
      if (!order || order.customerId !== ctx.user.id) {
        res.status(404).json({ error: "Pesanan tidak ditemukan." });
        return;
      }
      if (order.status !== "rejected_by_provider") {
        res.status(400).json({ error: "Hanya pesanan yang ditolak penyedia yang dapat dialihkan." });
        return;
      }
      const nextProvider = await repo.findProviderById(String(providerId ?? ""));
      if (!nextProvider || nextProvider.verificationStatus !== "approved") {
        res.status(404).json({ error: "Penyedia jasa pengganti tidak valid." });
        return;
      }
      order.providerId = nextProvider.id;
      order.providerName = nextProvider.displayName;
      order.status = "waiting_provider";
      order.rejectionReason = void 0;
      order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      await repo.updateOrder(order);
      await repo.addNotification(
        nextProvider.userId,
        "Pesanan Pengalihan Masuk",
        `${order.customerName} memilih Anda untuk ${order.serviceName} pada ${order.bookingDate}.`,
        "info"
      );
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "customer",
        actorName: ctx.user.name,
        action: "BOOKING_REASSIGN",
        entityType: "order",
        entityId: order.id,
        summary: `${ctx.user.name} mengalihkan pesanan ${order.id} ke penyedia ${nextProvider.displayName}.`
      });
      res.json({ order });
    })
  );
  app.patch(
    "/api/bookings/:id/cancel",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "customer") {
        res.status(403).json({ error: "Akses khusus Customer." });
        return;
      }
      const order = await repo.findOrderById(req.params.id);
      if (!order || order.customerId !== ctx.user.id) {
        res.status(404).json({ error: "Pesanan tidak ditemukan." });
        return;
      }
      if (!canTransitionOrderStatus(order.status, "cancelled")) {
        res.status(400).json({ error: "Pesanan pada tahap ini tidak dapat dibatalkan." });
        return;
      }
      order.status = "cancelled";
      order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      await repo.updateOrder(order);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "customer",
        actorName: ctx.user.name,
        action: "BOOKING_CANCEL",
        entityType: "order",
        entityId: order.id,
        summary: `${ctx.user.name} membatalkan pesanan ${order.id}.`
      });
      res.json({ order });
    })
  );
  app.post(
    "/api/bookings/:id/review",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "customer") {
        res.status(403).json({ error: "Akses khusus Customer." });
        return;
      }
      const { rating, comment, photoUrl } = req.body ?? {};
      const numRating = Number(rating);
      if (!Number.isFinite(numRating) || numRating < 1 || numRating > 5) {
        res.status(400).json({ error: "Rating harus bernilai antara 1 hingga 5." });
        return;
      }
      const order = await repo.findOrderById(req.params.id);
      if (!order || order.customerId !== ctx.user.id) {
        res.status(404).json({ error: "Pesanan tidak ditemukan." });
        return;
      }
      if (order.status !== "completed") {
        res.status(400).json({ error: "Penilaian hanya dapat diberikan setelah layanan selesai." });
        return;
      }
      if (order.ratingGiven) {
        res.status(400).json({ error: "Pesanan ini sudah pernah diberi penilaian." });
        return;
      }
      let safePhotoUrl;
      if (typeof photoUrl === "string" && photoUrl.trim().length > 0) {
        const sanitized = sanitizeImageDataUrl(photoUrl);
        if (!sanitized) {
          res.status(400).json({
            error: "Format foto dokumentasi ulasan tidak valid (gunakan PNG/JPG/WEBP/GIF maks. 1,5 MB)."
          });
          return;
        }
        const saved = await saveDataUrlToPublicUpload({
          dataUrl: sanitized,
          ownerUserId: ctx.user.id,
          purpose: "review_photo",
          originalName: `review-${order.id}.jpg`
        });
        if (!saved) {
          res.status(400).json({
            error: "Foto ulasan gagal disimpan. Pastikan ukuran gambar maksimal 5 MB."
          });
          return;
        }
        safePhotoUrl = saved.url;
      }
      order.ratingGiven = numRating;
      order.reviewComment = String(comment || "Layanan sangat memuaskan.").trim();
      if (safePhotoUrl) {
        order.reviewPhotoUrl = safePhotoUrl;
      }
      order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      await repo.updateOrder(order);
      const provider = await repo.findProviderById(order.providerId);
      if (provider) {
        const prevCount = Math.max(0, provider.reviewCount);
        const totalScore = provider.rating * prevCount + numRating;
        provider.reviewCount = prevCount + 1;
        provider.rating = Number((totalScore / provider.reviewCount).toFixed(1));
        provider.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        await repo.updateProvider(provider);
      }
      const service = await repo.findServiceById(order.serviceId);
      if (service) {
        const prevSrvCount = Math.max(0, service.reviewCount);
        const totalSrvScore = service.rating * prevSrvCount + numRating;
        service.reviewCount = prevSrvCount + 1;
        service.rating = Number((totalSrvScore / service.reviewCount).toFixed(1));
        await repo.updateService(service);
      }
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "customer",
        actorName: ctx.user.name,
        action: "REVIEW_SUBMIT",
        entityType: "order",
        entityId: order.id,
        summary: `${ctx.user.name} memberi rating ${numRating}\u2605 dan ulasan untuk ${order.serviceName}.`,
        metadata: { rating: numRating, hasPhoto: Boolean(safePhotoUrl) }
      });
      res.json({ order, provider, service });
    })
  );
  app.get(
    "/api/provider/dashboard",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "provider") {
        res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
        return;
      }
      const provider = await repo.findProviderByUserId(ctx.user.id);
      if (!provider) {
        res.status(404).json({ error: "Profil penyedia jasa tidak ditemukan." });
        return;
      }
      const [orders, allServices, categories, notifications, chatCount] = await Promise.all([
        repo.listOrdersByProvider(provider.id),
        repo.listServices(),
        repo.listCategories(true),
        repo.listNotificationsByUser(ctx.user.id),
        repo.countProviderChats(provider.id)
      ]);
      const services = allServices.filter(
        (s) => s.providerId === provider.id || !s.providerId && s.categoryId === provider.categoryId
      );
      res.json({
        provider,
        orders,
        services,
        categories,
        notifications,
        chatCount
      });
    })
  );
  app.put(
    "/api/provider/profile",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "provider") {
        res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
        return;
      }
      const provider = await repo.findProviderByUserId(ctx.user.id);
      if (!provider) {
        res.status(404).json({ error: "Profil penyedia tidak ditemukan." });
        return;
      }
      const {
        displayName,
        specialty,
        experienceYears,
        hourlyRate,
        serviceArea,
        bio,
        available,
        avatarUrl
      } = req.body ?? {};
      const prevArea = provider.serviceArea;
      let resolvedAvatarUrl;
      if (typeof avatarUrl === "string") {
        if (!isSafeAvatarUrl(avatarUrl)) {
          res.status(400).json({
            error: "Foto profil harus berupa file gambar PNG, JPG, WEBP, atau GIF maksimal 1,5 MB."
          });
          return;
        }
        const trimmedAvatar = avatarUrl.trim();
        if (trimmedAvatar.startsWith("data:")) {
          const savedAvatar = await saveDataUrlToPublicUpload({
            dataUrl: trimmedAvatar,
            ownerUserId: ctx.user.id,
            purpose: "avatar",
            originalName: `avatar-${ctx.user.id}`
          });
          if (!savedAvatar) {
            res.status(400).json({
              error: "Foto profil gagal diproses. Gunakan PNG/JPG/WEBP/GIF maksimal 5 MB."
            });
            return;
          }
          resolvedAvatarUrl = savedAvatar.url;
        } else {
          resolvedAvatarUrl = trimmedAvatar || void 0;
        }
      }
      if (displayName) provider.displayName = String(displayName).trim();
      if (specialty) provider.specialty = String(specialty).trim();
      if (experienceYears !== void 0)
        provider.experienceYears = Math.max(0, Number(experienceYears));
      if (hourlyRate !== void 0) provider.hourlyRate = Math.max(25e3, Number(hourlyRate));
      if (serviceArea) provider.serviceArea = String(serviceArea).trim();
      if (bio) provider.bio = String(bio).trim();
      if (typeof available === "boolean") provider.available = available;
      if (typeof avatarUrl === "string") {
        provider.avatarUrl = resolvedAvatarUrl || "/src/assets/images/provider_portrait_regina_1796803096807.jpg";
      }
      provider.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      await repo.updateProvider(provider);
      const ownerUser = await repo.findUserById(ctx.user.id);
      if (ownerUser) {
        if (displayName) ownerUser.name = provider.displayName;
        if (typeof avatarUrl === "string") {
          ownerUser.avatarUrl = resolvedAvatarUrl;
        }
        await repo.updateUser(ownerUser);
      }
      if (serviceArea && provider.serviceArea !== prevArea) {
        const services = await repo.listServices();
        for (const srv of services) {
          if (srv.providerId === provider.id && (!srv.location || srv.location === prevArea)) {
            srv.location = provider.serviceArea;
            await repo.updateService(srv);
          }
        }
      }
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "provider",
        actorName: provider.displayName,
        action: "PROVIDER_PROFILE_UPDATE",
        entityType: "provider",
        entityId: provider.id,
        summary: `${provider.displayName} memperbarui profil layanan (${provider.serviceArea}).`
      });
      res.json({
        provider,
        ...ownerUser ? { user: repo.toPublicUser(ownerUser) } : {}
      });
    })
  );
  app.post(
    "/api/provider/services",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "provider") {
        res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
        return;
      }
      const provider = await repo.findProviderByUserId(ctx.user.id);
      if (!provider || provider.verificationStatus !== "approved") {
        res.status(403).json({
          error: "Akun penyedia jasa harus disetujui Admin sebelum menambah layanan."
        });
        return;
      }
      const { name, categoryId, price, unit, durationHours, description, location, image } = req.body ?? {};
      if (!name || !price || !description) {
        res.status(400).json({ error: "Nama layanan, tarif, dan deskripsi wajib diisi." });
        return;
      }
      const fallbackImageMap = {
        "home-cleaning": "/assets/aistudio/Gambar_1_090f4dfa.jpeg",
        "ac-maintenance": "/assets/aistudio/gambar_2_8c3bc53d.jpeg",
        "balcony-garden": "/assets/aistudio/gambar_6_ed9639c9.jpeg",
        "ironing-laundry": "/assets/aistudio/gambar_3_e825938a.jpeg"
      };
      const chosenCat = String(categoryId || provider.categoryId);
      const cat = await repo.findCategoryById(chosenCat);
      if (!cat || !cat.active) {
        res.status(400).json({ error: "Kategori layanan yang dipilih tidak ditemukan." });
        return;
      }
      const customImage = sanitizeImageDataUrl(image);
      let resolvedImage = fallbackImageMap[chosenCat] ?? "/assets/aistudio/Gambar_1_090f4dfa.jpeg";
      if (customImage) {
        const savedImg = await saveDataUrlToPublicUpload({
          dataUrl: customImage,
          ownerUserId: ctx.user.id,
          purpose: "service_image",
          originalName: `service-${String(name).trim().slice(0, 40)}.jpg`
        });
        if (!savedImg) {
          res.status(400).json({
            error: "Foto layanan gagal disimpan. Gunakan gambar PNG/JPG/WEBP maksimal 5 MB."
          });
          return;
        }
        resolvedImage = savedImg.url;
      } else if (typeof image === "string" && isSafeAvatarUrl(image) && image.trim().length > 0) {
        resolvedImage = image.trim();
      }
      const resolvedLocation = String(location || provider.serviceArea || "").trim();
      if (!resolvedLocation) {
        res.status(400).json({ error: "Lokasi area layanan wajib dicantumkan." });
        return;
      }
      const service = {
        id: `srv-${crypto4.randomUUID().slice(0, 8)}`,
        categoryId: chosenCat,
        providerId: provider.id,
        location: resolvedLocation,
        name: String(name).trim(),
        price: Math.max(25e3, Number(price)),
        unit: String(unit || "jam"),
        durationHours: Math.max(1, Number(durationHours) || 2),
        rating: provider.rating || 5,
        reviewCount: 0,
        description: String(description).trim(),
        image: resolvedImage,
        active: true,
        addOns: []
      };
      await repo.createService(service);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "provider",
        actorName: provider.displayName,
        action: "SERVICE_CREATE",
        entityType: "service",
        entityId: service.id,
        summary: `${provider.displayName} menambahkan paket layanan baru "${service.name}".`
      });
      res.status(201).json({ service });
    })
  );
  app.patch(
    "/api/provider/services/:id",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "provider") {
        res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
        return;
      }
      const [provider, service] = await Promise.all([
        repo.findProviderByUserId(ctx.user.id),
        repo.findServiceById(req.params.id)
      ]);
      if (!provider || !service) {
        res.status(404).json({ error: "Layanan tidak ditemukan." });
        return;
      }
      if (service.providerId && service.providerId !== provider.id) {
        res.status(403).json({ error: "Anda tidak berhak mengubah layanan penyedia lain." });
        return;
      }
      const { active, price, name, description, categoryId, location, unit, durationHours, image } = req.body ?? {};
      if (typeof active === "boolean") service.active = active;
      if (price !== void 0) service.price = Math.max(25e3, Number(price));
      if (name) service.name = String(name).trim();
      if (description) service.description = String(description).trim();
      if (categoryId) service.categoryId = String(categoryId);
      if (location !== void 0 && String(location).trim()) {
        service.location = String(location).trim();
      }
      if (unit) service.unit = String(unit).trim();
      if (durationHours !== void 0) service.durationHours = Math.max(1, Number(durationHours));
      if (typeof image === "string" && image.trim().length > 0) {
        const customImage = sanitizeImageDataUrl(image);
        if (customImage) {
          const savedImg = await saveDataUrlToPublicUpload({
            dataUrl: customImage,
            ownerUserId: ctx.user.id,
            purpose: "service_image",
            originalName: `service-${service.id}.jpg`
          });
          if (!savedImg) {
            res.status(400).json({
              error: "Foto layanan gagal disimpan. Gunakan PNG/JPG/WEBP maksimal 5 MB."
            });
            return;
          }
          service.image = savedImg.url;
        } else if (isSafeAvatarUrl(image)) {
          service.image = image.trim();
        }
      }
      await repo.updateService(service);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "provider",
        actorName: provider.displayName,
        action: "SERVICE_UPDATE",
        entityType: "service",
        entityId: service.id,
        summary: `${provider.displayName} memperbarui layanan "${service.name}" (status: ${service.active ? "Aktif" : "Nonaktif"}).`
      });
      res.json({ service });
    })
  );
  app.delete(
    "/api/provider/services/:id",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "provider") {
        res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
        return;
      }
      const [provider, service] = await Promise.all([
        repo.findProviderByUserId(ctx.user.id),
        repo.findServiceById(req.params.id)
      ]);
      if (!provider || !service) {
        res.status(404).json({ error: "Layanan tidak ditemukan." });
        return;
      }
      if (service.providerId && service.providerId !== provider.id) {
        res.status(403).json({ error: "Anda tidak berhak menghapus layanan penyedia lain." });
        return;
      }
      await repo.deleteService(service.id);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "provider",
        actorName: provider.displayName,
        action: "SERVICE_DELETE",
        entityType: "service",
        entityId: service.id,
        summary: `${provider.displayName} menghapus layanan "${service.name}".`
      });
      res.json({ ok: true, id: req.params.id });
    })
  );
  app.patch(
    "/api/provider/orders/:id",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "provider") {
        res.status(403).json({ error: "Akses khusus Penyedia Jasa." });
        return;
      }
      const provider = await repo.findProviderByUserId(ctx.user.id);
      if (!provider) {
        res.status(404).json({ error: "Profil penyedia tidak ditemukan." });
        return;
      }
      if (provider.verificationStatus !== "approved") {
        res.status(403).json({ error: "Akun belum diverifikasi Admin." });
        return;
      }
      const order = await repo.findOrderById(req.params.id);
      if (!order || order.providerId !== provider.id) {
        res.status(404).json({ error: "Pesanan tidak ditemukan." });
        return;
      }
      const { nextStatus, rejectionReason, completionProofUrl, completionNote } = req.body ?? {};
      const targetStatus = nextStatus;
      if (!canTransitionOrderStatus(order.status, targetStatus)) {
        res.status(400).json({
          error: `Perubahan status dari ${order.status} ke ${targetStatus} tidak valid.`
        });
        return;
      }
      let storedProofUrl;
      if (targetStatus === "completed") {
        const safeCompletionProof = sanitizeImageDataUrl(completionProofUrl);
        if (!safeCompletionProof) {
          res.status(400).json({
            error: "Mohon unggah foto bukti dokumentasi hasil pekerjaan (PNG/JPG/WEBP maks. 1,5 MB) sebelum menyelesaikan layanan."
          });
          return;
        }
        const savedProof = await saveDataUrlToPublicUpload({
          dataUrl: safeCompletionProof,
          ownerUserId: ctx.user.id,
          purpose: "completion_proof",
          originalName: `proof-${order.id}.jpg`
        });
        if (!savedProof) {
          res.status(400).json({
            error: "Foto bukti kerja gagal disimpan. Pastikan ukuran gambar maksimal 5 MB."
          });
          return;
        }
        storedProofUrl = savedProof.url;
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      order.status = targetStatus;
      order.updatedAt = now;
      if (targetStatus === "rejected_by_provider") {
        const reason = String(rejectionReason || "Jadwal penyedia penuh pada slot ini.").trim();
        order.rejectionReason = reason;
        await repo.updateOrder(order);
        await repo.addNotification(
          order.customerId,
          "Pesanan Ditolak Penyedia",
          `Pesanan ${order.id} ditolak oleh ${provider.displayName}: ${reason}. Anda dapat memilih penyedia lain atau membatalkan pesanan.`,
          "warning"
        );
      } else if (targetStatus === "accepted") {
        await repo.updateOrder(order);
        await repo.addNotification(
          order.customerId,
          "Pesanan Diterima Provider",
          `${provider.displayName} telah menerima pesanan ${order.id} dan siap hadir sesuai jadwal.`,
          "success"
        );
      } else if (targetStatus === "in_progress") {
        await repo.updateOrder(order);
        await repo.addNotification(
          order.customerId,
          "Layanan Sedang Dikerjakan",
          `${provider.displayName} sedang mengerjakan pesanan ${order.id}.`,
          "info"
        );
      } else if (targetStatus === "completed") {
        order.completionProofUrl = storedProofUrl;
        order.completionNote = String(completionNote ?? "").trim() || `Pengerjaan ${order.serviceName} oleh ${provider.displayName} telah selesai.`;
        order.completedAt = now;
        await repo.updateOrder(order);
        const cat = await repo.findCategoryById(order.categoryId);
        await repo.addGalleryItem({
          id: `gal-doc-${order.id}-${Date.now()}`,
          title: `${order.serviceName} \xB7 ${provider.displayName}`,
          category: cat?.name ?? "Dokumentasi Layanan",
          categoryId: order.categoryId,
          caption: order.completionNote,
          image: storedProofUrl,
          providerName: provider.displayName,
          serviceName: order.serviceName,
          createdAt: now,
          isWorkDocumentation: true
        });
        await repo.addNotification(
          order.customerId,
          "Layanan Selesai",
          `Pesanan ${order.id} telah selesai beserta dokumentasi hasil kerja. Silakan berikan penilaian untuk ${provider.displayName}.`,
          "success"
        );
      } else {
        await repo.updateOrder(order);
      }
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "provider",
        actorName: provider.displayName,
        action: "BOOKING_STATUS_UPDATE",
        entityType: "order",
        entityId: order.id,
        summary: `${provider.displayName} memperbarui status pesanan ${order.id} menjadi "${targetStatus}".`,
        metadata: { status: targetStatus, hasProof: Boolean(storedProofUrl) }
      });
      res.json({ order });
    })
  );
  app.get(
    "/api/admin/overview",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin HomeExa." });
        return;
      }
      const [
        allUsers,
        providers,
        categories,
        services,
        orders,
        galleryItems,
        providerChatCounts,
        storage
      ] = await Promise.all([
        repo.listUsers(),
        repo.listProviders(),
        repo.listCategories(false),
        repo.listServices(),
        repo.listOrders(),
        repo.listGalleryItems(),
        repo.getProviderChatCountsMap(),
        repo.getStorageSummary()
      ]);
      const customers = allUsers.filter((u) => u.role === "customer").map((u) => repo.toPublicUser(u));
      const report = computeAdminMetrics(orders, customers, providers, categories);
      res.json({
        customers,
        providers,
        categories,
        services,
        orders,
        galleryItems,
        report,
        providerChatCounts,
        storage
      });
    })
  );
  app.get(
    "/api/admin/activity-logs",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin HomeExa." });
        return;
      }
      const [activityResult, storage, mediaFiles] = await Promise.all([
        repo.listActivityLogs({
          role: typeof req.query.role === "string" ? req.query.role : void 0,
          action: typeof req.query.action === "string" ? req.query.action : void 0,
          query: typeof req.query.q === "string" ? req.query.q : void 0,
          limit: typeof req.query.limit === "string" ? Number(req.query.limit) : 80,
          offset: typeof req.query.offset === "string" ? Number(req.query.offset) : 0
        }),
        repo.getStorageSummary(),
        listMediaFilesMetadata(150, 0)
      ]);
      res.json({
        logs: activityResult.logs,
        total: activityResult.total,
        hasMore: activityResult.hasMore,
        storage,
        mediaFiles
      });
    })
  );
  app.post(
    "/api/admin/database/test",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin HomeExa." });
        return;
      }
      const result = await db.ping();
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        actorName: ctx.user.name,
        action: "ADMIN_DB_TEST",
        entityType: "database",
        entityId: result.dialect,
        summary: result.ok ? `${ctx.user.name} menguji koneksi ${result.mode} (${result.latencyMs} ms).` : `${ctx.user.name} menguji koneksi database dan menemukan kendala.`,
        metadata: {
          ok: result.ok,
          externalConnected: result.externalConnected,
          sslEnabled: result.sslEnabled,
          latencyMs: result.latencyMs
        }
      });
      res.json(result);
    })
  );
  app.get(
    "/api/backup/export",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx) {
        res.status(401).json({ error: "Silakan masuk terlebih dahulu untuk mengekspor backup data." });
        return;
      }
      const snapshot = await repo.exportMarketplaceSnapshot({
        includeRestrictedMedia: ctx.user.role === "admin"
      });
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: ctx.user.role,
        actorName: ctx.user.name,
        action: "BACKUP_EXPORT",
        entityType: "database",
        entityId: "snapshot",
        summary: `${ctx.user.name} mengekspor file backup lengkap JSON beserta aset gambar.`,
        metadata: snapshot.counts
      });
      const dateStamp = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="homeexa-backup-${dateStamp}.json"`
      );
      res.send(JSON.stringify(snapshot, null, 2));
    })
  );
  app.post(
    "/api/backup/import",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx) {
        res.status(401).json({ error: "Silakan masuk terlebih dahulu untuk memulihkan backup data." });
        return;
      }
      try {
        const result = await repo.importMarketplaceBackup(req.body, {
          userId: ctx.user.id,
          role: ctx.user.role,
          name: ctx.user.name
        });
        res.json({
          ok: true,
          ...result,
          message: `Backup berhasil dipulihkan secara permanen ke src/data/database.json (${result.restoredImagesCount} gambar dipulihkan ke public/uploads).`
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Gagal memulihkan file backup JSON.";
        if (msg.includes("Format file") || msg.includes("Struktur") || msg.includes("File backup tidak lengkap")) {
          res.status(400).json({ error: msg });
          return;
        }
        throw err;
      }
    })
  );
  app.get(
    "/api/admin/backup/export",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin HomeExa." });
        return;
      }
      const snapshot = await repo.exportMarketplaceSnapshot({ includeRestrictedMedia: true });
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        actorName: ctx.user.name,
        action: "ADMIN_BACKUP_EXPORT",
        entityType: "database",
        entityId: "snapshot",
        summary: `${ctx.user.name} mengunduh cadangan snapshot database HomeExa.`,
        metadata: snapshot.counts
      });
      const dateStamp = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="homeexa-backup-${dateStamp}.json"`
      );
      res.send(JSON.stringify(snapshot, null, 2));
    })
  );
  app.patch(
    "/api/admin/customers/:id",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin." });
        return;
      }
      const customer = await repo.findUserById(req.params.id);
      if (!customer || customer.role !== "customer") {
        res.status(404).json({ error: "Customer tidak ditemukan." });
        return;
      }
      const { customerStatus } = req.body ?? {};
      if (customerStatus !== "active" && customerStatus !== "suspended") {
        res.status(400).json({ error: "Status customer harus active atau suspended." });
        return;
      }
      customer.customerStatus = customerStatus;
      await repo.updateUser(customer);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        actorName: ctx.user.name,
        action: "ADMIN_CUSTOMER_STATUS",
        entityType: "user",
        entityId: customer.id,
        summary: `${ctx.user.name} mengubah status akun Customer ${customer.name} menjadi "${customerStatus}".`
      });
      res.json({ customer: repo.toPublicUser(customer) });
    })
  );
  app.post(
    "/api/admin/categories",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin." });
        return;
      }
      const { name, summary } = req.body ?? {};
      if (!name || !summary) {
        res.status(400).json({ error: "Nama kategori dan deskripsi wajib diisi." });
        return;
      }
      const slug = String(name).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      const category = {
        id: slug || `cat-${crypto4.randomUUID().slice(0, 6)}`,
        name: String(name).trim(),
        slug: slug || `cat-${Date.now()}`,
        summary: String(summary).trim(),
        active: true
      };
      await repo.createCategory(category);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        actorName: ctx.user.name,
        action: "ADMIN_CATEGORY_CREATE",
        entityType: "category",
        entityId: category.id,
        summary: `${ctx.user.name} menambahkan kategori layanan "${category.name}".`
      });
      res.status(201).json({ category });
    })
  );
  app.patch(
    "/api/admin/categories/:id",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin." });
        return;
      }
      const category = await repo.findCategoryById(req.params.id);
      if (!category) {
        res.status(404).json({ error: "Kategori tidak ditemukan." });
        return;
      }
      const { active, name, summary } = req.body ?? {};
      if (typeof active === "boolean") category.active = active;
      if (name) category.name = String(name).trim();
      if (summary) category.summary = String(summary).trim();
      await repo.updateCategory(category);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        actorName: ctx.user.name,
        action: "ADMIN_CATEGORY_UPDATE",
        entityType: "category",
        entityId: category.id,
        summary: `${ctx.user.name} memperbarui kategori "${category.name}" (${category.active ? "Aktif" : "Nonaktif"}).`
      });
      res.json({ category });
    })
  );
  app.post(
    "/api/admin/services",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin." });
        return;
      }
      const { name, categoryId, providerId, location, price, unit, durationHours, description, image } = req.body ?? {};
      if (!name || !categoryId || !price || !description) {
        res.status(400).json({ error: "Nama layanan, kategori, tarif, dan deskripsi wajib diisi." });
        return;
      }
      const category = await repo.findCategoryById(String(categoryId));
      if (!category) {
        res.status(400).json({ error: "Kategori layanan tidak ditemukan." });
        return;
      }
      let resolvedProviderId;
      let resolvedLocation = String(location ?? "").trim();
      if (providerId && String(providerId).trim()) {
        const prov = await repo.findProviderById(String(providerId).trim());
        if (!prov) {
          res.status(400).json({ error: "Mitra penyedia yang dipilih tidak ditemukan." });
          return;
        }
        resolvedProviderId = prov.id;
        if (!resolvedLocation) {
          resolvedLocation = prov.serviceArea;
        }
      }
      if (!resolvedLocation) {
        resolvedLocation = "Jabodetabek";
      }
      const fallbackImageMap = {
        "home-cleaning": "/assets/aistudio/Gambar_1_090f4dfa.jpeg",
        "ac-maintenance": "/assets/aistudio/gambar_2_8c3bc53d.jpeg",
        "balcony-garden": "/assets/aistudio/gambar_6_ed9639c9.jpeg",
        "ironing-laundry": "/assets/aistudio/gambar_3_e825938a.jpeg"
      };
      let resolvedImage = fallbackImageMap[category.id] ?? "/assets/aistudio/Gambar_1_090f4dfa.jpeg";
      const customImage = sanitizeImageDataUrl(image);
      if (customImage) {
        const savedImg = await saveDataUrlToPublicUpload({
          dataUrl: customImage,
          ownerUserId: ctx.user.id,
          purpose: "service_image",
          originalName: `service-${String(name).trim().slice(0, 40)}.jpg`
        });
        if (!savedImg) {
          res.status(400).json({
            error: "Foto layanan gagal disimpan. Gunakan PNG/JPG/WEBP maksimal 5 MB."
          });
          return;
        }
        resolvedImage = savedImg.url;
      } else if (typeof image === "string" && isSafeAvatarUrl(image) && image.trim().length > 0) {
        resolvedImage = image.trim();
      }
      const service = {
        id: `srv-${crypto4.randomUUID().slice(0, 8)}`,
        categoryId: category.id,
        providerId: resolvedProviderId,
        location: resolvedLocation,
        name: String(name).trim(),
        price: Math.max(25e3, Number(price)),
        unit: String(unit || "jam").trim(),
        durationHours: Math.max(1, Number(durationHours) || 2),
        rating: 5,
        reviewCount: 0,
        description: String(description).trim(),
        image: resolvedImage,
        active: true,
        addOns: []
      };
      await repo.createService(service);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        actorName: ctx.user.name,
        action: "ADMIN_SERVICE_CREATE",
        entityType: "service",
        entityId: service.id,
        summary: `${ctx.user.name} menambahkan paket layanan katalog "${service.name}".`
      });
      res.status(201).json({ service });
    })
  );
  app.patch(
    "/api/admin/services/:id",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin." });
        return;
      }
      const service = await repo.findServiceById(req.params.id);
      if (!service) {
        res.status(404).json({ error: "Layanan tidak ditemukan." });
        return;
      }
      const {
        name,
        categoryId,
        providerId,
        location,
        price,
        unit,
        durationHours,
        description,
        active,
        image
      } = req.body ?? {};
      if (typeof active === "boolean") service.active = active;
      if (name && String(name).trim()) service.name = String(name).trim();
      if (description && String(description).trim()) service.description = String(description).trim();
      if (categoryId) {
        const cat = await repo.findCategoryById(String(categoryId));
        if (!cat) {
          res.status(400).json({ error: "Kategori layanan tidak ditemukan." });
          return;
        }
        service.categoryId = cat.id;
      }
      if (providerId !== void 0) {
        const cleanProvId = String(providerId ?? "").trim();
        if (!cleanProvId) {
          service.providerId = void 0;
        } else {
          const prov = await repo.findProviderById(cleanProvId);
          if (!prov) {
            res.status(400).json({ error: "Mitra penyedia tidak ditemukan." });
            return;
          }
          service.providerId = prov.id;
        }
      }
      if (location !== void 0 && String(location).trim()) {
        service.location = String(location).trim();
      }
      if (price !== void 0) service.price = Math.max(25e3, Number(price));
      if (unit && String(unit).trim()) service.unit = String(unit).trim();
      if (durationHours !== void 0) service.durationHours = Math.max(1, Number(durationHours));
      if (typeof image === "string" && image.trim().length > 0) {
        const customImage = sanitizeImageDataUrl(image);
        if (customImage) {
          const savedImg = await saveDataUrlToPublicUpload({
            dataUrl: customImage,
            ownerUserId: ctx.user.id,
            purpose: "service_image",
            originalName: `service-${service.id}.jpg`
          });
          if (!savedImg) {
            res.status(400).json({
              error: "Foto layanan gagal disimpan. Gunakan PNG/JPG/WEBP maksimal 5 MB."
            });
            return;
          }
          service.image = savedImg.url;
        } else if (isSafeAvatarUrl(image)) {
          service.image = image.trim();
        }
      }
      await repo.updateService(service);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        actorName: ctx.user.name,
        action: "ADMIN_SERVICE_UPDATE",
        entityType: "service",
        entityId: service.id,
        summary: `${ctx.user.name} memperbarui layanan katalog "${service.name}".`
      });
      res.json({ service });
    })
  );
  app.delete(
    "/api/admin/services/:id",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin." });
        return;
      }
      const service = await repo.findServiceById(req.params.id);
      if (!service) {
        res.status(404).json({ error: "Layanan tidak ditemukan." });
        return;
      }
      await repo.deleteService(service.id);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        actorName: ctx.user.name,
        action: "ADMIN_SERVICE_DELETE",
        entityType: "service",
        entityId: service.id,
        summary: `${ctx.user.name} menghapus paket layanan "${service.name}" dari katalog.`
      });
      res.json({ ok: true, id: service.id });
    })
  );
  app.post(
    "/api/admin/gallery",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin." });
        return;
      }
      const { title, categoryId, category, caption, image, providerName, serviceName } = req.body ?? {};
      if (!title || !caption || !image) {
        res.status(400).json({ error: "Judul, keterangan, dan foto galeri wajib diisi." });
        return;
      }
      let resolvedImage = "";
      const customImage = sanitizeImageDataUrl(image);
      if (customImage) {
        const savedImg = await saveDataUrlToPublicUpload({
          dataUrl: customImage,
          ownerUserId: ctx.user.id,
          purpose: "gallery",
          originalName: `gallery-${String(title).trim().slice(0, 40)}.jpg`
        });
        if (!savedImg) {
          res.status(400).json({
            error: "Foto galeri gagal disimpan. Gunakan PNG/JPG/WEBP maksimal 5 MB."
          });
          return;
        }
        resolvedImage = savedImg.url;
      } else if (typeof image === "string" && isSafeAvatarUrl(image) && image.trim().length > 0) {
        resolvedImage = image.trim();
      } else {
        res.status(400).json({ error: "Format foto galeri tidak valid." });
        return;
      }
      const catObj = categoryId ? await repo.findCategoryById(String(categoryId)) : null;
      const item = {
        id: `gal-${crypto4.randomUUID().slice(0, 8)}`,
        title: String(title).trim(),
        category: String(category || catObj?.name || "Dokumentasi Layanan").trim(),
        categoryId: catObj?.id ?? (categoryId ? String(categoryId) : void 0),
        caption: String(caption).trim(),
        image: resolvedImage,
        providerName: providerName ? String(providerName).trim() : void 0,
        serviceName: serviceName ? String(serviceName).trim() : void 0,
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        isWorkDocumentation: true
      };
      await repo.addGalleryItem(item);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        actorName: ctx.user.name,
        action: "ADMIN_GALLERY_CREATE",
        entityType: "gallery",
        entityId: item.id,
        summary: `${ctx.user.name} menambahkan foto galeri "${item.title}".`
      });
      res.status(201).json({ item });
    })
  );
  app.delete(
    "/api/admin/gallery/:id",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin." });
        return;
      }
      const existing = await repo.findGalleryItemById(req.params.id);
      if (!existing) {
        res.status(404).json({ error: "Foto galeri tidak ditemukan." });
        return;
      }
      await repo.deleteGalleryItem(existing.id);
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        actorName: ctx.user.name,
        action: "ADMIN_GALLERY_DELETE",
        entityType: "gallery",
        entityId: existing.id,
        summary: `${ctx.user.name} menghapus foto galeri "${existing.title}".`
      });
      res.json({ ok: true, id: existing.id });
    })
  );
  app.patch(
    "/api/admin/providers/:id/verify",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin") {
        res.status(403).json({ error: "Akses khusus Admin." });
        return;
      }
      const provider = await repo.findProviderById(req.params.id);
      if (!provider) {
        res.status(404).json({ error: "Penyedia jasa tidak ditemukan." });
        return;
      }
      const { decision, rejectionReason } = req.body ?? {};
      if (decision !== "approved" && decision !== "rejected") {
        res.status(400).json({ error: "Keputusan harus approved atau rejected." });
        return;
      }
      if (decision === "rejected") {
        const reason = String(rejectionReason ?? "").trim();
        if (reason.length < 5) {
          res.status(400).json({
            error: "Harap isi alasan penolakan atau permintaan revisi (min. 5 karakter)."
          });
          return;
        }
        provider.verificationStatus = "rejected";
        provider.rejectionReason = reason;
        provider.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        await repo.updateProvider(provider);
        await repo.addNotification(
          provider.userId,
          "Pendaftaran Ditolak / Perlu Revisi",
          `Admin meminta perbaikan data: ${reason}`,
          "error"
        );
      } else {
        provider.verificationStatus = "approved";
        provider.rejectionReason = void 0;
        provider.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        await repo.updateProvider(provider);
        await repo.addNotification(
          provider.userId,
          "Akun Penyedia Jasa Disetujui",
          "Selamat! Dokumen Anda terverifikasi dan akun Anda telah aktif untuk menerima pesanan.",
          "success"
        );
      }
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: "admin",
        actorName: ctx.user.name,
        action: "ADMIN_PROVIDER_VERIFY",
        entityType: "provider",
        entityId: provider.id,
        summary: decision === "approved" ? `${ctx.user.name} menyetujui dan mengaktifkan akun mitra ${provider.displayName}.` : `${ctx.user.name} menolak verifikasi ${provider.displayName} (${provider.rejectionReason}).`,
        metadata: { decision }
      });
      res.json({ provider });
    })
  );
  app.get(
    "/api/provider-chats/:providerId",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin" && ctx.user.role !== "provider") {
        res.status(403).json({
          error: "Pesan pribadi hanya dapat diakses oleh Admin dan Penyedia Jasa terkait."
        });
        return;
      }
      const provider = await repo.findProviderById(req.params.providerId);
      if (!provider) {
        res.status(404).json({ error: "Profil penyedia jasa tidak ditemukan." });
        return;
      }
      if (ctx.user.role === "provider" && provider.userId !== ctx.user.id) {
        res.status(403).json({ error: "Anda tidak memiliki akses ke percakapan penyedia lain." });
        return;
      }
      const messages = await repo.listProviderChats(provider.id);
      res.json({
        provider: {
          id: provider.id,
          displayName: provider.displayName,
          specialty: provider.specialty,
          verificationStatus: provider.verificationStatus,
          documentName: provider.documentName,
          hourlyRate: provider.hourlyRate,
          serviceArea: provider.serviceArea
        },
        messages
      });
    })
  );
  app.post(
    "/api/provider-chats/:providerId",
    asyncHandler(async (req, res) => {
      const ctx = await getAuthenticatedContext(req);
      if (!ctx || ctx.user.role !== "admin" && ctx.user.role !== "provider") {
        res.status(403).json({
          error: "Pesan pribadi hanya dapat diakses oleh Admin dan Penyedia Jasa terkait."
        });
        return;
      }
      const provider = await repo.findProviderById(req.params.providerId);
      if (!provider) {
        res.status(404).json({ error: "Profil penyedia jasa tidak ditemukan." });
        return;
      }
      if (ctx.user.role === "provider" && provider.userId !== ctx.user.id) {
        res.status(403).json({ error: "Anda tidak memiliki akses ke percakapan penyedia lain." });
        return;
      }
      const rawMessage = req.body?.message;
      const validationErr = validateProviderChatMessage(rawMessage);
      if (validationErr) {
        res.status(400).json({ error: validationErr });
        return;
      }
      const senderRole = ctx.user.role === "admin" ? "admin" : "provider";
      const entry = {
        id: `pchat-${crypto4.randomUUID().slice(0, 8)}`,
        providerId: provider.id,
        senderRole,
        senderUserId: ctx.user.id,
        senderName: senderRole === "admin" ? ctx.user.name : provider.displayName,
        message: String(rawMessage).trim(),
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      await repo.addProviderChat(entry);
      if (senderRole === "admin") {
        await repo.addNotification(
          provider.userId,
          "Pesan Baru dari Admin HomeExa",
          entry.message.slice(0, 120),
          "info"
        );
      }
      await repo.recordActivity({
        actorUserId: ctx.user.id,
        actorRole: senderRole,
        actorName: entry.senderName,
        action: "PROVIDER_CHAT_SEND",
        entityType: "provider_chat",
        entityId: provider.id,
        summary: `${entry.senderName} mengirim pesan ke chat verifikasi ${provider.displayName}.`
      });
      res.status(201).json({ message: entry });
    })
  );
  app.get("/api/maps/config", (_req, res) => {
    const mapsKey = process.env.VITE_GOOGLE_MAPS_API_KEY?.trim() || process.env.GOOGLE_MAPS_API_KEY?.trim() || "";
    res.json({
      enabled: Boolean(mapsKey),
      apiKey: mapsKey
    });
  });
  app.get("/api/maps/reverse-geocode", async (req, res) => {
    const coords = sanitizeLocationCoords({
      lat: req.query.lat,
      lng: req.query.lng
    });
    if (!coords) {
      res.status(400).json({ error: "Koordinat lokasi tidak valid." });
      return;
    }
    const mapsKey = process.env.VITE_GOOGLE_MAPS_API_KEY?.trim() || process.env.GOOGLE_MAPS_API_KEY?.trim();
    if (!mapsKey) {
      res.status(503).json({
        error: "Layanan konversi alamat Google Maps belum dikonfigurasi."
      });
      return;
    }
    try {
      const v4Url = new URL("https://geocode.googleapis.com/v4/geocode/location");
      v4Url.searchParams.set("location.latitude", String(coords.lat));
      v4Url.searchParams.set("location.longitude", String(coords.lng));
      v4Url.searchParams.set("languageCode", "id");
      const v4Res = await fetch(v4Url.toString(), {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": mapsKey,
          "X-Goog-FieldMask": "results.placeId,results.formattedAddress,results.addressComponents,plusCode",
          "X-Goog-Maps-Solution-ID": "gmp_mcp_codeassist_v1_aistudio"
        }
      });
      const v4Body = await v4Res.json().catch(() => null);
      if (v4Res.status === 429 || v4Body?.error?.status === "RESOURCE_EXHAUSTED") {
        res.status(429).json({
          error: "Kuota Google Maps Platform telah tercapai.",
          status: "RESOURCE_EXHAUSTED"
        });
        return;
      }
      if (v4Res.ok && v4Body) {
        const parsed = parseReverseGeocodePayload(v4Body);
        res.json({
          formattedAddress: parsed.formattedAddress,
          placeId: parsed.placeId,
          coords
        });
        return;
      }
      const v3Url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
      v3Url.searchParams.set("latlng", `${coords.lat},${coords.lng}`);
      v3Url.searchParams.set("language", "id");
      v3Url.searchParams.set("key", mapsKey);
      const v3Res = await fetch(v3Url.toString());
      const v3Body = await v3Res.json().catch(() => null);
      if (v3Res.status === 429 || v3Body?.status === "OVER_QUERY_LIMIT" || v3Body?.status === "RESOURCE_EXHAUSTED") {
        res.status(429).json({
          error: "Kuota Google Maps Platform telah tercapai.",
          status: "RESOURCE_EXHAUSTED"
        });
        return;
      }
      if (!v3Res.ok || !v3Body) {
        res.status(502).json({
          error: "Gagal mengambil alamat dari Google Maps. Anda tetap dapat mengetik alamat secara manual.",
          coords
        });
        return;
      }
      const parsedFallback = parseReverseGeocodePayload(v3Body);
      res.json({
        formattedAddress: parsedFallback.formattedAddress,
        placeId: parsedFallback.placeId,
        coords
      });
    } catch {
      res.status(502).json({
        error: "Koneksi ke layanan Google Maps terputus. Silakan lengkapi alamat secara manual.",
        coords
      });
    }
  });
  app.post(
    "/api/recommendation",
    asyncHandler(async (req, res) => {
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        res.status(503).json({
          error: "Layanan Konsultan AI belum aktif karena GEMINI_API_KEY belum terpasang di Settings > Secrets."
        });
        return;
      }
      const { message, history } = req.body ?? {};
      if (!message || String(message).trim().length === 0) {
        res.status(400).json({ error: "Pertanyaan tidak boleh kosong." });
        return;
      }
      const allServices = await repo.listServices();
      const catalogSummary = allServices.filter((s) => s.active).map(
        (s) => `- ${s.name} (Rp ${s.price.toLocaleString("id-ID")}/${s.unit}, durasi ${s.durationHours} jam, rating ${s.rating}): ${s.description}`
      ).join("\n");
      const systemInstruction = `Anda adalah Konsultan Layanan Rumah Tangga Senior untuk ${APP_CONFIG.brandName} (${APP_CONFIG.businessType}).
Slogan: "${APP_CONFIG.tagline}".
Tugas Anda:
1. Jawab dengan ramah, sopan, ringkas, dan persuasif dalam Bahasa Indonesia.
2. Rekomendasikan layanan terbaik dari katalog resmi ${APP_CONFIG.brandName} berikut sesuai kebutuhan rumah tangga pelanggan:
${catalogSummary}
3. Sebutkan estimasi tarif transparan dan sarankan opsi layanan tambahan (Add-on) yang relevan bila cocok, lalu arahkan pelanggan untuk menekan tombol "Pesan Layanan" agar dapat memilih tanggal, jam, serta penyedia jasa terverifikasi.`;
      try {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              "User-Agent": "aistudio-build"
            }
          }
        });
        const conversationContext = Array.isArray(history) ? history.slice(-6).map(
          (m) => `${m.role === "user" ? "Pelanggan" : "Konsultan"}: ${String(m.text ?? "")}`
        ).join("\n") : "";
        const promptText = conversationContext ? `${conversationContext}
Pelanggan: ${String(message).trim()}` : String(message).trim();
        let reply = "";
        const candidateModels = ["gemini-4-hydrogen", "gemini-2.5-flash"];
        let lastError = null;
        for (const modelName of candidateModels) {
          try {
            const response = await ai.models.generateContent({
              model: modelName,
              contents: promptText,
              config: {
                systemInstruction
              }
            });
            const text = response.text?.trim();
            if (text) {
              reply = text;
              break;
            }
          } catch (modelErr) {
            lastError = modelErr;
          }
        }
        if (!reply) {
          const rawMsg = lastError instanceof Error ? lastError.message : "";
          const isHighDemand = rawMsg.includes("503") || rawMsg.includes("UNAVAILABLE") || rawMsg.includes("429") || rawMsg.toLowerCase().includes("high demand");
          res.status(503).json({
            error: isHighDemand ? "Layanan Konsultan AI sedang menerima banyak permintaan. Silakan coba kirim ulang pertanyaan Anda beberapa detik lagi." : "Konsultan AI belum dapat memproses pertanyaan saat ini. Silakan coba kembali sebentar lagi."
          });
          return;
        }
        res.json({ reply });
      } catch {
        res.status(502).json({
          error: "Terjadi gangguan koneksi ke layanan Konsultan AI. Silakan coba kembali sebentar lagi."
        });
      }
    })
  );
  const httpServer = http.createServer(app);
  let viteServer = null;
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === "false" ? { server: httpServer } : false
      },
      appType: "spa"
    });
    viteServer = vite;
    app.use(vite.middlewares);
  } else {
    const distPath = path4.resolve(__dirname, "dist");
    if (fs4.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path4.join(distPath, "index.html"));
      });
    }
  }
  app.use(
    (err, _req, res, next) => {
      const candidate = err;
      if (candidate?.type === "entity.too.large" || candidate?.status === 413 || candidate?.statusCode === 413) {
        res.status(413).json({
          error: "Ukuran file atau data yang dikirim terlalu besar (maksimal 10 MB). Silakan unggah file yang lebih kecil."
        });
        return;
      }
      if (candidate?.type === "entity.parse.failed" || candidate?.status === 400 || candidate?.statusCode === 400) {
        res.status(400).json({ error: "Format permintaan JSON tidak valid." });
        return;
      }
      if (err) {
        console.error("[HomeExa API Error]:", err);
        if (!res.headersSent) {
          res.status(500).json({
            error: "Terjadi kendala saat memproses permintaan ke database. Silakan coba lagi."
          });
        }
        return;
      }
      next();
    }
  );
  let isShuttingDown = false;
  const shutdown = async (signal) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`[HomeExa] Received ${signal}, shutting down cleanly...`);
    try {
      if (viteServer) {
        await viteServer.close();
      }
      await new Promise((resolve) => {
        httpServer.close(() => resolve());
        setTimeout(resolve, 2e3).unref();
      });
      await db.close();
    } catch (err) {
      console.error("[HomeExa] Error during shutdown:", err);
    } finally {
      process.exit(0);
    }
  };
  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));
  httpServer.on("error", (err) => {
    console.error(`[HomeExa] HTTP server error on ${HOST}:${PORT}:`, err);
    void db.close().finally(() => process.exit(1));
  });
  httpServer.listen(PORT, HOST, () => {
    console.log(`${APP_CONFIG.brandName} server running on http://${HOST}:${PORT}`);
  });
}
startServer().catch(async (err) => {
  console.error("Failed to start server:", err);
  await db.close().catch(() => void 0);
  process.exit(1);
});
