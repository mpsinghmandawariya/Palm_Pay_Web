const mongoose = require("mongoose");

function isStandaloneTransactionError(err) {
  if (!err) return false;
  const msg = String(err.message || "");
  return (
    err.code === 20 ||
    err.codeName === "IllegalOperation" ||
    msg.includes("Transaction numbers are only allowed on a replica set") ||
    msg.includes("replica set")
  );
}

/**
 * Executes work inside a MongoDB multi-document transaction when running on a replica set,
 * and falls back cleanly on standalone MongoDB instances (with optional rollback hook).
 */
async function runWithOptionalTransaction(workFn, fallbackRollbackFn = null) {
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const result = await workFn(session);
    await session.commitTransaction();
    return result;
  } catch (err) {
    try {
      await session.abortTransaction();
    } catch {
      // Ignore abort errors when transaction never started on standalone MongoDB
    }

    if (isStandaloneTransactionError(err)) {
      try {
        return await workFn(null);
      } catch (fallbackErr) {
        if (typeof fallbackRollbackFn === "function") {
          try {
            await fallbackRollbackFn();
          } catch {
            // Preserve original error if rollback attempt also fails
          }
        }
        throw fallbackErr;
      }
    }

    throw err;
  } finally {
    session.endSession();
  }
}

module.exports = {
  runWithOptionalTransaction,
  isStandaloneTransactionError,
};
