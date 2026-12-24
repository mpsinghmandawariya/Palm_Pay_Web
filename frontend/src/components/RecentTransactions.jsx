import { useNavigate } from "react-router-dom";
import { Plus, ArrowUpRight, Zap, Fingerprint, ChevronRight, Inbox, ArrowDownLeft, Gift } from "lucide-react";

const CREDIT_TYPES = new Set(["WALLET_TOPUP", "RECEIVED", "CASHBACK"]);

export default function RecentTransactions({ transactions = [], limit = 4 }) {
  const navigate = useNavigate();

  const formatCurrency = (val) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(val || 0);
  };

  const displayList = transactions.slice(0, limit);

  return (
    <div className="recent-tx-container">
      <div className="section-header-row">
        <h3>Recent Transactions</h3>
        <button className="btn-link" onClick={() => navigate("/transactions")}>
          See All <ChevronRight size={14} />
        </button>
      </div>

      {displayList.length === 0 ? (
        <div
          className="tx-compact-item empty"
          onClick={() => navigate("/pay")}
          role="button"
          tabIndex={0}
        >
          <div className="tx-compact-left">
            <div className="tx-avatar" style={{ background: "var(--bg-subtle)" }}>
              <Inbox size={18} className="text-muted" />
            </div>
            <div className="tx-compact-info">
              <h5>No transactions recorded</h5>
              <span>Tap to make your first contactless payment</span>
            </div>
          </div>
          <ChevronRight size={16} className="text-muted" />
        </div>
      ) : (
        displayList.map((tx) => {
          const isCredit = CREDIT_TYPES.has(tx.type);
          let icon = <Fingerprint size={18} />;
          let avatarBg = "var(--accent-teal)";
          let iconColor = "var(--color-primary)";

          if (tx.type === "WALLET_TOPUP") {
            icon = <Plus size={18} />;
            avatarBg = "var(--color-success-bg)";
            iconColor = "var(--color-success)";
          } else if (tx.type === "RECEIVED") {
            icon = <ArrowDownLeft size={18} />;
            avatarBg = "var(--color-success-bg)";
            iconColor = "var(--color-success)";
          } else if (tx.type === "CASHBACK") {
            icon = <Gift size={18} />;
            avatarBg = "var(--accent-amber)";
            iconColor = "var(--color-warning)";
          } else if (tx.type === "WITHDRAWAL") {
            icon = <ArrowUpRight size={18} />;
            avatarBg = "var(--accent-purple)";
            iconColor = "var(--color-primary)";
          } else if (tx.type === "BILL_PAYMENT") {
            icon = <Zap size={18} />;
            avatarBg = "var(--accent-blue)";
            iconColor = "var(--color-info)";
          }

          const title = tx.recipientName || "Palm Biometric Payment";

          return (
            <div
              key={tx._id || tx.transactionId}
              className="tx-compact-item"
              onClick={() => navigate("/transactions")}
              role="button"
              tabIndex={0}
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
                      year: "numeric",
                    })}{" "}
                    • {tx.category || "Payment"}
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
  );
}
