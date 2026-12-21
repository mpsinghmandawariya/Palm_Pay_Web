import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Fingerprint,
  Plus,
  ShieldCheck,
  ChevronRight,
  Inbox,
  Send,
} from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";
import { SkeletonCard, SkeletonTransactionList } from "../components/SkeletonLoader";
import ReceiveQRModal from "../components/ReceiveQRModal";
import { useToast } from "../context/ToastContext";
import API from "../services/api";

export default function Dashboard() {
  const navigate = useNavigate();
  const toast = useToast();

  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recentTransactions, setRecentTransactions] = useState([]);

  // Modals
  const [showReceiveQR, setShowReceiveQR] = useState(false);
  const [showTopUp, setShowTopUp] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState("1000");
  const [topUpLoading, setTopUpLoading] = useState(false);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const [walletRes, txRes] = await Promise.all([
        API.get("/wallet"),
        API.get("/transactions?limit=5"),
      ]);

      setWallet(walletRes.data);
      if (walletRes.data?.user) {
        localStorage.setItem("palmPayUser", JSON.stringify(walletRes.data.user));
      }
      setRecentTransactions(txRes.data.transactions || []);
    } catch (err) {
      console.error("Dashboard error:", err);
      if (err.response?.status === 401) {
        localStorage.removeItem("palmPayToken");
        localStorage.removeItem("palmPayUser");
        navigate("/");
        return;
      }
      toast.error(err.response?.data?.message || "Unable to load wallet data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleTopUpSubmit = async (e) => {
    e.preventDefault();
    setTopUpLoading(true);
    try {
      const response = await API.post("/wallet/top-up", { amount: Number(topUpAmount) });
      if (response.data?.success) {
        toast.success(`✓ Added ₹${Number(topUpAmount).toLocaleString("en-IN")} to your wallet!`);
        setShowTopUp(false);
        loadDashboard();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Top up failed.");
    } finally {
      setTopUpLoading(false);
    }
  };

  const user = wallet?.user;
  const balance = wallet?.balance ?? user?.walletBalance ?? 0;
  const isPalmRegistered = user?.palmRegistered ?? false;
  const avatar = user?.avatar || "";

  const formatCurrency = (val) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(val || 0);
  };

  return (
    <MobileFrame showBottomNav={true}>
      <Header
        title="Palm Pay"
        subtitle="Your contactless wallet"
        showMlHealth={true}
        showQrReceive={true}
      />

      {loading ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "10px 0" }}>
          <SkeletonCard height="150px" />
          <SkeletonTransactionList count={3} />
        </div>
      ) : (
        <>
          {/* WALLET BALANCE HERO CARD — PhonePe style */}
          <div className="dashboard-balance-card">
            <div className="balance-top-row">
              <div className="balance-greeting">
                <span className="balance-sub-label">Available Balance</span>
                <h2 className="balance-large-amount">{formatCurrency(balance)}</h2>
              </div>

              <div className="balance-user-badge" onClick={() => navigate("/profile")} style={{ cursor: "pointer" }}>
                {avatar ? (
                  <img
                    src={avatar}
                    alt={user?.name}
                    style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "50%",
                      objectFit: "cover",
                      border: "2px solid rgba(255,255,255,0.3)",
                    }}
                  />
                ) : (
                  <span className="user-initial-bubble">
                    {user?.name?.charAt(0)?.toUpperCase() || "U"}
                  </span>
                )}
                <span className="user-greeting-name">{user?.name?.split(" ")[0] || "User"}</span>
              </div>
            </div>

            {isPalmRegistered ? (
              <div className="biometric-status-chip active">
                <ShieldCheck size={12} />
                <span>Palm ID Active • Instant Pay</span>
              </div>
            ) : (
              <div
                className="biometric-status-chip pending"
                onClick={() => navigate("/palm-register")}
                style={{ cursor: "pointer" }}
              >
                <Fingerprint size={12} />
                <span>Enroll Palm ID to pay</span>
              </div>
            )}

            {/* THREE PRIMARY ACTIONS — PhonePay style */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px", marginTop: "16px" }}>
              <button
                className="action-pill-item"
                onClick={() => navigate("/pay-with-palm")}
                aria-label="Send money"
              >
                <div className="action-pill-icon">
                  <Send size={18} strokeWidth={2} />
                </div>
                <span>Send</span>
              </button>

              <button
                className="action-pill-item hero"
                onClick={() => navigate("/pay-with-palm")}
                aria-label="Pay with palm"
              >
                <div className="action-pill-icon">
                  <Fingerprint size={20} strokeWidth={2} />
                </div>
                <span>Palm Pay</span>
              </button>

              <button
                className="action-pill-item"
                onClick={() => setShowReceiveQR(true)}
                aria-label="Receive money"
              >
                <div className="action-pill-icon">
                  <Receive size={18} strokeWidth={2} />
                </div>
                <span>Receive</span>
              </button>
            </div>
          </div>

          {/* SECONDARY ACTIONS GRID */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px", marginBottom: "16px" }}>
            <button
              className="service-grid-item"
              onClick={() => setShowTopUp(true)}
              aria-label="Top up wallet"
            >
              <div className="service-circle-icon" style={{ background: "var(--color-success-bg)", color: "var(--color-success)" }}>
                <Plus size={18} />
              </div>
              <span className="service-grid-label">Top Up</span>
            </button>

            <button
              className="service-grid-item"
              onClick={() => navigate("/bills")}
              aria-label="Pay bills"
            >
              <div className="service-circle-icon" style={{ background: "var(--color-warning-bg)", color: "var(--color-warning)" }}>
                <CreditCard size={18} />
              </div>
              <span className="service-grid-label">Bills</span>
            </button>

            <button
              className="service-grid-item"
              onClick={() => navigate("/merchant")}
              aria-label="Merchant POS"
            >
              <div className="service-circle-icon" style={{ background: "var(--color-info-bg)", color: "var(--color-info)" }}>
                <Store size={18} />
              </div>
              <span className="service-grid-label">POS</span>
            </button>

            <button
              className="service-grid-item"
              onClick={() => navigate("/security")}
              aria-label="Security center"
            >
              <div className="service-circle-icon" style={{ background: "var(--color-primary-gradient)" }}>
                <Lock size={18} />
              </div>
              <span className="service-grid-label">Security</span>
            </button>
          </div>

          {/* PROMO BANNER */}
          <div className="promo-banner-card">
            <div>
              <div className="promo-badge">Limited Offer</div>
              <div className="promo-text">
                <h4>Get ₹100 Cashback</h4>
                <p>On your first palm payment</p>
              </div>
            </div>
            <div className="promo-cta-arrow">
              <ChevronRight size={16} strokeWidth={2} />
            </div>
          </div>

          {/* RECENT TRANSACTIONS */}
          <div style={{ marginTop: "8px" }}>
            <div className="section-header-row">
              <h3>Recent Activity</h3>
              <button className="btn-link" onClick={() => navigate("/transactions")}>
                See All <ChevronRight size={14} strokeWidth={2} />
              </button>
            </div>

            {recentTransactions.length === 0 ? (
              <div
                className="tx-compact-item empty"
                onClick={() => navigate("/pay-with-palm")}
                role="button"
                tabIndex={0}
              >
                <div className="tx-compact-left">
                  <div className="tx-avatar" style={{ background: "var(--bg-subtle)" }}>
                    <Inbox size={20} className="text-muted" />
                  </div>
                  <div className="tx-compact-info">
                    <h5>No transactions yet</h5>
                    <span>Make your first palm payment</span>
                  </div>
                </div>
                <ChevronRight size={16} className="text-muted" />
              </div>
            ) : (
              recentTransactions.slice(0, 4).map((tx) => {
                const isTopUp = tx.type === "WALLET_TOPUP";
                const isReceived = tx.type === "RECEIVED";
                const isPos = tx.type === "POS_PAYMENT";
                const isTransfer = tx.type === "TRANSFER";
                const isCredit = isTopUp || isReceived;

                let icon = <Fingerprint size={18} />;
                let avatarBg = "var(--bg-subtle)";
                let iconColor = "var(--text-primary)";

                if (isTopUp) {
                  icon = <Plus size={18} />;
                  avatarBg = "var(--color-success-bg)";
                  iconColor = "var(--color-success)";
                } else if (isReceived) {
                  icon = <ArrowDownLeft size={18} />;
                  avatarBg = "var(--color-success-bg)";
                  iconColor = "var(--color-success)";
                } else if (isPos) {
                  icon = <Store size={18} />;
                  avatarBg = "var(--color-primary-gradient)";
                  iconColor = "var(--text-on-primary)";
                } else if (isTransfer) {
                  icon = <Send size={18} />;
                  avatarBg = "var(--color-info-bg)";
                  iconColor = "var(--color-info)";
                }

                const title = tx.recipientName || (
                  isTopUp ? "Wallet Top-Up" :
                  isReceived ? "Money Received" :
                  isPos ? "POS Terminal" :
                  "Palm Payment"
                );

                return (
                  <div
                    key={tx._id || tx.transactionId}
                    className="tx-compact-item"
                    onClick={() => navigate("/transactions")}
                  >
                    <div className="tx-compact-left">
                      <div className="tx-avatar" style={{ background: avatarBg, color: iconColor }}>
                        {icon}
                      </div>
                      <div className="tx-compact-info">
                        <h5>{title}</h5>
                        <span>
                          {new Date(tx.createdAt).toLocaleDateString("en-IN", {
                            month: "short",
                            day: "numeric",
                          })}
                          {tx.matchScore ? ` • ${tx.matchScore}% Match` : ""}
                        </span>
                      </div>
                    </div>

                    <div
                      className="tx-compact-amount"
                      style={{ color: isCredit ? "var(--color-success)" : "var(--text-primary)", fontWeight: "700" }}
                    >
                      {isCredit ? "+ " : "- "}
                      {formatCurrency(tx.amount)}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* RECEIVE MONEY QR MODAL */}
          <ReceiveQRModal
            isOpen={showReceiveQR}
            onClose={() => setShowReceiveQR(false)}
            user={user}
          />

          {/* TOP-UP MODAL */}
          {showTopUp && (
            <div className="modal-backdrop" onClick={() => setShowTopUp(false)}>
              <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
                <div className="modal-icon-bubble" style={{ background: "var(--color-success-bg)", color: "var(--color-success)" }}>
                  <Plus size={24} />
                </div>
                <h3 style={{ fontSize: "18px", fontWeight: "800", marginBottom: "4px" }}>Add Money</h3>
                <p style={{ color: "var(--text-muted)", fontSize: "13px", marginBottom: "18px" }}>
                  Add funds to your Palm Pay wallet
                </p>

                <div className="quick-amount-selector">
                  {["500", "1000", "2000", "5000"].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      className={`amount-pill-btn ${topUpAmount === amt ? "active" : ""}`}
                      onClick={() => setTopUpAmount(amt)}
                    >
                      ₹{amt}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleTopUpSubmit}>
                  <div style={{ marginBottom: "18px" }}>
                    <label className="input-label">Custom Amount (₹)</label>
                    <input
                      type="number"
                      min="1"
                      value={topUpAmount}
                      onChange={(e) => setTopUpAmount(e.target.value)}
                      className="form-input"
                      style={{ fontSize: "16px", fontWeight: "700", textAlign: "center" }}
                      required
                    />
                  </div>

                  <button className="btn-primary" type="submit" disabled={topUpLoading} style={{ marginBottom: "10px" }}>
                    {topUpLoading ? "Adding Funds..." : `Add ₹${topUpAmount} to Wallet`}
                  </button>

                  <button type="button" className="btn-outline" onClick={() => setShowTopUp(false)} style={{ width: "100%" }}>
                    Cancel
                  </button>
                </form>
              </div>
            </div>
          )}
        </>
      )}
    </MobileFrame>
  );
}
