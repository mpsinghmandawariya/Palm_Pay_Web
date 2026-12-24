import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Home,
  Send,
  ArrowLeftRight,
  QrCode,
  Zap,
  Repeat,
  Gift,
  Fingerprint,
  Store,
  ShieldCheck,
  User,
  LogOut,
  Users,
  LayoutDashboard,
  ScanLine,
} from "lucide-react";
import BottomNav from "./BottomNav";
import AiAssistantWidget from "./AiAssistantWidget";
import API from "../services/api";

export default function MobileFrame({
  children,
  showBottomNav = false,
  showAiAssistant = null,
  fullWidthAuth = false,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [pendingRequests, setPendingRequests] = useState(0);

  let currentUser = null;
  try {
    currentUser = JSON.parse(localStorage.getItem("palmPayUser") || "null");
  } catch {
    currentUser = null;
  }

  useEffect(() => {
    if (!showBottomNav) return;
    API.get("/requests")
      .then((res) => setPendingRequests(res.data?.pendingCount || 0))
      .catch(() => {});
  }, [showBottomNav, location.pathname]);

  const handleLogout = () => {
    localStorage.removeItem("palmPayToken");
    localStorage.removeItem("palmPayUser");
    navigate("/");
  };

  // Public / standalone flows (Login, Register, Legal)
  if (!showBottomNav) {
    return (
      <div className={fullWidthAuth ? "web-auth-shell" : "web-focus-shell"}>
        {children}
      </div>
    );
  }

  const renderAi = showAiAssistant !== null ? showAiAssistant : true;
  const path = location.pathname;

  const navGroups = [
    {
      title: "Payments & Wallet",
      items: [
        { label: "Dashboard", icon: <Home size={17} />, path: "/dashboard" },
        { label: "Pay & Transfer", icon: <Send size={17} />, path: "/pay" },
        { label: "Split & Request", icon: <Users size={17} />, path: "/requests", badge: pendingRequests },
        { label: "Receive QR", icon: <QrCode size={17} />, path: "/receive-money" },
        { label: "Passbook", icon: <ArrowLeftRight size={17} />, path: "/transactions" },
      ],
    },
    {
      title: "Bills & Wealth",
      items: [
        { label: "Bills & Recharges", icon: <Zap size={17} />, path: "/bills" },
        { label: "AutoPay", icon: <Repeat size={17} />, path: "/autopay" },
        { label: "Rewards & Savings", icon: <Gift size={17} />, path: "/savings-rewards" },
      ],
    },
    {
      title: "Biometrics & Business",
      items: [
        { label: "Palm ID", icon: <Fingerprint size={17} />, path: "/palm-register" },
        { label: "POS Terminal", icon: <ScanLine size={17} />, path: "/pos" },
        { label: "Merchant Hub", icon: <Store size={17} />, path: "/merchant" },
        { label: "Security Center", icon: <ShieldCheck size={17} />, path: "/security" },
        { label: "Profile", icon: <User size={17} />, path: "/profile" },
        ...(currentUser?.role === "admin"
          ? [{ label: "Admin Console", icon: <LayoutDashboard size={17} />, path: "/admin" }]
          : []),
      ],
    },
  ];

  return (
    <div className="web-app-shell">
      {/* PERSISTENT DESKTOP WEB SIDEBAR */}
      <aside className="web-sidebar" aria-label="Primary Web Navigation">
        <div className="web-sidebar-brand" onClick={() => navigate("/dashboard")}>
          <div className="web-brand-mark">
            <Fingerprint size={21} strokeWidth={2.2} />
          </div>
          <div>
            <strong className="web-brand-name">Palm Pay</strong>
            <span className="web-brand-tag">Biometric Web Wallet</span>
          </div>
        </div>

        <nav className="web-sidebar-nav">
          {navGroups.map((group) => (
            <div key={group.title} className="web-nav-group">
              <span className="web-nav-group-label">{group.title}</span>
              {group.items.map((item) => {
                const isActive =
                  path === item.path ||
                  (item.path === "/pay" && path.startsWith("/pay")) ||
                  (item.path === "/pos" && path.startsWith("/pos"));
                return (
                  <button
                    key={item.path}
                    className={`web-nav-item ${isActive ? "active" : ""}`}
                    onClick={() => navigate(item.path)}
                  >
                    <span className="web-nav-icon">{item.icon}</span>
                    <span className="web-nav-text">{item.label}</span>
                    {item.badge > 0 && <span className="web-nav-badge">{item.badge}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="web-sidebar-footer">
          <div className="web-user-card" onClick={() => navigate("/profile")}>
            {currentUser?.avatar ? (
              <img src={currentUser.avatar} alt={currentUser.name} className="web-user-avatar-img" />
            ) : (
              <div className="web-user-avatar-fallback">
                {currentUser?.name?.charAt(0)?.toUpperCase() || "U"}
              </div>
            )}
            <div className="web-user-meta">
              <strong>{currentUser?.name || "Palm Pay User"}</strong>
              <span>{currentUser?.phone ? `+91 ${currentUser.phone}` : currentUser?.email}</span>
            </div>
          </div>
          <button className="web-logout-btn" onClick={handleLogout} title="Log Out" aria-label="Log Out">
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      {/* FLUID MAIN WEB WORKSPACE */}
      <div className="web-main-workspace">
        <div className="web-content-container">{children}</div>
      </div>

      {renderAi && <AiAssistantWidget />}
      <div className="mobile-only-nav">
        <BottomNav />
      </div>
    </div>
  );
}
