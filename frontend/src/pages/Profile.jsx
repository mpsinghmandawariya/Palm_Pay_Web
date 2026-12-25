import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  User,
  Fingerprint,
  CreditCard,
  ShieldCheck,
  LogOut,
  Trash2,
  RefreshCw,
  Store,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Lock,
  QrCode,
  Camera,
  Edit2,
  Check,
  Copy,
  Sun,
  Moon,
} from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";
import ReceiveQRModal from "../components/ReceiveQRModal";
import { SkeletonCard } from "../components/SkeletonLoader";
import FormErrorBanner from "../components/FormErrorBanner";
import FieldError from "../components/FieldError";
import { useToast } from "../context/ToastContext";
import { useTheme } from "../context/ThemeContext";
import { extractFormErrors } from "../utils/extractFormErrors";
import API from "../services/api";

export default function Profile() {
  const navigate = useNavigate();
  const toast = useToast();
  const { theme, setTheme } = useTheme();
  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editError, setEditError] = useState("");
  const [editFieldErrors, setEditFieldErrors] = useState({});

  const loadProfile = async () => {
    try {
      setLoading(true);
      const response = await API.get("/profile");
      setProfile(response.data.user);
      setEditName(response.data.user.name);
      setEditPhone(response.data.user.phone);
      localStorage.setItem("palmPayUser", JSON.stringify(response.data.user));
    } catch (err) {
      console.error(err);
      toast.error("Unable to load profile data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      toast.error("Image file size should be less than 2MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target.result;
      try {
        const res = await API.put("/profile", { avatar: base64 });
        if (res.data?.success) {
          setProfile(res.data.user);
          localStorage.setItem("palmPayUser", JSON.stringify(res.data.user));
          toast.success("Profile photo updated successfully!");
        }
      } catch (err) {
        toast.error(err.response?.data?.message || "Failed to update profile photo");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfileEdit = async (e) => {
    e.preventDefault();
    setEditError("");
    setEditFieldErrors({});
    const localErrors = {};
    if (!editName.trim() || editName.trim().length < 2) {
      localErrors.name = "Full name must be at least 2 characters.";
    }
    const cleanPhone = editPhone.replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      localErrors.phone = "Enter a valid 10-digit mobile number.";
    }
    if (Object.keys(localErrors).length > 0) {
      const firstMsg = Object.values(localErrors)[0];
      setEditFieldErrors(localErrors);
      setEditError(firstMsg);
      toast.error(firstMsg);
      return;
    }

    setSavingEdit(true);
    try {
      const res = await API.put("/profile", {
        name: editName.trim(),
        phone: cleanPhone,
      });
      if (res.data?.success) {
        setProfile(res.data.user);
        localStorage.setItem("palmPayUser", JSON.stringify(res.data.user));
        toast.success("Profile information updated!");
        setShowEditModal(false);
        setEditError("");
        setEditFieldErrors({});
      }
    } catch (err) {
      const parsed = extractFormErrors(err, "Failed to update profile");
      setEditError(parsed.message);
      setEditFieldErrors(parsed.fieldErrors);
      toast.error(parsed.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeletePalmData = async () => {
    setDeleting(true);
    try {
      await API.delete("/palm");
      toast.success("Biometric palm profile permanently deleted");
      setShowDeleteModal(false);
      loadProfile();
    } catch (err) {
      toast.error("Failed to delete palm data");
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("palmPayToken");
    localStorage.removeItem("palmPayUser");
    toast.info("Logged out successfully");
    navigate("/");
  };

  const formatCurrency = (val) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(val || 0);
  };

  if (loading) {
    return (
      <MobileFrame showBottomNav={true}>
        <Header
          title="Profile & Settings"
          subtitle="Identity & privacy controls"
          showBack={true}
          backTo="/dashboard"
        />
        <div style={{ marginTop: "40px" }}>
          <SkeletonCard height="160px" />
        </div>
      </MobileFrame>
    );
  }

  return (
    <MobileFrame showBottomNav={true}>
      <Header
        title="Profile & Settings"
        subtitle="Identity & privacy controls"
        showBack={true}
        backTo="/dashboard"
      />

      <div className="web-two-col">
        <div>
        {/* USER AVATAR & HEADER */}
        <div className="enterprise-card-box" style={{ textAlign: "center", marginBottom: "16px" }}>
          <div style={{ position: "relative", width: "88px", height: "88px", margin: "0 auto 12px" }}>
            {profile?.avatar ? (
              <img
                src={profile.avatar}
                alt={profile.name}
                style={{
                  width: "88px",
                  height: "88px",
                  borderRadius: "50%",
                  objectFit: "cover",
                  border: "3px solid var(--border-medium)",
                  boxShadow: "0 4px 14px rgba(0, 0, 0, 0.1)",
                }}
              />
            ) : (
              <div
                className="user-avatar-large"
                style={{ width: "88px", height: "88px", fontSize: "34px", margin: 0 }}
              >
                {profile?.name?.charAt(0)?.toUpperCase() || "U"}
              </div>
            )}

            <button
              type="button"
              className="btn-icon"
              onClick={() => fileInputRef.current?.click()}
              title="Change Profile Photo"
              style={{
                position: "absolute",
                bottom: "0",
                right: "-2px",
                width: "34px",
                height: "34px",
                borderRadius: "50%",
                background: "var(--color-primary-gradient)",
                color: "#ffffff",
                boxShadow: "0 2px 8px rgba(0, 0, 0, 0.2)",
                padding: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "2px solid var(--bg-surface)",
              }}
            >
              <Camera size={14} />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={handleAvatarChange}
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
            <h2 style={{ fontSize: "20px", fontWeight: "800", margin: 0 }}>{profile?.name || "User"}</h2>
            <button
              className="btn-icon"
              onClick={() => setShowEditModal(true)}
              title="Edit name and mobile"
              style={{ width: "28px", height: "28px", padding: 0 }}
            >
              <Edit2 size={14} className="text-muted" />
            </button>
          </div>

          <span style={{ color: "var(--text-muted)", fontSize: "13px", display: "block", marginTop: "4px" }}>
            {profile?.email} • {profile?.phone}
          </span>

          {profile?.phone && (
            <button
              type="button"
              onClick={() => {
                const vpa = `palmpay.${profile.phone}@wallet`;
                navigator.clipboard?.writeText(vpa).catch(() => {});
                toast.success(`Copied Palm ID: ${vpa}`);
              }}
              style={{
                marginTop: "10px",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "5px 12px",
                borderRadius: "999px",
                border: "1px solid var(--border-medium)",
                background: "var(--bg-subtle)",
                color: "var(--color-primary)",
                fontSize: "12px",
                fontWeight: "700",
                fontFamily: "'JetBrains Mono', monospace",
                cursor: "pointer",
              }}
            >
              <span>palmpay.{profile.phone}@wallet</span>
              <Copy size={12} />
            </button>
          )}
        </div>

        {/* MY QR CODE RECEIVE MONEY BANNER */}
        <div
          className="enterprise-card-box"
          onClick={() => setShowQRModal(true)}
          style={{
            cursor: "pointer",
            marginBottom: "16px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            background: "var(--color-primary-gradient)",
            color: "white",
            border: "none",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div className="icon-badge-round" style={{ background: "rgba(255,255,255,0.2)", color: "white" }}>
              <QrCode size={20} />
            </div>
            <div>
              <strong style={{ fontSize: "14px", display: "block", color: "#ffffff" }}>My Payment QR Code</strong>
              <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.85)" }}>
                Show QR to receive money into your wallet
              </span>
            </div>
          </div>
          <ChevronRight size={18} color="white" />
        </div>

        {/* STATUS CARDS */}
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {/* PALM ID STATUS */}
          <div className="tx-compact-item" style={{ cursor: "default" }}>
            <div className="tx-compact-left">
              <div className="icon-badge-round" style={{ background: "var(--color-primary-gradient)", color: "#ffffff" }}>
                <Fingerprint size={20} />
              </div>
              <div className="tx-compact-info">
                <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>Biometric Identity</span>
                <h5 style={{ fontSize: "14px", fontWeight: "700" }}>
                  Palm ID: {profile?.palmRegistered ? "● Registered" : "○ Not Enrolled"}
                </h5>
              </div>
            </div>

            {profile?.palmRegistered ? (
              <span className="badge-pill badge-success">
                <CheckCircle2 size={12} style={{ marginRight: "3px" }} /> Enrolled (1280-d)
              </span>
            ) : (
              <span className="badge-pill badge-neutral">Inactive</span>
            )}
          </div>

          {/* WALLET BALANCE */}
          <div className="tx-compact-item" style={{ cursor: "default" }}>
            <div className="tx-compact-left">
              <div className="icon-badge-round" style={{ background: "var(--color-success-bg)", color: "var(--color-success)" }}>
                <CreditCard size={20} />
              </div>
              <div className="tx-compact-info">
                <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>Available Balance</span>
                <h5 style={{ fontSize: "15px", fontWeight: "800" }}>
                  Wallet: {formatCurrency(profile?.walletBalance || 0)}
                </h5>
              </div>
            </div>
          </div>

          {/* SECURITY STATUS */}
          <div className="tx-compact-item" style={{ cursor: "default" }}>
            <div className="tx-compact-left">
              <div className="icon-badge-round" style={{ background: "var(--color-info-bg)", color: "var(--color-info)" }}>
                <ShieldCheck size={20} />
              </div>
              <div className="tx-compact-info">
                <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>Payment Authentication</span>
                <h5 style={{ fontSize: "14px", fontWeight: "700" }}>Palm Biometrics + PIN Fallback ✓</h5>
              </div>
            </div>
          </div>
        </div>
        </div>

        <div className="enterprise-card-box">

        {/* PRIVACY & BIOMETRIC CONTROLS */}
        <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--text-muted)", textTransform: "uppercase", display: "block", marginBottom: "10px", letterSpacing: "0.05em" }}>
          Biometric Privacy Controls
        </span>

        <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "20px" }}>
          <button
            className="btn-outline"
            onClick={() => navigate("/palm-register")}
            style={{ width: "100%", justifyContent: "flex-start", padding: "12px 14px", gap: "10px", textAlign: "left" }}
          >
            <RefreshCw size={16} />
            <span style={{ flex: 1 }}>Re-register Palm Biometrics</span>
            <ChevronRight size={16} className="text-muted" />
          </button>

          {profile?.palmRegistered && (
            <button
              className="btn-outline"
              onClick={() => setShowDeleteModal(true)}
              style={{
                width: "100%",
                justifyContent: "flex-start",
                padding: "12px 14px",
                gap: "10px",
                color: "var(--color-danger)",
                borderColor: "rgba(239, 68, 68, 0.3)",
                textAlign: "left",
              }}
            >
              <Trash2 size={16} />
              <span style={{ flex: 1 }}>Delete Palm Data & Templates</span>
              <ChevronRight size={16} />
            </button>
          )}
        </div>

        {/* LEGAL & COMPLIANCE SECTION */}
        <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--text-muted)", textTransform: "uppercase", display: "block", marginBottom: "10px", letterSpacing: "0.05em" }}>
          Legal & Compliance
        </span>

        <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "20px" }}>
          <button
            className="btn-outline"
            onClick={() => navigate("/privacy")}
            style={{ width: "100%", justifyContent: "flex-start", padding: "12px 14px", gap: "10px", textAlign: "left" }}
          >
            <Lock size={16} color="var(--color-info)" />
            <span style={{ flex: 1 }}>Biometric Privacy Policy (GDPR / BIPA)</span>
            <ChevronRight size={16} className="text-muted" />
          </button>

          <button
            className="btn-outline"
            onClick={() => navigate("/terms")}
            style={{ width: "100%", justifyContent: "flex-start", padding: "12px 14px", gap: "10px", textAlign: "left" }}
          >
            <FileText size={16} color="var(--color-primary)" />
            <span style={{ flex: 1 }}>Terms of Service & Demo Scope</span>
            <ChevronRight size={16} className="text-muted" />
          </button>
        </div>

        {/* WEB THEME APPEARANCE */}
        <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--text-muted)", textTransform: "uppercase", display: "block", marginBottom: "10px", letterSpacing: "0.05em" }}>
          Web Appearance Theme
        </span>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "20px" }}>
          <button
            type="button"
            className="btn-outline"
            onClick={() => {
              setTheme("light");
              toast.success("Switched to Botanical Multi-Color Studio theme");
            }}
            style={{
              padding: "10px 12px",
              gap: "8px",
              borderColor: theme === "light" ? "var(--color-primary)" : "var(--border-medium)",
              background: theme === "light" ? "var(--accent-teal)" : "var(--bg-surface)",
              color: theme === "light" ? "var(--color-primary)" : "var(--text-primary)",
              fontWeight: "700",
            }}
          >
            <Sun size={15} /> Multi-Color Studio
          </button>
          <button
            type="button"
            className="btn-outline"
            onClick={() => {
              setTheme("dark");
              toast.success("Switched to Deep Spruce Night theme");
            }}
            style={{
              padding: "10px 12px",
              gap: "8px",
              borderColor: theme === "dark" ? "var(--color-primary)" : "var(--border-medium)",
              background: theme === "dark" ? "var(--accent-teal)" : "var(--bg-surface)",
              color: theme === "dark" ? "var(--color-primary)" : "var(--text-primary)",
              fontWeight: "700",
            }}
          >
            <Moon size={15} /> Deep Spruce Night
          </button>
        </div>

        {/* SECURITY & MERCHANT TOOLS */}
        <button
          className="btn-outline"
          onClick={() => navigate("/security")}
          style={{ width: "100%", justifyContent: "flex-start", padding: "12px 14px", gap: "10px", marginBottom: "10px", textAlign: "left" }}
        >
          <ShieldCheck size={16} color="var(--color-primary)" />
          <span style={{ flex: 1 }}>Security Center (Change PIN & Password)</span>
          <ChevronRight size={16} className="text-muted" />
        </button>

        {/* PHASE 2 MERCHANT POS LINK */}
        <button
          className="btn-outline"
          onClick={() => navigate("/pos")}
          style={{ width: "100%", justifyContent: "flex-start", padding: "12px 14px", gap: "10px", marginBottom: "10px", textAlign: "left" }}
        >
          <Store size={16} color="var(--color-primary)" />
          <span style={{ flex: 1 }}>Open Merchant POS Terminal (1:N Demo)</span>
          <ChevronRight size={16} className="text-muted" />
        </button>

        {/* LOGOUT BUTTON */}
        <button
          className="btn-outline"
          onClick={handleLogout}
          style={{ width: "100%", marginTop: "10px", color: "var(--color-danger)", borderColor: "rgba(220,38,38,0.25)" }}
        >
          <LogOut size={16} style={{ marginRight: "6px" }} /> Log Out
        </button>
        </div>
      </div>

      {/* RECEIVE MONEY QR CODE MODAL */}
      <ReceiveQRModal
        isOpen={showQRModal}
        onClose={() => setShowQRModal(false)}
        user={profile}
      />

      {/* EDIT PROFILE MODAL */}
      {showEditModal && (
        <div className="modal-backdrop" onClick={() => setShowEditModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h3 style={{ fontSize: "18px", fontWeight: "800", marginBottom: "14px" }}>Edit Profile</h3>
            <form onSubmit={handleSaveProfileEdit} noValidate>
              <FormErrorBanner message={editError} fieldErrors={editFieldErrors} title="Could not update profile" />
              <div style={{ marginBottom: "12px", textAlign: "left" }}>
                <label className="input-label">Full Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    setEditFieldErrors((prev) => ({ ...prev, name: "" }));
                    if (editError) setEditError("");
                  }}
                  className={`form-input ${editFieldErrors.name ? "has-error" : ""}`}
                  aria-invalid={Boolean(editFieldErrors.name)}
                  required
                />
                <FieldError message={editFieldErrors.name} />
              </div>

              <div style={{ marginBottom: "16px", textAlign: "left" }}>
                <label className="input-label">Mobile Number</label>
                <input
                  type="tel"
                  maxLength="10"
                  value={editPhone}
                  onChange={(e) => {
                    setEditPhone(e.target.value.replace(/\D/g, ""));
                    setEditFieldErrors((prev) => ({ ...prev, phone: "" }));
                    if (editError) setEditError("");
                  }}
                  className={`form-input ${editFieldErrors.phone ? "has-error" : ""}`}
                  aria-invalid={Boolean(editFieldErrors.phone)}
                  required
                />
                <FieldError message={editFieldErrors.phone} />
              </div>

              <button className="btn-primary" type="submit" disabled={savingEdit} style={{ width: "100%", marginBottom: "10px" }}>
                {savingEdit ? "Saving..." : "Save Changes"}
              </button>

              <button type="button" className="btn-outline" onClick={() => setShowEditModal(false)} style={{ width: "100%" }}>
                Cancel
              </button>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRMATION MODAL FOR DELETE PALM DATA */}
      {showDeleteModal && (
        <div className="modal-backdrop" onClick={() => setShowDeleteModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-icon-bubble" style={{ background: "var(--color-danger-bg)", color: "var(--color-danger)" }}>
              <AlertTriangle size={26} />
            </div>

            <h3 style={{ fontSize: "18px", fontWeight: "800", marginBottom: "6px" }}>Delete Palm Biometric Data?</h3>
            <p style={{ color: "var(--text-muted)", fontSize: "13px", marginBottom: "20px", lineHeight: "1.4" }}>
              In accordance with GDPR & Biometric Data Privacy standards, this will permanently delete your stored 1280-d mathematical palm template.
            </p>

            <button
              className="btn-primary"
              onClick={handleDeletePalmData}
              disabled={deleting}
              style={{ background: "var(--color-danger)", width: "100%", marginBottom: "10px" }}
            >
              {deleting ? "Deleting..." : "Permanently Delete Biometric Data"}
            </button>

            <button
              type="button"
              className="btn-outline"
              onClick={() => setShowDeleteModal(false)}
              style={{ width: "100%" }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </MobileFrame>
  );
}
