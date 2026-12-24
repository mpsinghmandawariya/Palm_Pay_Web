import { useRef, useState, useEffect } from "react";
import { useNavigate, useLocation, Navigate } from "react-router-dom";
import Webcam from "react-webcam";
import confetti from "canvas-confetti";
import {
  Fingerprint,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Camera,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  Receipt,
} from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";
import PinDigitInput from "../components/PinDigitInput";
import { SuccessVictoryIllustration } from "../components/Illustrations";
import { useToast } from "../context/ToastContext";
import API from "../services/api";

const DRAFT_KEY = "palmPayCheckoutDraft";

export default function PayScan() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const webcamRef = useRef(null);

  const initialDraft = (() => {
    if (location.state?.amount) {
      return location.state;
    }
    try {
      const saved = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null");
      if (saved?.amount) return saved;
    } catch {}
    return null;
  })();

  useEffect(() => {
    if (location.state?.amount) {
      try {
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify(location.state));
      } catch {}
    }
  }, [location.state]);

  const amount = initialDraft?.amount || 0;
  const recipientName = initialDraft?.recipientName || "Merchant / Payee";
  const recipientPhone = initialDraft?.recipientPhone || null;
  const category = initialDraft?.category || "Retail";
  const note = initialDraft?.note || "";

  const [stage, setStage] = useState("IDLE"); // 'IDLE' | 'DETECTING' | 'PALM_DETECTED' | 'VERIFYING' | 'SUCCESS' | 'FAILED' | 'PIN'
  const [statusMessage, setStatusMessage] = useState("Place your open palm inside the optical reticle");
  const [matchScore, setMatchScore] = useState(null);
  const [paymentResult, setPaymentResult] = useState(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [error, setError] = useState("");
  const [shakeError, setShakeError] = useState(false);

  const [pin, setPin] = useState("");
  const [pinLoading, setPinLoading] = useState(false);

  const triggerShake = () => {
    setShakeError(true);
    setTimeout(() => setShakeError(false), 500);
  };

  const celebrate = () => {
    try {
      confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
    } catch {}
  };

  const formatCurrency = (val) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(val || 0);
  };

  const captureAndVerify = async () => {
    setError("");

    if (!webcamRef.current) {
      setError("Camera is initializing. Please wait...");
      return;
    }

    const image = webcamRef.current.getScreenshot();
    if (!image) {
      setError("Unable to capture palm frame. Verify lighting or use PIN.");
      triggerShake();
      return;
    }

    try {
      setStage("DETECTING");
      setStatusMessage("Detecting hand landmarks...");
      await new Promise((r) => setTimeout(r, 300));

      setStage("PALM_DETECTED");
      setStatusMessage("Palm ROI captured ✓");
      await new Promise((r) => setTimeout(r, 240));

      setStage("VERIFYING");
      setStatusMessage("Verifying 1280-d embedding & liveness...");

      const response = await API.post("/payment/pay", {
        amount: Number(amount),
        image,
        recipientName,
        recipientPhone,
        category,
        note,
      });

      if (response.data?.success) {
        const payment = response.data.payment;
        sessionStorage.removeItem(DRAFT_KEY);
        setMatchScore(payment.matchScore ?? null);
        setStatusMessage(`${payment.matchScore ?? 0}% Match`);
        setPaymentResult(payment);
        setStage("SUCCESS");
        celebrate();
        toast.success("✓ Biometric payment authorized!");
      } else {
        throw new Error(response.data?.message || "Biometric match rejected.");
      }
    } catch (err) {
      const isPinChallenge = err.response?.data?.code === "PIN_CHALLENGE" || err.response?.status === 401;
      const returnedScore = err.response?.data?.matchScore || 0;
      const errMsg = err.response?.data?.message || "Biometric verification failed";

      setMatchScore(returnedScore);
      setError(errMsg);
      triggerShake();
      setStage("FAILED");
      setStatusMessage("Verification paused — retry or use PIN");

      if (isPinChallenge) {
        setPin("");
        setStage("PIN");
      }
    }
  };

  const handlePinSubmit = async (e) => {
    e.preventDefault();
    if (pin.length !== 4) {
      setError("PIN must be 4 digits");
      triggerShake();
      return;
    }

    setPinLoading(true);
    setError("");

    try {
      const response = await API.post("/payment/pay", {
        amount: Number(amount),
        pin,
        recipientName,
        recipientPhone,
        category,
        note,
      });

      if (response.data?.success) {
        sessionStorage.removeItem(DRAFT_KEY);
        setPaymentResult(response.data.payment);
        setStage("SUCCESS");
        celebrate();
        toast.success("✓ Payment authorized with Security PIN!");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Incorrect PIN. Please try again.");
      triggerShake();
    } finally {
      setPinLoading(false);
    }
  };

  if (!initialDraft) return <Navigate to="/pay" replace />;

  if (stage === "SUCCESS") {
    return (
      <MobileFrame showBottomNav={true}>
        <Header title="Payment Receipt" subtitle="Instant Atomic Settlement" showBack={false} />

        <div className="checkout-stepper">
          <span className="checkout-step done">✓ Amount & Payee</span>
          <span className="checkout-step done">✓ Verified</span>
          <span className="checkout-step active">✓ Receipt Issued</span>
        </div>

        <div style={{ maxWidth: "560px", margin: "0 auto" }}>
          <div className="orix-ticket-card">
            <div style={{ textAlign: "center", marginBottom: "6px" }}>
              <span className="orix-ticket-badge">
                <Receipt size={13} /> Payment Receipt
              </span>
            </div>

            <div className="orix-ticket-divider" />

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "12px" }}>
              <div>
                <span style={{ fontSize: "11px", fontWeight: "700", opacity: 0.75, display: "block" }}>
                  Paid To
                </span>
                <strong style={{ fontSize: "19px", fontWeight: "800" }}>
                  {paymentResult?.recipientName || recipientName}
                </strong>
              </div>
              <div style={{ textAlign: "right" }}>
                <span style={{ fontSize: "11px", fontWeight: "700", opacity: 0.75, display: "block" }}>
                  Total Amount
                </span>
                <strong style={{ fontSize: "24px", fontWeight: "800", fontFamily: "'JetBrains Mono', monospace" }}>
                  {formatCurrency(paymentResult?.amount || amount)}
                </strong>
              </div>
            </div>

            <div className="orix-ticket-inner-plum" style={{ display: "flex", flexDirection: "column", gap: "10px", textAlign: "left" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
                <span style={{ color: "#AED5D0" }}>Status</span>
                <span className="badge-pill badge-success" style={{ fontSize: "11px" }}>
                  <CheckCircle2 size={12} style={{ marginRight: "4px" }} /> Settlement Complete
                </span>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
                <span style={{ color: "#AED5D0" }}>Authentication</span>
                <strong style={{ color: "#FFE77A" }}>
                  {paymentResult?.authMethod === "PIN"
                    ? "4-Digit Security PIN ✓"
                    : `Palm Biometrics (${matchScore ?? 0}% Match${
                        paymentResult?.livenessScore
                          ? ` • ${Math.round(paymentResult.livenessScore * 100)}% Liveness`
                          : ""
                      }) ✓`}
                </strong>
              </div>

              {paymentResult?.riskLevel && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
                  <span style={{ color: "#AED5D0" }}>AI Risk Shield</span>
                  <span style={{ color: "#9FE2BF", fontWeight: "700" }}>
                    {paymentResult.riskLevel} Risk ({paymentResult.riskScore ?? 15}/100)
                  </span>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
                <span style={{ color: "#AED5D0" }}>Transaction ID</span>
                <span style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: "700" }}>
                  {paymentResult?.transactionId || "PALM-TX"}
                </span>
              </div>

              {paymentResult?.note && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
                  <span style={{ color: "#AED5D0" }}>Note</span>
                  <strong>{paymentResult.note}</strong>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid rgba(255,255,255,0.12)", paddingTop: "10px", fontSize: "13.5px" }}>
                <span style={{ color: "#AED5D0" }}>Updated Balance</span>
                <strong style={{ fontFamily: "'JetBrains Mono', monospace" }}>{formatCurrency(paymentResult?.newBalance ?? 0)}</strong>
              </div>
            </div>
          </div>

          <div className="orix-bottom-dock" style={{ marginTop: "16px" }}>
            <button className="btn-primary" onClick={() => navigate("/dashboard")} style={{ flex: 1 }}>
              Return to Dashboard
            </button>
            <button className="btn-outline" onClick={() => navigate("/pay")} style={{ width: "auto", padding: "12px 18px" }}>
              Pay Again
            </button>
          </div>
        </div>
      </MobileFrame>
    );
  }

  return (
    <MobileFrame showBottomNav={true}>
      <Header
        title="Biometric Authorization"
        subtitle={`Paying ${formatCurrency(amount)} to ${recipientName}`}
        showBack={true}
        backTo="/pay"
        showMlHealth={true}
      />

      <div className="checkout-stepper" aria-label="Payment progress">
        <span className="checkout-step done">✓ Amount & Payee</span>
        <span className="checkout-step active">2. Palm Scan / PIN</span>
        <span className="checkout-step">3. Receipt</span>
      </div>

      <div className="web-dashboard-grid">
        {/* LEFT COLUMN: WEB BIOMETRIC VIEWPORT */}
        <div className="enterprise-card-box" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h3 style={{ fontSize: "16px", fontWeight: "800" }}>Optical Palm Scanner</h3>
              <p style={{ fontSize: "12.5px", color: "var(--text-muted)" }}>{statusMessage}</p>
            </div>
            <div className="sensor-status-indicator" style={{ margin: 0 }}>
              <span className={`status-dot ${cameraReady ? "green" : "gray"}`} />
              <span>{cameraReady ? "Sensor Live" : "Starting..."}</span>
            </div>
          </div>

          <div className="web-biometric-stage">
            {cameraError ? (
              <div className="camera-error-placeholder">
                <Camera size={38} />
                <p>Webcam unavailable — authorize with your 4-digit PIN on the right</p>
                <button
                  className="btn-outline"
                  style={{ width: "auto", padding: "8px 16px" }}
                  onClick={() => {
                    setCameraError(false);
                    setCameraReady(false);
                  }}
                >
                  <RefreshCw size={14} /> Retry Camera
                </button>
              </div>
            ) : (
              <>
                <Webcam
                  ref={webcamRef}
                  audio={false}
                  screenshotFormat="image/jpeg"
                  screenshotQuality={0.9}
                  mirrored={true}
                  onUserMedia={() => setCameraReady(true)}
                  onUserMediaError={() => {
                    setCameraError(true);
                    setError("Camera access unavailable. You can pay immediately with your 4-digit PIN.");
                  }}
                />

                <div className="biometric-corner-reticle">
                  <svg width="150" height="150" viewBox="0 0 24 24" fill="none" stroke="rgba(34, 211, 238, 0.48)" strokeWidth="1.3">
                    <path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0" />
                    <path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2" />
                    <path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8" />
                    <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
                  </svg>
                </div>

                {(stage === "DETECTING" || stage === "VERIFYING") && (
                  <div className="biometric-laser-line active" />
                )}
              </>
            )}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
            <span style={{ fontSize: "12px", color: "var(--text-muted)", display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <ShieldCheck size={15} style={{ color: "var(--color-success)" }} />
              1280-d cosine verification + FFT anti-spoof liveness
            </span>

            {(stage === "VERIFYING" || stage === "DETECTING" || stage === "PALM_DETECTED") && (
              <span className="badge-pill badge-primary">
                <Sparkles size={12} style={{ marginRight: "5px" }} /> {statusMessage}
              </span>
            )}
            {stage === "FAILED" && (
              <span className="badge-pill badge-danger">
                <AlertCircle size={12} style={{ marginRight: "5px" }} /> Failed{matchScore ? ` (${matchScore}% Match)` : ""}
              </span>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: CHECKOUT SUMMARY & INLINE ACTIONS */}
        <div className="enterprise-card-box" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", paddingBottom: "12px", borderBottom: "1px solid var(--border-light)" }}>
            <div className="icon-badge-round" style={{ background: "var(--accent-indigo)", color: "var(--color-primary)" }}>
              <Receipt size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: "15px", fontWeight: "800" }}>Checkout Summary</h3>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>Review and authorize transaction</span>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "9px", fontSize: "13px" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span className="text-muted">Recipient</span>
              <strong>{recipientName}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span className="text-muted">Category</span>
              <strong>{category}</strong>
            </div>
            {note && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span className="text-muted">Note</span>
                <strong>{note}</strong>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", paddingTop: "10px", borderTop: "1px solid var(--border-light)", alignItems: "baseline" }}>
              <span className="text-muted">Total Payable</span>
              <strong style={{ fontSize: "26px", color: "var(--color-primary)" }}>{formatCurrency(amount)}</strong>
            </div>
          </div>

          {error && <div className="toast-inline-error" style={{ marginBottom: 0 }}>{error}</div>}

          <button
            className="btn-primary"
            onClick={captureAndVerify}
            disabled={!cameraReady || stage === "VERIFYING" || cameraError}
          >
            <Fingerprint size={18} />
            {stage === "VERIFYING" ? "Verifying Biometrics..." : `Scan Palm & Pay ${formatCurrency(amount)}`}
          </button>

          <button
            type="button"
            className="btn-outline"
            onClick={() => {
              setError("");
              setPin("");
              setStage("PIN");
            }}
          >
            <KeyRound size={15} /> Authorize with 4-Digit PIN Instead
          </button>

          <button
            type="button"
            className="btn-text-sm"
            style={{ justifyContent: "center" }}
            onClick={() => {
              sessionStorage.removeItem(DRAFT_KEY);
              navigate("/pay");
            }}
          >
            Edit Amount / Payee
          </button>
        </div>
      </div>

      {stage === "PIN" && (
        <div className="modal-backdrop" onClick={() => setStage("IDLE")}>
          <div className={`modal-card ${shakeError ? "shake-anim" : ""}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-icon-bubble" style={{ background: "var(--accent-indigo)", color: "var(--color-primary)" }}>
              <KeyRound size={24} />
            </div>

            <h3 style={{ fontSize: "18px", fontWeight: "800", marginBottom: "4px" }}>Enter 4-Digit Security PIN</h3>
            <p style={{ color: "var(--text-muted)", fontSize: "13px", marginBottom: "14px" }}>
              Confirm payment of <strong>{formatCurrency(amount)}</strong> to {recipientName}
            </p>

            {error && <div className="toast-inline-error">{error}</div>}

            <form onSubmit={handlePinSubmit}>
              <PinDigitInput value={pin} onChange={setPin} autoFocus={true} />

              <button
                className="btn-primary"
                type="submit"
                disabled={pin.length !== 4 || pinLoading}
                style={{ marginBottom: "8px" }}
              >
                {pinLoading ? "Authorizing..." : `Confirm & Pay ${formatCurrency(amount)}`}
              </button>

              <button
                type="button"
                className="btn-outline"
                onClick={() => {
                  setError("");
                  setStage("IDLE");
                }}
              >
                Cancel
              </button>
            </form>
          </div>
        </div>
      )}
    </MobileFrame>
  );
}
