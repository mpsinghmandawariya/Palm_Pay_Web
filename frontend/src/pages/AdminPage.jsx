import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  CreditCard,
  Fingerprint,
  ShieldAlert,
  Search,
  CheckCircle2,
  RefreshCw,
  Clock,
  Lock,
  X,
} from "lucide-react";
import AdminLayout from "../components/AdminLayout";
import { SkeletonTable } from "../components/SkeletonLoader";
import { useToast } from "../context/ToastContext";
import API from "../services/api";

export default function AdminPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [searchUser, setSearchUser] = useState("");

  const fetchAdminData = async () => {
    try {
      setLoading(true);
      setForbidden(false);
      const response = await API.get("/admin/metrics");
      setData(response.data);
    } catch (err) {
      console.error(err);
      if (err.response?.status === 403) {
        setForbidden(true);
      } else {
        toast.error(err.response?.data?.message || "Failed to load admin metrics");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, []);

  const metrics = data?.metrics;
  const users = data?.users || [];
  const fraudAlerts = data?.fraudAlerts || [];
  const auditLogs = data?.auditLogs || [];
  const volumeSeries = data?.volumeSeries || [];

  const filteredUsers = users.filter(
    (u) =>
      u.name?.toLowerCase().includes(searchUser.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchUser.toLowerCase()) ||
      u.phone?.includes(searchUser)
  );

  const maxVol = Math.max(1, ...volumeSeries.map((d) => Number(d.volume || 0)));

  return (
    <AdminLayout
      title="Platform Operations & Risk Control"
      subtitle="Enterprise management console, biometric telemetry & fraud prevention"
    >
      {forbidden ? (
        <div className="enterprise-card-box" style={{ maxWidth: "460px", margin: "32px auto", textAlign: "center" }}>
          <div className="icon-badge-round" style={{ width: "54px", height: "54px", margin: "0 auto 12px", background: "var(--color-danger-bg)", color: "var(--color-danger)" }}>
            <Lock size={24} />
          </div>
          <h3 style={{ fontSize: "18px", fontWeight: "800", marginBottom: "6px" }}>Administrator Privileges Required</h3>
          <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "18px" }}>
            Only accounts with the <strong>admin</strong> role can inspect platform-wide user ledgers and fraud alerts.
          </p>
          <button className="btn-primary" style={{ width: "auto" }} onClick={() => navigate("/dashboard")}>
            Return to Wallet
          </button>
        </div>
      ) : (
        <>
          <div className="kpi-grid-container">
            <div className="kpi-metric-card">
              <div className="kpi-card-header">
                <span className="kpi-title">Enrolled Users</span>
                <div className="kpi-icon-box" style={{ background: "var(--accent-blue)", color: "var(--color-info)" }}>
                  <Users size={18} />
                </div>
              </div>
              <div className="kpi-value-row">
                <h3 className="kpi-number">{metrics?.totalUsers ?? 0}</h3>
                <span className="trend-badge positive">Live</span>
              </div>
              <span className="kpi-footnote">Registered Palm Pay accounts</span>
            </div>

            <div className="kpi-metric-card">
              <div className="kpi-card-header">
                <span className="kpi-title">Total Transactions</span>
                <div className="kpi-icon-box" style={{ background: "var(--accent-green)", color: "var(--color-success)" }}>
                  <CreditCard size={18} />
                </div>
              </div>
              <div className="kpi-value-row">
                <h3 className="kpi-number">{metrics?.totalTransactions ?? 0}</h3>
                <span className="trend-badge positive">Atomic</span>
              </div>
              <span className="kpi-footnote">Processed across web & POS</span>
            </div>

            <div className="kpi-metric-card">
              <div className="kpi-card-header">
                <span className="kpi-title">Palm Vectors</span>
                <div className="kpi-icon-box" style={{ background: "var(--accent-teal)", color: "var(--color-primary)" }}>
                  <Fingerprint size={18} />
                </div>
              </div>
              <div className="kpi-value-row">
                <h3 className="kpi-number">{metrics?.palmProfiles ?? 0}</h3>
                <span className="trend-badge positive">1280-d</span>
              </div>
              <span className="kpi-footnote">Irreversible biometric templates</span>
            </div>

            <div className="kpi-metric-card">
              <div className="kpi-card-header">
                <span className="kpi-title">Fraud Alerts</span>
                <div
                  className="kpi-icon-box"
                  style={{
                    background: (metrics?.activeFraudAlerts ?? 0) > 0 ? "var(--color-danger-bg)" : "var(--accent-green)",
                    color: (metrics?.activeFraudAlerts ?? 0) > 0 ? "var(--color-danger)" : "var(--color-success)",
                  }}
                >
                  <ShieldAlert size={18} />
                </div>
              </div>
              <div className="kpi-value-row">
                <h3 className="kpi-number" style={{ color: (metrics?.activeFraudAlerts ?? 0) > 0 ? "var(--color-danger)" : "var(--color-success)" }}>
                  {metrics?.activeFraudAlerts ?? 0}
                </h3>
                <span className={`trend-badge ${(metrics?.activeFraudAlerts ?? 0) > 0 ? "danger" : "positive"}`}>
                  {(metrics?.activeFraudAlerts ?? 0) > 0 ? "Flagged" : "Clear"}
                </span>
              </div>
              <span className="kpi-footnote">AI Risk Engine interventions</span>
            </div>
          </div>

          {/* 7-DAY LIVE VOLUME BAR CHART */}
          <div className="enterprise-card-box" style={{ marginBottom: "20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <div>
                <h3 style={{ fontSize: "16px", fontWeight: "800" }}>7-Day Transaction Volume</h3>
                <p style={{ fontSize: "12px", color: "var(--text-muted)" }}>Live daily aggregate across all channels</p>
              </div>
              <button className="btn-outline" onClick={fetchAdminData} style={{ width: "auto", padding: "6px 12px", fontSize: "12px" }}>
                <RefreshCw size={13} /> Refresh
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "10px", alignItems: "end", height: "140px", paddingTop: "12px" }}>
              {volumeSeries.map((day) => {
                const heightPct = Math.max(8, Math.round((Number(day.volume || 0) / maxVol) * 100));
                return (
                  <div key={day.date} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", height: "100%", justifyContent: "flex-end" }}>
                    <span style={{ fontSize: "10px", fontWeight: "700", color: "var(--text-muted)" }}>
                      {day.volume > 0 ? `₹${Math.round(day.volume)}` : "₹0"}
                    </span>
                    <div
                      style={{
                        width: "100%",
                        maxWidth: "38px",
                        height: `${heightPct}%`,
                        borderRadius: "8px 8px 4px 4px",
                        background: day.volume > 0 ? "var(--color-primary-gradient)" : "var(--bg-subtle)",
                        transition: "height 0.3s ease",
                      }}
                      title={`${day.date}: ₹${day.volume} (${day.count} tx)`}
                    />
                    <span style={{ fontSize: "11px", fontWeight: "700", color: "var(--text-secondary)" }}>{day.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "20px" }}>
            <div className="enterprise-card-box">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", gap: "10px" }}>
                <h3 style={{ fontSize: "15px", fontWeight: "800" }}>Users ({users.length})</h3>
                <div className="search-input-wrapper" style={{ flex: "1 1 200px", maxWidth: "260px" }}>
                  <Search size={14} className="search-icon" />
                  <input
                    type="text"
                    placeholder="Filter name/phone..."
                    value={searchUser}
                    onChange={(e) => setSearchUser(e.target.value)}
                    className="table-search-input"
                    aria-label="Filter users"
                  />
                  {searchUser && (
                    <button
                      type="button"
                      className="search-clear-btn"
                      aria-label="Clear user filter"
                      onClick={() => setSearchUser("")}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>

              {loading ? (
                <SkeletonTable rows={4} cols={3} />
              ) : (
                <div className="table-responsive">
                  <table className="enterprise-table">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Balance</th>
                        <th>Palm ID</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((u) => (
                        <tr key={u._id || u.email}>
                          <td>
                            <strong style={{ fontSize: "13px", display: "block" }}>{u.name}</strong>
                            <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                              {u.email} • {u.phone}
                            </span>
                          </td>
                          <td>
                            <strong>₹{Number(u.walletBalance || 0).toLocaleString("en-IN")}</strong>
                          </td>
                          <td>
                            {u.palmRegistered ? (
                              <span className="badge-pill badge-success">
                                <CheckCircle2 size={11} style={{ marginRight: "3px" }} /> Active
                              </span>
                            ) : (
                              <span className="badge-pill badge-neutral">Pending</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="enterprise-card-box">
              <h3 style={{ fontSize: "15px", fontWeight: "800", marginBottom: "12px" }}>
                Fraud Alerts ({fraudAlerts.length})
              </h3>
              {fraudAlerts.length === 0 ? (
                <div className="empty-state-box" style={{ padding: "24px 10px" }}>
                  <CheckCircle2 size={28} style={{ color: "var(--color-success)" }} />
                  <h4>All Clear</h4>
                  <p>No high-risk biometric alerts flagged.</p>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "260px", overflowY: "auto" }}>
                  {fraudAlerts.map((f) => (
                    <div key={f._id} className="audit-row-item">
                      <span className={`badge-pill ${f.riskLevel === "HIGH" ? "badge-danger" : "badge-warning"}`}>
                        {f.riskLevel} ({f.riskScore})
                      </span>
                      <div style={{ flex: 1 }}>
                        <p style={{ fontSize: "12px", fontWeight: "600" }}>{f.reason}</p>
                        <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                          Action: {f.actionTaken} • {new Date(f.createdAt).toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <h3 style={{ fontSize: "15px", fontWeight: "800", margin: "18px 0 10px" }}>Audit Trail</h3>
              {auditLogs.length === 0 ? (
                <p style={{ fontSize: "12px", color: "var(--text-muted)" }}>No audit events logged yet.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "4px", maxHeight: "240px", overflowY: "auto" }}>
                  {auditLogs.map((log, idx) => (
                    <div key={log._id || idx} className="audit-row-item">
                      <div className="audit-action-chip">{log.action}</div>
                      <div style={{ flex: 1 }}>
                        <p style={{ fontSize: "12px" }}>{log.details}</p>
                        <span style={{ fontSize: "10.5px", color: "var(--text-muted)", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                          <Clock size={10} /> {new Date(log.createdAt).toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
