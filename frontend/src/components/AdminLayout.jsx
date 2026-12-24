import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  ShieldAlert,
  ArrowLeftRight,
  Store,
  LogOut,
  Moon,
  Sun,
  Activity,
  ArrowLeft,
  Fingerprint,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";

export default function AdminLayout({
  children,
  title = "Enterprise Console",
  subtitle = "Platform Operations & Biometric Telemetry",
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isDark, toggleTheme } = useTheme();
  const [mlOnline, setMlOnline] = useState(false);

  let currentUser = { name: "User", role: "user" };
  try {
    const stored = JSON.parse(localStorage.getItem("palmPayUser") || "{}");
    if (stored.name) currentUser = stored;
  } catch {}

  useEffect(() => {
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setMlOnline(d?.mlService === "ok"))
      .catch(() => setMlOnline(false));
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("palmPayToken");
    localStorage.removeItem("palmPayUser");
    navigate("/");
  };

  const navItems = [
    { key: "merchant", label: "Merchant Hub", icon: <Store size={17} />, path: "/merchant" },
    { key: "pos", label: "POS Terminal", icon: <Fingerprint size={17} />, path: "/pos" },
    { key: "transactions", label: "Transactions Ledger", icon: <ArrowLeftRight size={17} />, path: "/transactions" },
    { key: "security", label: "Security & Risk", icon: <ShieldAlert size={17} />, path: "/security" },
    ...(currentUser.role === "admin"
      ? [{ key: "admin", label: "Admin Console", icon: <LayoutDashboard size={17} />, path: "/admin" }]
      : []),
  ];

  return (
    <div className="enterprise-desktop-wrapper">
      <aside className="enterprise-sidebar">
        <div className="sidebar-brand" onClick={() => navigate("/dashboard")}>
          <div
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "10px",
              background: "var(--color-primary-gradient)",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Fingerprint size={20} />
          </div>
          <div>
            <strong style={{ fontSize: "16px", display: "block" }}>Palm Pay</strong>
            <span style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
              Enterprise Suite
            </span>
          </div>
        </div>

        <nav className="sidebar-nav-menu">
          <span className="nav-section-title">Console</span>
          {navItems.map((item) => (
            <button
              key={item.key}
              className={`sidebar-nav-item ${location.pathname === item.path ? "active" : ""}`}
              onClick={() => navigate(item.path)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}

          <span className="nav-section-title" style={{ marginTop: "20px" }}>Consumer App</span>
          <button className="sidebar-nav-item" onClick={() => navigate("/dashboard")}>
            <ArrowLeft size={17} />
            <span>Back to Wallet</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-pill">
            <div className="user-avatar-sm">{currentUser.name?.charAt(0)?.toUpperCase() || "U"}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ fontSize: "12.5px", display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {currentUser.name}
              </strong>
              <span style={{ fontSize: "11px", color: "var(--text-muted)", textTransform: "capitalize" }}>
                {currentUser.role || "user"}
              </span>
            </div>
            <button className="btn-icon" style={{ width: "32px", height: "32px" }} onClick={handleLogout} title="Log Out" aria-label="Log Out">
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <main className="enterprise-main-panel">
        <header className="enterprise-top-header">
          <div>
            <h2 style={{ fontSize: "19px", fontWeight: "800" }}>{title}</h2>
            {subtitle && <p style={{ fontSize: "12.5px", color: "var(--text-muted)", marginTop: "2px" }}>{subtitle}</p>}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div
              className={`ml-health-pill ${mlOnline ? "" : "offline"}`}
              style={{
                background: mlOnline ? "var(--color-success-bg)" : "var(--color-danger-bg)",
                color: mlOnline ? "var(--color-success)" : "var(--color-danger)",
                border: "none",
              }}
            >
              <Activity size={13} />
              <span>{mlOnline ? "ML Engine Online" : "ML Engine Offline"}</span>
            </div>

            <button className="btn-icon" onClick={toggleTheme} title="Toggle theme" aria-label="Toggle theme">
              {isDark ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            <button
              className="btn-primary"
              onClick={() => navigate("/dashboard")}
              style={{ width: "auto", padding: "8px 15px", fontSize: "12.5px" }}
            >
              ← Return to Wallet
            </button>
          </div>
        </header>

        <div className="enterprise-scroll-content">{children}</div>
      </main>
    </div>
  );
}
