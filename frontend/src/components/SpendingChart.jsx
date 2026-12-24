import { useState } from "react";
import { TrendingUp } from "lucide-react";

const INFLOW_TYPES = new Set(["WALLET_TOPUP", "RECEIVED", "CASHBACK"]);

export default function SpendingChart({ transactions = [] }) {
  const [activeKey, setActiveKey] = useState(null);

  const outgoing = transactions.filter(
    (t) => !INFLOW_TYPES.has(t.type) && t.status !== "FAILED"
  );

  let bills = 0;
  let transfers = 0;
  let merchantPos = 0;
  let savings = 0;

  for (const t of outgoing) {
    const amt = Number(t.amount || 0);
    if (t.category === "Savings") {
      savings += amt;
    } else if (t.type === "BILL_PAYMENT" || t.category === "AutoPay" || t.category === "Bills & Utilities") {
      bills += amt;
    } else if (t.type === "POS_PAYMENT" || t.type === "PALM_PAYMENT") {
      merchantPos += amt;
    } else {
      transfers += amt;
    }
  }

  const totalSpent = bills + transfers + merchantPos + savings;

  const categories = [
    { key: "bills", label: "Bills & AutoPay", color: "#2C5F2D", amount: bills },
    { key: "transfers", label: "P2P & Bank", color: "#FB674F", amount: transfers },
    { key: "pos", label: "Merchant & POS", color: "#FFBF00", amount: merchantPos },
    { key: "savings", label: "Savings Pots", color: "#B76E79", amount: savings },
  ];

  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  let cumulativePct = 0;

  const activeCategory = categories.find((c) => c.key === activeKey);
  const centerTitle = activeCategory ? activeCategory.label : "Total Spent";
  const centerValue = activeCategory ? activeCategory.amount : totalSpent;

  return (
    <div className="analytics-card-widget">
      <div className="analytics-header">
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div className="icon-badge-round" style={{ background: "var(--accent-teal)", color: "var(--color-primary)" }}>
            <TrendingUp size={17} />
          </div>
          <div>
            <h4 style={{ fontSize: "14px", fontWeight: "800" }}>Spending Analytics</h4>
            <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
              {outgoing.length > 0 ? "Hover or tap a slice to inspect" : "Live spend breakdown"}
            </span>
          </div>
        </div>
        <strong style={{ fontSize: "15px", fontWeight: "800" }}>
          ₹{totalSpent.toLocaleString("en-IN")}
        </strong>
      </div>

      {totalSpent === 0 ? (
        <p style={{ fontSize: "12px", color: "var(--text-muted)", textAlign: "center", padding: "12px 0" }}>
          Make your first payment or bill recharge to unlock interactive spend insights.
        </p>
      ) : (
        <div className="donut-layout">
          <div className="donut-svg-wrap">
            <svg width="132" height="132" viewBox="0 0 132 132">
              <circle
                cx="66"
                cy="66"
                r={radius}
                fill="none"
                stroke="var(--bg-subtle)"
                strokeWidth="15"
              />
              {categories
                .filter((c) => c.amount > 0)
                .map((c) => {
                  const pct = c.amount / totalSpent;
                  const dashLen = pct * circumference;
                  const offset = -cumulativePct * circumference;
                  cumulativePct += pct;
                  const isActive = activeKey === c.key;
                  return (
                    <circle
                      key={c.key}
                      cx="66"
                      cy="66"
                      r={radius}
                      fill="none"
                      stroke={c.color}
                      strokeWidth={isActive ? 19 : 15}
                      strokeDasharray={`${dashLen} ${circumference}`}
                      strokeDashoffset={offset}
                      transform="rotate(-90 66 66)"
                      style={{ cursor: "pointer", transition: "stroke-width 0.2s ease" }}
                      onMouseEnter={() => setActiveKey(c.key)}
                      onMouseLeave={() => setActiveKey(null)}
                      onClick={() => setActiveKey((prev) => (prev === c.key ? null : c.key))}
                    />
                  );
                })}
            </svg>
            <div className="donut-center-label">
              <span style={{ fontSize: "10px", color: "var(--text-muted)", fontWeight: "700", maxWidth: "74px", lineHeight: 1.2 }}>
                {centerTitle}
              </span>
              <strong style={{ fontSize: "13px", fontWeight: "800", marginTop: "2px" }}>
                ₹{centerValue.toLocaleString("en-IN")}
              </strong>
            </div>
          </div>

          <div className="interactive-legend-list">
            {categories.map((c) => {
              const pct = totalSpent > 0 ? Math.round((c.amount / totalSpent) * 100) : 0;
              return (
                <div
                  key={c.key}
                  className={`interactive-legend-row ${activeKey === c.key ? "active" : ""}`}
                  onMouseEnter={() => setActiveKey(c.key)}
                  onMouseLeave={() => setActiveKey(null)}
                  onClick={() => setActiveKey((prev) => (prev === c.key ? null : c.key))}
                >
                  <span className="legend-dot" style={{ backgroundColor: c.color }} />
                  <span className="legend-label">{c.label}</span>
                  <span style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: "600" }}>{pct}%</span>
                  <span className="legend-val">₹{c.amount.toLocaleString("en-IN")}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
