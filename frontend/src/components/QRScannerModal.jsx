import { useState, useRef, useEffect } from "react";
import Webcam from "react-webcam";
import jsQR from "jsqr";
import { Camera, Upload, X, QrCode } from "lucide-react";
import { useToast } from "../context/ToastContext";

export default function QRScannerModal({ isOpen, onClose, onScanSuccess }) {
  const toast = useToast();
  const webcamRef = useRef(null);
  const canvasRef = useRef(null);
  const [cameraError, setCameraError] = useState(false);
  const animationFrameId = useRef(null);
  const lastInvalidToastAt = useRef(0);

  useEffect(() => {
    if (!isOpen) {
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
      return;
    }

    setCameraError(false);
    let cancelled = false;

    const scanFrame = () => {
      if (cancelled) return;
      if (webcamRef.current && webcamRef.current.video && webcamRef.current.video.readyState === 4) {
        const video = webcamRef.current.video;
        if (video.videoWidth > 0 && video.videoHeight > 0) {
          if (!canvasRef.current) {
            canvasRef.current = document.createElement("canvas");
          }
          const canvas = canvasRef.current;
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "attemptBoth",
          });

          if (code && code.data) {
            const matched = handleQRCodeFound(code.data);
            if (matched) return;
          }
        }
      }

      animationFrameId.current = requestAnimationFrame(scanFrame);
    };

    animationFrameId.current = requestAnimationFrame(scanFrame);

    return () => {
      cancelled = true;
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
    };
  }, [isOpen]);

  const handleQRCodeFound = (dataString) => {
    try {
      if (dataString.startsWith("{")) {
        const parsed = JSON.parse(dataString);
        if (parsed.type === "PALMPAY_MERCHANT" || parsed.merchantQrCode || parsed.businessName) {
          toast.success("✓ Merchant QR Code scanned!");
          onScanSuccess({
            merchantName: parsed.businessName || parsed.name || "Merchant Store",
            merchantQrCode: parsed.merchantQrCode || null,
            amount: parsed.amount ? Number(parsed.amount) : null,
          });
          onClose();
          return true;
        }
        if (parsed.phone || parsed.recipientPhone) {
          toast.success("✓ QR Code scanned!");
          onScanSuccess({
            phone: parsed.phone || parsed.recipientPhone,
            name: parsed.name || parsed.recipientName || `User (${parsed.phone})`,
            amount: parsed.amount ? Number(parsed.amount) : null,
          });
          onClose();
          return true;
        }
      }

      if (dataString.includes("phone=") || dataString.includes("pa=")) {
        const urlParams = new URLSearchParams(dataString.split("?")[1] || dataString);
        const phone = urlParams.get("phone") || (urlParams.get("pa") || "").split("@")[0];
        const name = urlParams.get("name") || urlParams.get("pn") || "Palm Pay User";
        const amount = urlParams.get("amount") || urlParams.get("am");

        if (phone) {
          toast.success("✓ QR Code scanned!");
          onScanSuccess({
            phone: phone.replace(/\D/g, "").slice(-10),
            name: decodeURIComponent(name),
            amount: amount ? Number(amount) : null,
          });
          onClose();
          return true;
        }
      }

      const digits = dataString.replace(/\D/g, "");
      if (digits.length === 10) {
        toast.success("✓ QR Code scanned!");
        onScanSuccess({
          phone: digits,
          name: `User (${digits})`,
          amount: null,
        });
        onClose();
        return true;
      }

      const now = Date.now();
      if (now - lastInvalidToastAt.current > 2000) {
        lastInvalidToastAt.current = now;
        toast.error("Unrecognized QR format. Please scan a Palm Pay QR.");
      }
      return false;
    } catch {
      const now = Date.now();
      if (now - lastInvalidToastAt.current > 2000) {
        lastInvalidToastAt.current = now;
        toast.error("Invalid QR Code payload.");
      }
      return false;
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        if (!canvasRef.current) {
          canvasRef.current = document.createElement("canvas");
        }
        const canvas = canvasRef.current;
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, img.width, img.height);
        const imageData = ctx.getImageData(0, 0, img.width, img.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: "attemptBoth",
        });

        if (code && code.data) {
          handleQRCodeFound(code.data);
        } else {
          toast.error("No valid QR code found in the uploaded image.");
        }
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Scan QR Code"
        style={{ maxWidth: "420px", textAlign: "center" }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <QrCode size={20} style={{ color: "var(--color-primary)" }} />
            <span style={{ fontSize: "15px", fontWeight: "800" }}>Scan Payment QR</span>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "12px" }}>
          Align a Palm Pay QR inside the optical reticle or upload an image
        </p>

        <div className="web-qr-frame" style={{ height: "240px", margin: "0 auto 14px", position: "relative" }}>
          {cameraError ? (
            <div className="camera-error-placeholder">
              <Camera size={36} />
              <p>Camera unavailable — upload a QR image below</p>
            </div>
          ) : (
            <>
              <Webcam
                ref={webcamRef}
                audio={false}
                screenshotFormat="image/jpeg"
                videoConstraints={{ facingMode: "environment" }}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                onUserMediaError={() => setCameraError(true)}
              />

              <div
                style={{
                  position: "absolute",
                  inset: "22px",
                  border: "2px solid var(--color-cyan)",
                  borderRadius: "14px",
                  pointerEvents: "none",
                  boxShadow: "0 0 0 9999px rgba(6, 9, 19, 0.48)",
                }}
              />
              <div className="biometric-laser-line active" />
            </>
          )}
        </div>

        <div style={{ marginBottom: "10px" }}>
          <label className="btn-outline" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", cursor: "pointer", padding: "10px" }}>
            <Upload size={15} />
            <span>Upload QR Image from Computer</span>
            <input
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={handleFileUpload}
            />
          </label>
        </div>

        <button type="button" className="btn-outline" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
}
