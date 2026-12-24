import { Navigate, useNavigate, useLocation } from "react-router-dom";
import { CheckCircle2, Store, ArrowLeft, Printer, Receipt } from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";

export default function POSReceipt() {
  const navigate = useNavigate();
  const location = useLocation();

  const receiptData = (() => {
    if (location.state?.receipt) return location.state;
    try {
      const saved = JSON.parse(sessionStorage.getItem("palmPayPosReceipt") || "null");
      if (saved?.receipt) return saved;
    } catch {}
    return null;
  })();

  if (!receiptData) return <Navigate to="/pos" replace />;

  const receipt = receiptData.receipt;
  const merchantName = receiptData.merchantName;

  const formatCurrency = (val) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(val || 0);
  };

  return (
    <MobileFrame showBottomNav={true}>
      <Header title="Merchant POS Receipt" subtitle={merchantName} showBack={false} />

      <div style={{ maxWidth: "560px", margin: "0 auto" }}>
        <div className="orix-ticket-card">
          <div style={{ textAlign: "center", marginBottom: "6px" }}>
            <span className="orix-ticket-badge">
              <Receipt size={13} /> POS Receipt
            </span>
          </div>

          <div className="orix-ticket-divider" />

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "12px" }}>
            <div>
              <span style={{ fontSize: "11px", fontWeight: "700", opacity: 0.75, display: "block" }}>
                Paid By Customer
              </span>
              <strong style={{ fontSize: "20px", fontWeight: "800" }}>
                {receipt.customerName}
              </strong>
            </div>
            <div style={{ textAlign: "right" }}>
              <span style={{ fontSize: "11px", fontWeight: "700", opacity: 0.75, display: "block" }}>
                Total Bill
              </span>
              <strong style={{ fontSize: "24px", fontWeight: "800", fontFamily: "'JetBrains Mono', monospace" }}>
                {formatCurrency(receipt.amount)}
              </strong>
            </div>
          </div>

          <div className="orix-ticket-inner-plum" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", color: "#AED5D0" }}>Status</span>
              <span className="badge-pill badge-success" style={{ fontSize: "11px" }}>
                <CheckCircle2 size={12} style={{ marginRight: "4px" }} /> Authorized
              </span>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
              <span style={{ color: "#AED5D0" }}>Biometric Match</span>
              <strong style={{ color: "#FFE77A" }}>1:N Palm ID ({receipt.matchScore || 90}%)</strong>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
              <span style={{ color: "#AED5D0" }}>Transaction ID</span>
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: "700" }}>
                {receipt.transactionId}
              </span>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
              <span style={{ color: "#AED5D0" }}>Merchant Terminal</span>
              <strong>{merchantName}</strong>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid rgba(255,255,255,0.12)", paddingTop: "10px", fontSize: "13px" }}>
              <span style={{ color: "#AED5D0" }}>Remaining Customer Balance</span>
              <strong style={{ fontFamily: "'JetBrains Mono', monospace" }}>{formatCurrency(receipt.remainingBalance)}</strong>
            </div>
          </div>
        </div>

        <div className="orix-bottom-dock" style={{ marginTop: "16px", justifyContent: "space-between" }}>
          <button className="btn-primary" onClick={() => navigate("/pos")} style={{ fontSize: "12.5px", padding: "11px 12px", flex: 1 }}>
            <Store size={15} /> New Sale
          </button>
          <button className="btn-outline" onClick={() => window.print()} style={{ fontSize: "12.5px", padding: "11px 12px", width: "auto" }}>
            <Printer size={15} /> Print
          </button>
          <button className="btn-outline" onClick={() => navigate("/merchant")} style={{ fontSize: "12.5px", padding: "11px 12px", width: "auto" }}>
            <ArrowLeft size={15} /> Hub
          </button>
        </div>
      </div>
    </MobileFrame>
  );
}
