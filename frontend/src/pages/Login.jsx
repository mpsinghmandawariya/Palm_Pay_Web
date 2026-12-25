import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Fingerprint, Lock, Mail, ShieldCheck, Moon, Sun, Eye, EyeOff, Sparkles, Zap, Users, Receipt } from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import { OnboardingIllustration } from "../components/Illustrations";
import FormErrorBanner from "../components/FormErrorBanner";
import FieldError from "../components/FieldError";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import { extractFormErrors } from "../utils/extractFormErrors";
import API from "../services/api";

export default function Login() {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const toast = useToast();

  const existingToken = Boolean(localStorage.getItem("palmPayToken"));
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    identifier: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    if (formError) setFormError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});

    const cleanId = form.identifier.trim();
    const localErrors = {};
    if (!cleanId) {
      localErrors.identifier = "Email address or 10-digit mobile number is required.";
    }
    if (!form.password) {
      localErrors.password = "Account password is required.";
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setFormError("Please enter both your email/mobile number and password.");
      return;
    }

    setLoading(true);

    try {
      const response = await API.post("/auth/login", {
        identifier: cleanId,
        email: cleanId,
        password: form.password,
      });
      const data = response.data;

      localStorage.setItem("palmPayToken", data.token);
      localStorage.setItem("palmPayUser", JSON.stringify(data.user));

      toast.success(`Welcome back, ${data.user.name.split(" ")[0]}!`);
      navigate("/dashboard");
    } catch (err) {
      const parsed = extractFormErrors(err, "Invalid login credentials. Please try again.");
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
      toast.error(parsed.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <MobileFrame showBottomNav={false} fullWidthAuth={true}>
      {/* TOP WEB NAVBAR */}
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 32px", borderBottom: "1px solid var(--border-light)", background: "var(--bg-surface)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div className="web-brand-mark">
            <Fingerprint size={20} />
          </div>
          <div>
            <strong style={{ fontSize: "18px", fontWeight: "800", letterSpacing: "-0.02em" }}>Palm Pay</strong>
            <span style={{ fontSize: "11px", color: "var(--text-muted)", display: "block" }}>Contactless Web Wallet & POS</span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <button className="btn-link" onClick={() => navigate("/privacy")}>Privacy</button>
          <button className="btn-link" onClick={() => navigate("/terms")}>Terms</button>
          <button
            className="btn-icon"
            onClick={toggleTheme}
            title="Toggle theme"
            aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
          >
            {isDark ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </div>
      </header>

      {/* SPLIT-SCREEN WEB PORTAL */}
      <div className="web-auth-grid">
        <section className="web-auth-hero">
          <div>
            <span className="badge-pill badge-success" style={{ marginBottom: "12px" }}>
              <Sparkles size={12} style={{ marginRight: "5px" }} /> PhonePe & Paytm-Class Web Experience + Biometrics
            </span>
            <h1 style={{ fontSize: "38px", fontWeight: "800", letterSpacing: "-0.03em", lineHeight: 1.15, marginBottom: "14px" }}>
              Pay, Split & Manage Bills with Your <span style={{ color: "var(--color-primary)" }}>Palm Print</span>
            </h1>
            <p style={{ color: "var(--text-secondary)", fontSize: "15px", lineHeight: "1.6", maxWidth: "560px" }}>
              An enterprise web wallet combining instant P2P transfers, QR scan-and-pay, bill splitting, BBPS utility recharges, AutoPay mandates, and 1:N Merchant POS checkout—secured by irreversible 1280-d palm vectors.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <div className="enterprise-card-box" style={{ padding: "14px", borderTop: "4px solid #2C5F2D" }}>
              <ShieldCheck size={18} style={{ color: "#2C5F2D", marginBottom: "6px" }} />
              <strong style={{ fontSize: "13px", display: "block" }}>Zero Raw Photo Storage</strong>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>Only 1280-d mathematical vectors + FFT liveness anti-spoofing</span>
            </div>
            <div className="enterprise-card-box" style={{ padding: "14px", borderTop: "4px solid #FFBF00" }}>
              <Zap size={18} style={{ color: "#CC5500", marginBottom: "6px" }} />
              <strong style={{ fontSize: "13px", display: "block" }}>Bills, Recharges & AutoPay</strong>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>Mobile plans, electricity, DTH, FASTag & automated mandates</span>
            </div>
            <div className="enterprise-card-box" style={{ padding: "14px", borderTop: "4px solid #FF4500" }}>
              <Users size={18} style={{ color: "#FF4500", marginBottom: "6px" }} />
              <strong style={{ fontSize: "13px", display: "block" }}>Split Bills & Request Money</strong>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>Visual bill splitter sliders & instant Palm or PIN settle</span>
            </div>
            <div className="enterprise-card-box" style={{ padding: "14px", borderTop: "4px solid #B76E79" }}>
              <Receipt size={18} style={{ color: "#B76E79", marginBottom: "6px" }} />
              <strong style={{ fontSize: "13px", display: "block" }}>1:N Merchant POS Terminal</strong>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>Open-set customer identification & instant store settlement</span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "20px", marginTop: "4px" }}>
            <OnboardingIllustration />
            <div style={{ fontSize: "12.5px", color: "var(--text-muted)", lineHeight: "1.6" }}>
              <strong style={{ color: "var(--text-primary)", display: "block", marginBottom: "4px" }}>Enterprise Compliance</strong>
              GDPR Art. 9 & Art. 17 • Illinois BIPA consent & instant template erasure • Atomic wallet ledger
            </div>
          </div>
        </section>

        {/* RIGHT SIGN-IN CARD */}
        <div className="web-auth-card">
          <div style={{ textAlign: "center", marginBottom: "22px" }}>
            <div
              className="icon-badge-round"
              style={{
                width: "52px",
                height: "52px",
                margin: "0 auto 12px",
                background: "var(--color-primary-gradient)",
                color: "#ffffff",
                boxShadow: "var(--shadow-md)",
              }}
            >
              <Fingerprint size={24} />
            </div>
            <h2 style={{ fontSize: "22px", fontWeight: "800", marginBottom: "4px" }}>Sign In to Web Wallet</h2>
            <p style={{ color: "var(--text-muted)", fontSize: "13px" }}>
              Use your registered email or 10-digit mobile number
            </p>
          </div>

          {existingToken && (
            <button
              className="btn-primary"
              onClick={() => navigate("/dashboard")}
              style={{ marginBottom: "14px", background: "linear-gradient(135deg, #FFE77A 0%, #FFBF00 100%)", color: "#183A1D" }}
            >
              Continue Active Session to Dashboard →
            </button>
          )}

          <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <FormErrorBanner message={formError} fieldErrors={fieldErrors} title="Unable to sign in" />
            <div>
              <label className="input-label">Email or Mobile Number</label>
              <div className="input-with-icon">
                <Mail size={16} className="input-leading-icon" />
                <input
                  name="identifier"
                  type="text"
                  placeholder="user@example.com or 9876543210"
                  value={form.identifier}
                  onChange={handleChange}
                  className={`form-input ${fieldErrors.identifier || fieldErrors.email ? "has-error" : ""}`}
                  aria-invalid={Boolean(fieldErrors.identifier || fieldErrors.email)}
                  style={{ paddingLeft: "42px" }}
                  required
                  autoFocus
                />
              </div>
              <FieldError message={fieldErrors.identifier || fieldErrors.email} />
            </div>

            <div>
              <label className="input-label">Account Password</label>
              <div className="input-with-icon">
                <Lock size={16} className="input-leading-icon" />
                <input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={handleChange}
                  className={`form-input ${fieldErrors.password ? "has-error" : ""}`}
                  aria-invalid={Boolean(fieldErrors.password)}
                  style={{ paddingLeft: "42px", paddingRight: "42px" }}
                  required
                />
                <button
                  type="button"
                  className="input-trailing-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <FieldError message={fieldErrors.password} />
            </div>

            <button className="btn-primary" type="submit" disabled={loading} style={{ marginTop: "4px" }}>
              {loading ? "Signing in..." : "Sign In to Palm Pay"}
            </button>

            <div style={{ textAlign: "center", fontSize: "13px", color: "var(--text-muted)", marginTop: "4px" }}>
              New to Palm Pay?{" "}
              <strong style={{ color: "var(--color-primary)", cursor: "pointer" }} onClick={() => navigate("/register")}>
                Create Free Account →
              </strong>
            </div>
          </form>
        </div>
      </div>
    </MobileFrame>
  );
}
