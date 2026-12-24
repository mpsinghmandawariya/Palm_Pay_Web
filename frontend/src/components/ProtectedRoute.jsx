import { Navigate } from "react-router-dom";

function isValidToken(token) {
  if (!token || token === "undefined" || token === "null") return false;
  const parts = String(token).split(".");
  if (parts.length !== 3) return true; // allow opaque tokens if any
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64));
    if (payload?.exp && payload.exp * 1000 < Date.now()) {
      return false;
    }
  } catch {
    return false;
  }
  return true;
}

export default function ProtectedRoute({ children }) {
  let token = null;
  try {
    token = localStorage.getItem("palmPayToken");
  } catch {
    token = null;
  }

  if (!isValidToken(token)) {
    try {
      localStorage.removeItem("palmPayToken");
      localStorage.removeItem("palmPayUser");
    } catch {}
    return <Navigate to="/" replace />;
  }

  return children;
}
