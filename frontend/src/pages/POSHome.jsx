import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Store, Fingerprint, Sparkles, CheckCircle2, ArrowRight, ShieldCheck } from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";
import { useToast } from "../context/ToastContext";
import API from "../services/api";

export default function POSHome() {
  const navigate = useNavigate();
  const toast = useToast();

  const [amount, setAmount] = useState("150");
  const [merchantName, setMerchantName] = useState("Starbucks Coffee (Counter 1)");
  const [category, setCategory] = useState("Food & Beverage");
  const [isMerchantActive, setIsMerchantActive] = useState(true);
  const [checkingMerchant, setCheckingMerchant] = useState(true);
  const [activating, setActivating] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    API.get("/merchant")
      .then((res) => {
        setIsMerchantActive(Boolean(res.data?.isMerchantActive));
        if (res.data?.merchant?.businessName) {
          setMerchantName(res.data.merchant.businessName);
        }
      })
      .catch(() => {})
      .finally(() => setCheckingMerchant(false));
  }, []);

  const handleActivateMerchant = async (e) => {
    e.preventDefault();
    setActivating(true);
    try {
      const res = await API.post("/merchant/activate", {
        businessName: merchantName,
        category,
      });
      if (res.data?.success) {
        try {
          const stored = JSON.parse(localStorage.getItem("palmPayUser") || "{}");
          stored.role = res.data.role || "merchant";
          localStorage.setItem("palmPayUser", JSON.stringify(stored));
        } catch {}
        setIsMerchantActive(true);
        toast.success("✓ Merchant POS store activated!");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to activate merchant mode");
    } finally {
      setActivating(false);
    }
  };

  const handleRequestScan = async (e) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      toast.error("Please enter a valid bill amount");
      return;
    }

    setLoading(true);
    try {
      const res = await API.post("/pos/session", {
        amount: numAmount,
        merchantName,
      });

      if (res.data?.success) {
        const posSession = {
          sessionId: res.data.sessionId,
          amount: res.data.amount,
          merchantName: res.data.merchantName,
        };
        sessionStorage.setItem("palmPayPosSession", JSON.stringify(posSession));
        navigate("/pos/scan", { state: posSession });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to initialize POS session");
    } finally {
      setLoading(false);
    }
  };

  return (
    <MobileFrame showBottomNav={true}>
      <Header
        title="Merchant POS Terminal"
        subtitle="1:N Open-Set Contactless Customer Identification"
        showBack={true}
        backTo="/dashboard"
        showMlHealth={true}
      />

      <div className="web-two-col">
        <div className="enterprise-card-box">
          {!checkingMerchant && !isMerchantActive ? (
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                <Sparkles size={18} style={{ color: "var(--color-warning)" }} />
                <h3 style={{ fontSize: "16px", fontWeight: "800" }}>Activate Your Merchant Store</h3>
              </div>
              <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "14px", lineHeight: "1.5" }}>
                Enable Merchant POS mode on your account to launch 1:N palm checkout sessions and accept contactless payments.
              </p>

              <form onSubmit={handleActivateMerchant} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div>
                  <label className="input-label">Business / Store Name</label>
                  <input
                    type="text"
                    value={merchantName}
                    onChange={(e) => setMerchantName(e.target.value)}
                    className="form-input"
                    required
                  />
                </div>

                <div>
                  <label className="input-label">Store Category</label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="form-input"
                    required
                  />
                </div>

                <button className="btn-primary" type="submit" disabled={activating}>
                  <CheckCircle2 size={16} />
                  {activating ? "Activating POS..." : "Activate Merchant Mode & Continue"}
                </button>
              </form>
            </div>
          ) : (
            <form onSubmit={handleRequestScan} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div className="enterprise-card-box" style={{ textAlign: "center", padding: "20px 16px", background: "var(--bg-subtle)" }}>
                <span style={{ fontSize: "11px", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "700" }}>
                  Total Sale Amount (INR)
                </span>
                <div style={{ display: "flex", justifyContent: "center", alignItems: "center", margin: "8px 0" }}>
                  <span style={{ fontSize: "30px", fontWeight: "800", color: "var(--text-muted)", marginRight: "4px" }}>₹</span>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="form-input"
                    style={{
                      fontSize: "38px",
                      fontWeight: "800",
                      textAlign: "center",
                      width: "210px",
                      padding: "4px 8px",
                      border: "none",
                      background: "transparent",
                      boxShadow: "none",
                    }}
                    required
                    autoFocus
                  />
                </div>

                <div className="quick-amount-selector" style={{ margin: "8px 0 0" }}>
                  {["100", "150", "250", "500", "1000", "2000"].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      className={`amount-pill-btn ${amount === amt ? "active" : ""}`}
                      onClick={() => setAmount(amt)}
                    >
                      ₹{amt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="input-label">POS Counter / Merchant Name</label>
                <input
                  type="text"
                  value={merchantName}
                  onChange={(e) => setMerchantName(e.target.value)}
                  className="form-input"
                  required
                />
              </div>

              <button className="btn-primary" type="submit" disabled={loading || checkingMerchant}>
                <Fingerprint size={18} />
                {loading ? "Preparing POS Session..." : "Launch Customer Palm Scanner →"}
              </button>
            </form>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div className="enterprise-card-box">
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
              <div className="icon-badge-round" style={{ background: "var(--accent-indigo)", color: "var(--color-primary)" }}>
                <Store size={20} />
              </div>
              <div>
                <h3 style={{ fontSize: "15px", fontWeight: "800" }}>How 1:N Terminal Identification Works</h3>
                <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>Enterprise retail checkout architecture</span>
              </div>
            </div>
            <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: "1.6", marginBottom: "12px" }}>
              Unlike 1:1 in-app payments, customers never sign in on your POS terminal. Scanning their hand queries all enrolled 1280-d templates with a strict open-set threshold (<strong>≥ 0.78</strong>) and settles funds atomically into your Merchant Wallet.
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "var(--color-success)", fontWeight: "700" }}>
              <ShieldCheck size={16} /> 90-second session TTL • Idempotent double-charge protection
            </div>
          </div>

          <div className="enterprise-card-box" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <strong style={{ fontSize: "14px", display: "block" }}>Merchant Settlement Hub</strong>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>View sales ledger, QR standee & withdraw funds</span>
            </div>
            <button type="button" className="btn-outline" style={{ width: "auto" }} onClick={() => navigate("/merchant")}>
              Open Hub <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </MobileFrame>
  );
}
