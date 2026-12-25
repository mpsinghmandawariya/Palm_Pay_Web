import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { User, Mail, Phone, Lock, Sun, Moon, Eye, EyeOff, Fingerprint, ShieldCheck, Gift } from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import FormErrorBanner from "../components/FormErrorBanner";
import FieldError from "../components/FieldError";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import { extractFormErrors } from "../utils/extractFormErrors";
import API from "../services/api";

export default function Register() {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const toast = useToast();

  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    mobile: "",
    password: "",
    confirmPassword: "",
    pin: "",
  });
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    setFieldErrors((prev) => ({ ...prev, [name]: "", ...(name === "mobile" ? { phone: "" } : {}) }));
    if (formError) setFormError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});

    const localErrors = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      localErrors.name = "Full name must be at least 2 characters.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      localErrors.email = "Enter a valid email address (e.g. name@example.com).";
    }
    const cleanPhone = (form.mobile || "").replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      localErrors.phone = "Enter a valid 10-digit mobile number.";
    }
    if (form.password.length < 6) {
      localErrors.password = "Password must be at least 6 characters.";
    }
    if (form.password !== form.confirmPassword) {
      localErrors.confirmPassword = "Passwords do not match.";
    }
    if (!/^\d{4}$/.test(form.pin)) {
      localErrors.pin = "Security PIN must be exactly 4 digits.";
    }

    if (Object.keys(localErrors).length > 0) {
      const firstMsg = Object.values(localErrors)[0];
      setFieldErrors(localErrors);
      setFormError(firstMsg);
      toast.error(firstMsg);
      return;
    }

    setLoading(true);

    try {
      const response = await API.post("/auth/register", {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: cleanPhone,
        mobile: cleanPhone,
        password: form.password,
        pin: form.pin,
      });

      const data = response.data;
      localStorage.setItem("palmPayToken", data.token);
      localStorage.setItem("palmPayUser", JSON.stringify(data.user));

      toast.success("Account created with ₹5,000 starter balance! Enroll your palm now.");
      navigate("/palm-register");
    } catch (err) {
      const parsed = extractFormErrors(err, "Registration failed. Please try again.");
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
      toast.error(parsed.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <MobileFrame showBottomNav={false} fullWidthAuth={true}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 32px", borderBottom: "1px solid var(--border-light)", background: "var(--bg-surface)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }} onClick={() => navigate("/")}>
          <div className="web-brand-mark">
            <Fingerprint size={20} />
          </div>
          <div>
            <strong style={{ fontSize: "18px", fontWeight: "800", letterSpacing: "-0.02em" }}>Palm Pay</strong>
            <span style={{ fontSize: "11px", color: "var(--text-muted)", display: "block" }}>Create Web Wallet</span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <button className="btn-link" onClick={() => navigate("/")}>← Back to Sign In</button>
          <button className="btn-icon" onClick={toggleTheme} aria-label="Toggle theme">
            {isDark ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </div>
      </header>

      <div className="web-auth-grid">
        <section className="web-auth-hero">
          <span className="badge-pill badge-success" style={{ width: "fit-content" }}>
            <Gift size={12} style={{ marginRight: "5px" }} /> Instant ₹5,000 Sandbox Wallet + Scratch Cards
          </span>
          <h1 style={{ fontSize: "36px", fontWeight: "800", letterSpacing: "-0.03em", lineHeight: 1.15 }}>
            Get Started in Under <span style={{ color: "var(--color-primary)" }}>60 Seconds</span>
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "15px", lineHeight: "1.6", maxWidth: "540px" }}>
            Create your Palm Pay account to receive your personal VPA (`palmpay.yournumber@wallet`), enroll your palm biometrics once, and unlock instant web payments, bill splits, AutoPay, and POS checkout.
          </p>

          <div className="enterprise-card-box" style={{ display: "flex", gap: "12px", alignItems: "flex-start" }}>
            <ShieldCheck size={20} style={{ color: "var(--color-success)", flexShrink: 0, marginTop: "2px" }} />
            <div style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: "1.5" }}>
              <strong>Privacy-First Design:</strong> Your 4-digit PIN is bcrypt-hashed, and your palm enrollment extracts an irreversible 1280-d mathematical vector without ever saving a camera image.
            </div>
          </div>
        </section>

        <div className="web-auth-card">
          <div style={{ textAlign: "center", marginBottom: "18px" }}>
            <h2 style={{ fontSize: "21px", fontWeight: "800", marginBottom: "4px" }}>Create Your Account</h2>
            <p style={{ color: "var(--text-muted)", fontSize: "13px" }}>
              Enroll once to pay everywhere on Web & POS
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <FormErrorBanner message={formError} fieldErrors={fieldErrors} title="Registration issue" />
            <div>
              <label className="input-label">Full Name</label>
              <div className="input-with-icon">
                <User size={16} className="input-leading-icon" />
                <input
                  name="name"
                  type="text"
                  placeholder="e.g. Aarav Sharma"
                  value={form.name}
                  onChange={handleChange}
                  className={`form-input ${fieldErrors.name ? "has-error" : ""}`}
                  aria-invalid={Boolean(fieldErrors.name)}
                  style={{ paddingLeft: "42px" }}
                  required
                  autoFocus
                />
              </div>
              <FieldError message={fieldErrors.name} />
            </div>

            <div>
              <label className="input-label">Email Address</label>
              <div className="input-with-icon">
                <Mail size={16} className="input-leading-icon" />
                <input
                  name="email"
                  type="email"
                  placeholder="user@example.com"
                  value={form.email}
                  onChange={handleChange}
                  className={`form-input ${fieldErrors.email ? "has-error" : ""}`}
                  aria-invalid={Boolean(fieldErrors.email)}
                  style={{ paddingLeft: "42px" }}
                  required
                />
              </div>
              <FieldError message={fieldErrors.email} />
            </div>

            <div>
              <label className="input-label">10-Digit Mobile Number</label>
              <div className="input-with-icon">
                <Phone size={16} className="input-leading-icon" />
                <input
                  name="mobile"
                  type="tel"
                  maxLength="10"
                  placeholder="9876543210"
                  value={form.mobile}
                  onChange={(e) => {
                    setForm({ ...form, mobile: e.target.value.replace(/\D/g, "") });
                    setFieldErrors((prev) => ({ ...prev, phone: "", mobile: "" }));
                    if (formError) setFormError("");
                  }}
                  className={`form-input ${fieldErrors.phone || fieldErrors.mobile ? "has-error" : ""}`}
                  aria-invalid={Boolean(fieldErrors.phone || fieldErrors.mobile)}
                  style={{ paddingLeft: "42px" }}
                  required
                />
              </div>
              <FieldError message={fieldErrors.phone || fieldErrors.mobile} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label className="input-label">Password</label>
                <div className="input-with-icon">
                  <Lock size={15} className="input-leading-icon" />
                  <input
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Min 6 chars"
                    value={form.password}
                    onChange={handleChange}
                    className={`form-input ${fieldErrors.password ? "has-error" : ""}`}
                    aria-invalid={Boolean(fieldErrors.password)}
                    style={{ paddingLeft: "38px", paddingRight: "34px" }}
                    required
                  />
                  <button
                    type="button"
                    className="input-trailing-btn"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label="Toggle password"
                  >
                    {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
                <FieldError message={fieldErrors.password} />
              </div>
              <div>
                <label className="input-label">Confirm Password</label>
                <div className="input-with-icon">
                  <Lock size={15} className="input-leading-icon" />
                  <input
                    name="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    placeholder="Re-enter"
                    value={form.confirmPassword}
                    onChange={handleChange}
                    className={`form-input ${fieldErrors.confirmPassword ? "has-error" : ""}`}
                    aria-invalid={Boolean(fieldErrors.confirmPassword)}
                    style={{ paddingLeft: "38px" }}
                    required
                  />
                </div>
                <FieldError message={fieldErrors.confirmPassword} />
              </div>
            </div>

            <div>
              <label className="input-label">4-Digit Security Payment PIN</label>
              <div className="input-with-icon">
                <Lock size={15} className="input-leading-icon" />
                <input
                  name="pin"
                  type="password"
                  maxLength="4"
                  placeholder="••••"
                  value={form.pin}
                  onChange={(e) => {
                    setForm({ ...form, pin: e.target.value.replace(/\D/g, "") });
                    setFieldErrors((prev) => ({ ...prev, pin: "" }));
                    if (formError) setFormError("");
                  }}
                  className={`form-input ${fieldErrors.pin ? "has-error" : ""}`}
                  aria-invalid={Boolean(fieldErrors.pin)}
                  style={{ paddingLeft: "38px", letterSpacing: "10px", fontWeight: "700" }}
                  required
                />
              </div>
              <FieldError message={fieldErrors.pin} />
            </div>

            <button className="btn-primary" type="submit" disabled={loading} style={{ marginTop: "4px" }}>
              {loading ? "Creating Account..." : "Create Account & Enroll Palm →"}
            </button>

            <p style={{ textAlign: "center", fontSize: "13px", color: "var(--text-muted)" }}>
              Already have an account?{" "}
              <strong style={{ color: "var(--color-primary)", cursor: "pointer" }} onClick={() => navigate("/")}>
                Sign In
              </strong>
            </p>
          </form>
        </div>
      </div>
    </MobileFrame>
  );
}
