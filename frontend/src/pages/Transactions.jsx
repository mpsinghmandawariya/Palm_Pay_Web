import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Download,
  Fingerprint,
  Plus,
  Store,
  Inbox,
  ArrowDownLeft,
  Send,
  Zap,
  Landmark,
  Gift,
  Receipt,
  X,
  ArrowUpDown,
} from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";
import { SkeletonTransactionList } from "../components/SkeletonLoader";
import { useToast } from "../context/ToastContext";
import API from "../services/api";

const CREDIT_TYPES = new Set(["WALLET_TOPUP", "RECEIVED", "CASHBACK"]);

export default function Transactions() {
  const navigate = useNavigate();
  const toast = useToast();

  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("DATE_DESC"); // DATE_DESC | DATE_ASC | AMT_DESC | AMT_ASC
  const [selectedTx, setSelectedTx] = useState(null);

  const loadTransactions = async () => {
    try {
      setLoading(true);
      setLoadError("");
      const response = await API.get("/transactions?limit=100");
      setTransactions(response.data.transactions || []);
    } catch (err) {
      const msg = err.response?.data?.message || "Unable to load transactions";
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransactions();
  }, []);

  const formatCurrency = (val) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(val || 0);
  };

  const totalIn = transactions
    .filter((t) => CREDIT_TYPES.has(t.type) && t.status !== "FAILED")
    .reduce((s, t) => s + Number(t.amount || 0), 0);

  const totalOut = transactions
    .filter((t) => !CREDIT_TYPES.has(t.type) && t.status !== "FAILED")
    .reduce((s, t) => s + Number(t.amount || 0), 0);

  const exportCSV = () => {
    if (transactions.length === 0) {
      toast.info("No transaction records to export");
      return;
    }

    const headers = ["Transaction ID", "Date", "Recipient / Title", "Type", "Category", "Amount (INR)", "Auth Method", "Status"];
    const rows = transactions.map((t) => [
      t.transactionId || t._id,
      new Date(t.createdAt).toISOString(),
      `"${(t.recipientName || "").replace(/"/g, '""')}"`,
      t.type,
      t.category || "General",
      t.amount,
      t.authMethod || "WALLET",
      t.status || "SUCCESS",
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `PalmPay_Ledger_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Transaction statement exported as CSV!");
  };

  const filtered = transactions
    .filter((tx) => {
      const match =
        (tx.recipientName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (tx.transactionId || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (tx.note || "").toLowerCase().includes(searchTerm.toLowerCase());
      if (typeFilter === "ALL") return match;
      return match && tx.type === typeFilter;
    })
    .sort((a, b) => {
      if (sortBy === "DATE_ASC") return new Date(a.createdAt) - new Date(b.createdAt);
      if (sortBy === "AMT_DESC") return Number(b.amount) - Number(a.amount);
      if (sortBy === "AMT_ASC") return Number(a.amount) - Number(b.amount);
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

  const renderTxMeta = (tx) => {
    const isCredit = CREDIT_TYPES.has(tx.type);
    let icon = <Fingerprint size={17} />;
    let avatarBg = "var(--accent-indigo)";
    let iconColor = "var(--color-primary)";

    if (tx.type === "WALLET_TOPUP") {
      icon = <Plus size={17} />;
      avatarBg = "var(--color-success-bg)";
      iconColor = "var(--color-success)";
    } else if (tx.type === "RECEIVED") {
      icon = <ArrowDownLeft size={17} />;
      avatarBg = "var(--color-success-bg)";
      iconColor = "var(--color-success)";
    } else if (tx.type === "CASHBACK") {
      icon = <Gift size={17} />;
      avatarBg = "var(--accent-amber)";
      iconColor = "var(--color-warning)";
    } else if (tx.type === "WITHDRAWAL") {
      icon = <Landmark size={17} />;
      avatarBg = "var(--accent-purple)";
      iconColor = "var(--color-primary)";
    } else if (tx.type === "BILL_PAYMENT") {
      icon = <Zap size={17} />;
      avatarBg = "var(--accent-blue)";
      iconColor = "var(--color-info)";
    } else if (tx.type === "POS_PAYMENT") {
      icon = <Store size={17} />;
      avatarBg = "var(--color-primary-gradient)";
      iconColor = "#ffffff";
    } else if (tx.type === "TRANSFER") {
      icon = <Send size={16} />;
      avatarBg = "var(--accent-blue)";
      iconColor = "var(--color-info)";
    }

    return { isCredit, icon, avatarBg, iconColor };
  };

  return (
    <MobileFrame showBottomNav={true}>
      <Header
        title="Passbook & Financial Ledger"
        subtitle={`${transactions.length} recorded entries • Sortable statement & CSV export`}
        showBack={true}
        backTo="/dashboard"
        rightActions={
          <button className="btn-icon" onClick={exportCSV} title="Download CSV Statement" aria-label="Download CSV Statement">
            <Download size={17} />
          </button>
        }
      />

      <div className="kpi-grid-container" style={{ marginBottom: "16px" }}>
        <div className="kpi-metric-card">
          <span className="kpi-title">Total Money In</span>
          <h3 className="kpi-number" style={{ color: "var(--color-success)", marginTop: "4px" }}>
            + {formatCurrency(totalIn)}
          </h3>
          <span className="kpi-footnote">Top-ups, P2P received & cashback</span>
        </div>
        <div className="kpi-metric-card">
          <span className="kpi-title">Total Money Out</span>
          <h3 className="kpi-number" style={{ marginTop: "4px" }}>
            - {formatCurrency(totalOut)}
          </h3>
          <span className="kpi-footnote">Transfers, bills, POS & withdrawals</span>
        </div>
        <div className="kpi-metric-card">
          <span className="kpi-title">Net Cashflow</span>
          <h3 className="kpi-number" style={{ color: totalIn - totalOut >= 0 ? "var(--color-primary)" : "var(--color-warning)", marginTop: "4px" }}>
            {formatCurrency(totalIn - totalOut)}
          </h3>
          <span className="kpi-footnote">Settled wallet cashflow</span>
        </div>
      </div>

      <div className="enterprise-card-box" style={{ marginBottom: "16px" }}>
        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center", marginBottom: "12px" }}>
          <div className="search-input-wrapper" style={{ flex: "1 1 260px" }}>
            <Search size={16} className="search-icon" />
            <input
              type="text"
              placeholder="Search payees, notes, or TX ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="form-input"
              style={{ paddingLeft: "38px", paddingRight: "36px" }}
              aria-label="Search transactions"
            />
            {searchTerm && (
              <button
                type="button"
                className="search-clear-btn"
                aria-label="Clear transaction search"
                onClick={() => setSearchTerm("")}
              >
                <X size={13} />
              </button>
            )}
          </div>
          <button className="btn-outline" style={{ width: "auto" }} onClick={exportCSV}>
            <Download size={15} /> Export CSV
          </button>
        </div>

        <div className="drawer-filter-bar" style={{ padding: 0, borderBottom: "none" }}>
          {[
            { key: "ALL", label: "All" },
            { key: "TRANSFER", label: "Sent" },
            { key: "RECEIVED", label: "Received" },
            { key: "PALM_PAYMENT", label: "Palm Pay" },
            { key: "BILL_PAYMENT", label: "Bills" },
            { key: "POS_PAYMENT", label: "POS" },
            { key: "WALLET_TOPUP", label: "Top-Up" },
            { key: "WITHDRAWAL", label: "Withdraw" },
            { key: "CASHBACK", label: "Cashback" },
          ].map((tab) => (
            <button
              key={tab.key}
              className={`pill-tab ${typeFilter === tab.key ? "active" : ""}`}
              onClick={() => setTypeFilter(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loadError && (
        <div className="enterprise-card-box" style={{ marginBottom: "16px", borderLeft: "4px solid var(--color-danger)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          <span style={{ fontSize: "13px", fontWeight: "700", color: "var(--color-danger)" }}>{loadError}</span>
          <button type="button" className="btn-outline" style={{ width: "auto", padding: "7px 14px", fontSize: "12px" }} onClick={loadTransactions}>
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <SkeletonTransactionList count={5} />
      ) : filtered.length === 0 ? (
        <div className="enterprise-card-box empty-state-box">
          <Inbox size={40} className="text-muted" />
          <h4>No matching transactions</h4>
          <p style={{ marginBottom: "16px" }}>
            Make your first contactless palm payment or adjust your filters.
          </p>
          <button className="btn-primary" style={{ width: "auto" }} onClick={() => navigate("/pay")}>
            Pay with Palm
          </button>
        </div>
      ) : (
        <>
          {/* DESKTOP INTERACTIVE WEB DATA TABLE */}
          <div className="enterprise-card-box web-passbook-table-wrap">
            <div className="table-responsive">
              <table className="enterprise-table">
                <thead>
                  <tr>
                    <th>Description / Payee</th>
                    <th>Category</th>
                    <th
                      className="web-sortable-th"
                      onClick={() => setSortBy((s) => (s === "DATE_DESC" ? "DATE_ASC" : "DATE_DESC"))}
                    >
                      Date & Time <ArrowUpDown size={11} style={{ verticalAlign: "-1px" }} />
                    </th>
                    <th>Auth Method</th>
                    <th
                      className="web-sortable-th"
                      onClick={() => setSortBy((s) => (s === "AMT_DESC" ? "AMT_ASC" : "AMT_DESC"))}
                    >
                      Amount <ArrowUpDown size={11} style={{ verticalAlign: "-1px" }} />
                    </th>
                    <th>Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((tx) => {
                    const { isCredit, icon, avatarBg, iconColor } = renderTxMeta(tx);
                    return (
                      <tr key={tx._id || tx.transactionId} style={{ cursor: "pointer" }} onClick={() => setSelectedTx(tx)}>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <div className="tx-avatar" style={{ width: "36px", height: "36px", background: avatarBg, color: iconColor }}>
                              {icon}
                            </div>
                            <div>
                              <strong style={{ fontSize: "13px", display: "block" }}>{tx.recipientName || tx.type}</strong>
                              <span style={{ fontSize: "11px", color: "var(--text-muted)", fontFamily: "JetBrains Mono, monospace" }}>
                                {tx.transactionId || tx._id}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="badge-pill badge-neutral">{tx.category || tx.type?.replace(/_/g, " ")}</span>
                        </td>
                        <td style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                          {new Date(tx.createdAt).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </td>
                        <td>
                          <span className="badge-pill badge-success" style={{ fontSize: "10.5px" }}>
                            {tx.authMethod || "WALLET"}{tx.matchScore ? ` (${tx.matchScore}%)` : ""}
                          </span>
                        </td>
                        <td>
                          <strong style={{ fontSize: "14px", color: isCredit ? "var(--color-success)" : "var(--text-primary)" }}>
                            {isCredit ? "+ " : "- "}
                            {formatCurrency(tx.amount)}
                          </strong>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn-text-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTx(tx);
                            }}
                          >
                            <Receipt size={13} /> View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* MOBILE CARD LIST FALLBACK */}
          <div className="web-passbook-mobile-cards">
            {filtered.map((tx) => {
              const { isCredit, icon, avatarBg, iconColor } = renderTxMeta(tx);
              return (
                <div key={tx._id || tx.transactionId} className="tx-compact-item" onClick={() => setSelectedTx(tx)}>
                  <div className="tx-compact-left">
                    <div className="tx-avatar" style={{ background: avatarBg, color: iconColor }}>
                      {icon}
                    </div>
                    <div className="tx-compact-info">
                      <h5>{tx.recipientName || tx.type}</h5>
                      <span>
                        {new Date(tx.createdAt).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  </div>
                  <div className="tx-compact-amount" style={{ color: isCredit ? "var(--color-success)" : "var(--text-primary)" }}>
                    {isCredit ? "+ " : "- "}
                    {formatCurrency(tx.amount)}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {selectedTx && (
        <div className="modal-backdrop" onClick={() => setSelectedTx(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" style={{ textAlign: "left" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Receipt size={18} style={{ color: "var(--color-primary)" }} />
                <strong style={{ fontSize: "15px" }}>Transaction Receipt</strong>
              </div>
              <button className="btn-icon" onClick={() => setSelectedTx(null)} aria-label="Close receipt">
                <X size={16} />
              </button>
            </div>

            <div style={{ textAlign: "center", padding: "10px 0 14px", borderBottom: "1px dashed var(--border-medium)" }}>
              <span className="badge-pill badge-success" style={{ marginBottom: "6px" }}>
                {selectedTx.status || "SUCCESS"}
              </span>
              <h2 style={{ fontSize: "28px", fontWeight: "800" }}>{formatCurrency(selectedTx.amount)}</h2>
              <p style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "2px" }}>
                {selectedTx.recipientName}
              </p>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "9px", padding: "14px 0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                <span className="text-muted">Transaction ID</span>
                <strong style={{ fontFamily: "JetBrains Mono, monospace" }}>{selectedTx.transactionId || selectedTx._id}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                <span className="text-muted">Type</span>
                <strong>{selectedTx.type?.replace(/_/g, " ")}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                <span className="text-muted">Category</span>
                <strong>{selectedTx.category || "General"}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                <span className="text-muted">Timestamp</span>
                <strong>{new Date(selectedTx.createdAt).toLocaleString("en-IN")}</strong>
              </div>
              {selectedTx.authMethod && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                  <span className="text-muted">Auth Method</span>
                  <strong style={{ color: "var(--color-success)" }}>
                    {selectedTx.authMethod}{selectedTx.matchScore ? ` (${selectedTx.matchScore}% Match)` : ""}
                  </strong>
                </div>
              )}
              {selectedTx.note && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                  <span className="text-muted">Note</span>
                  <strong>{selectedTx.note}</strong>
                </div>
              )}
            </div>

            <button className="btn-primary" onClick={() => setSelectedTx(null)}>Done</button>
          </div>
        </div>
      )}
    </MobileFrame>
  );
}
