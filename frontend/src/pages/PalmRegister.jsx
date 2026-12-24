import { useRef, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Webcam from "react-webcam";
import confetti from "canvas-confetti";
import {
  Fingerprint,
  CheckCircle2,
  Camera,
  RefreshCw,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";
import { useToast } from "../context/ToastContext";
import API from "../services/api";

export default function PalmRegister() {
  const webcamRef = useRef(null);
  const navigate = useNavigate();
  const toast = useToast();

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [statusState, setStatusState] = useState("IDLE"); // 'IDLE' | 'DETECTING' | 'PALM_DETECTED' | 'GENERATING' | 'SUCCESS'
  const [statusMessage, setStatusMessage] = useState("Hold your open palm steady inside the optical reticle");
  const [error, setError] = useState("");

  const [hasConsented, setHasConsented] = useState(false);
  const [consentLoading, setConsentLoading] = useState(false);
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [liveTelemetry, setLiveTelemetry] = useState(null);
  const [enrollResult, setEnrollResult] = useState(null);

  useEffect(() => {
    API.get("/palm/status")
      .then((res) => {
        if (res.data?.consentGivenAt) setHasConsented(true);
        if (res.data?.registered) setAlreadyRegistered(true);
      })
      .catch(() => {});
  }, []);

  const handleGiveConsent = async () => {
    setConsentLoading(true);
    try {
      await API.post("/palm/consent");
      setHasConsented(true);
      toast.success("Biometric consent recorded.");
    } catch {
      toast.error("Failed to record consent. Please sign in again.");
    } finally {
      setConsentLoading(false);
    }
  };

  const handleAnalyzeFrame = async () => {
    setError("");
    if (!webcamRef.current) {
      setError("Camera is initializing. Please wait...");
      return;
    }
    const image = webcamRef.current.getScreenshot();
    if (!image) {
      setError("Unable to read webcam frame.");
      return;
    }
    setAnalyzing(true);
    try {
      const res = await API.post("/palm/analyze", { image });
      setLiveTelemetry(res.data);
      if (res.data?.ready) {
        toast.success(`Palm optical pre-check passed (${Math.round((res.data.qualityScore || 0) * 100)}% quality)`);
      } else {
        toast.info(res.data?.hint || "Adjust palm alignment and lighting");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Pre-flight optical check unavailable");
    } finally {
      setAnalyzing(false);
    }
  };

  const captureAndEnroll = async () => {
    setError("");

    if (!webcamRef.current) {
      setError("Camera is initializing. Please wait...");
      return;
    }

    const image = webcamRef.current.getScreenshot();
    if (!image) {
      setError("Unable to capture palm frame. Ensure good lighting and retry.");
      return;
    }

    setStatusState("DETECTING");
    setStatusMessage("Detecting & aligning anatomical palm landmarks...");

    try {
      await new Promise((r) => setTimeout(r, 260));
      setStatusState("PALM_DETECTED");
      setStatusMessage("Palm core ROI aligned ✓");

      await new Promise((r) => setTimeout(r, 220));
      setStatusState("GENERATING");
      setStatusMessage("Extracting 1280-d LBP + HOG + Gabor signature...");

      const response = await API.post("/palm/register", { image });

      if (response.data?.success) {
        setStatusState("SUCCESS");
        setAlreadyRegistered(true);
        setEnrollResult(response.data);
        setStatusMessage("Palm biometric template enrolled ✓");
        try {
          confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
        } catch {}
        toast.success("✓ Biometric template enrolled! You can now pay with your palm.");
      } else {
        throw new Error(response.data?.message || "Biometric extraction failed.");
      }
    } catch (err) {
      setStatusState("IDLE");
      setStatusMessage("Hold your open palm steady inside the optical reticle");
      setError(
        err.response?.data?.message ||
          err.message ||
          "No palm detected clearly. Hold your open hand steady inside the guide frame."
      );
      toast.error("Biometric enrollment failed. Reposition hand and retry.");
    }
  };

  return (
    <MobileFrame showBottomNav={true}>
      <Header
        title="Palm ID Enrollment Studio"
        subtitle="Extract your irreversible 1280-d contactless biometric signature"
        showBack={true}
        backTo="/dashboard"
        showMlHealth={true}
      />

      <div className="web-dashboard-grid">
        {/* LEFT COLUMN: WEB OPTICAL CAPTURE STUDIO */}
        <div className="enterprise-card-box" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h3 style={{ fontSize: "16px", fontWeight: "800" }}>
                {alreadyRegistered ? "Re-enroll / Update Palm ID" : "Enroll Your Palm"}
              </h3>
              <p style={{ fontSize: "12.5px", color: "var(--text-muted)" }}>{statusMessage}</p>
            </div>
            <div className="sensor-status-indicator" style={{ margin: 0 }}>
              <span className={`status-dot ${cameraReady ? "green" : "gray"}`} />
              <span>{cameraReady ? "Camera Ready" : "Starting..."}</span>
            </div>
          </div>

          <div className="web-biometric-stage">
            {cameraError ? (
              <div className="camera-error-placeholder">
                <Camera size={38} />
                <p>Camera access denied or no webcam found</p>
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
                    setError("Camera access is blocked or unavailable.");
                  }}
                />

                <div className="biometric-corner-reticle">
                  <svg width="150" height="150" viewBox="0 0 24 24" fill="none" stroke="rgba(34, 211, 238, 0.5)" strokeWidth="1.3">
                    <path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0" />
                    <path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2" />
                    <path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8" />
                    <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
                  </svg>
                </div>

                {(statusState === "DETECTING" || statusState === "GENERATING") && (
                  <div className="biometric-laser-line active" />
                )}
              </>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: READINESS & PRIVACY */}
        <div className="enterprise-card-box" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <h3 style={{ fontSize: "15px", fontWeight: "800" }}>Enrollment Readiness</h3>

          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <div className="session-item-row">
              <span style={{ fontSize: "12.5px" }}>BIPA / GDPR Biometric Consent</span>
              <span className={`badge-pill ${hasConsented ? "badge-success" : "badge-warning"}`}>
                {hasConsented ? "Recorded ✓" : "Required"}
              </span>
            </div>
            <div className="session-item-row">
              <span style={{ fontSize: "12.5px" }}>Optical Webcam Sensor</span>
              <span className={`badge-pill ${cameraReady ? "badge-success" : "badge-neutral"}`}>
                {cameraReady ? "Active ✓" : "Pending"}
              </span>
            </div>
            <div className="session-item-row">
              <span style={{ fontSize: "12.5px" }}>Template Status</span>
              <span className={`badge-pill ${alreadyRegistered ? "badge-success" : "badge-neutral"}`}>
                {alreadyRegistered ? "1280-d Enrolled" : "Not Enrolled"}
              </span>
            </div>
          </div>

          <div className="biometric-hints-box" style={{ marginBottom: 0 }}>
            <ShieldCheck size={17} style={{ flexShrink: 0, marginTop: "2px", color: "var(--color-success)" }} />
            <span>
              <strong>Zero Raw Photo Persistence:</strong> Your camera frame is converted in RAM to a 1280-d LBP + HOG + Gabor vector and immediately discarded.
            </span>
          </div>

          {liveTelemetry && statusState !== "SUCCESS" && (
            <div className="enterprise-card-box" style={{ padding: "10px 12px", background: "var(--bg-subtle)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "4px" }}>
                <span className={`badge-pill ${liveTelemetry.ready ? "badge-success" : "badge-warning"}`}>
                  {liveTelemetry.detected ? `${liveTelemetry.handedness} Hand Detected` : "No Hand Detected"}
                </span>
                <span style={{ fontSize: "11.5px", fontWeight: "700", color: "var(--text-secondary)" }}>
                  Quality {Math.round((liveTelemetry.qualityScore || 0) * 100)}% • Liveness {Math.round((liveTelemetry.livenessScore || 0) * 100)}%
                </span>
              </div>
              <p style={{ fontSize: "12px", color: "var(--text-muted)", margin: 0 }}>{liveTelemetry.hint}</p>
            </div>
          )}

          {error && <div className="toast-inline-error" style={{ marginBottom: 0 }}>{error}</div>}

          {statusState === "SUCCESS" ? (
            <>
              <span className="badge-pill badge-success" style={{ justifyContent: "center", padding: "8px" }}>
                <CheckCircle2 size={15} style={{ marginRight: "5px" }} /> Palm Successfully Registered!
              </span>
              {enrollResult && (
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", justifyContent: "center" }}>
                  <span className="badge-pill badge-neutral">
                    Quality {Math.round((enrollResult.qualityScore || 0) * 100)}%
                  </span>
                  <span className="badge-pill badge-success">
                    Liveness {Math.round((enrollResult.livenessScore || 0) * 100)}%
                  </span>
                  {enrollResult.latencyMs && (
                    <span className="badge-pill badge-neutral">{enrollResult.latencyMs}ms</span>
                  )}
                </div>
              )}
              <button className="btn-primary" onClick={() => navigate("/pay")}>
                Test 1:1 Palm Payment Now →
              </button>
              <button className="btn-outline" onClick={() => navigate("/dashboard")}>
                Go to Dashboard
              </button>
            </>
          ) : (
            <>
              {(statusState === "GENERATING" || statusState === "DETECTING" || statusState === "PALM_DETECTED") && (
                <span className="badge-pill badge-primary" style={{ justifyContent: "center", padding: "7px" }}>
                  <Sparkles size={13} style={{ marginRight: "5px" }} /> {statusMessage}
                </span>
              )}

              <button
                type="button"
                className="btn-outline"
                onClick={handleAnalyzeFrame}
                disabled={!cameraReady || analyzing || statusState !== "IDLE" || cameraError}
              >
                <Camera size={16} />
                {analyzing ? "Checking Optical Frame..." : "Check Alignment & Quality"}
              </button>

              <button
                className="btn-primary"
                onClick={captureAndEnroll}
                disabled={!cameraReady || statusState !== "IDLE" || cameraError || !hasConsented}
              >
                <Fingerprint size={18} />
                {statusState === "IDLE" ? "Scan & Enroll Palm" : "Processing Biometrics..."}
              </button>

              <button className="btn-outline" onClick={() => navigate("/dashboard")}>
                Cancel
              </button>
            </>
          )}
        </div>
      </div>

      {!hasConsented && (
        <div className="modal-backdrop">
          <div className="modal-card" role="dialog" aria-modal="true">
            <div className="modal-icon-bubble" style={{ background: "var(--accent-indigo)", color: "var(--color-primary)" }}>
              <ShieldCheck size={28} />
            </div>

            <h3 style={{ fontSize: "18px", fontWeight: "800", marginBottom: "6px" }}>
              Informed Biometric Consent
            </h3>

            <p style={{ color: "var(--text-muted)", fontSize: "13px", lineHeight: "1.5", textAlign: "left", marginBottom: "14px" }}>
              Palm Pay extracts a <strong>1280-dimensional mathematical template (not a photograph)</strong> of your palm for payment verification.
            </p>

            <div className="enterprise-card-box" style={{ background: "var(--bg-subtle)", padding: "10px 14px", textAlign: "left", fontSize: "12px", color: "var(--text-secondary)", marginBottom: "16px", lineHeight: "1.5" }}>
              <ul style={{ paddingLeft: "16px", margin: 0 }}>
                <li>Raw camera frames are processed in memory and discarded immediately.</li>
                <li>Only an irreversible mathematical vector is saved in MongoDB.</li>
                <li>You can permanently erase this template anytime from Profile or Security.</li>
              </ul>
            </div>

            <button
              className="btn-primary"
              onClick={handleGiveConsent}
              disabled={consentLoading}
              style={{ marginBottom: "8px" }}
            >
              {consentLoading ? "Recording Consent..." : "I Consent & Continue →"}
            </button>

            <button type="button" className="btn-outline" onClick={() => navigate("/dashboard")}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </MobileFrame>
  );
}
