const AppError = require("../utils/AppError");

const merchantMiddleware = (req, res, next) => {
  if (!req.user || (req.user.role !== "merchant" && req.user.role !== "admin")) {
    return next(
      new AppError(
        "Merchant account activation is required to operate a POS terminal",
        403,
        "MERCHANT_ROLE_REQUIRED"
      )
    );
  }
  next();
};

module.exports = merchantMiddleware;
