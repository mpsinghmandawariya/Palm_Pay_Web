import { useState, useEffect } from "react";
import { Bell, ShieldCheck, Zap, ArrowDownLeft, X, Check, Clock, Wallet } from "lucide-react";
import API from "../services/api";

export default function NotificationDrawer({ isOpen, onClose }) {
  const [activeFilter, setActiveFilter] = useState("ALL");
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    if (!isOpen) return;

    Promise.all([
      API.get("/transactions?limit=5").catch(() => ({ data: { transactions: [] } })),
      API.get("/profile/activity").catch(() => ({ data: { logs: [] } })),
    ]).then(([txRes, actRes]) => {
      const items = [];
      for (const tx of txRes.data?.transactions || []) {
        const isCredit = tx.type === "WALLET_TOPUP" || tx.type === "RECEIVED" || tx.type === "CASHBACK";
        items.push({
          id: `tx-${tx._id}`,
          title: isCredit ? `Credited ₹${tx.amount}` : `Paid ₹${tx.amount}`,
          description: tx.recipientName || tx.type,
          category: tx.type === "BILL_PAYMENT" ? "BILLS" : "PAYMENTS",
          timestamp: new Date(tx.createdAt).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }),
          icon: tx.type === "BILL_PAYMENT"
            ? <Zap size={17} className="text-warning" />
            : isCredit
            ? <ArrowDownLeft size={17} className="text-success" />
            : <Wallet size={17} style={{ color: "var(--color-primary)" }} />,
          read: false,
        });
      }

      for (const log of (actRes.data?.logs || []).slice(0, 4)) {
        items.push({
          id: `log-${log.id || log._id}`,
          title: log.action.replace(/_/g, " "),
          description: log.details,
          category: "SECURITY",
          timestamp: new Date(log.createdAt).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }),
          icon: <ShieldCheck size={17} className="text-success" />,
          read: true,
        });
      }

      if (items.length === 0) {
        items.push({
          id: "welcome-1",
          title: "Welcome to Palm Pay",
          description: "Enroll your palm biometrics and claim your ₹100 welcome scratch card in Rewards.",
          category: "SECURITY",
          timestamp: "Just now",
          icon: <ShieldCheck size={17} className="text-success" />,
          read: false,
        });
      }

      setNotifications(items);
    });
  }, [isOpen]);

  if (!isOpen) return null;

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const filtered =
    activeFilter === "ALL"
      ? notifications
      : notifications.filter((n) => n.category === activeFilter);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div
        className="drawer-panel"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Notification Center"
      >
        <div className="drawer-header">
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Bell size={19} />
            <h3 style={{ fontSize: "16px", fontWeight: "800" }}>Activity Feed</h3>
            {unreadCount > 0 && <span className="badge-pill badge-primary">{unreadCount} New</span>}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            {unreadCount > 0 && (
              <button className="btn-text-sm" onClick={markAllRead}>
                <Check size={14} /> Mark read
              </button>
            )}
            <button className="btn-icon" onClick={onClose} aria-label="Close notifications">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="drawer-filter-bar">
          {["ALL", "PAYMENTS", "SECURITY", "BILLS"].map((cat) => (
            <button
              key={cat}
              className={`pill-tab ${activeFilter === cat ? "active" : ""}`}
              onClick={() => setActiveFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="drawer-content">
          {filtered.length === 0 ? (
            <div className="empty-state-box">
              <Bell size={34} className="text-muted" />
              <h4>No alerts in this category</h4>
              <p>You're all caught up on account activity.</p>
            </div>
          ) : (
            filtered.map((item) => (
              <div key={item.id} className={`notification-item ${!item.read ? "unread" : ""}`}>
                <div className="notification-icon-box">{item.icon}</div>
                <div className="notification-text">
                  <div className="notification-title-row">
                    <strong>{item.title}</strong>
                    <span className="notification-time">
                      <Clock size={10} style={{ marginRight: "3px" }} />
                      {item.timestamp}
                    </span>
                  </div>
                  <p>{item.description}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
