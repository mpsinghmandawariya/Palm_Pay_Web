import { useNavigate } from "react-router-dom";
import { ShieldCheck, ArrowLeft, Lock, Trash2, EyeOff, CheckCircle } from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";

export default function PrivacyPolicy() {
  const navigate = useNavigate();
  const isLoggedIn = Boolean(localStorage.getItem("palmPayToken"));

  return (
    <MobileFrame showBottomNav={isLoggedIn}>
      <Header
        title="Biometric Data Privacy Policy"
        subtitle="GDPR Article 9 & Illinois BIPA Compliance"
        showBack={true}
        backTo={isLoggedIn ? "/profile" : "/"}
      />

      <div className="web-two-col" style={{ marginBottom: "20px" }}>
        <div className="enterprise-card-box">
          <h4 style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "15px", fontWeight: "800", marginBottom: "8px" }}>
            <EyeOff size={17} style={{ color: "var(--color-info)" }} /> 1. Zero Raw Image Storage
          </h4>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px", lineHeight: "1.6", margin: 0 }}>
            Palm Pay operates strictly on <strong>mathematical template extraction</strong>. When you scan your palm, the camera frame is processed in volatile memory only for the fraction of a second required to generate a 1280-dimensional feature vector. The raw photograph is <strong>never written to disk or the database</strong>.
          </p>
        </div>

        <div className="enterprise-card-box">
          <h4 style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "15px", fontWeight: "800", marginBottom: "8px" }}>
            <Lock size={17} style={{ color: "var(--color-success)" }} /> 2. Irreversible Mathematical Templates
          </h4>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px", lineHeight: "1.6", margin: 0 }}>
            Stored biometric embeddings are L2-normalized spatial texture vectors (LBP, HOG, Gabor). It is computationally impossible to reconstruct an original palm photograph from these numeric vectors.
          </p>
        </div>

        <div className="enterprise-card-box">
          <h4 style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "15px", fontWeight: "800", marginBottom: "8px" }}>
            <Trash2 size={17} style={{ color: "var(--color-danger)" }} /> 3. Right to Erasure (GDPR Art. 17)
          </h4>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px", lineHeight: "1.6", margin: 0 }}>
            You maintain full sovereignty over your biometric data. Selecting <strong>Delete Palm Data</strong> in Profile or <strong>Revoke</strong> in Security executes an immediate database deletion (`DELETE /api/palm`), permanently removing your 1280-d template.
          </p>
        </div>

        <div className="enterprise-card-box">
          <h4 style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "15px", fontWeight: "800", marginBottom: "8px" }}>
            <CheckCircle size={17} style={{ color: "var(--color-primary)" }} /> 4. Merchant Data Isolation
          </h4>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px", lineHeight: "1.6", margin: 0 }}>
            Merchant POS terminals receive only a match confirmation and customer name. Merchants never have access to your biometric vectors, wallet keys, or PIN credentials.
          </p>
        </div>
      </div>

      <button className="btn-outline" style={{ width: "auto" }} onClick={() => navigate(-1)}>
        <ArrowLeft size={16} /> Return
      </button>
    </MobileFrame>
  );
}
