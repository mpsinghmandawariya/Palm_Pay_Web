import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || "Unexpected rendering error occurred.",
    };
  }

  componentDidCatch(error, info) {
    console.error("Palm Pay UI ErrorBoundary caught:", error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetSession = () => {
    try {
      localStorage.removeItem("palmPayToken");
      localStorage.removeItem("palmPayUser");
      sessionStorage.clear();
    } catch {}
    window.location.assign("/");
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px", width: "100%" }}>
          <div className="enterprise-card-box" style={{ maxWidth: "460px", width: "100%", textAlign: "center", padding: "28px" }}>
            <h2 style={{ fontSize: "20px", fontWeight: "800", marginBottom: "8px" }}>
              Something went wrong loading this page
            </h2>
            <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "18px", lineHeight: "1.5" }}>
              {this.state.errorMessage}
            </p>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "center" }}>
              <button type="button" className="btn-primary" style={{ width: "auto" }} onClick={this.handleReload}>
                Reload Page
              </button>
              <button type="button" className="btn-outline" style={{ width: "auto" }} onClick={this.handleResetSession}>
                Reset Session & Sign In
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
