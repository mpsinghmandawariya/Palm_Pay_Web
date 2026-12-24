import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";

export default function TermsOfService() {
  const navigate = useNavigate();
  const isLoggedIn = Boolean(localStorage.getItem("palmPayToken"));

  return (
    <MobileFrame showBottomNav={isLoggedIn}>
      <Header
        title="Terms of Service"
        subtitle="Platform Disclaimer & Technical Scope"
        showBack={true}
        backTo={isLoggedIn ? "/profile" : "/"}
      />

      <div className="web-two-col" style={{ marginBottom: "20px" }}>
        <div className="enterprise-card-box" style={{ borderLeft: "4px solid var(--color-info)" }}>
          <h4 style={{ fontSize: "15px", fontWeight: "800", marginBottom: "8px" }}>1. Demonstration Scope</h4>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px", lineHeight: "1.6", margin: 0 }}>
            Palm Pay is an enterprise biometric payment and identity web platform showcasing contactless computer-vision authentication, P2P transfers, split bills, BBPS utilities, and 1:N Merchant POS checkout.
          </p>
        </div>

        <div className="enterprise-card-box" style={{ borderLeft: "4px solid var(--color-success)" }}>
          <h4 style={{ fontSize: "15px", fontWeight: "800", marginBottom: "8px" }}>2. Digital Wallet & Simulated Currency</h4>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px", lineHeight: "1.6", margin: 0 }}>
            Balances shown (₹ INR) represent simulated sandbox funds within an atomic MongoDB ledger. No real bank currency is transferred or debited.
          </p>
        </div>

        <div className="enterprise-card-box" style={{ borderLeft: "4px solid var(--color-primary)" }}>
          <h4 style={{ fontSize: "15px", fontWeight: "800", marginBottom: "8px" }}>3. Security & Biometric Rights</h4>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px", lineHeight: "1.6", margin: 0 }}>
            Users may revoke consent and permanently erase their stored 1280-d mathematical palm templates at any time from Profile or Security Center.
          </p>
        </div>
      </div>

      <button className="btn-outline" style={{ width: "auto" }} onClick={() => navigate(-1)}>
        <ArrowLeft size={16} /> Return
      </button>
    </MobileFrame>
  );
}
