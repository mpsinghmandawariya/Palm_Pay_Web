import { AlertCircle } from "lucide-react";

/**
 * Accessible inline form-level error summary banner rendered above submit controls.
 */
export default function FormErrorBanner({ message, fieldErrors = {}, title = "Please check your form" }) {
  const fieldList = Object.entries(fieldErrors).filter(([, msg]) => Boolean(msg));
  if (!message && fieldList.length === 0) return null;

  return (
    <div className="form-error-banner" role="alert" aria-live="assertive">
      <AlertCircle size={17} className="form-error-banner-icon" aria-hidden="true" />
      <div className="form-error-banner-body">
        <div className="form-error-banner-title">{message || title}</div>
        {fieldList.length > 1 && (
          <ul className="form-error-banner-list">
            {fieldList.map(([field, errMsg]) => (
              <li key={field}>{errMsg}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
