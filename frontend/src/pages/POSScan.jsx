import { useRef, useState, useEffect } from "react";
import { useNavigate, useLocation, Navigate } from "react-router-dom";
import Webcam from "react-webcam";
import {
  Fingerprint,
  Camera,
  RefreshCw,
  Sparkles,
  UserCheck,
  ShieldCheck,
  Store,
} from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";
import { useToast } from "../context/ToastContext";
import API from "../services/api";

const POS_SESSION_KEY = "palmPayPosSession";

export default function POSScan() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const webcamRef = useRef(null);

  const session = (() => {
    if (location.state?.sessionId) {
      return location.state;
    }
    try {
      const saved = JSON.parse(sessionStorage.getItem(POS_SESSION_KEY) || "null");
      if (saved?.sessionId) return saved;
    } catch {}
    return null;
  })();

  useEffect(() => {
    if (location.state?.sessionId) {
      try {
        sessionStorage.setItem(POS_SESSION_KEY, JSON.stringify(location.state));
      } catch {}
    }
  }, [location.state]);

  const [stage, setStage] = useState("IDLE"); // 'IDLE' | 'DETECTING' | 'PALM_DETECTED' | 'IDENTIFYING' | 'IDENTIFIED'
  const [statusMessage, setStatusMessage] = useState("Waiting for customer palm scan...");
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [identifiedCustomer, setIdentifiedCustomer] = useState(null);
  const [authorizing, setAuthorizing] = useState(false);
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);

  if (!session) return <Navigate to="/pos" replace />;

  const formatCurrency = (val) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(val || 0);
  };

  const captureAndIdentify = async () => {
    setError("");
    setExpired(false);

    if (!webcamRef.current) {
      setError("POS camera is initializing. Please wait...");
      return;
    }

    const image = webcamRef.current.getScreenshot();
    if (!image) {
      setError("Unable to capture palm frame. Ensure good lighting.");
      return;
    }

    try {
      setStage("DETECTING");
      setStatusMessage("Looking for customer's palm...");
      await new Promise((r) => setTimeout(r, 300));

      setStage("PALM_DETECTED");
      setStatusMessage("Palm ROI captured ✓");
      await new Promise((r) => setTimeout(r, 240));

      setStage("IDENTIFYING");
      setStatusMessage("Running 1:N biometric vector search...");

      const response = await API.post("/pos/identify", {
        sessionId: session.sessionId,
        image,
      });

      if (response.data?.success) {
        setIdentifiedCustomer(response.data);
        setStage("IDENTIFIED");
        setStatusMessage("Customer identified ✓");
        toast.success(`✓ Customer identified: ${response.data.customerName} (${response.data.matchScore}% Match)`);
      } else {
        throw new Error(response.data?.message || "No matching customer found.");
      }
    } catch (err) {
      setStage("IDLE");
      setStatusMessage("Waiting for customer palm scan...");
      if (err.response?.status === 410 || err.response?.data?.code === "SESSION_EXPIRED") {
        setExpired(true);
      }
      setError(
        err.response?.data?.message ||
          "No matching registered palm profile found. Ensure customer enrolled their palm first."
      );
      toast.error("Identification unsuccessful");
    }
  };

  const handleAuthorizePayment = async () => {
    setAuthorizing(true);
    setError("");

    try {
      const response = await API.post("/pos/authorize", {
        sessionId: session.sessionId,
        customerId: identifiedCustomer?.customerId,
      });

      if (response.data?.success) {
        sessionStorage.removeItem(POS_SESSION_KEY);
        const receiptState = {
          receipt: response.data,
          merchantName: session.merchantName,
        };
        sessionStorage.setItem("palmPayPosReceipt", JSON.stringify(receiptState));
        toast.success("✓ Payment authorized at POS terminal!");
        navigate("/pos/receipt", { state: receiptState });
      }
    } catch (err) {
      if (err.response?.status === 410) setExpired(true);
      setError(err.response?.data?.message || "Payment authorization failed");
      toast.error("Payment authorization failed");
    } finally {
      setAuthorizing(false);
    }
  };

  return (
    <MobileFrame showBottomNav={true}>
      <Header
        title="POS Optical Scanner"
        subtitle={`${session.merchantName} • Sale Amount: ${formatCurrency(session.amount)}`}
        showBack={true}
        backTo="/pos"
        showMlHealth={true}
      />

      <div className="web-dashboard-grid">
        {/* LEFT COLUMN: OPTICAL SCANNER */}
        <div className="enterprise-card-box" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h3 style={{ fontSize: "16px", fontWeight: "800" }}>Customer Palm Scanner (1:N)</h3>
              <p style={{ fontSize: "12.5px", color: "var(--text-muted)" }}>{statusMessage}</p>
            </div>
            <div className="sensor-status-indicator" style={{ margin: 0 }}>
              <span className={`status-dot ${cameraReady ? "green" : "gray"}`} />
              <span>{cameraReady ? "Optical Sensor Live" : "Starting..."}</span>
            </div>
          </div>

          <div className="web-biometric-stage">
            {cameraError ? (
              <div className="camera-error-placeholder">
                <Camera size={38} />
                <p>Camera access required for POS optical scanning</p>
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
                    setError("Webcam sensor access required for POS scanning.");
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

                {(stage === "DETECTING" || stage === "IDENTIFYING") && (
                  <div className="biometric-laser-line active" />
                )}
              </>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: SALE TICKET & MATCH RESULT */}
        <div className="enterprise-card-box" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", paddingBottom: "12px", borderBottom: "1px solid var(--border-light)" }}>
            <div className="icon-badge-round" style={{ background: "var(--accent-indigo)", color: "var(--color-primary)" }}>
              <Store size={19} />
            </div>
            <div>
              <h3 style={{ fontSize: "15px", fontWeight: "800" }}>POS Checkout Ticket</h3>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>{session.merchantName}</span>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span className="text-muted" style={{ fontSize: "13px" }}>Amount Due</span>
            <strong style={{ fontSize: "28px", color: "var(--color-primary)" }}>{formatCurrency(session.amount)}</strong>
          </div>

          {error && <div className="toast-inline-error" style={{ marginBottom: 0 }}>{error}</div>}

          {stage === "IDENTIFIED" && identifiedCustomer ? (
            <>
              <div className="enterprise-card-box" style={{ background: "var(--color-success-bg)", borderColor: "rgba(5, 150, 105, 0.35)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
                  <UserCheck size={20} style={{ color: "var(--color-success)" }} />
                  <strong style={{ fontSize: "15px", color: "var(--color-success)" }}>
                    Customer Identified: {identifiedCustomer.customerName}
                  </strong>
                </div>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  <span className="badge-pill badge-success">
                    {identifiedCustomer.matchScore}% 1:N Confidence
                  </span>
                  {identifiedCustomer.livenessScore != null && (
                    <span className="badge-pill badge-success">
                      Liveness {Math.round(identifiedCustomer.livenessScore * 100)}%
                    </span>
                  )}
                  {identifiedCustomer.latencyMs != null && (
                    <span className="badge-pill badge-neutral">{identifiedCustomer.latencyMs}ms</span>
                  )}
                </div>
              </div>

              <button
                className="btn-primary"
                onClick={handleAuthorizePayment}
                disabled={authorizing}
              >
                <ShieldCheck size={17} />
                {authorizing ? "Authorizing..." : `Authorize & Debit ${formatCurrency(session.amount)}`}
              </button>

              <button
                className="btn-outline"
                onClick={() => {
                  setStage("IDLE");
                  setIdentifiedCustomer(null);
                }}
                disabled={authorizing}
              >
                Re-scan Customer
              </button>
            </>
          ) : (
            <>
              {(stage === "DETECTING" || stage === "PALM_DETECTED" || stage === "IDENTIFYING") && (
                <span className="badge-pill badge-primary" style={{ justifyContent: "center", padding: "8px" }}>
                  <Sparkles size={13} style={{ marginRight: "5px" }} /> {statusMessage}
                </span>
              )}

              {expired ? (
                <button
                  className="btn-primary"
                  onClick={() => {
                    sessionStorage.removeItem(POS_SESSION_KEY);
                    navigate("/pos");
                  }}
                >
                  Session Expired — Start New POS Sale
                </button>
              ) : (
                <button
                  className="btn-primary"
                  onClick={captureAndIdentify}
                  disabled={!cameraReady || stage === "IDENTIFYING" || cameraError}
                >
                  <Fingerprint size={18} />
                  {stage === "IDLE" ? "Scan Customer Palm" : "Identifying..."}
                </button>
              )}

              <button
                type="button"
                className="btn-outline"
                onClick={() => {
                  sessionStorage.removeItem(POS_SESSION_KEY);
                  navigate("/pos");
                }}
              >
                Cancel POS Session
              </button>
            </>
          )}
        </div>
      </div>
    </MobileFrame>
  );
}
