import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Fingerprint,
  Plus,
  ShieldCheck,
  ChevronRight,
  Inbox,
  Send,
  Download,
  Store,
  ArrowDownLeft,
  ArrowUpRight,
  Eye,
  EyeOff,
  QrCode,
  Landmark,
  Phone,
  Sparkles,
  Receipt,
  Zap,
  Gift,
  Users,
  X,
  BellRing,
  Copy,
  Search,
} from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";
import QuickActions from "../components/QuickActions";
import SpendingChart from "../components/SpendingChart";
import PromoCarousel from "../components/PromoCarousel";
import SmartWealthPlanner from "../components/SmartWealthPlanner";
import PinDigitInput from "../components/PinDigitInput";
import { SkeletonCard, SkeletonTransactionList } from "../components/SkeletonLoader";
import ReceiveQRModal from "../components/ReceiveQRModal";
import QRScannerModal from "../components/QRScannerModal";
import { useToast } from "../context/ToastContext";
import API from "../services/api";

export default function Dashboard() {
  const navigate = useNavigate();
  const toast = useToast();

  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [hideBalance, setHideBalance] = useState(() => localStorage.getItem("palmPayHideBal") === "true");

  // Modals
  const [showReceiveQR, setShowReceiveQR] = useState(false);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [showTopUp, setShowTopUp] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState("1000");
  const [topUpSource, setTopUpSource] = useState("UPI Instant");
  const [topUpLoading, setTopUpLoading] = useState(false);

  const [showWithdraw, setShowWithdraw] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("500");
  const [withdrawBank, setWithdrawBank] = useState("HDFC Bank");
  const [withdrawAcc, setWithdrawAcc] = useState("9821");
  const [withdrawIfsc, setWithdrawIfsc] = useState("HDFC0001204");
  const [withdrawPin, setWithdrawPin] = useState("");
  const [withdrawLoading, setWithdrawLoading] = useState(false);

  const [selectedTx, setSelectedTx] = useState(null);
  const [activeContact, setActiveContact] = useState(null);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setLoadError("");
      const [walletRes, txRes, contactsRes, reqRes] = await Promise.all([
        API.get("/wallet"),
        API.get("/transactions?limit=25"),
        API.get("/payment/recent-contacts").catch(() => ({ data: { contacts: [] } })),
        API.get("/requests").catch(() => ({ data: { incoming: [] } })),
      ]);

      setWallet(walletRes.data);
      if (walletRes.data?.user) {
        localStorage.setItem("palmPayUser", JSON.stringify(walletRes.data.user));
      }
      setRecentTransactions(txRes.data.transactions || []);
      setContacts(contactsRes.data?.contacts || []);
      setPendingRequests((reqRes.data?.incoming || []).filter((r) => r.status === "PENDING"));
    } catch (err) {
      console.error("Dashboard error:", err);
      if (err.response?.status === 401) {
        localStorage.removeItem("palmPayToken");
        localStorage.removeItem("palmPayUser");
        navigate("/");
        return;
      }
      const msg = err.response?.data?.message || "Unable to connect to wallet backend";
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const toggleBalanceVisibility = () => {
    setHideBalance((prev) => {
      const next = !prev;
      localStorage.setItem("palmPayHideBal", String(next));
      return next;
    });
  };

  const handleTopUpSubmit = async (e) => {
    e.preventDefault();
    setTopUpLoading(true);
    try {
      const response = await API.post("/wallet/top-up", {
        amount: Number(topUpAmount),
        source: topUpSource,
      });
      if (response.data?.success) {
        toast.success(`✓ Added ₹${Number(topUpAmount).toLocaleString("en-IN")} via ${topUpSource}`);
        setShowTopUp(false);
        loadDashboard();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Top up failed.");
    } finally {
      setTopUpLoading(false);
    }
  };

  const handleWithdrawSubmit = async (e) => {
    e.preventDefault();
    setWithdrawLoading(true);
    try {
      const payload = {
        amount: Number(withdrawAmount),
        bankName: withdrawBank,
        accountLast4: withdrawAcc,
        ifsc: withdrawIfsc,
        pin: withdrawPin,
      };
      const res = await API.post("/wallet/withdraw", payload);
      if (res.data?.success) {
        toast.success(`✓ ${res.data.message}`);
        setShowWithdraw(false);
        setWithdrawPin("");
        loadDashboard();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Withdrawal failed.");
    } finally {
      setWithdrawLoading(false);
    }
  };

  const handleQRScanSuccess = (scanData) => {
    navigate("/pay", { state: { scannedPayee: scanData } });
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
        title="Dashboard Overview"
        subtitle={user ? `Welcome back, ${user.name} • VPA: palmpay.${user.phone}@wallet` : "Contactless Web Wallet"}
        showMlHealth={true}
        showQrReceive={true}
      />

      {loadError && (
        <div className="enterprise-card-box" style={{ marginBottom: "16px", borderLeft: "4px solid var(--color-danger)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          <span style={{ fontSize: "13px", fontWeight: "700", color: "var(--color-danger)" }}>{loadError}</span>
          <button type="button" className="btn-outline" style={{ width: "auto", padding: "7px 14px", fontSize: "12px" }} onClick={loadDashboard}>
            Retry Connection
          </button>
        </div>
      )}

      {loading ? (
        <div className="web-dashboard-grid">
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <SkeletonCard height="200px" />
            <SkeletonCard height="160px" />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <SkeletonCard height="130px" />
            <SkeletonTransactionList count={4} />
          </div>
        </div>
      ) : (
        <div className="web-dashboard-grid">
          {/* LEFT PRIMARY WORKSPACE COLUMN */}
          <div>
            {/* ORIX HONEY-PEACH HERO WALLET CARD + FLOATING WHITE CAPSULE */}
            <div className="dashboard-balance-card">
              <div className="orix-hero-split-grid">
                <div className="orix-hero-main">
                  <div className="balance-top-row">
                    <div>
                      <span className="balance-sub-label">
                        Available Wallet Balance
                        <button
                          type="button"
                          className="balance-eye-btn"
                          onClick={toggleBalanceVisibility}
                          aria-label={hideBalance ? "Show balance" : "Hide balance"}
                          title={hideBalance ? "Show balance" : "Hide balance"}
                        >
                          {hideBalance ? <Eye size={13} /> : <EyeOff size={13} />}
                        </button>
                      </span>
                      <h2 className="balance-large-amount">
                        {hideBalance ? "₹ ••••••" : formatCurrency(balance)}
                      </h2>
                      {user?.phone && (
                        <button
                          type="button"
                          onClick={() => {
                            const vpa = `palmpay.${user.phone}@wallet`;
                            navigator.clipboard?.writeText(vpa).catch(() => {});
                            toast.success(`Copied Palm ID: ${vpa}`);
                          }}
                          title="Copy your Palm Pay UPI/VPA ID"
                          style={{
                            marginTop: "8px",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "4px 10px",
                            borderRadius: "999px",
                            border: "1px solid rgba(255, 231, 122, 0.36)",
                            background: "rgba(255, 231, 122, 0.14)",
                            color: "#FFE77A",
                            fontSize: "11px",
                            fontFamily: "'JetBrains Mono', monospace",
                            fontWeight: "700",
                            cursor: "pointer",
                          }}
                        >
                          <span>palmpay.{user.phone}@wallet</span>
                          <Copy size={11} />
                        </button>
                      )}
                    </div>

                    <div className="balance-user-badge" onClick={() => navigate("/profile")} style={{ cursor: "pointer" }}>
                      {avatar ? (
                        <img
                          src={avatar}
                          alt={user?.name}
                          style={{
                            width: "30px",
                            height: "30px",
                            borderRadius: "50%",
                            objectFit: "cover",
                            border: "2px solid rgba(255, 231, 122, 0.55)",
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
                    <div className="biometric-status-chip active" onClick={() => navigate("/security")} style={{ cursor: "pointer" }}>
                      <ShieldCheck size={12} />
                      <span>Palm ID Active (1280-d) • Instant Biometric Checkout</span>
                    </div>
                  ) : (
                    <div
                      className="biometric-status-chip pending"
                      onClick={() => navigate("/palm-register")}
                      style={{ cursor: "pointer" }}
                    >
                      <Fingerprint size={12} />
                      <span>Enroll Palm ID to Unlock Contactless Payments →</span>
                    </div>
                  )}

                  <div className="action-pill-bar">
                    <button className="action-pill-item hero" onClick={() => navigate("/pay")}>
                      <div className="action-pill-icon">
                        <Fingerprint size={19} strokeWidth={2.2} />
                      </div>
                      <span>Palm Pay</span>
                    </button>

                    <button className="action-pill-item" onClick={() => setShowQRScanner(true)}>
                      <div className="action-pill-icon">
                        <QrCode size={18} strokeWidth={2} />
                      </div>
                      <span>Scan QR</span>
                    </button>

                    <button className="action-pill-item" onClick={() => setShowTopUp(true)}>
                      <div className="action-pill-icon">
                        <Plus size={18} strokeWidth={2.2} />
                      </div>
                      <span>Add Money</span>
                    </button>

                    <button className="action-pill-item" onClick={() => setShowWithdraw(true)}>
                      <div className="action-pill-icon">
                        <Landmark size={17} strokeWidth={2} />
                      </div>
                      <span>To Bank</span>
                    </button>
                  </div>
                </div>

                {/* FLOATING WHITE "SPLIT WITH / QUICK CONTACTS" CAPSULE */}
                <div className="orix-floating-capsule" title="Quick split & frequent friends">
                  <span style={{ fontSize: "9.5px", fontWeight: "800", opacity: 0.68, letterSpacing: "0.03em" }}>
                    SPLIT
                  </span>
                  {(contacts.length > 0 ? contacts.slice(0, 3) : [{ id: "me", name: user?.name || "You" }]).map((c, idx) => {
                    const ringColors = ["#AED5D0", "#FFE77A", "#FFDAB9"];
                    return (
                      <button
                        key={c.id}
                        type="button"
                        className="orix-capsule-avatar"
                        style={{ background: ringColors[idx % ringColors.length] }}
                        title={c.phone ? `Pay or split with ${c.name}` : "Start a split bill"}
                        onClick={() =>
                          c.phone
                            ? navigate("/requests", { state: { requestPhone: c.phone } })
                            : navigate("/requests")
                        }
                      >
                        {c.avatar ? (
                          <img src={c.avatar} alt={c.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : (
                          c.name.charAt(0).toUpperCase()
                        )}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    className="orix-capsule-add"
                    onClick={() => navigate("/requests")}
                    title="Split a bill with friends"
                    aria-label="Split a bill with friends"
                  >
                    <Plus size={16} strokeWidth={2.5} />
                  </button>
                </div>
              </div>
            </div>

            {/* PREVIOUS TRANSACTION / SPLIT PILL BAR */}
            {recentTransactions.length > 0 && (
              <div
                className="orix-previous-strip"
                onClick={() => setSelectedTx(recentTransactions[0])}
                role="button"
                tabIndex={0}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div className="icon-badge-round" style={{ background: "var(--accent-teal)", color: "var(--color-primary)" }}>
                    <Receipt size={18} />
                  </div>
                  <div>
                    <span style={{ fontSize: "12px", color: "var(--text-muted)", display: "block" }}>
                      Your latest activity
                    </span>
                    <strong style={{ fontSize: "14.5px" }}>
                      {recentTransactions[0].recipientName} •{" "}
                      <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "var(--color-primary)" }}>
                        {formatCurrency(recentTransactions[0].amount)}
                      </span>
                    </strong>
                  </div>
                </div>
                <ChevronRight size={17} className="text-muted" />
              </div>
            )}

            {/* NEARBY / QUICK CONTACTS ORIX BENTO (Peach Square Tile + Friend Capsules) */}
            <div className="orix-nearby-bento">
              <button
                type="button"
                className="orix-peach-tile-btn"
                onClick={() => navigate("/pay")}
                title="Search or pay any phone/VPA"
              >
                <Search size={20} strokeWidth={2.4} />
                <span>Find</span>
              </button>

              <div className="superapp-section-card" style={{ marginBottom: 0, padding: "12px 14px" }}>
                <div className="superapp-section-title" style={{ marginBottom: "8px" }}>
                  <span>Quick Send & Contacts</span>
                  <button className="btn-link" style={{ fontSize: "12px" }} onClick={() => navigate("/requests")}>
                    Split Now →
                  </button>
                </div>

                {contacts.length === 0 ? (
                  <p style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                    Pay or split a bill with any registered friend to pin them here.
                  </p>
                ) : (
                  <>
                    <div className="quick-contacts-strip" style={{ padding: 0 }}>
                      {contacts.map((c, idx) => {
                        const isPicked = activeContact?.id === c.id;
                        const pastelBg = ["#FFDAB9", "#AED5D0", "#FFE77A", "#E1EEDD"][idx % 4];
                        return (
                          <button
                            key={c.id}
                            type="button"
                            className="orix-friend-pill-card"
                            style={{
                              borderColor: isPicked ? "#2C5F2D" : "var(--border-light)",
                              background: isPicked ? "var(--bg-hover)" : "var(--bg-subtle)",
                            }}
                            onClick={() => setActiveContact(isPicked ? null : c)}
                          >
                            <div
                              className="quick-contact-avatar"
                              style={{ background: pastelBg, color: "#183A1D", borderColor: "rgba(24,58,29,0.18)" }}
                            >
                              {c.avatar ? (
                                <img src={c.avatar} alt={c.name} className="quick-contact-avatar" />
                              ) : (
                                c.name.charAt(0).toUpperCase()
                              )}
                            </div>
                            <span style={{ fontSize: "11px", fontWeight: "700", maxWidth: "66px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {c.name.split(" ")[0]}
                            </span>
                            <span className="orix-friend-dot" style={{ background: pastelBg }} />
                          </button>
                        );
                      })}
                    </div>

                    {activeContact && (
                      <div
                        className="enterprise-card-box"
                        style={{
                          marginTop: "10px",
                          padding: "10px 12px",
                          background: "var(--bg-page)",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "10px",
                          flexWrap: "wrap",
                        }}
                      >
                        <div>
                          <strong style={{ fontSize: "13px", display: "block" }}>{activeContact.name}</strong>
                          <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>{activeContact.vpa}</span>
                        </div>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            className="btn-primary"
                            style={{ width: "auto", padding: "7px 14px", fontSize: "12px" }}
                            onClick={() =>
                              navigate("/pay", {
                                state: { scannedPayee: { phone: activeContact.phone, name: activeContact.name } },
                              })
                            }
                          >
                            <Send size={13} /> Pay
                          </button>
                          <button
                            className="btn-outline"
                            style={{ width: "auto", padding: "7px 14px", fontSize: "12px" }}
                            onClick={() => navigate("/requests", { state: { requestPhone: activeContact.phone } })}
                          >
                            <Users size={13} /> Request
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* MONEY TRANSFERS WEB HUB */}
            <div className="superapp-section-card">
              <div className="superapp-section-title">
                <span>Money Transfers & Tools</span>
                <span style={{ fontSize: "11px", color: "var(--color-primary)", fontWeight: "700" }}>Instant Zero-Fee</span>
              </div>
              <div className="service-icon-grid">
                <button className="service-grid-item" onClick={() => navigate("/pay")}>
                  <div className="service-circle-icon" style={{ background: "#AED5D0", color: "#1F4342" }}>
                    <Phone size={20} />
                  </div>
                  <span className="service-grid-label">Mobile / VPA</span>
                </button>

                <button className="service-grid-item" onClick={() => setShowQRScanner(true)}>
                  <div className="service-circle-icon" style={{ background: "#E1EEDD", color: "#2C5F2D" }}>
                    <QrCode size={20} />
                  </div>
                  <span className="service-grid-label">Scan & Pay</span>
                </button>

                <button className="service-grid-item" onClick={() => navigate("/requests")}>
                  <div className="service-circle-icon" style={{ background: "#FFE77A", color: "#183A1D" }}>
                    <Users size={20} />
                  </div>
                  <span className="service-grid-label">Split & Request</span>
                </button>

                <button className="service-grid-item" onClick={() => setShowReceiveQR(true)}>
                  <div className="service-circle-icon" style={{ background: "#B76E79", color: "#FFFFFF" }}>
                    <Download size={20} />
                  </div>
                  <span className="service-grid-label">Receive QR</span>
                </button>

                <button className="service-grid-item" onClick={() => setShowWithdraw(true)}>
                  <div className="service-circle-icon" style={{ background: "#FFBF00", color: "#183A1D" }}>
                    <ArrowUpRight size={20} />
                  </div>
                  <span className="service-grid-label">Bank Withdraw</span>
                </button>

                <button className="service-grid-item" onClick={() => navigate("/pos")}>
                  <div className="service-circle-icon" style={{ background: "#FF4500", color: "#FFFFFF" }}>
                    <Store size={20} />
                  </div>
                  <span className="service-grid-label">POS Terminal</span>
                </button>

                <button className="service-grid-item" onClick={() => navigate("/palm-register")}>
                  <div className="service-circle-icon" style={{ background: "#1F4342", color: "#FFE77A" }}>
                    <Fingerprint size={20} />
                  </div>
                  <span className="service-grid-label">Enroll Palm</span>
                </button>

                <button className="service-grid-item" onClick={() => navigate("/transactions")}>
                  <div className="service-circle-icon" style={{ background: "#FFDAB9", color: "#CC5500" }}>
                    <Receipt size={20} />
                  </div>
                  <span className="service-grid-label">Passbook</span>
                </button>
              </div>
            </div>

            {/* RECHARGE, BILLS & WEALTH GRID */}
            <QuickActions role={user?.role} />
          </div>

          {/* RIGHT INSIGHTS & ACTIVITY COLUMN */}
          <div>
            {/* PENDING REQUESTS NOTIFICATION BANNER */}
            {pendingRequests.length > 0 && (
              <div
                className="enterprise-card-box"
                onClick={() => navigate("/requests")}
                style={{
                  marginBottom: "14px",
                  cursor: "pointer",
                  background: "var(--color-warning-bg)",
                  borderColor: "rgba(217, 119, 6, 0.35)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div className="icon-badge-round" style={{ background: "var(--color-gold-gradient)", color: "#FFFFFF" }}>
                    <BellRing size={18} />
                  </div>
                  <div>
                    <strong style={{ fontSize: "13.5px", display: "block" }}>
                      {pendingRequests.length} Pending Money Request{pendingRequests.length > 1 ? "s" : ""}
                    </strong>
                    <span style={{ fontSize: "11.5px", color: "var(--text-secondary)" }}>
                      From {pendingRequests[0].requesterName} • ₹{pendingRequests[0].amount}
                    </span>
                  </div>
                </div>
                <ChevronRight size={18} />
              </div>
            )}

            {/* INTERACTIVE PROMO & OFFERS CAROUSEL */}
            <PromoCarousel />

            {/* INTERACTIVE DONUT SPENDING ANALYTICS */}
            <SpendingChart transactions={recentTransactions} />

            {/* NAVI-STYLE SMART WEALTH PLANNER */}
            <SmartWealthPlanner onGoalCreated={loadDashboard} />

            {/* RECENT TRANSACTIONS PANEL */}
            <div className="enterprise-card-box">
              <div className="section-header-row">
                <h3>Recent Activity</h3>
                <button className="btn-link" onClick={() => navigate("/transactions")}>
                  Full Passbook <ChevronRight size={14} strokeWidth={2.5} />
                </button>
              </div>

              {recentTransactions.length === 0 ? (
                <div
                  className="tx-compact-item"
                  onClick={() => navigate("/pay")}
                  role="button"
                  tabIndex={0}
                >
                  <div className="tx-compact-left">
                    <div className="tx-avatar" style={{ background: "var(--bg-subtle)" }}>
                      <Inbox size={20} className="text-muted" />
                    </div>
                    <div className="tx-compact-info">
                      <h5>No transactions yet</h5>
                      <span>Make your first palm or P2P payment</span>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-muted" />
                </div>
              ) : (
                recentTransactions.slice(0, 6).map((tx) => {
                  const isTopUp = tx.type === "WALLET_TOPUP";
                  const isReceived = tx.type === "RECEIVED";
                  const isCashback = tx.type === "CASHBACK";
                  const isPos = tx.type === "POS_PAYMENT";
                  const isTransfer = tx.type === "TRANSFER";
                  const isBill = tx.type === "BILL_PAYMENT";
                  const isWithdraw = tx.type === "WITHDRAWAL";
                  const isCredit = isTopUp || isReceived || isCashback;

                  let icon = <Fingerprint size={18} />;
                  let avatarBg = "var(--accent-teal)";
                  let iconColor = "var(--color-primary)";

                  if (isTopUp) {
                    icon = <Plus size={18} />;
                    avatarBg = "var(--color-success-bg)";
                    iconColor = "var(--color-success)";
                  } else if (isReceived) {
                    icon = <ArrowDownLeft size={18} />;
                    avatarBg = "var(--color-success-bg)";
                    iconColor = "var(--color-success)";
                  } else if (isCashback) {
                    icon = <Gift size={18} />;
                    avatarBg = "var(--accent-amber)";
                    iconColor = "var(--color-warning)";
                  } else if (isBill) {
                    icon = <Zap size={18} />;
                    avatarBg = "var(--accent-blue)";
                    iconColor = "var(--color-info)";
                  } else if (isWithdraw) {
                    icon = <Landmark size={18} />;
                    avatarBg = "var(--accent-purple)";
                    iconColor = "var(--color-primary)";
                  } else if (isPos) {
                    icon = <Store size={18} />;
                    avatarBg = "var(--color-primary-gradient)";
                    iconColor = "#ffffff";
                  } else if (isTransfer) {
                    icon = <Send size={17} />;
                    avatarBg = "var(--accent-blue)";
                    iconColor = "var(--color-info)";
                  }

                  const title =
                    tx.recipientName ||
                    (isTopUp ? "Wallet Top-Up" : isReceived ? "Money Received" : isPos ? "POS Terminal" : "Palm Payment");

                  return (
                    <div
                      key={tx._id || tx.transactionId}
                      className="tx-compact-item"
                      onClick={() => setSelectedTx(tx)}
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
                            {tx.authMethod ? ` • ${tx.authMethod}` : ""}
                            {tx.matchScore ? ` (${tx.matchScore}%)` : ""}
                          </span>
                        </div>
                      </div>

                      <div
                        className="tx-compact-amount"
                        style={{ color: isCredit ? "var(--color-success)" : "var(--text-primary)" }}
                      >
                        {isCredit ? "+ " : "- "}
                        {formatCurrency(tx.amount)}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* RECEIVE MONEY QR MODAL */}
      <ReceiveQRModal isOpen={showReceiveQR} onClose={() => setShowReceiveQR(false)} user={user} />

      {/* QR SCANNER MODAL */}
      <QRScannerModal
        isOpen={showQRScanner}
        onClose={() => setShowQRScanner(false)}
        onScanSuccess={handleQRScanSuccess}
      />

      {/* ADD MONEY MODAL */}
      {showTopUp && (
        <div className="modal-backdrop" onClick={() => setShowTopUp(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-icon-bubble" style={{ background: "var(--color-success-bg)", color: "var(--color-success)" }}>
              <Plus size={24} />
            </div>
            <h3 style={{ fontSize: "18px", fontWeight: "800", marginBottom: "4px" }}>Add Money to Wallet</h3>
            <p style={{ color: "var(--text-muted)", fontSize: "13px", marginBottom: "14px" }}>
              Instant zero-fee wallet top-up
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

            <form onSubmit={handleTopUpSubmit} style={{ textAlign: "left" }}>
              <div style={{ marginBottom: "12px" }}>
                <label className="input-label">Amount (₹)</label>
                <input
                  type="number"
                  min="1"
                  max="500000"
                  value={topUpAmount}
                  onChange={(e) => setTopUpAmount(e.target.value)}
                  className="form-input"
                  style={{ fontSize: "18px", fontWeight: "800", textAlign: "center" }}
                  required
                />
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label className="input-label">Funding Source</label>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "6px" }}>
                  {["UPI Instant", "Debit Card", "NetBanking"].map((src) => (
                    <button
                      key={src}
                      type="button"
                      className={`pill-tab ${topUpSource === src ? "active" : ""}`}
                      style={{ justifyContent: "center", fontSize: "11px" }}
                      onClick={() => setTopUpSource(src)}
                    >
                      {src}
                    </button>
                  ))}
                </div>
              </div>

              <button className="btn-primary" type="submit" disabled={topUpLoading} style={{ marginBottom: "8px" }}>
                {topUpLoading ? "Adding Funds..." : `Add ₹${Number(topUpAmount || 0).toLocaleString("en-IN")}`}
              </button>

              <button type="button" className="btn-outline" onClick={() => setShowTopUp(false)}>
                Cancel
              </button>
            </form>
          </div>
        </div>
      )}

      {/* WITHDRAW TO BANK MODAL */}
      {showWithdraw && (
        <div className="modal-backdrop" onClick={() => setShowWithdraw(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-icon-bubble" style={{ background: "var(--accent-amber)", color: "var(--color-warning)" }}>
              <Landmark size={24} />
            </div>
            <h3 style={{ fontSize: "18px", fontWeight: "800", marginBottom: "4px" }}>Withdraw to Bank</h3>
            <p style={{ color: "var(--text-muted)", fontSize: "12.5px", marginBottom: "14px" }}>
              Available: <strong>{formatCurrency(balance)}</strong> • IMPS Instant Settlement
            </p>

            <form onSubmit={handleWithdrawSubmit} style={{ textAlign: "left" }}>
              <div style={{ marginBottom: "10px" }}>
                <label className="input-label">Withdrawal Amount (₹)</label>
                <input
                  type="number"
                  min="1"
                  max={balance || 500000}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="form-input"
                  style={{ fontSize: "18px", fontWeight: "800", textAlign: "center" }}
                  required
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "10px" }}>
                <div>
                  <label className="input-label">Bank Name</label>
                  <select
                    value={withdrawBank}
                    onChange={(e) => setWithdrawBank(e.target.value)}
                    className="form-input"
                    style={{ padding: "10px" }}
                  >
                    <option>HDFC Bank</option>
                    <option>ICICI Bank</option>
                    <option>SBI</option>
                    <option>Axis Bank</option>
                  </select>
                </div>
                <div>
                  <label className="input-label">Account Last 4</label>
                  <input
                    type="text"
                    maxLength="4"
                    value={withdrawAcc}
                    onChange={(e) => setWithdrawAcc(e.target.value.replace(/\D/g, ""))}
                    className="form-input"
                    style={{ padding: "10px" }}
                    required
                  />
                </div>
              </div>

              <div style={{ marginBottom: "10px" }}>
                <label className="input-label">IFSC Code</label>
                <input
                  type="text"
                  value={withdrawIfsc}
                  onChange={(e) => setWithdrawIfsc(e.target.value.toUpperCase())}
                  className="form-input"
                  style={{ padding: "10px" }}
                  required
                />
              </div>

              <div>
                <label className="input-label" style={{ textAlign: "center" }}>Enter 4-Digit Security PIN</label>
                <PinDigitInput value={withdrawPin} onChange={setWithdrawPin} />
              </div>

              <button className="btn-primary" type="submit" disabled={withdrawLoading || withdrawPin.length !== 4} style={{ marginBottom: "8px" }}>
                {withdrawLoading ? "Transferring..." : `Withdraw ₹${Number(withdrawAmount || 0).toLocaleString("en-IN")}`}
              </button>
              <button type="button" className="btn-outline" onClick={() => setShowWithdraw(false)}>
                Cancel
              </button>
            </form>
          </div>
        </div>
      )}

      {/* DIGITAL PERFORATED TICKET RECEIPT MODAL */}
      {selectedTx && (
        <div className="modal-backdrop" onClick={() => setSelectedTx(null)}>
          <div className="modal-card orix-ticket-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" style={{ textAlign: "left" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
              <span className="orix-ticket-badge">
                <Receipt size={13} /> Receipt
              </span>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                aria-label="Close receipt"
                style={{ width: "30px", height: "30px", borderRadius: "50%", background: "rgba(24, 58, 29, 0.14)", color: "#183A1D", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="orix-ticket-divider" />

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "10px" }}>
              <div>
                <span style={{ fontSize: "11px", fontWeight: "700", opacity: 0.72, display: "block" }}>
                  Title
                </span>
                <strong style={{ fontSize: "17px", fontWeight: "800" }}>
                  {selectedTx.recipientName}
                </strong>
              </div>
              <div style={{ textAlign: "right" }}>
                <span style={{ fontSize: "11px", fontWeight: "700", opacity: 0.72, display: "block" }}>
                  Total Bill
                </span>
                <strong style={{ fontSize: "21px", fontWeight: "800", fontFamily: "'JetBrains Mono', monospace" }}>
                  {formatCurrency(selectedTx.amount)}
                </strong>
              </div>
            </div>

            <div className="orix-ticket-inner-plum" style={{ display: "flex", flexDirection: "column", gap: "9px", marginBottom: "14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                <span style={{ color: "#AED5D0" }}>Status</span>
                <span className="badge-pill badge-success" style={{ fontSize: "10.5px" }}>{selectedTx.status || "SUCCESS"}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                <span style={{ color: "#AED5D0" }}>Transaction ID</span>
                <strong style={{ fontFamily: "'JetBrains Mono', monospace" }}>{selectedTx.transactionId || selectedTx._id}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                <span style={{ color: "#AED5D0" }}>Type</span>
                <strong>{selectedTx.type?.replace(/_/g, " ")}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                <span style={{ color: "#AED5D0" }}>Date & Time</span>
                <strong>{new Date(selectedTx.createdAt).toLocaleString("en-IN")}</strong>
              </div>
              {selectedTx.authMethod && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                  <span style={{ color: "#AED5D0" }}>Verification</span>
                  <strong style={{ color: "#FFE77A" }}>
                    {selectedTx.authMethod}{selectedTx.matchScore ? ` (${selectedTx.matchScore}% Match)` : ""}
                  </strong>
                </div>
              )}
              {selectedTx.note && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                  <span style={{ color: "#AED5D0" }}>Note</span>
                  <strong>{selectedTx.note}</strong>
                </div>
              )}
            </div>

            <button
              className="btn-primary"
              style={{ background: "#183A1D", color: "#FEFBE9" }}
              onClick={() => setSelectedTx(null)}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </MobileFrame>
  );
}
