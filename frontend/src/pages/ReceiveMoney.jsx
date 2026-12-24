import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { QrCode, Copy, Check, Share2, Download, ShieldCheck } from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";
import { useToast } from "../context/ToastContext";
import API from "../services/api";

export default function ReceiveMoney() {
  const toast = useToast();

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("palmPayUser") || "null");
    } catch {
      return null;
    }
  });
  const [requestedAmount, setRequestedAmount] = useState("");
  const [qrUrl, setQrUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    API.get("/wallet")
      .then((res) => setUser(res.data.user))
      .catch((err) => console.error(err));
  }, []);

  const phone = user?.phone || "9876543210";
  const name = user?.name || "Palm Pay User";
  const upiId = `palmpay.${phone}@wallet`;

  useEffect(() => {
    const amt = Number(requestedAmount);
    const payload = JSON.stringify({
      type: "PALMPAY_PAYMENT",
      phone,
      name,
      amount: amt > 0 ? amt : null,
    });
    QRCode.toDataURL(payload, {
      width: 280,
      margin: 2,
      color: { dark: "#183A1D", light: "#FFFFFF" },
    })
      .then(setQrUrl)
      .catch(() => {});
  }, [phone, name, requestedAmount]);

  const copyUpiId = () => {
    navigator.clipboard.writeText(upiId);
    setCopied(true);
    toast.success("Wallet Payment ID copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    if (!qrUrl) return;
    const a = document.createElement("a");
    a.href = qrUrl;
    a.download = `PalmPay_QR_${phone}.png`;
    a.click();
    toast.success("QR Code downloaded!");
  };

  const handleShare = async () => {
    const amt = Number(requestedAmount);
    const origin = typeof window !== "undefined" ? window.location.origin : "https://palmpay.internal";
    const link = `${origin}/pay?phone=${phone}${amt > 0 ? `&amount=${amt}` : ""}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `Pay ${name} on Palm Pay`, text: `Pay ${name}`, url: link });
        return;
      } catch {}
    }
    navigator.clipboard.writeText(link);
    toast.success("Payment link copied to clipboard!");
  };

  return (
    <MobileFrame showBottomNav={true}>
      <Header
        title="Receive Money & QR Code"
        subtitle="Share your personal payment QR or Palm Pay VPA"
        showBack={true}
        backTo="/dashboard"
      />

      <div className="web-two-col">
        <div className="enterprise-card-box" style={{ textAlign: "center", padding: "28px" }}>
          <div className="receive-qr-box" style={{ maxWidth: "320px" }}>
            <div style={{ marginBottom: "12px" }}>
              <strong style={{ fontSize: "17px", display: "block" }}>{name}</strong>
              <span className="badge-pill badge-success" style={{ marginTop: "5px" }}>
                <ShieldCheck size={11} style={{ marginRight: "4px" }} /> +91 {phone}
              </span>
            </div>

            <div className="receive-qr-inner" style={{ width: "220px", height: "220px" }}>
              {qrUrl ? (
                <img src={qrUrl} alt="Receive Payment QR" style={{ width: "200px", height: "200px", display: "block" }} />
              ) : (
                <QrCode size={120} color="#063834" />
              )}
            </div>

            <div style={{ marginTop: "14px" }}>
              <span style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                Your Palm Pay VPA
              </span>
              <strong style={{ fontSize: "13.5px", fontFamily: "monospace", display: "block", marginTop: "3px" }}>
                {upiId}
              </strong>
            </div>
          </div>
        </div>

        <div className="enterprise-card-box" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div>
            <h3 style={{ fontSize: "16px", fontWeight: "800", marginBottom: "4px" }}>Customize & Share QR</h3>
            <p style={{ fontSize: "13px", color: "var(--text-muted)" }}>
              Optionally lock in an exact rupee amount—when scanned, the sender's amount auto-fills.
            </p>
          </div>

          <div>
            <label className="input-label">Request Specific Amount (Optional)</label>
            <div style={{ display: "flex", gap: "8px" }}>
              <input
                type="number"
                min="1"
                placeholder="e.g. 500"
                value={requestedAmount}
                onChange={(e) => setRequestedAmount(e.target.value)}
                className="form-input"
              />
              {requestedAmount && (
                <button type="button" className="btn-outline" style={{ width: "auto" }} onClick={() => setRequestedAmount("")}>
                  Clear
                </button>
              )}
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
            <button className="btn-primary" onClick={handleDownload} style={{ padding: "11px 10px", fontSize: "12.5px" }}>
              <Download size={14} /> Save QR
            </button>

            <button className="btn-outline" onClick={copyUpiId} style={{ padding: "11px 10px", fontSize: "12.5px" }}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? "Copied" : "Copy VPA"}
            </button>

            <button className="btn-outline" onClick={handleShare} style={{ padding: "11px 10px", fontSize: "12.5px" }}>
              <Share2 size={14} /> Share
            </button>
          </div>
        </div>
      </div>
    </MobileFrame>
  );
}
