import { useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export default function PinDigitInput({ value = "", onChange, autoFocus = false }) {
  const [showDigits, setShowDigits] = useState(false);
  const [slots, setSlots] = useState(["", "", "", ""]);
  const refs = [useRef(null), useRef(null), useRef(null), useRef(null)];

  const digits = [0, 1, 2, 3].map((i) => (value && value.length === 4 ? value[i] : slots[i] || value[i] || ""));

  const commitSlots = (next) => {
    setSlots(next);
    onChange(next.join(""));
  };

  const updateAt = (index, char) => {
    const clean = char.replace(/\D/g, "");
    if (!clean) {
      const arr = [...digits];
      arr[index] = "";
      commitSlots(arr);
      return;
    }

    // Handle paste or autofill of multiple digits
    if (clean.length > 1) {
      const sliced = clean.slice(0, 4).split("");
      const arr = [0, 1, 2, 3].map((i) => sliced[i] || "");
      commitSlots(arr);
      const nextIdx = Math.min(3, sliced.length - 1);
      refs[nextIdx].current?.focus();
      return;
    }

    const arr = [...digits];
    arr[index] = clean;
    commitSlots(arr);
    if (index < 3) {
      refs[index + 1].current?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      const arr = [...digits];
      arr[index - 1] = "";
      commitSlots(arr);
      refs[index - 1].current?.focus();
    }
  };

  return (
    <div>
      <div className="otp-pin-grid">
        {[0, 1, 2, 3].map((idx) => (
          <input
            key={idx}
            ref={refs[idx]}
            type={showDigits ? "text" : "password"}
            inputMode="numeric"
            maxLength={4}
            autoFocus={autoFocus && idx === 0}
            value={digits[idx]}
            onChange={(e) => updateAt(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            className="otp-pin-box"
            aria-label={`PIN digit ${idx + 1}`}
          />
        ))}
      </div>
      <div style={{ textAlign: "center", marginBottom: "14px" }}>
        <button
          type="button"
          className="btn-text-sm"
          onClick={() => setShowDigits((s) => !s)}
        >
          {showDigits ? <><EyeOff size={13} /> Hide PIN</> : <><Eye size={13} /> Show PIN</>}
        </button>
      </div>
    </div>
  );
}
