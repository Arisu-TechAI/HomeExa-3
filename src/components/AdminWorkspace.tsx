import {
  Activity,
  BarChart3,
  Camera,
  CheckCircle2,
  ClipboardList,
  Database,
  FileArchive,
  FileCheck2,
  FolderKanban,
  HardDrive,
  History,
  Images,
  Layers,
  Lock,
  MapPin,
  MessageSquare,
  Navigation,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Star,
  Trash2,
  Unlock,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import type {
  ActivityLogEntry,
  AdminReportSummary,
  BookingOrder,
  DatabaseHealthCheckResult,
  GalleryDocumentationItem,
  MarketplaceService,
  MediaFileMetadata,
  ProviderProfile,
  PublicUser,
  ServiceCategory,
  StorageSummary,
} from "../types/marketplace";
import { apiRequest } from "../utils/apiClient";
import { prepareCompressedImageUpload } from "../utils/fileUpload";
import {
  filterProvidersByVerification,
  formatIDR,
  getOrderStatusLabel,
  type ProviderVerificationFilter,
} from "../utils/marketplaceRules";
import { BackupRestoreCard } from "./BackupRestoreCard";
import {
  GoogleMapsAddressGeocodePreview,
  GoogleMapsAddressPicker,
  GoogleMapsLocationPreview,
} from "./GoogleMapsAddressPicker";
import { ProviderAdminChatPanel } from "./ProviderAdminChatPanel";
import { SafeImage } from "./SafeImage";
import { SecureDocumentPreview } from "./SecureDocumentPreview";

interface AdminOverviewData {
  customers: PublicUser[];
  providers: ProviderProfile[];
  categories: ServiceCategory[];
  services: MarketplaceService[];
  orders: BookingOrder[];
  galleryItems?: GalleryDocumentationItem[];
  report: AdminReportSummary;
  providerChatCounts: Record<string, number>;
  storage?: StorageSummary;
}

interface AdminWorkspaceProps {
  onMarketplaceMutated: () => Promise<void>;
  onDataRestored?: () => Promise<void> | void;
}

export function AdminWorkspace({ onMarketplaceMutated, onDataRestored }: AdminWorkspaceProps) {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [menu, setMenu] = useState<
    "provider" | "customer" | "layanan" | "pesanan" | "laporan" | "aktivitas"
  >("provider");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [rejectReasonByProv, setRejectReasonByProv] = useState<Record<string, string>>({});
  const [inspectedProvider, setInspectedProvider] = useState<ProviderProfile | null>(null);
  const [verificationFilter, setVerificationFilter] =
    useState<ProviderVerificationFilter>("all");
  const [chatProvider, setChatProvider] = useState<ProviderProfile | null>(null);

  // Add category form
  const [newCatName, setNewCatName] = useState("");
  const [newCatSummary, setNewCatSummary] = useState("");

  // Admin catalog service add/edit state
  const [newAdminSrvName, setNewAdminSrvName] = useState("");
  const [newAdminSrvCategoryId, setNewAdminSrvCategoryId] = useState("home-cleaning");
  const [newAdminSrvProviderId, setNewAdminSrvProviderId] = useState("");
  const [newAdminSrvLocation, setNewAdminSrvLocation] = useState("Jabodetabek");
  const [newAdminSrvPrice, setNewAdminSrvPrice] = useState("125000");
  const [newAdminSrvUnit, setNewAdminSrvUnit] = useState("jam");
  const [newAdminSrvDesc, setNewAdminSrvDesc] = useState("");
  const [newAdminSrvImage, setNewAdminSrvImage] = useState<string>("");
  const [newAdminSrvMapOpen, setNewAdminSrvMapOpen] = useState(false);
  const [savingAdminService, setSavingAdminService] = useState(false);

  const [editingAdminService, setEditingAdminService] = useState<MarketplaceService | null>(null);
  const [editAdminSrvName, setEditAdminSrvName] = useState("");
  const [editAdminSrvCategoryId, setEditAdminSrvCategoryId] = useState("home-cleaning");
  const [editAdminSrvProviderId, setEditAdminSrvProviderId] = useState("");
  const [editAdminSrvLocation, setEditAdminSrvLocation] = useState("");
  const [editAdminSrvPrice, setEditAdminSrvPrice] = useState("125000");
  const [editAdminSrvUnit, setEditAdminSrvUnit] = useState("jam");
  const [editAdminSrvDesc, setEditAdminSrvDesc] = useState("");
  const [editAdminSrvImage, setEditAdminSrvImage] = useState("");
  const [editAdminSrvMapOpen, setEditAdminSrvMapOpen] = useState(false);
  const [busyAdminServiceId, setBusyAdminServiceId] = useState<string | null>(null);
  const [inspectedOrderMap, setInspectedOrderMap] = useState<BookingOrder | null>(null);

  // Admin gallery photo add/delete state
  const [newGalTitle, setNewGalTitle] = useState("");
  const [newGalCategoryId, setNewGalCategoryId] = useState("home-cleaning");
  const [newGalCaption, setNewGalCaption] = useState("");
  const [newGalImage, setNewGalImage] = useState("");
  const [savingAdminGallery, setSavingAdminGallery] = useState(false);
  const [busyGalleryId, setBusyGalleryId] = useState<string | null>(null);

  // Activity logs, media inventory & DB persistence diagnostics state
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([]);
  const [activityLogsTotal, setActivityLogsTotal] = useState(0);
  const [activityLogsHasMore, setActivityLogsHasMore] = useState(false);
  const [activityStorage, setActivityStorage] = useState<StorageSummary | null>(null);
  const [mediaFiles, setMediaFiles] = useState<MediaFileMetadata[]>([]);
  const [activitySubTab, setActivitySubTab] = useState<"logs" | "media">("logs");
  const [activityRoleFilter, setActivityRoleFilter] = useState<string>("all");
  const [activityQuery, setActivityQuery] = useState<string>("");
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [loadingMoreLogs, setLoadingMoreLogs] = useState(false);
  const [dbHealth, setDbHealth] = useState<DatabaseHealthCheckResult | null>(null);
  const [testingDb, setTestingDb] = useState(false);
  const [showEnvGuide, setShowEnvGuide] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await apiRequest<AdminOverviewData>("/api/admin/overview");
      setData(payload);
      if (payload.storage) {
        setActivityStorage(payload.storage);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data Admin.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadActivityLogs = useCallback(
    async (roleFilter: string, query: string, offset = 0, append = false) => {
      if (append) {
        setLoadingMoreLogs(true);
      } else {
        setLoadingLogs(true);
      }
      try {
        const params = new URLSearchParams();
        if (roleFilter !== "all") params.set("role", roleFilter);
        if (query.trim()) params.set("q", query.trim());
        params.set("limit", "80");
        params.set("offset", String(offset));
        const res = await apiRequest<{
          logs: ActivityLogEntry[];
          total: number;
          hasMore: boolean;
          storage: StorageSummary;
          mediaFiles: MediaFileMetadata[];
        }>(`/api/admin/activity-logs?${params.toString()}`);
        setActivityLogs((prev) => (append ? [...prev, ...res.logs] : res.logs));
        setActivityLogsTotal(res.total);
        setActivityLogsHasMore(res.hasMore);
        setActivityStorage(res.storage);
        setMediaFiles(res.mediaFiles ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Gagal memuat log aktivitas.");
      } finally {
        setLoadingLogs(false);
        setLoadingMoreLogs(false);
      }
    },
    [],
  );

  const handleTestDatabase = async () => {
    setTestingDb(true);
    setError(null);
    setStatusMsg(null);
    try {
      const result = await apiRequest<DatabaseHealthCheckResult>("/api/admin/database/test", {
        method: "POST",
      });
      setDbHealth(result);
      setStatusMsg(
        result.ok
          ? `Koneksi ${result.mode} aktif dan responsif (${result.latencyMs} ms).`
          : `Koneksi database bermasalah: ${result.error || "periksa konfigurasi server"}`,
      );
      await loadActivityLogs(activityRoleFilter, activityQuery, 0, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menguji koneksi database.");
    } finally {
      setTestingDb(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (menu === "aktivitas") {
      void loadActivityLogs(activityRoleFilter, activityQuery, 0, false);
    }
  }, [menu, activityRoleFilter, activityQuery, loadActivityLogs]);

  const handleVerifyProvider = async (
    provider: ProviderProfile,
    decision: "approved" | "rejected",
  ) => {
    setError(null);
    setStatusMsg(null);
    try {
      await apiRequest(`/api/admin/providers/${provider.id}/verify`, {
        method: "PATCH",
        body: {
          decision,
          rejectionReason: rejectReasonByProv[provider.id],
        },
      });
      setStatusMsg(
        decision === "approved"
          ? "Akun Penyedia Jasa disetujui dan diaktifkan."
          : "Penolakan dan alasan revisi telah dikirim ke Penyedia Jasa.",
      );
      setInspectedProvider(null);
      await loadOverview();
      await onMarketplaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses verifikasi.");
    }
  };

  const handleToggleCustomer = async (customer: PublicUser) => {
    try {
      const nextStatus = customer.customerStatus === "suspended" ? "active" : "suspended";
      await apiRequest(`/api/admin/customers/${customer.id}`, {
        method: "PATCH",
        body: { customerStatus: nextStatus },
      });
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status customer.");
    }
  };

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest("/api/admin/categories", {
        method: "POST",
        body: { name: newCatName, summary: newCatSummary },
      });
      setNewCatName("");
      setNewCatSummary("");
      await loadOverview();
      await onMarketplaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat kategori.");
    }
  };

  const handleToggleCategory = async (cat: ServiceCategory) => {
    try {
      await apiRequest(`/api/admin/categories/${cat.id}`, {
        method: "PATCH",
        body: { active: !cat.active },
      });
      await loadOverview();
      await onMarketplaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui kategori.");
    }
  };

  const handleUploadImageToSetter = async (
    e: ChangeEvent<HTMLInputElement>,
    setter: (dataUrl: string) => void,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const prepared = await prepareCompressedImageUpload(file);
      setter(prepared.dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses gambar.");
    } finally {
      e.target.value = "";
    }
  };

  const handleAdminCreateService = async (e: FormEvent) => {
    e.preventDefault();
    setSavingAdminService(true);
    setError(null);
    setStatusMsg(null);
    try {
      await apiRequest("/api/admin/services", {
        method: "POST",
        body: {
          name: newAdminSrvName,
          categoryId: newAdminSrvCategoryId,
          providerId: newAdminSrvProviderId || undefined,
          location: newAdminSrvLocation,
          price: Number(newAdminSrvPrice),
          unit: newAdminSrvUnit,
          description: newAdminSrvDesc,
          image: newAdminSrvImage || undefined,
        },
      });
      setNewAdminSrvName("");
      setNewAdminSrvDesc("");
      setNewAdminSrvImage("");
      setStatusMsg("Paket layanan katalog baru berhasil disimpan ke database lokal.");
      await loadOverview();
      await onMarketplaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambahkan paket layanan.");
    } finally {
      setSavingAdminService(false);
    }
  };

  const openEditAdminService = (srv: MarketplaceService) => {
    setError(null);
    setStatusMsg(null);
    setEditingAdminService(srv);
    setEditAdminSrvName(srv.name);
    setEditAdminSrvCategoryId(srv.categoryId);
    setEditAdminSrvProviderId(srv.providerId ?? "");
    setEditAdminSrvLocation(srv.location ?? "Jabodetabek");
    setEditAdminSrvPrice(String(srv.price));
    setEditAdminSrvUnit(srv.unit);
    setEditAdminSrvDesc(srv.description);
    setEditAdminSrvImage(srv.image);
    setEditAdminSrvMapOpen(false);
  };

  const handleAdminSaveEditService = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingAdminService) return;
    setBusyAdminServiceId(editingAdminService.id);
    setError(null);
    setStatusMsg(null);
    try {
      await apiRequest(`/api/admin/services/${editingAdminService.id}`, {
        method: "PATCH",
        body: {
          name: editAdminSrvName,
          categoryId: editAdminSrvCategoryId,
          providerId: editAdminSrvProviderId,
          location: editAdminSrvLocation,
          price: Number(editAdminSrvPrice),
          unit: editAdminSrvUnit,
          description: editAdminSrvDesc,
          image: editAdminSrvImage,
        },
      });
      setStatusMsg(`Layanan "${editAdminSrvName}" berhasil diperbarui di katalog.`);
      setEditingAdminService(null);
      await loadOverview();
      await onMarketplaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui layanan katalog.");
    } finally {
      setBusyAdminServiceId(null);
    }
  };

  const handleAdminToggleService = async (srv: MarketplaceService) => {
    setBusyAdminServiceId(srv.id);
    setError(null);
    try {
      await apiRequest(`/api/admin/services/${srv.id}`, {
        method: "PATCH",
        body: { active: !srv.active },
      });
      setStatusMsg(
        `Status layanan "${srv.name}" diubah menjadi ${!srv.active ? "Aktif" : "Nonaktif"}.`,
      );
      await loadOverview();
      await onMarketplaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status layanan.");
    } finally {
      setBusyAdminServiceId(null);
    }
  };

  const handleAdminDeleteService = async (srv: MarketplaceService) => {
    setBusyAdminServiceId(srv.id);
    setError(null);
    setStatusMsg(null);
    try {
      await apiRequest(`/api/admin/services/${srv.id}`, { method: "DELETE" });
      setStatusMsg(`Layanan "${srv.name}" dihapus dari katalog.`);
      await loadOverview();
      await onMarketplaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus layanan.");
    } finally {
      setBusyAdminServiceId(null);
    }
  };

  const handleAdminAddGallery = async (e: FormEvent) => {
    e.preventDefault();
    if (!newGalImage) {
      setError("Pilih file foto galeri terlebih dahulu.");
      return;
    }
    setSavingAdminGallery(true);
    setError(null);
    setStatusMsg(null);
    try {
      const catName =
        data?.categories.find((c) => c.id === newGalCategoryId)?.name ?? "Dokumentasi Layanan";
      await apiRequest("/api/admin/gallery", {
        method: "POST",
        body: {
          title: newGalTitle,
          categoryId: newGalCategoryId,
          category: catName,
          caption: newGalCaption,
          image: newGalImage,
        },
      });
      setNewGalTitle("");
      setNewGalCaption("");
      setNewGalImage("");
      setStatusMsg("Foto galeri baru berhasil ditambahkan dan tersimpan di database lokal.");
      await loadOverview();
      await onMarketplaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambahkan foto galeri.");
    } finally {
      setSavingAdminGallery(false);
    }
  };

  const handleAdminDeleteGallery = async (item: GalleryDocumentationItem) => {
    setBusyGalleryId(item.id);
    setError(null);
    setStatusMsg(null);
    try {
      await apiRequest(`/api/admin/gallery/${item.id}`, { method: "DELETE" });
      setStatusMsg(`Foto galeri "${item.title}" berhasil dihapus.`);
      await loadOverview();
      await onMarketplaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus foto galeri.");
    } finally {
      setBusyGalleryId(null);
    }
  };

  if (loading && !data) {
    return (
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-xs">
          <ShieldCheck className="mx-auto h-8 w-8 text-[#0099D6]" />
          <h2 className="mt-3 text-lg font-bold text-slate-950">Dashboard Admin HomeExa</h2>
          <p className="mt-1 text-sm text-slate-500">Memuat data operasional dan verifikasi mitra...</p>
        </div>
      </section>
    );
  }

  if (!data) {
    return (
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-red-200 bg-white p-8 text-center shadow-xs">
          <ShieldCheck className="mx-auto h-8 w-8 text-red-500" />
          <h2 className="mt-3 text-lg font-bold text-slate-950">Dashboard Admin HomeExa</h2>
          <p className="mt-2 text-sm text-red-700">
            {error || "Gagal memuat data Dashboard Admin. Silakan coba muat ulang."}
          </p>
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#00B4F0] px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-[#38C9FF]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Muat Ulang Dashboard Admin
          </button>
        </div>
      </section>
    );
  }

  const pendingCount = data.providers.filter(
    (p) => p.verificationStatus === "pending_verification",
  ).length;
  const approvedCount = data.providers.filter(
    (p) => p.verificationStatus === "approved",
  ).length;
  const rejectedCount = data.providers.filter(
    (p) => p.verificationStatus === "rejected",
  ).length;
  const filteredProviders = filterProvidersByVerification(data.providers, verificationFilter);

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="inline-flex items-center gap-2 text-2xl font-bold text-slate-950">
            <ShieldCheck className="h-6 w-6 text-[#0099D6]" />
            Dashboard Admin HomeExa
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Kelola Customer, Kategori Layanan, Pesanan, Laporan, dan Verifikasi Penyedia Jasa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void loadOverview();
              if (menu === "aktivitas") {
                void loadActivityLogs(activityRoleFilter, activityQuery, 0, false);
              }
            }}
            disabled={loading || loadingLogs}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-[#00B4F0] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading || loadingLogs ? "animate-spin" : ""}`} />
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={() => setMenu("aktivitas")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#6cddff] bg-[#F2FBFF] px-3 py-2 text-xs font-bold text-slate-900 hover:bg-[#DCF4FF] whitespace-nowrap shrink-0"
          >
            <Database className="h-3.5 w-3.5 text-[#008AC4]" />
            Backup &amp; Restore
          </button>

        {/* Flowchart 5: 5 Menu Kelola */}
        <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMenu("provider")}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all duration-300 ease-out active:scale-95 active:bg-[#6cddff]/80 active:text-slate-950 ${
              menu === "provider" ? "text-slate-950" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {menu === "provider" && (
              <motion.span
                layoutId="admin-tab-indicator"
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="absolute inset-0 rounded-lg bg-[#6cddff] shadow-xs"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <FileCheck2 className="h-3.5 w-3.5" />
              Verifikasi Provider ({data.report.pendingProviders})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMenu("customer")}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all duration-300 ease-out active:scale-95 active:bg-[#6cddff]/80 active:text-slate-950 ${
              menu === "customer" ? "text-slate-950" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {menu === "customer" && (
              <motion.span
                layoutId="admin-tab-indicator"
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="absolute inset-0 rounded-lg bg-[#6cddff] shadow-xs"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" />
              Customer
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMenu("layanan")}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all duration-300 ease-out active:scale-95 active:bg-[#6cddff]/80 active:text-slate-950 ${
              menu === "layanan" ? "text-slate-950" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {menu === "layanan" && (
              <motion.span
                layoutId="admin-tab-indicator"
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="absolute inset-0 rounded-lg bg-[#6cddff] shadow-xs"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5" />
              Layanan
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMenu("pesanan")}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all duration-300 ease-out active:scale-95 active:bg-[#6cddff]/80 active:text-slate-950 ${
              menu === "pesanan" ? "text-slate-950" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {menu === "pesanan" && (
              <motion.span
                layoutId="admin-tab-indicator"
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="absolute inset-0 rounded-lg bg-[#6cddff] shadow-xs"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <ClipboardList className="h-3.5 w-3.5" />
              Pesanan
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMenu("laporan")}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all duration-300 ease-out active:scale-95 active:bg-[#6cddff]/80 active:text-slate-950 ${
              menu === "laporan" ? "text-slate-950" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {menu === "laporan" && (
              <motion.span
                layoutId="admin-tab-indicator"
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="absolute inset-0 rounded-lg bg-[#6cddff] shadow-xs"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <BarChart3 className="h-3.5 w-3.5" />
              Laporan
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMenu("aktivitas")}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all duration-300 ease-out active:scale-95 active:bg-[#6cddff]/80 active:text-slate-950 ${
              menu === "aktivitas" ? "text-slate-950" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {menu === "aktivitas" && (
              <motion.span
                layoutId="admin-tab-indicator"
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="absolute inset-0 rounded-lg bg-[#6cddff] shadow-xs"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <History className="h-3.5 w-3.5" />
              Backup &amp; Log
            </span>
          </button>
        </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
          {error}
        </div>
      )}
      {statusMsg && (
        <div role="status" className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
          {statusMsg}
        </div>
      )}

      {/* Menu 1: Verifikasi Provider (Flowchart 5 branch V) */}
      {menu === "provider" && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
            <span className="text-xs font-bold text-slate-700">Filter Status Akun Provider:</span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "all", label: `Semua (${data.providers.length})` },
                  {
                    id: "pending_verification",
                    label: `Baru Mendaftar / Belum Diverifikasi (${pendingCount})`,
                  },
                  { id: "approved", label: `Sudah Aktif (${approvedCount})` },
                  { id: "rejected", label: `Ditolak / Revisi (${rejectedCount})` },
                ] as const
              ).map((option) => {
                const active = verificationFilter === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setVerificationFilter(option.id)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-all duration-200 ease-out active:scale-95 ${
                      active
                        ? "bg-[#00b4f0] text-[#020618] shadow-xs"
                        : "border border-slate-200 bg-slate-50 text-slate-700 hover:border-[#00B4F0] hover:bg-[#F2FBFF]"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredProviders.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              {verificationFilter === "pending_verification"
                ? "Belum ada pendaftaran penyedia jasa baru yang menunggu verifikasi."
                : verificationFilter === "approved"
                  ? "Belum ada akun penyedia jasa yang berstatus aktif."
                  : verificationFilter === "rejected"
                    ? "Tidak ada penyedia jasa dengan status ditolak / perlu revisi."
                    : "Belum ada data penyedia jasa."}
            </div>
          ) : (
            filteredProviders.map((prov) => {
              const chatCount = data.providerChatCounts?.[prov.id] ?? 0;
              return (
                <div
                  key={prov.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-bold text-slate-900">{prov.displayName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{prov.serviceArea}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{prov.experienceYears} Thn Pengalaman</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-slate-800">{prov.specialty}</p>
                      <p className="mt-0.5 text-xs text-slate-600">{prov.bio}</p>
                      <p className="mt-2 text-xs font-medium text-slate-700">
                        Dokumen: <span className="font-mono">{prov.documentName}</span> · Tarif{" "}
                        <span className="tabular-nums">{formatIDR(prov.hourlyRate)}/jam</span>
                      </p>
                      {prov.rejectionReason && (
                        <p className="mt-1 text-xs font-medium text-red-700">
                          Alasan Penolakan: {prov.rejectionReason}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-bold ${
                          prov.verificationStatus === "approved"
                            ? "text-emerald-700"
                            : prov.verificationStatus === "rejected"
                              ? "text-red-700"
                              : "text-amber-700"
                        }`}
                      >
                        {prov.verificationStatus === "approved"
                          ? "Terverifikasi Aktif"
                          : prov.verificationStatus === "rejected"
                            ? "Ditolak / Revisi"
                            : "Belum Diverifikasi"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setChatProvider(prov)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#6cddff] bg-[#F2FBFF] px-3.5 py-2 text-xs font-bold text-[#020618] transition-colors hover:bg-[#DCF4FF]"
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-[#008AC4]" />
                        <span>Chat Pribadi</span>
                        {chatCount > 0 && (
                          <span className="rounded-md bg-[#00b4f0] px-1.5 py-0.5 text-[10px] font-extrabold text-[#020618] tabular-nums">
                            {chatCount}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspectedProvider(prov)}
                        className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-800 hover:border-[#00B4F0]"
                      >
                        Periksa Dokumen
                      </button>
                    </div>
                  </div>

                  {prov.verificationStatus === "pending_verification" && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                      <input
                        type="text"
                        value={rejectReasonByProv[prov.id] ?? ""}
                        onChange={(e) =>
                          setRejectReasonByProv((prev) => ({
                            ...prev,
                            [prov.id]: e.target.value,
                          }))
                        }
                        placeholder="Isi alasan penolakan / permintaan revisi jika data tidak sesuai..."
                        className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleVerifyProvider(prov, "rejected")}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Tolak / Minta Revisi
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleVerifyProvider(prov, "approved")}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#00B4F0] px-4 py-2 text-xs font-bold text-slate-950 hover:bg-[#38C9FF]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Setujui & Aktifkan Akun
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Menu 2: Customer -> Kelola Data */}
      {menu === "customer" && (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs font-bold text-slate-600">
              <tr>
                <th className="px-4 py-3">Nama Customer</th>
                <th className="px-4 py-3">Kontak</th>
                <th className="px-4 py-3">Alamat</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {data.customers.map((cust) => (
                <tr key={cust.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold text-slate-900">{cust.name}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {cust.email} · {cust.phone}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{cust.address}</td>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    {cust.customerStatus === "suspended" ? "Dinonaktifkan" : "Aktif"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void handleToggleCustomer(cust)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:border-[#00B4F0]"
                    >
                      {cust.customerStatus === "suspended" ? "Aktifkan" : "Nonaktifkan"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Menu 3: Layanan -> Kelola Kategori & Pantau Paket Layanan */}
      {menu === "layanan" && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-3 lg:col-span-2">
              <h3 className="text-sm font-bold text-slate-950">
                Kategori Layanan ({data.categories.length})
              </h3>
              {data.categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <div>
                    <h4 className="text-sm font-bold text-slate-950">{cat.name}</h4>
                    <p className="mt-0.5 text-xs text-slate-600">{cat.summary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleCategory(cat)}
                    className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold ${
                      cat.active
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {cat.active ? "Aktif" : "Nonaktif"}
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleCreateCategory}
              className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
            >
              <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-950">
                <FolderKanban className="h-4 w-4 text-[#0099D6]" />
                Tambah Kategori Layanan
              </h3>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Nama Kategori</label>
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Contoh: Plumbing & Electrical"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Deskripsi</label>
                <textarea
                  rows={3}
                  required
                  value={newCatSummary}
                  onChange={(e) => setNewCatSummary(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#00B4F0] px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-[#38C9FF]"
              >
                Simpan Kategori
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
              <h3 className="text-sm font-bold text-slate-950">
                Daftar Paket Layanan Katalog ({data.services.length})
              </h3>
              <div className="mt-3 space-y-3">
                {data.services.map((srv) => {
                  const catName =
                    data.categories.find((c) => c.id === srv.categoryId)?.name ?? srv.categoryId;
                  return (
                    <div
                      key={srv.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                          <SafeImage
                            src={srv.image}
                            alt={srv.name}
                            fallbackTitle={srv.name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-950">{srv.name}</span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                srv.active
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-slate-200 text-slate-600"
                              }`}
                            >
                              {srv.active ? "Aktif" : "Nonaktif"}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] font-medium text-[#008AC4]">{catName}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3 text-[#008AC4]" />
                              {srv.location || "Jabodetabek"}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              {srv.rating} ({srv.reviewCount})
                            </span>
                            <span className="font-extrabold text-slate-950 tabular-nums">
                              {formatIDR(srv.price)}/{srv.unit}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyAdminServiceId === srv.id}
                          onClick={() => openEditAdminService(srv)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-800 hover:border-[#00B4F0]"
                        >
                          <Pencil className="h-3 w-3 text-[#008AC4]" />
                          <span>Ubah / Foto</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyAdminServiceId === srv.id}
                          onClick={() => void handleAdminToggleService(srv)}
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                            srv.active
                              ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                              : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                          }`}
                        >
                          {srv.active ? "Aktif" : "Nonaktif"}
                        </button>
                        <button
                          type="button"
                          disabled={busyAdminServiceId === srv.id}
                          onClick={() => void handleAdminDeleteService(srv)}
                          aria-label={`Hapus ${srv.name}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-100"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={handleAdminCreateService}
              className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
            >
              <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-950">
                <Plus className="h-4 w-4 text-[#0099D6]" />
                Tambah Layanan Katalog
              </h3>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Nama Layanan</label>
                <input
                  type="text"
                  required
                  value={newAdminSrvName}
                  onChange={(e) => setNewAdminSrvName(e.target.value)}
                  placeholder="Contoh: Cuci AC Split Premium"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Kategori</label>
                <select
                  value={newAdminSrvCategoryId}
                  onChange={(e) => setNewAdminSrvCategoryId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {data.categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Mitra Penanggung Jawab (Opsional)
                </label>
                <select
                  value={newAdminSrvProviderId}
                  onChange={(e) => setNewAdminSrvProviderId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Umum (Semua Mitra Terkait)</option>
                  {data.providers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.displayName} ({p.serviceArea})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Tarif (Rp)</label>
                  <input
                    type="number"
                    min={25000}
                    step={1000}
                    required
                    value={newAdminSrvPrice}
                    onChange={(e) => setNewAdminSrvPrice(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Satuan</label>
                  <select
                    value={newAdminSrvUnit}
                    onChange={(e) => setNewAdminSrvUnit(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="jam">per jam</option>
                    <option value="unit">per unit</option>
                    <option value="paket">per paket</option>
                  </select>
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-slate-700">Area Layanan</label>
                  <button
                    type="button"
                    onClick={() => setNewAdminSrvMapOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#6cddff] bg-[#ECF9FF] px-2 py-0.5 text-[11px] font-bold text-[#0077AA] hover:bg-[#D8F3FF]"
                  >
                    <Navigation className="h-3 w-3" />
                    <span>{newAdminSrvMapOpen ? "Tutup Peta" : "Ambil dari Google Maps"}</span>
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={newAdminSrvLocation}
                  onChange={(e) => setNewAdminSrvLocation(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                {newAdminSrvMapOpen && (
                  <div className="mt-2.5">
                    <GoogleMapsAddressPicker
                      initialAddress={newAdminSrvLocation}
                      initialCoords={null}
                      onSelectLocation={({ address: nextAddr }) => {
                        setNewAdminSrvLocation(nextAddr);
                      }}
                      onClose={() => setNewAdminSrvMapOpen(false)}
                    />
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Deskripsi</label>
                <textarea
                  rows={2}
                  required
                  value={newAdminSrvDesc}
                  onChange={(e) => setNewAdminSrvDesc(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                {newAdminSrvImage && (
                  <div className="mb-2 h-24 w-full overflow-hidden rounded-xl border border-slate-200">
                    <SafeImage
                      src={newAdminSrvImage}
                      alt="Pratinjau foto layanan"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <label
                  htmlFor="admin-new-srv-photo"
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-[#00B4F0] bg-[#F2FBFF] px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-[#ECF9FF]"
                >
                  <span className="flex items-center gap-2">
                    <Camera className="h-4 w-4 text-[#008AC4]" />
                    <span>{newAdminSrvImage ? "Foto siap diunggah" : "Unggah Foto Katalog"}</span>
                  </span>
                  <span className="font-bold text-[#008AC4]">Pilih</span>
                  <input
                    id="admin-new-srv-photo"
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleUploadImageToSetter(e, setNewAdminSrvImage)}
                    className="sr-only"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={savingAdminService}
                className="w-full rounded-xl bg-[#00B4F0] px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-[#38C9FF] disabled:opacity-60"
              >
                {savingAdminService ? "Menyimpan..." : "Simpan ke Katalog"}
              </button>
            </form>
          </div>

          {/* Galeri Dokumentasi Management */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
              <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-950">
                <Images className="h-4 w-4 text-[#0099D6]" />
                Foto Galeri &amp; Dokumentasi ({data.galleryItems?.length ?? 0})
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(data.galleryItems ?? []).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="h-14 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                        <SafeImage
                          src={item.image}
                          alt={item.title}
                          fallbackTitle={item.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-950">{item.title}</p>
                        <p className="text-[11px] font-medium text-[#008AC4]">{item.category}</p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                          {item.caption}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyGalleryId === item.id}
                      onClick={() => void handleAdminDeleteGallery(item)}
                      aria-label={`Hapus foto ${item.title}`}
                      className="shrink-0 rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleAdminAddGallery}
              className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
            >
              <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-950">
                <Camera className="h-4 w-4 text-[#0099D6]" />
                Tambah Foto Galeri
              </h3>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Judul Foto</label>
                <input
                  type="text"
                  required
                  value={newGalTitle}
                  onChange={(e) => setNewGalTitle(e.target.value)}
                  placeholder="Contoh: Hasil Deep Cleaning Ruang Tamu"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Kategori</label>
                <select
                  value={newGalCategoryId}
                  onChange={(e) => setNewGalCategoryId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {data.categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Keterangan</label>
                <textarea
                  rows={2}
                  required
                  value={newGalCaption}
                  onChange={(e) => setNewGalCaption(e.target.value)}
                  placeholder="Deskripsi singkat hasil pengerjaan..."
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                {newGalImage && (
                  <div className="mb-2 h-24 w-full overflow-hidden rounded-xl border border-slate-200">
                    <SafeImage
                      src={newGalImage}
                      alt="Pratinjau foto galeri"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <label
                  htmlFor="admin-new-gal-photo"
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-[#00B4F0] bg-[#F2FBFF] px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-[#ECF9FF]"
                >
                  <span className="flex items-center gap-2">
                    <Camera className="h-4 w-4 text-[#008AC4]" />
                    <span>{newGalImage ? "Foto galeri siap" : "Pilih Foto Galeri"}</span>
                  </span>
                  <span className="font-bold text-[#008AC4]">Pilih</span>
                  <input
                    id="admin-new-gal-photo"
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleUploadImageToSetter(e, setNewGalImage)}
                    className="sr-only"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={savingAdminGallery}
                className="w-full rounded-xl bg-[#00B4F0] px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-[#38C9FF] disabled:opacity-60"
              >
                {savingAdminGallery ? "Menyimpan..." : "Simpan ke Galeri"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Menu 4: Pesanan -> Pantau Pesanan */}
      {menu === "pesanan" && (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs font-bold text-slate-600">
              <tr>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Layanan</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Penyedia</th>
                <th className="px-4 py-3">Jadwal</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Lokasi</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {data.orders.map((order) => (
                <tr key={order.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-bold text-slate-900">{order.id}</td>
                  <td className="px-4 py-3 font-semibold text-slate-800">{order.serviceName}</td>
                  <td className="px-4 py-3 text-slate-600">{order.customerName}</td>
                  <td className="px-4 py-3 text-slate-600">{order.providerName}</td>
                  <td className="px-4 py-3 text-slate-600 tabular-nums">
                    {order.bookingDate} · {order.timeSlot}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    {getOrderStatusLabel(order.status)}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setInspectedOrderMap(order)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#6cddff] bg-[#ECF9FF] px-2.5 py-1 text-[11px] font-bold text-[#0077AA] hover:bg-[#D8F3FF]"
                    >
                      <MapPin className="h-3 w-3" />
                      <span>{order.locationCoords ? "Lihat Pin" : "Peta"}</span>
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-slate-950 tabular-nums">
                    {formatIDR(order.totalAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Menu 5: Laporan -> Lihat Laporan */}
      {menu === "laporan" && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <span className="text-xs font-semibold text-slate-500">Total Pendapatan</span>
              <p className="mt-1 text-2xl font-extrabold text-slate-950 tabular-nums">
                {formatIDR(data.report.totalRevenue)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <span className="text-xs font-semibold text-slate-500">Total Pesanan</span>
              <p className="mt-1 text-2xl font-extrabold text-slate-950 tabular-nums">
                {data.report.totalOrders}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <span className="text-xs font-semibold text-slate-500">Layanan Selesai</span>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
                {data.report.completedOrders}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <span className="text-xs font-semibold text-slate-500">Mitra Aktif / Pending</span>
              <p className="mt-1 text-2xl font-extrabold text-slate-950 tabular-nums">
                {data.report.approvedProviders} / {data.report.pendingProviders}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-slate-950">Ringkasan per Kategori</h3>
            <div className="mt-4 space-y-3">
              {data.report.categoryBreakdown.map((item) => (
                <div
                  key={item.categoryId}
                  className="flex items-center justify-between border-b border-slate-100 pb-2.5 text-sm last:border-0 last:pb-0"
                >
                  <span className="font-semibold text-slate-800">{item.categoryName}</span>
                  <div className="flex items-center gap-6 tabular-nums">
                    <span className="text-xs text-slate-500">{item.orderCount} pesanan</span>
                    <span className="font-bold text-slate-950">{formatIDR(item.revenue)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Menu 6: Log Aktivitas, Inventaris Media & Status Penyimpanan Permanen */}
      {menu === "aktivitas" && (
        <div className="mt-6 space-y-5">
          {activityStorage && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                  <Database className="h-3.5 w-3.5 text-[#008AC4]" />
                  Mode Database Aktif
                </span>
                <p className="mt-1 text-sm font-bold text-slate-950">{activityStorage.mode}</p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  {activityStorage.externalConnected ? (
                    <span className="font-semibold text-emerald-700">
                      Terhubung ke server eksternal
                      {activityStorage.sslEnabled ? " · SSL Aktif" : " · Tanpa SSL"}
                    </span>
                  ) : (
                    <span>Mode lokal aktif · Siap dihubungkan ke server eksternal</span>
                  )}
                </p>
                {activityStorage.lastConnectionError && (
                  <p className="mt-1 text-[11px] font-medium text-amber-700">
                    {activityStorage.lastConnectionError}
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                  <FileArchive className="h-3.5 w-3.5 text-[#008AC4]" />
                  Media Tersimpan di Folder Proyek
                </span>
                <p className="mt-1 text-lg font-extrabold text-slate-950 tabular-nums">
                  {activityStorage.totalFiles} file
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                  {Math.round(activityStorage.totalStoredBytes / 1024)} KB tersimpan dari{" "}
                  {Math.round(activityStorage.totalOriginalBytes / 1024)} KB asli
                  {activityStorage.totalOriginalBytes > 0
                    ? ` · Hemat ${Math.max(
                        0,
                        Math.round(
                          (1 -
                            activityStorage.totalStoredBytes /
                              activityStorage.totalOriginalBytes) *
                            100,
                        ),
                      )}%`
                    : ""}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                  <HardDrive className="h-3.5 w-3.5 text-[#008AC4]" />
                  Total Riwayat Audit Log
                </span>
                <p className="mt-1 text-lg font-extrabold text-slate-950 tabular-nums">
                  {activityStorage.totalActivityLogs} aktivitas
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Seluruh mutasi akun, transaksi, layanan, chat, &amp; file tercatat otomatis.
                </p>
              </div>
            </div>
          )}

          {/* Backup & Restore Data JSON */}
          <BackupRestoreCard
            exportEndpoint="/api/admin/backup/export"
            onRestored={async () => {
              await loadOverview();
              await loadActivityLogs(activityRoleFilter, activityQuery, 0, false);
              if (onDataRestored) {
                await onDataRestored();
              } else {
                await onMarketplaceMutated();
              }
            }}
          />

          {/* Server Eksternal Diagnostics */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-950">
                  Koneksi Server Eksternal &amp; Uji Database
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  {dbHealth ? (
                    <span className="tabular-nums">
                      Pemeriksaan terakhir: {dbHealth.ok ? "Berhasil" : "Gagal"} ·{" "}
                      {dbHealth.latencyMs} ms ·{" "}
                      {new Date(dbHealth.checkedAt).toLocaleTimeString("id-ID")}
                    </span>
                  ) : (
                    "Uji status baca/tulis database permanen (src/data/database.json) & direktori media."
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={testingDb}
                  onClick={() => void handleTestDatabase()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:border-[#00B4F0] disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Activity className={`h-3.5 w-3.5 text-[#008AC4] ${testingDb ? "animate-pulse" : ""}`} />
                  <span>{testingDb ? "Menguji..." : "Uji Koneksi DB"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowEnvGuide((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-[#00B4F0] whitespace-nowrap shrink-0"
                >
                  <Server className="h-3.5 w-3.5 text-[#008AC4]" />
                  <span>{showEnvGuide ? "Tutup Panduan" : "Panduan Server Eksternal"}</span>
                </button>
              </div>
            </div>

            {showEnvGuide && (
              <div className="mt-4 border-t border-slate-100 pt-4 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">
                  Cara Menghubungkan Database Eksternal di Server Anda Sendiri:
                </p>
                <p className="mt-1 leading-relaxed text-slate-600">
                  Tambahkan variabel lingkungan di pengaturan Secrets/Environment server Anda. Saat
                  aplikasi dijalankan ulang, HomeExa otomatis membuat tabel relasional dan
                  memigrasi data awal ke PostgreSQL atau MySQL/MariaDB eksternal Anda:
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="font-bold text-slate-900">Opsi 1 · Connection String Tunggal</p>
                    <p className="mt-1 font-mono text-[11px] text-slate-700 break-all">
                      DATABASE_URL=postgresql://user:password@host:5432/homeexa
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-slate-700 break-all">
                      atau mysql://user:password@host:3306/homeexa
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="font-bold text-slate-900">Opsi 2 · Parameter Terpisah</p>
                    <p className="mt-1 font-mono text-[11px] text-slate-700">
                      DB_DIALECT (postgres / mysql) · DB_HOST · DB_PORT · DB_NAME · DB_USER ·
                      DB_PASSWORD · DB_SSL=true
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sub-Tab Switcher: Riwayat Aktivitas vs Inventaris File Media */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setActivitySubTab("logs")}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  activitySubTab === "logs"
                    ? "bg-white text-slate-950 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Riwayat Aktivitas ({activityLogsTotal})
              </button>
              <button
                type="button"
                onClick={() => setActivitySubTab("media")}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  activitySubTab === "media"
                    ? "bg-white text-slate-950 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Inventaris File Media ({mediaFiles.length})
              </button>
            </div>

            {activitySubTab === "logs" && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "all", label: "Semua Peran" },
                      { id: "customer", label: "Customer" },
                      { id: "provider", label: "Penyedia Jasa" },
                      { id: "admin", label: "Admin" },
                      { id: "system", label: "Sistem" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setActivityRoleFilter(opt.id)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                        activityRoleFilter === opt.id
                          ? "bg-[#00b4f0] text-[#020618]"
                          : "border border-slate-200 bg-slate-50 text-slate-700 hover:border-[#00B4F0]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={activityQuery}
                    onChange={(e) => setActivityQuery(e.target.value)}
                    placeholder="Cari aktor, ID pesanan, atau aksi..."
                    className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 focus:border-[#00B4F0] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {activitySubTab === "logs" ? (
            loadingLogs && activityLogs.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                Memuat catatan aktivitas terbaru...
              </div>
            ) : activityLogs.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                Belum ada catatan aktivitas yang sesuai filter.
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <ul className="divide-y divide-slate-100">
                  {activityLogs.map((log) => (
                    <li
                      key={log.id}
                      className="flex flex-col justify-between gap-2 px-5 py-3.5 text-xs sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span
                            className={`font-bold uppercase ${
                              log.actorRole === "admin"
                                ? "text-sky-800"
                                : log.actorRole === "provider"
                                  ? "text-emerald-800"
                                  : log.actorRole === "customer"
                                    ? "text-amber-800"
                                    : "text-slate-600"
                            }`}
                          >
                            {log.actorRole}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="font-mono font-bold text-[#008AC4]">
                            {log.action}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="font-semibold text-slate-900">{log.actorName}</span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="font-mono text-slate-500">
                            {log.entityType}:{log.entityId}
                          </span>
                        </div>
                        <p className="text-slate-700">{log.summary}</p>
                      </div>
                      <time className="shrink-0 text-[11px] font-medium text-slate-400 tabular-nums">
                        {new Date(log.createdAt).toLocaleString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </time>
                    </li>
                  ))}
                </ul>

                {activityLogsHasMore && (
                  <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-center">
                    <button
                      type="button"
                      disabled={loadingMoreLogs}
                      onClick={() =>
                        void loadActivityLogs(
                          activityRoleFilter,
                          activityQuery,
                          activityLogs.length,
                          true,
                        )
                      }
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:border-[#00B4F0] disabled:opacity-60"
                    >
                      {loadingMoreLogs
                        ? "Memuat..."
                        : `Muat Lebih Banyak (${activityLogs.length} dari ${activityLogsTotal})`}
                    </button>
                  </div>
                )}
              </div>
            )
          ) : mediaFiles.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              Belum ada file media yang diunggah ke database utama. Semua unggahan baru (avatar,
              dokumen mitra, foto layanan, bukti kerja, dan ulasan) akan tersimpan terkompresi di
              sini.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-left font-bold text-slate-700">
                  <tr>
                    <th className="px-4 py-3">Nama File</th>
                    <th className="px-4 py-3">Kategori Upload</th>
                    <th className="px-4 py-3">Akses</th>
                    <th className="px-4 py-3 text-right">Asli</th>
                    <th className="px-4 py-3 text-right">Terkompresi</th>
                    <th className="px-4 py-3 text-right">Diunggah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mediaFiles.map((file) => {
                    const purposeLabels: Record<MediaFileMetadata["purpose"], string> = {
                      avatar: "Foto Profil",
                      provider_document: "Dokumen Verifikasi",
                      service_image: "Foto Layanan",
                      completion_proof: "Bukti Kerja",
                      review_photo: "Foto Ulasan",
                      gallery: "Galeri",
                    };
                    const savedPct =
                      file.originalBytes > 0
                        ? Math.max(
                            0,
                            Math.round((1 - file.storedBytes / file.originalBytes) * 100),
                          )
                        : 0;
                    return (
                      <tr key={file.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{file.originalName}</p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {file.id} · {file.mimeType}
                          </p>
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">
                          {purposeLabels[file.purpose] ?? file.purpose}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              file.accessScope === "restricted"
                                ? "text-amber-800"
                                : "text-emerald-700"
                            }`}
                          >
                            {file.accessScope === "restricted" ? (
                              <Lock className="h-3 w-3" />
                            ) : (
                              <Unlock className="h-3 w-3" />
                            )}
                            {file.accessScope === "restricted" ? "Terbatas" : "Publik"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right text-slate-600 tabular-nums">
                          {Math.max(1, Math.round(file.originalBytes / 1024))} KB
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                          {Math.max(1, Math.round(file.storedBytes / 1024))} KB ({savedPct}% hemat)
                        </td>
                        <td className="px-4 py-3 text-right text-slate-500 tabular-nums">
                          {new Date(file.createdAt).toLocaleString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Document Inspector Modal for Admin Verification */}
      <AnimatePresence>
        {inspectedProvider && (
          <motion.div
            key="admin-doc-inspector-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setInspectedProvider(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
            >
              <h3 className="text-lg font-bold text-slate-950">
                Periksa Dokumen · {inspectedProvider.displayName}
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                File: {inspectedProvider.documentName} ({inspectedProvider.documentType})
              </p>
              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <SecureDocumentPreview
                  src={inspectedProvider.documentPreview}
                  documentName={inspectedProvider.documentName}
                  documentType={inspectedProvider.documentType}
                  alt={`Dokumen ${inspectedProvider.displayName}`}
                />
              </div>
              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectedProvider;
                    setInspectedProvider(null);
                    setChatProvider(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#6cddff] bg-[#F2FBFF] px-4 py-2 text-xs font-bold text-[#020618] hover:bg-[#DCF4FF]"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-[#008AC4]" />
                  Chat Penyedia
                </button>
                <button
                  type="button"
                  onClick={() => setInspectedProvider(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
                >
                  Tutup
                </button>
                {inspectedProvider.verificationStatus !== "approved" && (
                  <button
                    type="button"
                    onClick={() => void handleVerifyProvider(inspectedProvider, "approved")}
                    className="rounded-xl bg-[#00B4F0] px-4 py-2 text-xs font-bold text-slate-950"
                  >
                    Setujui & Aktifkan
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Private Chat Modal for Admin <-> Provider */}
      <AnimatePresence>
        {chatProvider && (
          <ProviderAdminChatPanel
            providerId={chatProvider.id}
            viewerRole="admin"
            variant="modal"
            onClose={() => setChatProvider(null)}
            onMessageSent={() => void loadOverview()}
          />
        )}
      </AnimatePresence>

      {/* Edit Catalog Service & Image Modal for Admin */}
      <AnimatePresence>
        {editingAdminService && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-edit-srv-title"
            onClick={(e) => {
              if (e.target === e.currentTarget && !busyAdminServiceId) {
                setEditingAdminService(null);
              }
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 id="admin-edit-srv-title" className="text-base font-extrabold text-slate-950">
                  Ubah Paket Layanan &amp; Foto Katalog
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingAdminService(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleAdminSaveEditService} className="mt-4 space-y-3 text-xs">
                <div className="flex items-center gap-3">
                  <div className="h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                    <SafeImage
                      src={editAdminSrvImage}
                      alt={editAdminSrvName}
                      fallbackTitle={editAdminSrvName}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <label
                    htmlFor="admin-edit-srv-photo"
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-[#00B4F0] bg-[#F2FBFF] px-3.5 py-2 font-bold text-[#008AC4] hover:bg-[#E5F7FF]"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Ganti Foto Katalog</span>
                    <input
                      id="admin-edit-srv-photo"
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleUploadImageToSetter(e, setEditAdminSrvImage)}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700">Nama Layanan</label>
                  <input
                    type="text"
                    required
                    value={editAdminSrvName}
                    onChange={(e) => setEditAdminSrvName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-700">Kategori</label>
                    <select
                      value={editAdminSrvCategoryId}
                      onChange={(e) => setEditAdminSrvCategoryId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      {data.categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <label className="block font-semibold text-slate-700">Area Layanan</label>
                      <button
                        type="button"
                        onClick={() => setEditAdminSrvMapOpen((prev) => !prev)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0077AA] hover:underline"
                      >
                        <Navigation className="h-3 w-3" />
                        <span>{editAdminSrvMapOpen ? "Tutup" : "Google Maps"}</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      value={editAdminSrvLocation}
                      onChange={(e) => setEditAdminSrvLocation(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {editAdminSrvMapOpen && (
                  <GoogleMapsAddressPicker
                    initialAddress={editAdminSrvLocation}
                    initialCoords={null}
                    onSelectLocation={({ address: nextAddr }) => {
                      setEditAdminSrvLocation(nextAddr);
                    }}
                    onClose={() => setEditAdminSrvMapOpen(false)}
                  />
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-700">Tarif (Rp)</label>
                    <input
                      type="number"
                      min={25000}
                      step={1000}
                      required
                      value={editAdminSrvPrice}
                      onChange={(e) => setEditAdminSrvPrice(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700">Satuan</label>
                    <select
                      value={editAdminSrvUnit}
                      onChange={(e) => setEditAdminSrvUnit(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="jam">per jam</option>
                      <option value="unit">per unit</option>
                      <option value="paket">per paket</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700">Mitra</label>
                  <select
                    value={editAdminSrvProviderId}
                    onChange={(e) => setEditAdminSrvProviderId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">Umum (Semua Mitra Terkait)</option>
                    {data.providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.displayName} ({p.serviceArea})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700">Deskripsi</label>
                  <textarea
                    rows={3}
                    required
                    value={editAdminSrvDesc}
                    onChange={(e) => setEditAdminSrvDesc(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={busyAdminServiceId === editingAdminService.id}
                    onClick={() => setEditingAdminService(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={busyAdminServiceId === editingAdminService.id}
                    className="rounded-xl bg-[#00B4F0] px-5 py-2 font-bold text-slate-950 hover:bg-[#38C9FF] disabled:opacity-60"
                  >
                    {busyAdminServiceId === editingAdminService.id ? "Menyimpan..." : "Simpan Perubahan"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Order Google Maps Location Modal */}
      <AnimatePresence>
        {inspectedOrderMap && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
            onClick={(e) => {
              if (e.target === e.currentTarget) setInspectedOrderMap(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="w-full max-w-lg rounded-3xl bg-white p-5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <p className="font-mono text-xs font-bold text-[#008AC4]">{inspectedOrderMap.id}</p>
                  <h3 className="text-base font-extrabold text-slate-950">
                    Lokasi Kunjungan · {inspectedOrderMap.serviceName}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Pelanggan: {inspectedOrderMap.customerName} · Mitra: {inspectedOrderMap.providerName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedOrderMap(null)}
                  aria-label="Tutup lokasi pesanan"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-950"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 space-y-2 text-xs">
                <p className="font-semibold text-slate-800">{inspectedOrderMap.address}</p>
                {inspectedOrderMap.locationCoords ? (
                  <GoogleMapsLocationPreview
                    coords={inspectedOrderMap.locationCoords}
                    address={inspectedOrderMap.address}
                    label="Titik Lokasi Pesanan"
                  />
                ) : (
                  <GoogleMapsAddressGeocodePreview
                    address={inspectedOrderMap.address}
                    label="Perkiraan Lokasi Alamat"
                  />
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
