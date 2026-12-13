import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Navigation,
  Pencil,
  Phone,
  RefreshCw,
  ShieldCheck,
  Star,
  Trash2,
  User,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import type { BookingOrder, ProviderProfile, PublicUser } from "../types/marketplace";
import { apiRequest } from "../utils/apiClient";
import { prepareCompressedImageUpload } from "../utils/fileUpload";
import {
  canChangeEmail,
  formatCoordinatesLabel,
  formatIDR,
  formatRemainingCooldown,
  validateProfileUpdateInput,
  type LocationCoords,
} from "../utils/marketplaceRules";
import { BackupRestoreCard } from "./BackupRestoreCard";
import { GoogleMapsAddressPicker } from "./GoogleMapsAddressPicker";
import { SafeImage } from "./SafeImage";

interface AccountProfileViewProps {
  user: PublicUser;
  provider: ProviderProfile | null;
  customerOrders: BookingOrder[];
  onBackToHome: () => void;
  onOpenRoleWorkspace: () => void;
  onProfileUpdated: (payload: { user: PublicUser; provider?: ProviderProfile }) => void;
  onDataRestored?: () => Promise<void> | void;
  onLogout: () => void;
}

function getRoleLabel(role: PublicUser["role"]) {
  if (role === "admin") return "Administrator HomeExa";
  if (role === "provider") return "Penyedia Jasa HomeExa";
  return "Customer HomeExa";
}

function getAccountStatusText(user: PublicUser, provider: ProviderProfile | null) {
  if (user.role === "admin") return "Aktif · Akses Penuh Dashboard Admin";
  if (user.role === "provider" && provider) {
    if (provider.verificationStatus === "approved") return "Terverifikasi Aktif";
    if (provider.verificationStatus === "rejected") return "Ditolak / Perlu Revisi";
    return "Menunggu Verifikasi Admin";
  }
  return user.customerStatus === "suspended" ? "Ditangguhkan" : "Aktif";
}

export function AccountProfileView({
  user,
  provider,
  customerOrders,
  onBackToHome,
  onOpenRoleWorkspace,
  onProfileUpdated,
  onDataRestored,
  onLogout,
}: AccountProfileViewProps) {
  const effectiveAvatar = user.avatarUrl || provider?.avatarUrl || "";

  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username ?? "");
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone);
  const [address, setAddress] = useState(user.address);
  const [locationCoords, setLocationCoords] = useState<LocationCoords | null>(null);
  const [isMapPickerOpen, setIsMapPickerOpen] = useState(false);
  const [avatarDraft, setAvatarDraft] = useState(effectiveAvatar);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Password change state
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassFields, setShowPassFields] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  useEffect(() => {
    setName(user.name);
    setUsername(user.username ?? "");
    setEmail(user.email);
    setPhone(user.phone);
    setAddress(user.address);
    setLocationCoords(null);
    setIsMapPickerOpen(false);
    setAvatarDraft(user.avatarUrl || provider?.avatarUrl || "");
  }, [user, provider]);

  const emailCooldown = canChangeEmail(user.emailUpdatedAt);

  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const joinedDate = new Date(user.createdAt).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const workspaceLabel =
    user.role === "admin"
      ? "Buka Dashboard Admin"
      : user.role === "provider"
        ? "Buka Dashboard Mitra"
        : `Lihat Pesanan Saya (${customerOrders.length})`;

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await prepareCompressedImageUpload(file);
      setAvatarDraft(compressed.dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses foto profil.");
    }
  };

  const handleCancelEdit = () => {
    setName(user.name);
    setUsername(user.username ?? "");
    setEmail(user.email);
    setPhone(user.phone);
    setAddress(user.address);
    setLocationCoords(null);
    setIsMapPickerOpen(false);
    setAvatarDraft(effectiveAvatar);
    setError(null);
    setIsEditing(false);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (trimmedEmail !== user.email.toLowerCase() && !emailCooldown.allowed) {
      setError(
        `Email hanya dapat diubah setiap 1x24 jam. Anda dapat mengubah email kembali dalam ${formatRemainingCooldown(emailCooldown.remainingMs)}.`,
      );
      return;
    }

    const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
    if (cleanUsername.length > 0 && cleanUsername.length < 3) {
      setError("Username login minimal 3 karakter (huruf, angka, titik, atau garis bawah).");
      return;
    }

    const validationErrors = validateProfileUpdateInput({
      name,
      email: trimmedEmail,
      phone,
      address,
      role: user.role,
    });
    if (validationErrors.length > 0) {
      setError(validationErrors[0]);
      return;
    }

    setSaving(true);
    try {
      const res = await apiRequest<{ user: PublicUser; provider?: ProviderProfile }>(
        "/api/account/profile",
        {
          method: "PUT",
          body: {
            name: name.trim(),
            username: username.trim().toLowerCase() || undefined,
            email: trimmedEmail,
            phone: phone.trim(),
            address: address.trim(),
            avatarUrl: avatarDraft,
          },
        },
      );
      onProfileUpdated(res);
      setIsEditing(false);
      setIsMapPickerOpen(false);
      setSuccessMsg(
        trimmedEmail !== user.email.toLowerCase()
          ? "Informasi akun dan email berhasil diperbarui. Perubahan email berikutnya dapat dilakukan dalam 1x24 jam."
          : "Informasi akun berhasil diperbarui.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan perubahan akun.");
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (user.hasPassword && !currentPassword) {
      setPasswordError("Masukkan password saat ini untuk verifikasi.");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("Password baru minimal 6 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Konfirmasi password baru tidak cocok.");
      return;
    }

    setSavingPassword(true);
    try {
      const res = await apiRequest<{ ok: boolean; user: PublicUser; message?: string }>(
        "/api/account/password",
        {
          method: "PUT",
          body: {
            currentPassword: user.hasPassword ? currentPassword : "",
            newPassword,
            confirmPassword,
          },
        },
      );
      if (res.user) {
        onProfileUpdated({ user: res.user });
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setIsChangingPassword(false);
      setPasswordSuccess(
        res.message ||
          "Password berhasil diperbarui dan tersimpan permanen di src/data/database.json.",
      );
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Gagal memperbarui password.");
    } finally {
      setSavingPassword(false);
    }
  };

  const shownAvatar = isEditing ? avatarDraft : effectiveAvatar;

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:border-[#01c3ff] hover:text-slate-950"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Beranda
        </button>

        <button
          type="button"
          onClick={onOpenRoleWorkspace}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 transition-colors hover:border-[#01c3ff] hover:bg-[#F2FBFF]"
        >
          {workspaceLabel}
        </button>
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
        {/* Profile Banner */}
        <div className="bg-gradient-to-r from-[#6cddff]/35 via-[#DAF6F6]/60 to-[#fcfdff] px-6 py-8 sm:px-8">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <div className="relative h-20 w-20 shrink-0">
                <div className="h-20 w-20 overflow-hidden rounded-full border-2 border-white bg-[#6cddff] shadow-sm">
                  {shownAvatar ? (
                    <SafeImage
                      src={shownAvatar}
                      alt={`Foto profil ${user.name}`}
                      fallbackTitle={user.name}
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#01c3ff] text-xl font-extrabold text-[#2e282b]">
                      {initials || <User className="h-8 w-8" />}
                    </div>
                  )}
                </div>
                {isEditing && (
                  <label
                    htmlFor="profile-photo-input"
                    title="Ubah foto profil"
                    className="absolute -right-1 -bottom-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#00b4f0] text-[#020618] shadow-sm transition-colors hover:bg-[#33c6f6]"
                  >
                    <Camera className="h-4 w-4" />
                    <input
                      id="profile-photo-input"
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={(e) => void handlePhotoUpload(e)}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>
              <div>
                <p className="text-xs font-bold tracking-wide text-[#008AC4]">
                  {getRoleLabel(user.role)}
                </p>
                <h1 className="mt-0.5 text-2xl font-extrabold text-slate-950">{user.name}</h1>
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <BadgeCheck className="h-4 w-4 text-[#008AC4]" />
                  {getAccountStatusText(user, provider)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-[#01c3ff] px-5 py-2.5 text-xs font-bold text-[#2e282b] transition-colors hover:bg-[#33d0ff] sm:self-center"
            >
              <LogOut className="h-4 w-4" />
              <span>Keluar</span>
            </button>
          </div>
        </div>

        {/* Core Account Details */}
        <div className="grid grid-cols-1 gap-6 p-6 sm:grid-cols-2 sm:p-8">
          <div className="space-y-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-950">Informasi Akun Pengguna</h2>
              {!isEditing && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setSuccessMsg(null);
                    setIsEditing(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 transition-colors hover:border-[#00B4F0] hover:text-slate-950"
                >
                  <Pencil className="h-3.5 w-3.5 text-[#008AC4]" />
                  Ubah Data
                </button>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{successMsg}</span>
              </div>
            )}

            {isEditing ? (
              <form onSubmit={handleSaveProfile} className="space-y-3.5 text-xs">
                <div>
                  <span className="block font-semibold text-slate-600">Foto Profil</span>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="profile-photo-btn-input"
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-bold text-slate-800 transition-colors hover:border-[#00B4F0]"
                    >
                      <Camera className="h-3.5 w-3.5 text-[#008AC4]" />
                      Pilih Foto Baru
                      <input
                        id="profile-photo-btn-input"
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={(e) => void handlePhotoUpload(e)}
                        className="sr-only"
                      />
                    </label>
                    {avatarDraft && (
                      <button
                        type="button"
                        onClick={() => setAvatarDraft("")}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 font-semibold text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus Foto
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="edit-profile-name" className="block font-semibold text-slate-600">
                    Nama Akun
                  </label>
                  <input
                    id="edit-profile-name"
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-profile-username"
                    className="block font-semibold text-slate-600"
                  >
                    Username Login <span className="font-normal text-slate-400">(opsional)</span>
                  </label>
                  <input
                    id="edit-profile-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ""))}
                    placeholder="misal: lilia.homeexa"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="edit-profile-email" className="block font-semibold text-slate-600">
                    Email Terdaftar
                  </label>
                  <input
                    id="edit-profile-email"
                    type="email"
                    required
                    disabled={!emailCooldown.allowed}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                  />
                  {!emailCooldown.allowed ? (
                    <p className="mt-1.5 flex items-start gap-1.5 text-[11px] font-medium text-amber-800">
                      <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>
                        Perubahan email dibatasi 1x24 jam. Dapat diubah lagi dalam{" "}
                        {formatRemainingCooldown(emailCooldown.remainingMs)}.
                      </span>
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Batas penggantian email: maksimal 1 kali setiap 24 jam.
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="edit-profile-phone" className="block font-semibold text-slate-600">
                    Nomor Telepon
                  </label>
                  <input
                    id="edit-profile-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-[#00B4F0] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="edit-profile-address"
                      className="inline-flex items-center gap-1 font-semibold text-slate-600"
                    >
                      <MapPin className="h-3.5 w-3.5 text-[#008AC4]" />
                      <span>Alamat Utama</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsMapPickerOpen((prev) => !prev)}
                      aria-expanded={isMapPickerOpen}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                        isMapPickerOpen
                          ? "bg-[#00b4f0] text-[#020618]"
                          : "border border-[#6cddff] bg-[#ECF9FF] text-[#0077AA] hover:bg-[#D8F3FF]"
                      }`}
                    >
                      <Navigation className="h-3 w-3" />
                      <span>{isMapPickerOpen ? "Tutup Google Maps" : "Ambil Lokasi Google Maps"}</span>
                    </button>
                  </div>
                  <textarea
                    id="edit-profile-address"
                    rows={2}
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Jalan, nomor rumah/apartemen, kecamatan, dan kota"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none"
                  />
                  {locationCoords && (
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-600">
                      <span className="inline-flex items-center gap-1 font-medium text-[#008AC4]">
                        <MapPin className="h-3 w-3" />
                        Pin Google Maps: {formatCoordinatesLabel(locationCoords)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setLocationCoords(null)}
                        className="font-semibold text-slate-500 hover:text-slate-900"
                      >
                        Hapus Pin
                      </button>
                    </div>
                  )}

                  <AnimatePresence initial={false}>
                    {isMapPickerOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.24, ease: "easeOut" }}
                        className="mt-2.5 overflow-hidden"
                      >
                        <GoogleMapsAddressPicker
                          initialAddress={address}
                          initialCoords={locationCoords}
                          onSelectLocation={({ address: nextAddress, coords }) => {
                            setAddress(nextAddress);
                            setLocationCoords(coords);
                          }}
                          onClose={() => setIsMapPickerOpen(false)}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={saving}
                    aria-busy={saving}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#00b4f0] px-4 py-2.5 text-xs font-bold text-[#020618] transition-colors hover:bg-[#33c6f6] disabled:opacity-60"
                  >
                    {saving && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
                    <span>{saving ? "Menyimpan..." : "Simpan Perubahan"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleCancelEdit}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    Batal
                  </button>
                </div>
              </form>
            ) : (
              <dl className="space-y-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <User className="mt-0.5 h-4 w-4 shrink-0 text-[#008AC4]" />
                  <div>
                    <dt className="font-semibold text-slate-500">Nama Lengkap</dt>
                    <dd className="mt-0.5 font-bold text-slate-900">
                      {user.name}
                      {user.username && (
                        <span className="ml-2 font-mono text-[11px] font-semibold text-[#008AC4]">
                          @{user.username}
                        </span>
                      )}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#008AC4]" />
                  <div>
                    <dt className="font-semibold text-slate-500">Email Terdaftar</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">{user.email}</dd>
                    {!emailCooldown.allowed && (
                      <p className="mt-0.5 text-[11px] font-medium text-amber-700">
                        Email dapat diubah kembali dalam{" "}
                        {formatRemainingCooldown(emailCooldown.remainingMs)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#008AC4]" />
                  <div>
                    <dt className="font-semibold text-slate-500">Nomor Telepon</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                      {user.phone || "Belum dilengkapi"}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#008AC4]" />
                  <div>
                    <dt className="font-semibold text-slate-500">Alamat Utama</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">
                      {user.address || "Belum dilengkapi"}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#008AC4]" />
                  <div>
                    <dt className="font-semibold text-slate-500">Terdaftar Sejak</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">{joinedDate}</dd>
                  </div>
                </div>
              </dl>
            )}
          </div>

          {/* Role-Specific Summary */}
          <div className="space-y-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
            {user.role === "provider" && provider ? (
              <>
                <h2 className="inline-flex items-center gap-2 text-sm font-extrabold text-slate-950">
                  <Briefcase className="h-4 w-4 text-[#008AC4]" />
                  Profil Mitra Penyedia Jasa
                </h2>
                <dl className="space-y-3 text-xs">
                  <div>
                    <dt className="font-semibold text-slate-500">Spesialisasi</dt>
                    <dd className="mt-0.5 font-bold text-slate-900">{provider.specialty}</dd>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <dt className="font-semibold text-slate-500">Tarif Layanan</dt>
                      <dd className="mt-0.5 font-bold text-slate-900 tabular-nums">
                        {formatIDR(provider.hourlyRate)}/jam
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-500">Rating & Ulasan</dt>
                      <dd className="mt-0.5 inline-flex items-center gap-1 font-bold text-slate-900 tabular-nums">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {provider.rating.toFixed(1)} ({provider.reviewCount})
                      </dd>
                    </div>
                  </div>
                  <div>
                    <dt className="font-semibold text-slate-500">Area Layanan</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">{provider.serviceArea}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-slate-500">Dokumen Verifikasi</dt>
                    <dd className="mt-0.5 font-mono text-slate-800">{provider.documentName}</dd>
                  </div>
                </dl>
              </>
            ) : user.role === "admin" ? (
              <>
                <h2 className="inline-flex items-center gap-2 text-sm font-extrabold text-slate-950">
                  <ShieldCheck className="h-4 w-4 text-[#008AC4]" />
                  Ringkasan Akses Administrator
                </h2>
                <p className="text-xs leading-relaxed text-slate-600">
                  Akun Administrator memiliki wewenang penuh untuk memverifikasi dokumen mitra
                  penyedia jasa, mengelola akun pelanggan, memperbarui kategori layanan, memantau
                  pesanan, dan melihat laporan pendapatan marketplace HomeExa.
                </p>
              </>
            ) : (
              <>
                <h2 className="inline-flex items-center gap-2 text-sm font-extrabold text-slate-950">
                  <ShieldCheck className="h-4 w-4 text-[#008AC4]" />
                  Aktivitas Akun Pelanggan
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                    <p className="text-[11px] font-semibold text-slate-500">Total Pesanan</p>
                    <p className="mt-1 text-xl font-extrabold text-slate-950 tabular-nums">
                      {customerOrders.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                    <p className="text-[11px] font-semibold text-slate-500">Layanan Selesai</p>
                    <p className="mt-1 text-xl font-extrabold text-slate-950 tabular-nums">
                      {customerOrders.filter((o) => o.status === "completed").length}
                    </p>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  Kelola jadwal kunjungan, pantau konfirmasi penyedia jasa, dan berikan ulasan
                  layanan melalui halaman Pesanan Saya.
                </p>
              </>
            )}

            <button
              type="button"
              onClick={onOpenRoleWorkspace}
              className="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-[#00b4f0] px-4 py-2.5 text-xs font-bold text-[#020618] transition-colors hover:bg-[#33c6f6]"
            >
              {workspaceLabel}
            </button>

            {/* Security & Password Section */}
            <div className="mt-5 border-t border-slate-200 pt-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-950">
                  <KeyRound className="h-3.5 w-3.5 text-[#008AC4]" />
                  Keamanan &amp; Password Akun
                </h3>
                {!isChangingPassword && (
                  <button
                    type="button"
                    onClick={() => {
                      setPasswordError(null);
                      setPasswordSuccess(null);
                      setIsChangingPassword(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-800 hover:border-[#00B4F0]"
                  >
                    <Lock className="h-3 w-3 text-[#008AC4]" />
                    <span>{user.hasPassword ? "Ubah Password" : "Buat Password"}</span>
                  </button>
                )}
              </div>

              {passwordError && (
                <div
                  role="alert"
                  className="mt-2.5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-[11px] text-red-800"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                  <span>{passwordError}</span>
                </div>
              )}

              {passwordSuccess && (
                <div
                  role="status"
                  className="mt-2.5 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] text-emerald-900"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{passwordSuccess}</span>
                </div>
              )}

              {isChangingPassword ? (
                <form onSubmit={handleChangePassword} className="mt-3 space-y-2.5 text-xs">
                  {user.hasPassword ? (
                    <div>
                      <label
                        htmlFor="account-current-password"
                        className="block font-semibold text-slate-600"
                      >
                        Password Saat Ini
                      </label>
                      <input
                        id="account-current-password"
                        type={showPassFields ? "text" : "password"}
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-[#00B4F0] focus:outline-none"
                      />
                    </div>
                  ) : (
                    <p className="rounded-xl border border-[#6cddff]/60 bg-[#F2FBFF] p-2.5 text-[11px] text-slate-700">
                      Akun pratinjau ini belum memiliki password. Buat password baru agar dapat
                      login manual menggunakan email/username.
                    </p>
                  )}

                  <div>
                    <label
                      htmlFor="account-new-password"
                      className="block font-semibold text-slate-600"
                    >
                      Password Baru (min. 6 karakter)
                    </label>
                    <input
                      id="account-new-password"
                      type={showPassFields ? "text" : "password"}
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-[#00B4F0] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="account-confirm-password"
                      className="block font-semibold text-slate-600"
                    >
                      Konfirmasi Password Baru
                    </label>
                    <input
                      id="account-confirm-password"
                      type={showPassFields ? "text" : "password"}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-[#00B4F0] focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowPassFields((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                  >
                    {showPassFields ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{showPassFields ? "Sembunyikan karakter" : "Tampilkan karakter"}</span>
                  </button>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#00b4f0] px-3 py-2 text-xs font-bold text-[#020618] hover:bg-[#33c6f6] disabled:opacity-60"
                    >
                      {savingPassword && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
                      <span>{savingPassword ? "Menyimpan..." : "Simpan Password"}</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingPassword}
                      onClick={() => {
                        setIsChangingPassword(false);
                        setPasswordError(null);
                        setCurrentPassword("");
                        setNewPassword("");
                        setConfirmPassword("");
                      }}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      Batal
                    </button>
                  </div>
                </form>
              ) : (
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                  {user.hasPassword
                    ? "Password tersimpan permanen di src/data/database.json. Anda dapat mengubahnya kapan saja."
                    : "Belum ada password khusus. Klik Buat Password untuk mengatur sandi login manual."}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Backup & Restore Data Section */}
      <div className="mt-6">
        <BackupRestoreCard onRestored={onDataRestored} />
      </div>
    </section>
  );
}
