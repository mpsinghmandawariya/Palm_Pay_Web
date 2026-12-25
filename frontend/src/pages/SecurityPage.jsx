import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  Fingerprint,
  KeyRound,
  Trash2,
  Smartphone,
  Laptop,
  AlertTriangle,
  CheckCircle2,
  Lock,
} from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";
import { SkeletonCard } from "../components/SkeletonLoader";
import FormErrorBanner from "../components/FormErrorBanner";
import FieldError from "../components/FieldError";
import { useToast } from "../context/ToastContext";
import { extractFormErrors } from "../utils/extractFormErrors";
import API from "../services/api";

export default function SecurityPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [palmStatus, setPalmStatus] = useState(null);
  const [activityLogs, setActivityLogs] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showRevokeModal, setShowRevokeModal] = useState(false);
  const [revoking, setRevoking] = useState(false);

  const [showPinModal, setShowPinModal] = useState(false);
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [pinSaving, setPinSaving] = useState(false);

  const [showPassModal, setShowPassModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passSaving, setPassSaving] = useState(false);
  const [pinError, setPinError] = useState("");
  const [pinFieldErrors, setPinFieldErrors] = useState({});
  const [passError, setPassError] = useState("");
  const [passFieldErrors, setPassFieldErrors] = useState({});

  const loadSecurityData = async () => {
    try {
      setLoading(true);
      const [palmRes, actRes, sessRes] = await Promise.all([
        API.get("/palm/status").catch(() => ({ data: { registered: false } })),
        API.get("/profile/activity").catch(() => ({ data: { logs: [] } })),
        API.get("/profile/sessions").catch(() => ({ data: { sessions: [] } })),
      ]);

      setPalmStatus(palmRes.data);
      setActivityLogs(actRes.data.logs || []);
      setSessions(sessRes.data.sessions || []);
    } catch (err) {
      console.error(err);
      toast.error("Unable to load security telemetry");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSecurityData();
  }, []);

  const handleRevokePalm = async () => {
    setRevoking(true);
    try {
      await API.delete("/palm/revoke");
      toast.success("Palm biometric profile revoked successfully.");
      setShowRevokeModal(false);
      loadSecurityData();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to revoke credentials");
    } finally {
      setRevoking(false);
    }
  };

  const handlePinChange = async (e) => {
    e.preventDefault();
    setPinError("");
    setPinFieldErrors({});
    const localErrors = {};
    if (!/^\d{4}$/.test(currentPin)) {
      localErrors.currentPin = "Enter your current 4-digit numeric PIN.";
    }
    if (!/^\d{4}$/.test(newPin)) {
      localErrors.newPin = "New security PIN must be exactly 4 digits.";
    }
    if (Object.keys(localErrors).length > 0) {
      const firstMsg = Object.values(localErrors)[0];
      setPinFieldErrors(localErrors);
      setPinError(firstMsg);
      toast.error(firstMsg);
      return;
    }

    setPinSaving(true);
    try {
      const res = await API.put("/profile/pin", { currentPin, newPin });
      if (res.data?.success) {
        toast.success("✓ 4-digit payment PIN updated!");
        setShowPinModal(false);
        setCurrentPin("");
        setNewPin("");
        setPinError("");
        setPinFieldErrors({});
        loadSecurityData();
      }
    } catch (err) {
      const parsed = extractFormErrors(err, "Failed to update PIN");
      setPinError(parsed.message);
      setPinFieldErrors(parsed.fieldErrors);
      toast.error(parsed.message);
    } finally {
      setPinSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPassError("");
    setPassFieldErrors({});
    const localErrors = {};
    if (!currentPassword) {
      localErrors.currentPassword = "Enter your current password.";
    }
    if (!newPassword || newPassword.length < 6) {
      localErrors.newPassword = "New password must be at least 6 characters.";
    }
    if (Object.keys(localErrors).length > 0) {
      const firstMsg = Object.values(localErrors)[0];
      setPassFieldErrors(localErrors);
      setPassError(firstMsg);
      toast.error(firstMsg);
      return;
    }

    setPassSaving(true);
    try {
      const res = await API.put("/profile/password", { currentPassword, newPassword });
      if (res.data?.success) {
        toast.success("✓ Account password updated!");
        setShowPassModal(false);
        setCurrentPassword("");
        setNewPassword("");
        setPassError("");
        setPassFieldErrors({});
        loadSecurityData();
      }
    } catch (err) {
      const parsed = extractFormErrors(err, "Failed to update password");
      setPassError(parsed.message);
      setPassFieldErrors(parsed.fieldErrors);
      toast.error(parsed.message);
    } finally {
      setPassSaving(false);
    }
  };

  return (
    <MobileFrame showBottomNav={true}>
      <Header
        title="Security & Trust"
        subtitle="Biometrics, PIN & Risk Audit Trail"
        showBack={true}
        backTo="/dashboard"
        showMlHealth={true}
      />

      {loading ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "14px", marginTop: "6px" }}>
          <SkeletonCard height="130px" />
          <SkeletonCard height="130px" />
        </div>
      ) : (
        <div className="web-two-col">
          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          {/* PALM BIOMETRICS */}
          <div className="security-card-box">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "12px" }}>
              <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                <div className="icon-badge-round" style={{ background: "var(--accent-teal)", color: "var(--color-primary)" }}>
                  <Fingerprint size={22} />
                </div>
                <div>
                  <h3 style={{ fontSize: "15px", fontWeight: "800" }}>Palm Biometric Template</h3>
                  <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                    {palmStatus?.registered
                      ? `1280-d Vector • Quality ${Math.round((palmStatus.qualityScore || 0.9) * 100)}%${
                          palmStatus.livenessScore != null
                            ? ` • Liveness ${Math.round(palmStatus.livenessScore * 100)}%`
                            : ""
                        }`
                      : "No biometric template enrolled"}
                  </span>
                </div>
              </div>

              {palmStatus?.registered ? (
                <span className="badge-pill badge-success">
                  <CheckCircle2 size={11} style={{ marginRight: "3px" }} /> Active
                </span>
              ) : (
                <span className="badge-pill badge-neutral">Inactive</span>
              )}
            </div>

            <div style={{ display: "flex", gap: "8px" }}>
              <button
                className="btn-primary"
                onClick={() => navigate("/palm-register")}
                style={{ flex: 1, padding: "9px 12px", fontSize: "12.5px" }}
              >
                {palmStatus?.registered ? "Re-scan / Update Palm" : "Enroll Palm Biometrics"}
              </button>

              {palmStatus?.registered && (
                <button
                  className="btn-outline"
                  onClick={() => setShowRevokeModal(true)}
                  style={{ width: "auto", color: "var(--color-danger)", borderColor: "var(--color-danger)", padding: "9px 12px", fontSize: "12.5px" }}
                >
                  <Trash2 size={14} /> Revoke
                </button>
              )}
            </div>
          </div>

          {/* PIN & PASSWORD CONTROLS */}
          <div className="security-card-box">
            <div style={{ display: "flex", gap: "12px", alignItems: "center", marginBottom: "12px" }}>
              <div className="icon-badge-round" style={{ background: "var(--accent-green)", color: "var(--color-success)" }}>
                <ShieldCheck size={22} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ fontSize: "15px", fontWeight: "800" }}>Credentials & AI Risk Guard</h3>
                <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                  Real-time 0–100 transaction risk scoring active
                </span>
              </div>
              <span className="badge-pill badge-success">Protected</span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", borderTop: "1px solid var(--border-light)", paddingTop: "12px" }}>
              <button className="btn-outline" style={{ fontSize: "12px", padding: "9px 10px" }} onClick={() => setShowPinModal(true)}>
                <KeyRound size={14} /> Change 4-Digit PIN
              </button>
              <button className="btn-outline" style={{ fontSize: "12px", padding: "9px 10px" }} onClick={() => setShowPassModal(true)}>
                <Lock size={14} /> Change Password
              </button>
            </div>
          </div>

          {/* ACTIVE DEVICE SESSIONS */}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div className="security-card-box">
            <h3 style={{ fontSize: "14px", fontWeight: "800", marginBottom: "10px" }}>Active Device Sessions</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {sessions.map((sess) => (
                <div key={sess.id} className="session-item-row">
                  <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                    {sess.device.includes("Android") || sess.device.includes("iOS") ? <Smartphone size={18} /> : <Laptop size={18} />}
                    <div>
                      <strong style={{ fontSize: "12.5px", display: "block" }}>{sess.device}</strong>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {sess.location} • {sess.lastActive}
                      </span>
                    </div>
                  </div>
                  <span className="badge-pill badge-success" style={{ fontSize: "10px" }}>Current</span>
                </div>
              ))}
            </div>
          </div>

          {/* SECURITY AUDIT TRAIL */}
          <div className="security-card-box">
            <h3 style={{ fontSize: "14px", fontWeight: "800", marginBottom: "10px" }}>Security Audit Trail</h3>
            {activityLogs.length === 0 ? (
              <p style={{ fontSize: "12px", color: "var(--text-muted)" }}>No security events recorded yet.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "4px", maxHeight: "240px", overflowY: "auto" }}>
                {activityLogs.map((log, idx) => (
                  <div key={log._id || log.id || idx} className="audit-row-item">
                    <div className="audit-action-chip">{log.action}</div>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: "12px" }}>{log.details}</p>
                      <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                        {new Date(log.createdAt).toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        </div>
      )}

      {/* REVOKE MODAL */}
      {showRevokeModal && (
        <div className="modal-backdrop" onClick={() => setShowRevokeModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-icon-bubble" style={{ background: "var(--color-danger-bg)", color: "var(--color-danger)" }}>
              <AlertTriangle size={24} />
            </div>
            <h3 style={{ fontSize: "17px", fontWeight: "800", marginBottom: "6px" }}>Revoke Palm Biometrics?</h3>
            <p style={{ color: "var(--text-muted)", fontSize: "13px", marginBottom: "18px" }}>
              This permanently erases your stored 1280-d palm template under GDPR Art. 17.
            </p>
            <button
              className="btn-primary"
              onClick={handleRevokePalm}
              disabled={revoking}
              style={{ background: "var(--color-danger)", marginBottom: "8px" }}
            >
              {revoking ? "Revoking..." : "Yes, Revoke Palm Profile"}
            </button>
            <button type="button" className="btn-outline" onClick={() => setShowRevokeModal(false)}>Cancel</button>
          </div>
        </div>
      )}

      {/* CHANGE PIN MODAL */}
      {showPinModal && (
        <div className="modal-backdrop" onClick={() => setShowPinModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" style={{ textAlign: "left" }}>
            <h3 style={{ fontSize: "17px", fontWeight: "800", marginBottom: "12px" }}>Change 4-Digit Security PIN</h3>
            <form onSubmit={handlePinChange} noValidate style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <FormErrorBanner message={pinError} fieldErrors={pinFieldErrors} title="PIN update failed" />
              <div>
                <label className="input-label">Current 4-Digit PIN</label>
                <input
                  type="password"
                  maxLength="4"
                  value={currentPin}
                  onChange={(e) => {
                    setCurrentPin(e.target.value.replace(/\D/g, ""));
                    setPinFieldErrors((prev) => ({ ...prev, currentPin: "" }));
                    if (pinError) setPinError("");
                  }}
                  className={`form-input ${pinFieldErrors.currentPin ? "has-error" : ""}`}
                  aria-invalid={Boolean(pinFieldErrors.currentPin)}
                  style={{ letterSpacing: "8px", fontWeight: "700" }}
                  required
                />
                <FieldError message={pinFieldErrors.currentPin} />
              </div>
              <div>
                <label className="input-label">New 4-Digit PIN</label>
                <input
                  type="password"
                  maxLength="4"
                  value={newPin}
                  onChange={(e) => {
                    setNewPin(e.target.value.replace(/\D/g, ""));
                    setPinFieldErrors((prev) => ({ ...prev, newPin: "" }));
                    if (pinError) setPinError("");
                  }}
                  className={`form-input ${pinFieldErrors.newPin ? "has-error" : ""}`}
                  aria-invalid={Boolean(pinFieldErrors.newPin)}
                  style={{ letterSpacing: "8px", fontWeight: "700" }}
                  required
                />
                <FieldError message={pinFieldErrors.newPin} />
              </div>
              <button className="btn-primary" type="submit" disabled={pinSaving}>
                {pinSaving ? "Updating..." : "Update Security PIN"}
              </button>
              <button type="button" className="btn-outline" onClick={() => setShowPinModal(false)}>Cancel</button>
            </form>
          </div>
        </div>
      )}

      {/* CHANGE PASSWORD MODAL */}
      {showPassModal && (
        <div className="modal-backdrop" onClick={() => setShowPassModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" style={{ textAlign: "left" }}>
            <h3 style={{ fontSize: "17px", fontWeight: "800", marginBottom: "12px" }}>Change Account Password</h3>
            <form onSubmit={handlePasswordChange} noValidate style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <FormErrorBanner message={passError} fieldErrors={passFieldErrors} title="Password update failed" />
              <div>
                <label className="input-label">Current Password</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    setPassFieldErrors((prev) => ({ ...prev, currentPassword: "" }));
                    if (passError) setPassError("");
                  }}
                  className={`form-input ${passFieldErrors.currentPassword ? "has-error" : ""}`}
                  aria-invalid={Boolean(passFieldErrors.currentPassword)}
                  required
                />
                <FieldError message={passFieldErrors.currentPassword} />
              </div>
              <div>
                <label className="input-label">New Password (Min 6 chars)</label>
                <input
                  type="password"
                  minLength="6"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setPassFieldErrors((prev) => ({ ...prev, newPassword: "" }));
                    if (passError) setPassError("");
                  }}
                  className={`form-input ${passFieldErrors.newPassword ? "has-error" : ""}`}
                  aria-invalid={Boolean(passFieldErrors.newPassword)}
                  required
                />
                <FieldError message={passFieldErrors.newPassword} />
              </div>
              <button className="btn-primary" type="submit" disabled={passSaving}>
                {passSaving ? "Updating..." : "Update Password"}
              </button>
              <button type="button" className="btn-outline" onClick={() => setShowPassModal(false)}>Cancel</button>
            </form>
          </div>
        </div>
      )}
    </MobileFrame>
  );
}
