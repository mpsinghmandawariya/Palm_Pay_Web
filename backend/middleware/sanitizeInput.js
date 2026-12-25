const logger = require("../utils/logger");

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

// Skip SQL string inspection on cryptographic/raw secret fields and base64 biometric/avatar blobs
const SKIP_SQLI_FIELDS = new Set([
  "password",
  "currentPassword",
  "newPassword",
  "confirmPassword",
  "pin",
  "upiPin",
  "image",
  "avatar",
  "palmImage",
  "frame",
  "frames",
]);

const SQL_INJECTION_PATTERNS = [
  {
    name: "tautology",
    regex: /(['"`]\s*(?:OR|AND)\s+(?:['"`][^'"`]*['"`]\s*=\s*['"`][^'"`]*['"`]|\d+\s*=\s*\d+|true\b|false\b))|(\b(?:OR|AND)\s+\d+\s*=\s*\d+\b(?:\s*(?:--|#|\/\*|$)))/i,
  },
  {
    name: "union_select",
    regex: /\bUNION\s+(?:ALL\s+)?SELECT\b/i,
  },
  {
    name: "stacked_query",
    regex: /;\s*(?:SELECT|INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|TRUNCATE|EXEC|EXECUTE|MERGE|DECLARE|CALL)\b/i,
  },
  {
    name: "comment_termination",
    regex: /['"`]\s*(?:--|\#|\/\*)|(?:\/\*[\s\S]*?\*\/\s*(?:SELECT|UNION|DROP|OR|AND)\b)/i,
  },
  {
    name: "time_or_file_probe",
    regex: /\b(?:SLEEP\s*\(\s*\d+|BENCHMARK\s*\(|WAITFOR\s+DELAY\b|PG_SLEEP\s*\(|XP_CMDSHELL\b|INTO\s+(?:OUT|DUMP)FILE\b|LOAD_FILE\s*\()/i,
  },
];

const escapeRegex = (value = "") => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const findInjectionThreat = (value, fieldPath = "input", fieldName = "", seen = new WeakSet()) => {
  if (value === null || value === undefined) return null;

  if (typeof value === "string") {
    if (value.includes("\0")) {
      return {
        field: fieldName || fieldPath,
        reason: "null_byte",
        message: `Field '${fieldName || fieldPath}' contains an invalid null byte.`,
      };
    }

    const leafField = fieldName || fieldPath.split(".").pop() || "";
    if (!SKIP_SQLI_FIELDS.has(leafField) && !value.startsWith("data:image/")) {
      for (const pattern of SQL_INJECTION_PATTERNS) {
        if (pattern.regex.test(value)) {
          return {
            field: leafField || fieldPath,
            reason: `sql_${pattern.name}`,
            message: `Potentially unsafe SQL pattern rejected in '${leafField || fieldPath}'.`,
          };
        }
      }
    }
    return null;
  }

  if (typeof value !== "object") return null;
  if (seen.has(value)) return null;
  seen.add(value);

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const threat = findInjectionThreat(value[i], `${fieldPath}[${i}]`, fieldName, seen);
      if (threat) return threat;
    }
    return null;
  }

  // Inspect own property names (catches non-enumerable prototype keys like __proto__ if defined directly)
  const keys = Object.getOwnPropertyNames(value);
  for (const key of keys) {
    if (FORBIDDEN_KEYS.has(key)) {
      return {
        field: key,
        reason: "prototype_pollution",
        message: `Forbidden property key '${key}' is not permitted.`,
      };
    }
    if (key.startsWith("$") || key.includes(".") || key.includes("\0")) {
      return {
        field: fieldName || fieldPath,
        reason: "nosql_operator",
        message: `Unsafe query operator '${key}' is not permitted.`,
      };
    }

    const nextPath = fieldPath ? `${fieldPath}.${key}` : key;
    const threat = findInjectionThreat(value[key], nextPath, key, seen);
    if (threat) return threat;
  }

  return null;
};

const sanitizeInput = (req, res, next) => {
  const sources = [
    { name: "body", data: req.body },
    { name: "query", data: req.query },
    { name: "params", data: req.params },
  ];

  for (const source of sources) {
    if (!source.data || typeof source.data !== "object") continue;
    const threat = findInjectionThreat(source.data, source.name);
    if (threat) {
      logger.warn("Blocked potentially malicious input payload", {
        requestId: req.requestId,
        path: req.originalUrl,
        method: req.method,
        source: source.name,
        field: threat.field,
        reason: threat.reason,
      });

      return res.status(400).json({
        success: false,
        message: "Input rejected by security filter. Remove SQL/NoSQL operators or special sequences.",
        code: "INJECTION_BLOCKED",
        details: [
          {
            field: threat.field,
            message: threat.message,
          },
        ],
      });
    }
  }

  return next();
};

module.exports = {
  sanitizeInput,
  findInjectionThreat,
  escapeRegex,
};
