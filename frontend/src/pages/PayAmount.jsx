import { useState, useEffect } from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  User,
  Store,
  Coffee,
  Phone,
  CheckCircle2,
  QrCode,
  Camera,
  AlertTriangle,
  Wallet,
  MessageSquare,
} from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";
import QRScannerModal from "../components/QRScannerModal";
import FormErrorBanner from "../components/FormErrorBanner";
import FieldError from "../components/FieldError";
import { useToast } from "../context/ToastContext";
import API from "../services/api";

export default function PayAmount() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const [payMode, setPayMode] = useState("MOBILE"); // 'MOBILE' | 'MERCHANT'
  const [amount, setAmount] = useState("250");
  const [identifierInput, setIdentifierInput] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [note, setNote] = useState("");
  const [lookupUser, setLookupUser] = useState(null);
  const [searchMatches, setSearchMatches] = useState([]);
  const [lookupAttempted, setLookupAttempted] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [walletBalance, setWalletBalance] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const quickMerchants = [
    { name: "Starbucks Coffee", icon: <Coffee size={14} /> },
    { name: "Palm Pay Store", icon: <Store size={14} /> },
    { name: "Blue Tokai Roasters", icon: <Coffee size={14} /> },
  ];

  useEffect(() => {
    if (!location.state?.scannedPayee) {
      sessionStorage.removeItem("palmPayCheckoutDraft");
    }
    API.get("/wallet")
      .then((res) => setWalletBalance(res.data?.balance ?? null))
      .catch(() => {});
    API.get("/payment/recent-contacts")
      .then((res) => setContacts(res.data?.contacts || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (location.state?.scannedPayee) {
      handleQRScanSuccess(location.state.scannedPayee);
    } else {
      const qPhone = searchParams.get("phone");
      const qAmount = searchParams.get("amount");
      if (qPhone) {
        setPayMode("MOBILE");
        setIdentifierInput(qPhone);
      }
      if (qAmount && Number(qAmount) > 0) {
        setAmount(String(qAmount));
      }
    }
  }, [location.state, searchParams]);

  const extractTenDigits = (raw = "") => {
    const prefix = raw.includes("@") ? raw.split("@")[0] : raw;
    const digits = prefix.replace(/\D/g, "");
    return digits.length >= 10 ? digits.slice(-10) : digits;
  };

  const evaluateValidRecipientInput = (raw = "") => {
    const trimmed = raw.trim();
    if (!trimmed) return { valid: false, label: "" };
    const ten = extractTenDigits(trimmed);
    const hasOnlyDigitsOrPhonePunct = /^[\d\s+\-().]+$/.test(trimmed);
    if (ten.length === 10) {
      return { valid: true, phone: ten, kind: "Mobile Number", label: `+91 ${ten}` };
    }
    if (hasOnlyDigitsOrPhonePunct) {
      return { valid: false, label: "Enter all 10 mobile digits" };
    }
    if (/^[^\s@]{2,}@[^\s@]{2,}$/.test(trimmed)) {
      return { valid: true, phone: null, kind: "UPI / VPA", label: trimmed };
    }
    if (trimmed.length >= 2 && /[a-zA-Z]/.test(trimmed)) {
      return { valid: true, phone: null, kind: "Payee Name", label: trimmed };
    }
    return { valid: false, label: "Enter a valid 10-digit mobile, VPA, or name" };
  };

  const currentUserPhone = (() => {
    try {
      return JSON.parse(localStorage.getItem("palmPayUser") || "{}")?.phone || "";
    } catch {
      return "";
    }
  })();

  useEffect(() => {
    const query = identifierInput.trim();
    const cleanDigits = extractTenDigits(query);

    if (cleanDigits.length === 10) {
      setLookupLoading(true);
      setLookupAttempted(true);
      setSearchMatches([]);
      API.get(`/payment/lookup/${encodeURIComponent(query)}`)
        .then((res) => {
          if (res.data?.success && res.data.user) {
            setLookupUser(res.data.user);
            setRecipientName(res.data.user.name);
          } else {
            setLookupUser(null);
          }
        })
        .catch(() => setLookupUser(null))
        .finally(() => setLookupLoading(false));
      return;
    }

    setLookupUser(null);
    if (query.length >= 2 && payMode === "MOBILE") {
      setLookupLoading(true);
      setLookupAttempted(false);
      const timer = setTimeout(() => {
        API.get(`/payment/search-users?q=${encodeURIComponent(query)}`)
          .then((res) => {
            const list = res.data?.users || [];
            setSearchMatches(list);
            setLookupAttempted(true);
          })
          .catch(() => {
            setSearchMatches([]);
            setLookupAttempted(true);
          })
          .finally(() => setLookupLoading(false));
      }, 200);
      return () => clearTimeout(timer);
    }

    setSearchMatches([]);
    setLookupAttempted(false);
    setLookupLoading(false);
  }, [identifierInput, payMode]);

  const handleQRScanSuccess = (scanData) => {
    if (scanData.merchantName) {
      setPayMode("MERCHANT");
      setRecipientName(scanData.merchantName);
      if (scanData.amount && scanData.amount > 0) setAmount(String(scanData.amount));
      toast.success(`Loaded merchant ${scanData.merchantName}`);
    } else if (scanData.phone) {
      setPayMode("MOBILE");
      setIdentifierInput(scanData.phone);
      if (scanData.name) setRecipientName(scanData.name);
      if (scanData.amount && scanData.amount > 0) setAmount(String(scanData.amount));
      toast.success(`Loaded payee ${scanData.name || scanData.phone}`);
    }
  };

  const handleContinue = (e) => {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});

    const numAmount = Number(amount);
    const localErrors = {};

    if (!numAmount || numAmount <= 0) {
      localErrors.amount = "Please enter a valid payment amount greater than ₹0.";
    } else if (walletBalance !== null && numAmount > walletBalance) {
      localErrors.amount = `Insufficient balance (Available: ₹${walletBalance.toLocaleString("en-IN")}).`;
    }

    let finalRecipient = recipientName.trim();
    let finalPhone = null;

    if (payMode === "MOBILE") {
      const targetUser = lookupUser || (searchMatches.length === 1 ? searchMatches[0] : null);
      if (targetUser) {
        finalPhone = targetUser.phone;
        finalRecipient = `${targetUser.name} (${targetUser.phone})`;
      } else {
        const parsed = evaluateValidRecipientInput(identifierInput);
        if (!parsed.valid) {
          localErrors.recipient = parsed.label || "Enter a valid 10-digit mobile number, VPA, or payee name.";
        } else if (parsed.phone && currentUserPhone && parsed.phone === currentUserPhone) {
          localErrors.recipient = "You cannot send money to your own mobile number.";
        } else {
          finalPhone = parsed.phone || null;
          finalRecipient = parsed.phone
            ? recipientName.trim()
              ? `${recipientName.trim()} (${parsed.phone})`
              : parsed.phone
            : parsed.label;
        }
      }
    } else if (!finalRecipient) {
      localErrors.merchant = "Please enter a merchant or payee name.";
    }

    if (Object.keys(localErrors).length > 0) {
      const firstMsg = Object.values(localErrors)[0];
      setFieldErrors(localErrors);
      setFormError(firstMsg);
      toast.error(firstMsg);
      return;
    }

    navigate("/pay/scan", {
      state: {
        amount: numAmount,
        recipientName: finalRecipient,
        recipientPhone: finalPhone,
        category: payMode === "MOBILE" ? "Transfer" : "Retail",
        note: note.trim(),
      },
    });
  };

  const numericAmount = Number(amount || 0);
  const isInsufficient = walletBalance !== null && numericAmount > walletBalance;

  return (
    <MobileFrame showBottomNav={true}>
      <Header
        title="Pay & Transfer"
        subtitle="Send to mobile, Palm Pay VPA, QR code, or Merchant"
        showBack={true}
        backTo="/dashboard"
        rightActions={
          <button
            className="btn-icon"
            onClick={() => setShowQRScanner(true)}
            aria-label="Scan QR Code"
            title="Scan Payment QR"
          >
            <Camera size={17} />
          </button>
        }
      />

      <div className="checkout-stepper" aria-label="Payment progress">
        <span className="checkout-step active">1. Amount & Payee</span>
        <span className="checkout-step">2. Palm Scan / PIN</span>
        <span className="checkout-step">3. Receipt</span>
      </div>

      <div className="web-two-col">
        {/* LEFT COLUMN: FORM */}
        <form onSubmit={handleContinue} noValidate className="enterprise-card-box" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <FormErrorBanner message={formError} fieldErrors={fieldErrors} title="Check transfer details" />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            <button
              type="button"
              className={`pill-tab ${payMode === "MOBILE" ? "active" : ""}`}
              onClick={() => {
                setPayMode("MOBILE");
                setRecipientName("");
                setFieldErrors({});
                setFormError("");
              }}
              style={{ justifyContent: "center", padding: "10px" }}
            >
              <Phone size={15} /> Mobile / VPA
            </button>

            <button
              type="button"
              className={`pill-tab ${payMode === "MERCHANT" ? "active" : ""}`}
              onClick={() => {
                setPayMode("MERCHANT");
                setRecipientName("Starbucks Coffee");
                setFieldErrors({});
                setFormError("");
              }}
              style={{ justifyContent: "center", padding: "10px" }}
            >
              <Store size={15} /> Merchant
            </button>
          </div>

          <div className="enterprise-card-box" style={{ textAlign: "center", padding: "16px", background: "var(--bg-subtle)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
              <span style={{ fontSize: "11px", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "700" }}>
                Amount (INR)
              </span>
              {walletBalance !== null && (
                <span style={{ fontSize: "11.5px", color: isInsufficient ? "var(--color-danger)" : "var(--text-muted)", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                  <Wallet size={12} /> Wallet: ₹{walletBalance.toLocaleString("en-IN")}
                </span>
              )}
            </div>

            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", margin: "4px 0" }}>
              <span style={{ fontSize: "30px", fontWeight: "800", color: "var(--text-muted)", marginRight: "4px" }}>₹</span>
              <input
                type="number"
                min="1"
                step="any"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, amount: "" }));
                  if (formError) setFormError("");
                }}
                className={`form-input ${fieldErrors.amount || isInsufficient ? "has-error" : ""}`}
                aria-invalid={Boolean(fieldErrors.amount || isInsufficient)}
                style={{
                  fontSize: "36px",
                  fontWeight: "800",
                  textAlign: "center",
                  width: "210px",
                  padding: "4px 8px",
                  border: fieldErrors.amount || isInsufficient ? undefined : "none",
                  background: fieldErrors.amount || isInsufficient ? undefined : "transparent",
                  boxShadow: "none",
                }}
                required
                autoFocus
              />
            </div>

            <div className="quick-amount-selector" style={{ margin: "6px 0 0" }}>
              {["100", "250", "500", "1000", "2000"].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  className={`amount-pill-btn ${amount === amt ? "active" : ""}`}
                  onClick={() => {
                    setAmount(amt);
                    setFieldErrors((prev) => ({ ...prev, amount: "" }));
                    if (formError) setFormError("");
                  }}
                >
                  ₹{amt}
                </button>
              ))}
            </div>

            {(fieldErrors.amount || isInsufficient) && (
              <div className="toast-inline-error" style={{ marginTop: "10px", marginBottom: 0 }}>
                {fieldErrors.amount || "Insufficient wallet balance."}
              </div>
            )}
          </div>

          {payMode === "MOBILE" ? (
            <div>
              <label className="input-label">Recipient Name, Mobile Number, Email or VPA</label>
              <div className="input-with-icon">
                <Phone size={16} className="input-leading-icon" />
                <input
                  type="text"
                  placeholder="Search name, 9876543210, email, or VPA..."
                  value={identifierInput}
                  onChange={(e) => {
                    setIdentifierInput(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, recipient: "" }));
                    if (formError) setFormError("");
                  }}
                  className={`form-input ${fieldErrors.recipient ? "has-error" : ""}`}
                  aria-invalid={Boolean(fieldErrors.recipient)}
                  style={{ paddingLeft: "42px" }}
                  required
                />
              </div>
              <FieldError message={fieldErrors.recipient} />

              {lookupLoading ? (
                <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "6px" }}>
                  Searching valid registered users...
                </div>
              ) : lookupUser ? (
                <div
                  className="enterprise-card-box"
                  style={{
                    background: "var(--color-success-bg)",
                    borderColor: "rgba(5, 150, 105, 0.35)",
                    padding: "10px 12px",
                    marginTop: "8px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    {lookupUser.avatar ? (
                      <img src={lookupUser.avatar} alt={lookupUser.name} style={{ width: "28px", height: "28px", borderRadius: "50%", objectFit: "cover" }} />
                    ) : (
                      <User size={16} color="var(--color-success)" />
                    )}
                    <div>
                      <strong style={{ fontSize: "13px", color: "var(--color-success)", display: "block" }}>
                        {lookupUser.name} <span style={{ fontSize: "11px", fontWeight: "700" }}>• Valid User</span>
                      </strong>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>{lookupUser.phone} • {lookupUser.vpa}</span>
                    </div>
                  </div>
                  <CheckCircle2 size={18} color="var(--color-success)" />
                </div>
              ) : searchMatches.length > 0 ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "8px" }}>
                  {searchMatches.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      className="enterprise-card-box"
                      style={{
                        padding: "9px 12px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        cursor: "pointer",
                        textAlign: "left",
                      }}
                      onClick={() => {
                        setIdentifierInput(u.phone);
                        setLookupUser(u);
                        setRecipientName(u.name);
                        setSearchMatches([]);
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: "13px", display: "block", color: "var(--text-primary)" }}>
                          {u.name}
                        </strong>
                        <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                          {u.phone}{u.email ? ` • ${u.email}` : ""}
                        </span>
                      </div>
                      <span className="badge-pill badge-success" style={{ fontSize: "10.5px" }}>
                        Valid User ✓
                      </span>
                    </button>
                  ))}
                </div>
              ) : lookupAttempted ? (
                (() => {
                  const parsed = evaluateValidRecipientInput(identifierInput);
                  if (parsed.phone && currentUserPhone && parsed.phone === currentUserPhone) {
                    return (
                      <div
                        className="enterprise-card-box"
                        style={{
                          background: "var(--color-danger-bg)",
                          borderColor: "rgba(204, 85, 0, 0.3)",
                          padding: "9px 12px",
                          marginTop: "8px",
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <AlertTriangle size={16} color="var(--color-danger)" />
                        <span style={{ fontSize: "12px", color: "var(--color-danger)", fontWeight: "600" }}>
                          You cannot transfer funds to your own registered number.
                        </span>
                      </div>
                    );
                  }
                  if (parsed.valid) {
                    return (
                      <div
                        className="enterprise-card-box"
                        style={{
                          background: "var(--accent-teal)",
                          borderColor: "var(--border-medium)",
                          padding: "10px 12px",
                          marginTop: "8px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <User size={16} color="var(--color-primary)" />
                          <div>
                            <strong style={{ fontSize: "13px", color: "var(--text-primary)", display: "block" }}>
                              {parsed.label}
                            </strong>
                            <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                              Valid {parsed.kind} • Direct Wallet Transfer Ready
                            </span>
                          </div>
                        </div>
                        <CheckCircle2 size={18} color="var(--color-success)" />
                      </div>
                    );
                  }
                  return (
                    <div
                      className="enterprise-card-box"
                      style={{
                        background: "var(--color-warning-bg)",
                        borderColor: "rgba(217, 119, 6, 0.3)",
                        padding: "9px 12px",
                        marginTop: "8px",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <AlertTriangle size={16} color="var(--color-warning)" />
                      <span style={{ fontSize: "12px", color: "var(--color-warning)", fontWeight: "600" }}>
                        {parsed.label}
                      </span>
                    </div>
                  );
                })()
              ) : null}
            </div>
          ) : (
            <>
              <div>
                <label className="input-label">Merchant / Store Name</label>
                <div className="input-with-icon">
                  <Store size={16} className="input-leading-icon" />
                  <input
                    type="text"
                    placeholder="e.g. Starbucks, Blue Tokai, Store"
                    value={recipientName}
                    onChange={(e) => {
                      setRecipientName(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, merchant: "" }));
                      if (formError) setFormError("");
                    }}
                    className={`form-input ${fieldErrors.merchant ? "has-error" : ""}`}
                    aria-invalid={Boolean(fieldErrors.merchant)}
                    style={{ paddingLeft: "42px" }}
                    required
                  />
                </div>
                <FieldError message={fieldErrors.merchant} />
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {quickMerchants.map((q) => (
                  <button
                    key={q.name}
                    type="button"
                    className={`pill-tab ${recipientName === q.name ? "active" : ""}`}
                    onClick={() => setRecipientName(q.name)}
                  >
                    {q.icon} {q.name}
                  </button>
                ))}
              </div>
            </>
          )}

          <div>
            <label className="input-label">Note (Optional)</label>
            <div className="input-with-icon">
              <MessageSquare size={15} className="input-leading-icon" />
              <input
                type="text"
                maxLength="60"
                placeholder="e.g. Coffee, Dinner split, Rent"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="form-input"
                style={{ paddingLeft: "40px" }}
              />
            </div>
          </div>

          <button className="btn-primary" type="submit" disabled={isInsufficient}>
            Continue to Palm Scan / PIN <ArrowRight size={16} />
          </button>
        </form>

        {/* RIGHT COLUMN: SCAN QR + QUICK CONTACTS */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div
            className="enterprise-card-box"
            onClick={() => setShowQRScanner(true)}
            style={{
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: "var(--accent-teal)",
              borderColor: "rgba(13, 148, 136, 0.3)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div className="icon-badge-round" style={{ width: "44px", height: "44px", background: "var(--color-primary-gradient)", color: "#ffffff" }}>
                <QrCode size={21} />
              </div>
              <div>
                <strong style={{ fontSize: "14px", display: "block", color: "var(--color-primary)" }}>Scan & Pay Any QR</strong>
                <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>Use webcam or upload a QR image from desktop</span>
              </div>
            </div>
            <ArrowRight size={17} style={{ color: "var(--color-primary)" }} />
          </div>

          {contacts.length > 0 && (
            <div className="enterprise-card-box">
              <h3 style={{ fontSize: "14px", fontWeight: "800", marginBottom: "10px" }}>Quick Select Contacts</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {contacts.map((c) => (
                  <div
                    key={c.id}
                    className="session-item-row"
                    style={{ cursor: "pointer" }}
                    onClick={() => {
                      setPayMode("MOBILE");
                      setIdentifierInput(c.phone);
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      {c.avatar ? (
                        <img src={c.avatar} alt={c.name} style={{ width: "34px", height: "34px", borderRadius: "50%", objectFit: "cover" }} />
                      ) : (
                        <div className="user-avatar-sm">{c.name.charAt(0).toUpperCase()}</div>
                      )}
                      <div>
                        <strong style={{ fontSize: "13px", display: "block" }}>{c.name}</strong>
                        <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>{c.vpa}</span>
                      </div>
                    </div>
                    <ArrowRight size={14} className="text-muted" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <QRScannerModal
        isOpen={showQRScanner}
        onClose={() => setShowQRScanner(false)}
        onScanSuccess={handleQRScanSuccess}
      />
    </MobileFrame>
  );
}
