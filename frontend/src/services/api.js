import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  timeout: 12000,
  headers: {
    "Content-Type": "application/json",
  },
});

API.interceptors.request.use(
  (config) => {
    try {
      const token = localStorage.getItem("palmPayToken");
      if (token && token !== "undefined" && token !== "null") {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {}
    return config;
  },
  (error) => Promise.reject(error)
);

const AUTH_RESET_CODES = new Set(["UNAUTHORIZED", "TOKEN_EXPIRED", "INVALID_TOKEN", "USER_NOT_FOUND"]);

API.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const code = error.response?.data?.code;
    if (status === 401 && AUTH_RESET_CODES.has(code)) {
      try {
        localStorage.removeItem("palmPayToken");
        localStorage.removeItem("palmPayUser");
      } catch {}
      if (typeof window !== "undefined" && window.location.pathname !== "/" && window.location.pathname !== "/register") {
        window.location.assign("/");
      }
    }
    return Promise.reject(error);
  }
);

export default API;
