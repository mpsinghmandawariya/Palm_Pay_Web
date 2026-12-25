import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import QRCode from "qrcode";
import {
  Store,
  QrCode,
  CreditCard,
  ArrowUpRight,
  Copy,
  Check,
  Download,
  RefreshCw,
  CheckCircle2,
  Wallet,
  Sparkles,
} from "lucide-react";
import AdminLayout from "../components/AdminLayout";
import { SkeletonTable } from "../components/SkeletonLoader";
import FormErrorBanner from "../components/FormErrorBanner";
import FieldError from "../components/FieldError";
import { useToast } from "../context/ToastContext";
import { extractFormErrors } from "../utils/extractFormErrors";
import API from "../services/api";

export default function MerchantPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [qrUrl, setQrUrl] = useState("");
  const [settling, setSettling] = useState(false);

  const [storeName, setStoreName] = useState("My Palm Pay Store");
  const [storeCategory, setStoreCategory] = useState("Retail & Commerce");
  const [activating, setActivating] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const fetchMerchantData = async () => {
    try {
      setLoading(true);
      const response = await API.get("/merchant");
      setData(response.data);
      const qrId = response.data?.merchant?.merchantQrCode;
      if (qrId) {
        const url = await QRCode.toDataURL(
          JSON.stringify({
            type: "PALMPAY_MERCHANT",
            merchantQrCode: qrId,
            businessName: response.data.merchant.businessName,
          }),
          { width: 220, margin: 2, color: { dark: "#183A1D", light: "#FFFFFF" } }
        );
        setQrUrl(url);
      }
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Failed to load merchant data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMerchantData();
  }, []);

  const handleActivate = async (e) => {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});
    const localErrors = {};
    if (!storeName.trim() || storeName.trim().length < 2) {
      localErrors.businessName = "Store name must be at least 2 characters.";
    }
    if (!storeCategory.trim()) {
      localErrors.category = "Business category is required.";
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setFormError("Please fix the highlighted store details below.");
      return;
    }

    setActivating(true);
    try {
      const res = await API.post("/merchant/activate", {
        businessName: storeName.trim(),
        category: storeCategory.trim(),
      });
      if (res.data?.success) {
        try {
          const stored = JSON.parse(localStorage.getItem("palmPayUser") || "{}");
          stored.role = res.data.role || "merchant";
          localStorage.setItem("palmPayUser", JSON.stringify(stored));
        } catch {}
        toast.success("✓ Merchant Store activated!");
        fetchMerchantData();
      }
    } catch (err) {
      const parsed = extractFormErrors(err, "Failed to activate merchant store");
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
      toast.error(parsed.message);
    } finally {
      setActivating(false);
    }
  };

  const handleSettle = async () => {
    setSettling(true);
    try {
      const res = await API.post("/merchant/settle");
      if (res.data?.success) {
        toast.success(`✓ Settled ₹${res.data.settledAmount.toLocaleString("en-IN")} to your wallet!`);
        fetchMerchantData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Settlement failed");
    } finally {
      setSettling(false);
    }
  };

  const merchant = data?.merchant;
  const sales = data?.sales || [];

  const copyQrCode = () => {
    if (!merchant?.merchantQrCode) return;
    navigator.clipboard.writeText(merchant.merchantQrCode);
    setCopied(true);
    toast.success("Merchant POS ID copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadStandee = () => {
    if (!qrUrl) return;
    const a = document.createElement("a");
    a.href = qrUrl;
    a.download = `${merchant?.merchantQrCode || "PalmPay_Merchant_QR"}.png`;
    a.click();
    toast.success("Merchant QR Standee downloaded!");
  };

  return (
    <AdminLayout
      title="Merchant Commerce & POS Hub"
      subtitle="Point-of-sale settlements, QR standee & live sales ledger"
      activeNav="merchant"
    >
      {!loading && !data?.isMerchantActive ? (
        <div className="enterprise-card-box" style={{ maxWidth: "480px", margin: "20px auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
            <div className="icon-badge-round" style={{ background: "var(--accent-teal)", color: "var(--color-primary)" }}>
              <Sparkles size={20} />
            </div>
            <div>
              <h3 style={{ fontSize: "17px", fontWeight: "800" }}>Launch Your Merchant Store</h3>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>Accept 1:N contactless palm payments</span>
            </div>
          </div>

          <form onSubmit={handleActivate} noValidate style={{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "14px" }}>
            <FormErrorBanner message={formError} fieldErrors={fieldErrors} />
            <div>
              <label className="input-label">Business / Store Name</label>
              <input
                type="text"
                value={storeName}
                onChange={(e) => {
                  setStoreName(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, businessName: "" }));
                  setFormError("");
                }}
                className={`form-input ${fieldErrors.businessName ? "has-error" : ""}`}
                aria-invalid={Boolean(fieldErrors.businessName)}
                required
              />
              <FieldError message={fieldErrors.businessName} />
            </div>
            <div>
              <label className="input-label">Business Category</label>
              <input
                type="text"
                value={storeCategory}
                onChange={(e) => {
                  setStoreCategory(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, category: "" }));
                  setFormError("");
                }}
                className={`form-input ${fieldErrors.category ? "has-error" : ""}`}
                aria-invalid={Boolean(fieldErrors.category)}
                required
              />
              <FieldError message={fieldErrors.category} />
            </div>
            <button className="btn-primary" type="submit" disabled={activating}>
              {activating ? "Activating..." : "Activate Merchant Hub & POS"}
            </button>
          </form>
        </div>
      ) : (
        <>
          <div className="kpi-grid-container" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
            <div className="kpi-metric-card">
              <div className="kpi-card-header">
                <span className="kpi-title">Total POS Sales Volume</span>
                <div className="kpi-icon-box" style={{ background: "var(--accent-green)", color: "var(--color-success)" }}>
                  <CreditCard size={18} />
                </div>
              </div>
              <div className="kpi-value-row">
                <h3 className="kpi-number">
                  ₹{Number(merchant?.totalSalesVolume ?? 0).toLocaleString("en-IN")}
                </h3>
                <span className="trend-badge positive">{sales.length} tx</span>
              </div>
              <span className="kpi-footnote">Gross contactless checkout volume</span>
            </div>

            <div className="kpi-metric-card">
              <div className="kpi-card-header">
                <span className="kpi-title">Pending Settlement Balance</span>
                <div className="kpi-icon-box" style={{ background: "var(--accent-teal)", color: "var(--color-primary)" }}>
                  <Wallet size={18} />
                </div>
              </div>
              <div className="kpi-value-row" style={{ justifyContent: "space-between" }}>
                <h3 className="kpi-number">
                  ₹{Number(merchant?.walletBalance ?? 0).toLocaleString("en-IN")}
                </h3>
                <button
                  className="btn-primary"
                  style={{ width: "auto", padding: "6px 12px", fontSize: "11px" }}
                  disabled={!merchant?.walletBalance || settling}
                  onClick={handleSettle}
                >
                  {settling ? "Settling..." : "Settle to Wallet"}
                </button>
              </div>
              <span className="kpi-footnote">Account: {merchant?.settlementAccount || "HDFC Bank (**9821)"}</span>
            </div>

            <div className="kpi-metric-card">
              <div className="kpi-card-header">
                <span className="kpi-title">Store Profile</span>
                <div className="kpi-icon-box" style={{ background: "var(--accent-purple)", color: "var(--color-primary)" }}>
                  <Store size={18} />
                </div>
              </div>
              <div className="kpi-value-row">
                <h3 className="kpi-number" style={{ fontSize: "18px" }}>
                  {merchant?.businessName || "Store"}
                </h3>
                <span className="trend-badge positive">
                  <CheckCircle2 size={11} /> Live POS
                </span>
              </div>
              <span className="kpi-footnote">Category: {merchant?.category || "Retail & Commerce"}</span>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px" }}>
            <div className="enterprise-card-box" style={{ textAlign: "center", padding: "24px" }}>
              <h3 style={{ fontSize: "16px", fontWeight: "800", marginBottom: "4px" }}>Merchant POS QR Standee</h3>
              <p style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "18px" }}>
                Display at your checkout counter or open the 1:N Palm POS Scanner
              </p>

              <div className="receive-qr-box" style={{ marginBottom: "16px" }}>
                <div className="receive-qr-inner" style={{ width: "176px", height: "176px" }}>
                  {qrUrl ? (
                    <img src={qrUrl} alt="Merchant QR Code" style={{ width: "160px", height: "160px" }} />
                  ) : (
                    <QrCode size={100} color="#063834" />
                  )}
                </div>
                <strong style={{ fontSize: "12.5px", fontFamily: "monospace", display: "block", marginTop: "10px" }}>
                  {merchant?.merchantQrCode || "PALM-POS"}
                </strong>
              </div>

              <div style={{ display: "flex", gap: "8px", justifyContent: "center", flexWrap: "wrap" }}>
                <button className="btn-primary" onClick={() => navigate("/pos")} style={{ width: "auto", padding: "9px 15px", fontSize: "12.5px" }}>
                  <ArrowUpRight size={14} /> Open POS Scanner
                </button>
                <button className="btn-outline" onClick={copyQrCode} style={{ width: "auto", padding: "9px 14px", fontSize: "12.5px" }}>
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? "Copied" : "Copy ID"}
                </button>
                <button className="btn-outline" onClick={downloadStandee} style={{ width: "auto", padding: "9px 14px", fontSize: "12.5px" }}>
                  <Download size={14} /> PNG
                </button>
              </div>
            </div>

            <div className="enterprise-card-box">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                <div>
                  <h3 style={{ fontSize: "16px", fontWeight: "800" }}>POS Sales Ledger</h3>
                  <p style={{ fontSize: "12px", color: "var(--text-muted)" }}>Real-time contactless palm checkouts</p>
                </div>
                <button className="btn-outline" onClick={fetchMerchantData} style={{ width: "auto", padding: "6px 12px", fontSize: "12px" }}>
                  <RefreshCw size={13} /> Refresh
                </button>
              </div>

              {loading ? (
                <SkeletonTable rows={3} cols={3} />
              ) : sales.length === 0 ? (
                <div className="empty-state-box">
                  <Store size={32} className="text-muted" />
                  <h4>No POS sales yet</h4>
                  <p style={{ marginBottom: "14px" }}>Launch the POS Scanner to accept your first 1:N palm payment.</p>
                  <button className="btn-primary" style={{ width: "auto" }} onClick={() => navigate("/pos")}>
                    Launch POS Terminal
                  </button>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="enterprise-table">
                    <thead>
                      <tr>
                        <th>Reference</th>
                        <th>Time</th>
                        <th>Amount</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sales.map((s) => (
                        <tr key={s._id}>
                          <td>
                            <strong style={{ fontSize: "12.5px", display: "block", fontFamily: "monospace" }}>
                              {s.transactionId || s._id}
                            </strong>
                            <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                              {s.matchScore ? `${s.matchScore}% Palm Match` : s.recipientName}
                            </span>
                          </td>
                          <td style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                            {new Date(s.createdAt).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                          </td>
                          <td>
                            <strong style={{ fontSize: "13px", color: "var(--color-success)" }}>
                              + ₹{Number(s.amount).toLocaleString("en-IN")}
                            </strong>
                          </td>
                          <td>
                            <span className="badge-pill badge-success">{s.status || "SUCCESS"}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
