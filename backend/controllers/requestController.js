const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const PaymentRequest = require("../models/PaymentRequest");
const User = require("../models/User");
const PalmProfile = require("../models/PalmProfile");
const Transaction = require("../models/Transaction");
const AuditLog = require("../models/AuditLog");
const mlService = require("../services/mlService");
const walletService = require("../services/walletService");
const { runWithOptionalTransaction } = require("../utils/runAtomicTransfer");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const MATCH_THRESHOLD = Number(process.env.MATCH_THRESHOLD_VERIFY) || 0.65;

function extractPhone(raw = "") {
  const str = String(raw).trim();
  const atIdx = str.indexOf("@");
  const prefix = atIdx !== -1 ? str.slice(0, atIdx) : str;
  const digits = prefix.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

const getRequests = asyncHandler(async (req, res) => {
  const [incoming, outgoing] = await Promise.all([
    PaymentRequest.find({ payerId: req.userId }).sort({ createdAt: -1 }).limit(30).lean(),
    PaymentRequest.find({ requesterId: req.userId }).sort({ createdAt: -1 }).limit(30).lean(),
  ]);

  const pendingCount = incoming.filter((r) => r.status === "PENDING").length;

  res.json({
    success: true,
    incoming,
    outgoing,
    pendingCount,
  });
});

const createRequest = asyncHandler(async (req, res) => {
  const { amount, phone, phones, note, splitEqual, customShares } = req.body;
  const totalAmount = Number(amount);

  if (!totalAmount || totalAmount < 1) {
    throw new AppError("Request amount must be at least ₹1", 400, "VALIDATION_ERROR");
  }

  const requester = await User.findById(req.userId);
  if (!requester) {
    throw new AppError("User account not found", 404, "USER_NOT_FOUND");
  }

  const customMap = new Map();
  if (Array.isArray(customShares)) {
    for (const item of customShares) {
      const p = extractPhone(item?.phone);
      const amt = Math.round(Number(item?.amount || 0) * 100) / 100;
      if (p.length === 10 && amt >= 1) {
        customMap.set(p, amt);
      }
    }
  }

  const rawTargets =
    Array.isArray(phones) && phones.length > 0
      ? phones
      : customMap.size > 0
        ? [...customMap.keys()]
        : [phone];
  const uniquePhones = [...new Set(rawTargets.map(extractPhone).filter((p) => p.length === 10))];

  if (uniquePhones.length === 0) {
    throw new AppError("Provide at least one valid 10-digit mobile number or Palm Pay VPA", 400, "VALIDATION_ERROR");
  }

  if (uniquePhones.includes(requester.phone)) {
    throw new AppError("You cannot send a money request to your own number", 400, "SELF_REQUEST");
  }

  const payers = await User.find({ phone: { $in: uniquePhones } });
  const payerMap = new Map(payers.map((u) => [u.phone, u]));

  const perPersonAmount =
    splitEqual && uniquePhones.length > 1
      ? Math.round((totalAmount / (uniquePhones.length + 1)) * 100) / 100
      : Math.round(totalAmount * 100) / 100;

  const splitGroupId = uniquePhones.length > 1 || customMap.size > 0 ? crypto.randomUUID().slice(0, 8).toUpperCase() : null;

  const docs = await PaymentRequest.insertMany(
    uniquePhones.map((pPhone) => {
      const registeredPayer = payerMap.get(pPhone) || null;
      const shareAmt = customMap.get(pPhone) ?? perPersonAmount;
      return {
        requesterId: requester._id,
        payerId: registeredPayer ? registeredPayer._id : null,
        requesterName: requester.name,
        requesterPhone: requester.phone,
        payerName: registeredPayer ? registeredPayer.name : `+91 ${pPhone}`,
        payerPhone: pPhone,
        amount: shareAmt,
        note: note ? String(note).trim() : splitGroupId ? `Split Bill #${splitGroupId}` : "",
        splitGroupId,
        status: "PENDING",
      };
    })
  );

  await AuditLog.create({
    userId: requester._id,
    action: splitGroupId ? "SPLIT_BILL_CREATED" : "MONEY_REQUEST_SENT",
    details: `Requested total ₹${docs.reduce((s, d) => s + Number(d.amount || 0), 0)} from ${uniquePhones.map((p) => payerMap.get(p)?.name || p).join(", ")}`,
  });

  res.status(201).json({
    success: true,
    requests: docs,
    perPersonAmount,
  });
});

const payRequest = asyncHandler(async (req, res) => {
  const { pin, image } = req.body;
  const paymentReq = await PaymentRequest.findOne({ _id: req.params.id, payerId: req.userId });

  if (!paymentReq) {
    throw new AppError("Money request not found", 404, "REQUEST_NOT_FOUND");
  }
  if (paymentReq.status !== "PENDING") {
    throw new AppError(`Request is already ${paymentReq.status.toLowerCase()}`, 409, "INVALID_STATUS");
  }

  if (!pin && !image) {
    throw new AppError("Enter your 4-digit PIN or scan your palm to authorize", 400, "VALIDATION_ERROR");
  }

  const payer = await User.findById(req.userId).select("+pin");
  const requester = await User.findById(paymentReq.requesterId);
  if (!payer || !requester) {
    throw new AppError("Account no longer exists", 404, "USER_NOT_FOUND");
  }

  let authMethod = null;
  let matchScore = null;

  if (pin) {
    const ok = await bcrypt.compare(String(pin), payer.pin);
    if (!ok) {
      throw new AppError("Incorrect 4-digit security PIN", 401, "INCORRECT_PIN");
    }
    authMethod = "PIN";
  } else if (image) {
    const palmProfile = await PalmProfile.findOne({ userId: req.userId });
    if (!palmProfile || !palmProfile.embedding) {
      throw new AppError("No palm enrolled. Please pay with your 4-digit PIN.", 401, "PIN_CHALLENGE");
    }
    const mlRes = await mlService.verify(image, palmProfile.embedding, req.requestId);
    if ((mlRes.score || 0) < MATCH_THRESHOLD) {
      throw new AppError("Palm verification did not match. Enter your 4-digit PIN.", 401, "PIN_CHALLENGE");
    }
    authMethod = "PALM";
    matchScore = Math.round(mlRes.score * 100);
  }

  let debitedOnFallback = false;
  const newBalance = await runWithOptionalTransaction(
    async (session) => {
      const opts = session ? { session } : {};
      const bal = await walletService.debit(payer._id, paymentReq.amount, opts);
      if (!session) debitedOnFallback = true;
      await walletService.credit(requester._id, paymentReq.amount, opts);
      return bal;
    },
    async () => {
      if (debitedOnFallback) await walletService.credit(payer._id, paymentReq.amount);
    }
  );

  const [outgoingTx] = await Transaction.create([
    {
      payerId: payer._id,
      recipientUserId: requester._id,
      recipientName: `${requester.name} (${requester.phone})`,
      recipientPhone: requester.phone,
      amount: paymentReq.amount,
      type: "TRANSFER",
      category: "Transfer",
      note: paymentReq.note || "Paid Money Request",
      status: "SUCCESS",
      authMethod,
      matchScore,
    },
    {
      payerId: payer._id,
      recipientUserId: requester._id,
      recipientName: `Received from ${payer.name} (${payer.phone})`,
      recipientPhone: payer.phone,
      amount: paymentReq.amount,
      type: "RECEIVED",
      category: "Transfer",
      note: paymentReq.note || "Money Request Settled",
      status: "SUCCESS",
      authMethod: null,
    },
  ]);

  paymentReq.status = "PAID";
  paymentReq.transactionId = outgoingTx.transactionId || outgoingTx._id.toString();
  await paymentReq.save();

  await AuditLog.create({
    userId: payer._id,
    action: "MONEY_REQUEST_PAID",
    details: `Paid ₹${paymentReq.amount} request to ${requester.name}`,
  });

  res.json({
    success: true,
    request: paymentReq,
    balance: newBalance,
    transaction: outgoingTx,
  });
});

const declineRequest = asyncHandler(async (req, res) => {
  const paymentReq = await PaymentRequest.findOneAndUpdate(
    { _id: req.params.id, payerId: req.userId, status: "PENDING" },
    { status: "DECLINED" },
    { new: true }
  );
  if (!paymentReq) {
    throw new AppError("Pending money request not found", 404, "REQUEST_NOT_FOUND");
  }
  res.json({ success: true, request: paymentReq });
});

module.exports = {
  getRequests,
  createRequest,
  payRequest,
  declineRequest,
};
