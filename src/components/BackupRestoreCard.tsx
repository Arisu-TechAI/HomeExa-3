import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  FileJson,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";
import { useId, useRef, useState, type ChangeEvent } from "react";
import { apiRequest, getApiAuthToken } from "../utils/apiClient";
import { exportSandboxBackupSnapshot, isSandboxOnlineMode } from "../utils/sandboxStore";

interface BackupSummaryPreview {
  fileName: string;
  exportedAt: string | null;
  usersCount: number;
  providersCount: number;
  servicesCount: number;
  galleryCount: number;
  ordersCount: number;
  embeddedImagesCount: number;
  payload: Record<string, unknown>;
}

interface BackupRestoreCardProps {
  onRestored?: () => Promise<void> | void;
  title?: string;
  description?: string;
  exportEndpoint?: string;
}

export function BackupRestoreCard({
  onRestored,
  title = "Backup & Restore Data",
  description = "Unduh seluruh database JSON permanen di src/data/database.json (akun, profil, katalog layanan, galeri, pesanan, dan riwayat pembayaran) beserta aset foto dalam satu file JSON terstruktur, atau pulihkan kembali kapan saja.",
  exportEndpoint = "/api/backup/export",
}: BackupRestoreCardProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupSummaryPreview | null>(null);

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    setStatusMsg(null);
    try {
      let blob: Blob;
      if (isSandboxOnlineMode()) {
        const snapshot = await exportSandboxBackupSnapshot();
        blob = new Blob([JSON.stringify(snapshot, null, 2)], {
          type: "application/json;charset=utf-8",
        });
      } else {
        const token = getApiAuthToken();
        const headers: Record<string, string> = {};
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
        const response = await fetch(exportEndpoint, {
          method: "GET",
          headers,
          credentials: "include",
        });
        if (!response.ok) {
          const body = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || "Gagal mengekspor cadangan data JSON.");
        }

        blob = await response.blob();
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `homeexa-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);

      setStatusMsg(
        "File backup JSON lengkap (database lokal + foto Base64) berhasil diunduh.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengekspor data backup JSON.");
    } finally {
      setExporting(false);
    }
  };

  const handleSelectBackupFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError(null);
    setStatusMsg(null);
    setPendingBackup(null);

    try {
      if (!file.name.toLowerCase().endsWith(".json") && file.type !== "application/json") {
        throw new Error("Pilih file cadangan berformat .json hasil export HomeExa.");
      }
      if (file.size > 58 * 1024 * 1024) {
        throw new Error("Ukuran file backup JSON melebihi batas maksimal 58 MB.");
      }

      const rawText = await file.text();
      const parsed = JSON.parse(rawText) as {
        exportedAt?: unknown;
        data?: {
          users?: unknown;
          categories?: unknown;
          providers?: unknown;
          services?: unknown;
          orders?: unknown;
          galleryItems?: unknown;
        };
        embeddedImages?: unknown;
      };

      const data = parsed?.data;
      if (
        !parsed ||
        typeof parsed !== "object" ||
        !data ||
        typeof data !== "object" ||
        !Array.isArray(data.users) ||
        !Array.isArray(data.categories) ||
        !Array.isArray(data.providers) ||
        !Array.isArray(data.services) ||
        !Array.isArray(data.orders)
      ) {
        throw new Error(
          "Struktur file JSON tidak valid. Gunakan file hasil Export Data (.json) HomeExa.",
        );
      }

      setPendingBackup({
        fileName: file.name,
        exportedAt: typeof parsed.exportedAt === "string" ? parsed.exportedAt : null,
        usersCount: data.users.length,
        providersCount: data.providers.length,
        servicesCount: data.services.length,
        galleryCount: Array.isArray(data.galleryItems) ? data.galleryItems.length : 0,
        ordersCount: data.orders.length,
        embeddedImagesCount: Array.isArray(parsed.embeddedImages)
          ? parsed.embeddedImages.length
          : 0,
        payload: parsed as Record<string, unknown>,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal membaca file JSON backup yang dipilih.",
      );
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingBackup) return;
    setImporting(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await apiRequest<{
        ok: boolean;
        message?: string;
        restoredImagesCount?: number;
      }>("/api/backup/import", {
        method: "POST",
        body: pendingBackup.payload,
      });

      setPendingBackup(null);
      setStatusMsg(
        res.message ||
          `Data backup berhasil dipulihkan (${res.restoredImagesCount ?? 0} gambar disimpan ulang ke folder uploads).`,
      );
      if (onRestored) {
        await onRestored();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memulihkan data dari file backup.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="max-w-2xl">
          <h2 className="inline-flex items-center gap-2 text-base font-extrabold text-slate-950">
            <Database className="h-4.5 w-4.5 text-[#008AC4]" />
            <span>{title}</span>
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">{description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={exporting || importing}
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#00b4f0] px-4 py-2.5 text-xs font-bold text-[#020618] transition-colors hover:bg-[#33c6f6] disabled:opacity-60 whitespace-nowrap"
          >
            {exporting ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>{exporting ? "Mengekspor..." : "Export Data (.json)"}</span>
          </button>

          <label
            htmlFor={inputId}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-800 transition-colors hover:border-[#00B4F0] hover:bg-[#F2FBFF] whitespace-nowrap ${
              importing || exporting ? "pointer-events-none opacity-60" : ""
            }`}
          >
            <Upload className="h-3.5 w-3.5 text-[#008AC4]" />
            <span>Import Data (.json)</span>
            <input
              ref={fileInputRef}
              id={inputId}
              type="file"
              accept=".json,application/json"
              disabled={importing || exporting}
              onChange={(e) => void handleSelectBackupFile(e)}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{statusMsg}</span>
        </div>
      )}

      {pendingBackup && (
        <div className="mt-4 rounded-2xl border border-[#6cddff] bg-[#F2FBFF] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-950">
                <FileJson className="h-4 w-4 text-[#008AC4]" />
                <span>Konfirmasi Pemulihan Data: {pendingBackup.fileName}</span>
              </p>
              <p className="text-[11px] text-slate-600">
                {pendingBackup.exportedAt
                  ? `Diekspor pada ${new Date(pendingBackup.exportedAt).toLocaleString("id-ID")} · `
                  : ""}
                Seluruh data saat ini di database lokal akan diperbarui sesuai isi file backup ini.
              </p>
            </div>
            <button
              type="button"
              disabled={importing}
              onClick={() => setPendingBackup(null)}
              aria-label="Batalkan pemulihan backup"
              className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-5">
            <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2">
              <p className="text-slate-500">Akun</p>
              <p className="font-extrabold text-slate-950 tabular-nums">
                {pendingBackup.usersCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2">
              <p className="text-slate-500">Layanan</p>
              <p className="font-extrabold text-slate-950 tabular-nums">
                {pendingBackup.servicesCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2">
              <p className="text-slate-500">Galeri</p>
              <p className="font-extrabold text-slate-950 tabular-nums">
                {pendingBackup.galleryCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2">
              <p className="text-slate-500">Pesanan</p>
              <p className="font-extrabold text-slate-950 tabular-nums">
                {pendingBackup.ordersCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2">
              <p className="text-slate-500">Foto Base64</p>
              <p className="font-extrabold text-slate-950 tabular-nums">
                {pendingBackup.embeddedImagesCount}
              </p>
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={importing}
              onClick={() => void handleConfirmImport()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#00b4f0] px-4 py-2 text-xs font-bold text-[#020618] hover:bg-[#33c6f6] disabled:opacity-60"
            >
              {importing ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>{importing ? "Memulihkan Data..." : "Pulihkan Data Sekarang"}</span>
            </button>
            <button
              type="button"
              disabled={importing}
              onClick={() => setPendingBackup(null)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
            >
              Batal
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
