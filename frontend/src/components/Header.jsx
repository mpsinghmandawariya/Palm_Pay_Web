import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Moon,
  Sun,
  Bell,
  HelpCircle,
  Activity,
  QrCode,
  Fingerprint,
  Send,
  Search,
  Menu,
  X,
  Home,
  Users,
  ArrowLeftRight,
  Zap,
  Repeat,
  Gift,
  Store,
  ShieldCheck,
  ScanLine,
  User,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import API from "../services/api";
import NotificationDrawer from "./NotificationDrawer";
import HelpDrawer from "./HelpDrawer";
import ReceiveQRModal from "./ReceiveQRModal";

const QUICK_ROUTES = [
  { label: "Dashboard Home", tag: "Wallet", path: "/dashboard", keywords: "home balance wallet summary analytics charts", icon: <Home size={15} /> },
  { label: "Pay by Mobile or VPA", tag: "Transfer", path: "/pay", keywords: "send money transfer mobile number upi vpa contact", icon: <Send size={15} /> },
  { label: "Split Bills & Request Money", tag: "Split", path: "/requests", keywords: "split expense dinner friends group request collect", icon: <Users size={15} /> },
  { label: "Receive Money QR Code", tag: "QR", path: "/receive-money", keywords: "qr code show receive collect vpa scan", icon: <QrCode size={15} /> },
  { label: "Passbook & Statements", tag: "Ledger", path: "/transactions", keywords: "history transactions statement csv export receipts audit", icon: <ArrowLeftRight size={15} /> },
  { label: "Mobile Prepaid Recharge", tag: "Bills", path: "/bills?category=Mobile", keywords: "recharge airtel jio vi vodafone prepaid postpaid data", icon: <Zap size={15} /> },
  { label: "Electricity, Gas & FASTag", tag: "BBPS", path: "/bills", keywords: "bill bbps electricity bescom tata power fastag metro dth broadband water credit card hdfc", icon: <Zap size={15} /> },
  { label: "AutoPay Recurring Mandates", tag: "AutoPay", path: "/autopay", keywords: "autopay mandate subscription recurring sip netflix electricity", icon: <Repeat size={15} /> },
  { label: "Scratch Cards & Cashback", tag: "Rewards", path: "/savings-rewards", keywords: "rewards cashback scratch card bonus win coins", icon: <Gift size={15} /> },
  { label: "Savings Pots & Goals", tag: "Wealth", path: "/savings-rewards?tab=SAVINGS", keywords: "savings pot goal vault deposit emergency travel", icon: <Gift size={15} /> },
  { label: "Enroll Palm Biometrics", tag: "Palm ID", path: "/palm-register", keywords: "register palm scan biometric camera vein liveness enrollment", icon: <Fingerprint size={15} /> },
  { label: "Merchant POS Terminal (1:N)", tag: "POS", path: "/pos", keywords: "pos merchant terminal kiosk 1:n handless checkout", icon: <ScanLine size={15} /> },
  { label: "Merchant Settlement Hub", tag: "Business", path: "/merchant", keywords: "merchant store business settlement payouts revenue", icon: <Store size={15} /> },
  { label: "Security Center & Change PIN", tag: "Trust", path: "/security", keywords: "security pin password fraud risk sessions revoke lock gdpr", icon: <ShieldCheck size={15} /> },
  { label: "Profile & Settings", tag: "Account", path: "/profile", keywords: "profile account settings name vpa avatar delete logout", icon: <User size={15} /> },
];

export default function Header({
  title = "Palm Pay",
  subtitle = "",
  showBack = false,
  backTo = "/dashboard",
  rightActions = null,
  showMlHealth = false,
  showQrReceive = true,
}) {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const [showNotif, setShowNotif] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [mlHealth, setMlHealth] = useState({ online: false, checking: true });
  const [currentUser, setCurrentUser] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [matchedUsers, setMatchedUsers] = useState([]);
  const searchInputRef = useRef(null);
  const mobileSearchInputRef = useRef(null);
  const searchBoxRef = useRef(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("palmPayUser");
      if (stored) setCurrentUser(JSON.parse(stored));
    } catch {}

    if (showMlHealth) {
      fetch("/api/health", { method: "GET" })
        .then(async (res) => {
          if (res.ok) {
            const data = await res.json();
            setMlHealth({ online: data.mlService === "ok", checking: false });
          } else {
            setMlHealth({ online: false, checking: false });
          }
        })
        .catch(() => setMlHealth({ online: false, checking: false }));
    }
  }, [showMlHealth]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (window.innerWidth <= 820) {
          setMobileSearchOpen(true);
          setTimeout(() => mobileSearchInputRef.current?.focus(), 20);
        } else {
          searchInputRef.current?.focus();
          setSearchOpen(true);
        }
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setMobileSearchOpen(false);
      }
    };
    const onClickOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    const token = (() => {
      try {
        return localStorage.getItem("palmPayToken");
      } catch {
        return null;
      }
    })();

    if (!token || q.length < 2) {
      setMatchedUsers([]);
      return;
    }

    const timer = setTimeout(() => {
      API.get(`/payment/search-users?q=${encodeURIComponent(q)}`)
        .then((res) => setMatchedUsers(res.data?.users || []))
        .catch(() => setMatchedUsers([]));
    }, 200);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const allRoutes = [
    ...QUICK_ROUTES,
    ...(currentUser?.role === "admin"
      ? [{ label: "Admin Risk & ML Console", tag: "Admin", path: "/admin", keywords: "admin fraud risk ml telemetry users platform overview", icon: <ShieldCheck size={15} /> }]
      : []),
  ];

  const trimmedQuery = searchQuery.trim();
  const digitsOnly = trimmedQuery.replace(/\D/g, "");
  const isPhoneOrVpaQuery =
    trimmedQuery.length >= 6 &&
    (digitsOnly.length === 10 || /@wallet/i.test(trimmedQuery) || /^palmpay\./i.test(trimmedQuery));

  const matchedRoutes = allRoutes
    .filter((item) => {
      if (!trimmedQuery) return true;
      const q = trimmedQuery.toLowerCase();
      return (
        item.label.toLowerCase().includes(q) ||
        item.tag.toLowerCase().includes(q) ||
        (item.keywords && item.keywords.toLowerCase().includes(q))
      );
    })
    .slice(0, 7);

  const userEntries = matchedUsers.map((u) => ({
    label: `${u.name} (${u.phone})`,
    tag: "Valid User",
    path: "/pay",
    state: { scannedPayee: { phone: u.phone, name: u.name } },
    icon: <User size={15} />,
  }));

  const searchResults = [
    ...userEntries,
    ...(isPhoneOrVpaQuery && userEntries.length === 0
      ? [
          {
            label: `Pay or Lookup "${trimmedQuery}"`,
            tag: "Direct Pay",
            path: "/pay",
            state: digitsOnly.length >= 10 ? { scannedPayee: { phone: digitsOnly.slice(-10) } } : undefined,
            icon: <Send size={15} />,
          },
        ]
      : []),
    ...matchedRoutes,
  ].slice(0, 8);

  const executeSearchItem = (item) => {
    setSearchOpen(false);
    setMobileSearchOpen(false);
    setShowMobileMenu(false);
    setSearchQuery("");
    setActiveIndex(0);
    navigate(item.path, item.state ? { state: item.state } : undefined);
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSearchOpen(true);
      setActiveIndex((prev) => (searchResults.length ? (prev + 1) % searchResults.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSearchOpen(true);
      setActiveIndex((prev) => (searchResults.length ? (prev - 1 + searchResults.length) % searchResults.length : 0));
    } else if (e.key === "Enter" && searchResults.length > 0) {
      e.preventDefault();
      const target = searchResults[activeIndex] || searchResults[0];
      if (target) executeSearchItem(target);
    }
  };

  return (
    <>
      <header className="web-topbar">
        <div className="web-topbar-left">
          {showBack ? (
            <button
              className="btn-icon"
              onClick={() => (backTo ? navigate(backTo) : navigate(-1))}
              aria-label="Go back"
            >
              <ArrowLeft size={18} />
            </button>
          ) : (
            <button
              className="web-mobile-brand"
              onClick={() => setShowMobileMenu(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={19} />
            </button>
          )}

          <div>
            <h1 className="web-page-title">{title}</h1>
            {subtitle && <span className="web-page-subtitle">{subtitle}</span>}
          </div>
        </div>

        {/* GLOBAL INTERACTIVE SEARCH BAR (GPay / PhonePe style) */}
        <div className="web-search-box" ref={searchBoxRef}>
          <Search size={15} className="search-icon" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search bills, users, QR, POS, or mobile..."
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onKeyDown={handleSearchKeyDown}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setActiveIndex(0);
              setSearchOpen(true);
            }}
            className="web-search-input"
            aria-label="Search features and services"
            aria-expanded={searchOpen}
            aria-controls="global-search-listbox"
          />
          {searchQuery ? (
            <button
              type="button"
              className="web-search-clear"
              aria-label="Clear search"
              onMouseDown={(e) => {
                e.preventDefault();
                setSearchQuery("");
                setActiveIndex(0);
                searchInputRef.current?.focus();
              }}
            >
              <X size={13} />
            </button>
          ) : (
            <span className="web-search-kbd">Ctrl K</span>
          )}

          {searchOpen && (
            <div id="global-search-listbox" className="web-search-dropdown" role="listbox">
              <div className="web-search-section-label">
                {trimmedQuery ? `Results (${searchResults.length})` : "Quick Jump"}
              </div>
              {searchResults.length === 0 ? (
                <div style={{ padding: "12px", fontSize: "12.5px", color: "var(--text-muted)", textAlign: "center" }}>
                  No matching service for "{searchQuery}"
                </div>
              ) : (
                searchResults.map((item, idx) => (
                  <button
                    key={item.path + item.label}
                    type="button"
                    role="option"
                    aria-selected={idx === activeIndex}
                    className={`web-search-item ${idx === activeIndex ? "active" : ""}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => executeSearchItem(item)}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontWeight: "600" }}>
                      <span style={{ color: "var(--color-primary)" }}>{item.icon}</span>
                      {item.label}
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      <span className="badge-pill badge-neutral" style={{ fontSize: "10px" }}>
                        {item.tag}
                      </span>
                      {idx === activeIndex && (
                        <span style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: "700" }}>↵</span>
                      )}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="web-topbar-right">
          <button
            type="button"
            className="btn-icon web-mobile-search-btn"
            onClick={() => {
              setMobileSearchOpen(true);
              setTimeout(() => mobileSearchInputRef.current?.focus(), 20);
            }}
            aria-label="Search Palm Pay features"
            title="Search (Ctrl K)"
          >
            <Search size={17} />
          </button>
          {showMlHealth && (
            <div
              className={`ml-health-pill-web ${mlHealth.checking ? "" : mlHealth.online ? "online" : "offline"}`}
              title={mlHealth.online ? "Biometric ML Engine Online" : "Biometric ML Engine Offline"}
            >
              <Activity size={12} />
              <span>{mlHealth.checking ? "Checking ML..." : mlHealth.online ? "ML Online" : "ML Offline"}</span>
            </div>
          )}

          <button className="web-quick-pay-btn" onClick={() => navigate("/pay")} title="Quick Send / Pay">
            <Send size={14} /> <span>Quick Pay</span>
          </button>

          {showQrReceive && (
            <button
              className="btn-icon"
              onClick={() => setShowQr(true)}
              aria-label="Receive Money with QR Code"
              title="My Receive QR"
            >
              <QrCode size={17} />
            </button>
          )}

          {rightActions}

          <button className="btn-icon" onClick={() => setShowHelp(true)} aria-label="Help and Support" title="Help & FAQ">
            <HelpCircle size={17} />
          </button>

          <button
            className="btn-icon"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
            title="Toggle theme"
          >
            {isDark ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          <button
            className="btn-icon notif-bell-btn"
            onClick={() => setShowNotif(true)}
            aria-label="View notifications"
            title="Activity Feed"
          >
            <Bell size={17} />
            <span className="notif-dot-badge" />
          </button>
        </div>
      </header>

      {/* MOBILE SLIDE-OVER NAVIGATION DRAWER */}
      {showMobileMenu && (
        <div className="mobile-drawer-overlay" onClick={() => setShowMobileMenu(false)}>
          <div className="mobile-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "12px", borderBottom: "1px solid var(--border-light)", marginBottom: "12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <div className="web-brand-mark" style={{ width: "32px", height: "32px" }}>
                  <Fingerprint size={17} />
                </div>
                <strong style={{ fontSize: "16px" }}>Palm Pay</strong>
              </div>
              <button className="btn-icon" style={{ width: "32px", height: "32px" }} onClick={() => setShowMobileMenu(false)}>
                <X size={16} />
              </button>
            </div>

            <div style={{ marginBottom: "12px" }} className="search-input-wrapper">
              <Search size={14} className="search-icon" />
              <input
                type="text"
                placeholder="Filter menu..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setActiveIndex(0);
                }}
                className="form-input"
                style={{ paddingLeft: "34px", paddingRight: "32px", paddingTop: "8px", paddingBottom: "8px", fontSize: "13px" }}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="search-clear-btn"
                  aria-label="Clear filter"
                  onClick={() => setSearchQuery("")}
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "4px" }}>
              {searchResults.map((item) => (
                <button
                  key={item.path + item.label}
                  className="web-nav-item"
                  onClick={() => executeSearchItem(item)}
                >
                  <span className="web-nav-icon">{item.icon}</span>
                  <span className="web-nav-text">{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MOBILE SPOTLIGHT SEARCH OVERLAY (< 820px) */}
      {mobileSearchOpen && (
        <div className="mobile-search-overlay" onClick={() => setMobileSearchOpen(false)}>
          <div className="mobile-search-sheet" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
              <div className="search-input-wrapper" style={{ flex: 1 }}>
                <Search size={15} className="search-icon" />
                <input
                  ref={mobileSearchInputRef}
                  type="text"
                  placeholder="Search bills, users, QR, POS, or mobile..."
                  value={searchQuery}
                  onKeyDown={handleSearchKeyDown}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setActiveIndex(0);
                  }}
                  className="form-input"
                  style={{ paddingLeft: "36px", paddingRight: "36px" }}
                  aria-label="Mobile feature search"
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="search-clear-btn"
                    aria-label="Clear search"
                    onClick={() => {
                      setSearchQuery("");
                      mobileSearchInputRef.current?.focus();
                    }}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setMobileSearchOpen(false)}
                aria-label="Close search"
              >
                <X size={17} />
              </button>
            </div>
            <div className="web-search-section-label">
              {trimmedQuery ? `Results (${searchResults.length})` : "Quick Jump"}
            </div>
            <div style={{ maxHeight: "55vh", overflowY: "auto" }}>
              {searchResults.length === 0 ? (
                <div style={{ padding: "14px", textAlign: "center", fontSize: "13px", color: "var(--text-muted)" }}>
                  No matching service for "{searchQuery}"
                </div>
              ) : (
                searchResults.map((item, idx) => (
                  <button
                    key={item.path + item.label}
                    type="button"
                    className={`web-search-item ${idx === activeIndex ? "active" : ""}`}
                    onClick={() => executeSearchItem(item)}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontWeight: "600" }}>
                      <span style={{ color: "var(--color-primary)" }}>{item.icon}</span>
                      {item.label}
                    </span>
                    <span className="badge-pill badge-neutral" style={{ fontSize: "10px" }}>
                      {item.tag}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <ReceiveQRModal isOpen={showQr} onClose={() => setShowQr(false)} user={currentUser} />
      <NotificationDrawer isOpen={showNotif} onClose={() => setShowNotif(false)} />
      <HelpDrawer isOpen={showHelp} onClose={() => setShowHelp(false)} />
    </>
  );
}
