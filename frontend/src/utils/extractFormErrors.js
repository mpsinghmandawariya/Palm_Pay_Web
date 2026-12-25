const CODE_DEFAULT_MESSAGES = {
  INVALID_CREDENTIALS: "Incorrect email/mobile number or password. Please check and try again.",
  EMAIL_ALREADY_EXISTS: "An account with this email address already exists.",
  PHONE_ALREADY_EXISTS: "An account with this mobile number already exists.",
  INCORRECT_PIN: "Incorrect 4-digit UPI PIN. Please verify and try again.",
  INSUFFICIENT_BALANCE: "Insufficient wallet balance for this transaction.",
  INJECTION_BLOCKED: "Invalid characters or operators detected. Please check your input.",
  VALIDATION_ERROR: "Please fix the highlighted form errors below.",
  PIN_LOCKED: "Too many failed PIN attempts. Your PIN is temporarily locked.",
  RATE_LIMITED: "Too many attempts. Please wait a moment before trying again.",
};

/**
 * Extracts a structured form-level error message and per-field error map
 * from an Axios API error (`response.data` returned by validateRequest/errorHandler).
 */
export function extractFormErrors(err, fallbackMessage = "Something went wrong. Please check your entries.") {
  const data = err?.response?.data;
  const fieldErrors = {};

  if (Array.isArray(data?.details)) {
    for (const item of data.details) {
      if (item && typeof item === "object" && item.field && item.message && !fieldErrors[item.field]) {
        fieldErrors[item.field] = item.message;
      }
    }
  }

  // Map Mongoose duplicate-key error codes to the specific field
  if (data?.code === "EMAIL_ALREADY_EXISTS" && !fieldErrors.email) {
    fieldErrors.email = data.message || CODE_DEFAULT_MESSAGES.EMAIL_ALREADY_EXISTS;
  }
  if (data?.code === "PHONE_ALREADY_EXISTS" && !fieldErrors.phone) {
    fieldErrors.phone = data.message || CODE_DEFAULT_MESSAGES.PHONE_ALREADY_EXISTS;
  }
  if (data?.code === "INCORRECT_PIN" && !fieldErrors.pin) {
    fieldErrors.pin = data.message || CODE_DEFAULT_MESSAGES.INCORRECT_PIN;
  }

  const rawDetailText =
    Array.isArray(data?.details) && typeof data.details[0] === "string" ? data.details[0] : "";

  const message =
    data?.message ||
    rawDetailText ||
    (data?.code && CODE_DEFAULT_MESSAGES[data.code]) ||
    err?.message ||
    fallbackMessage;

  return { message, fieldErrors };
}
