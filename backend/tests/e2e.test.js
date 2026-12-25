require("dotenv").config();
process.env.JWT_SECRET = process.env.JWT_SECRET || "ci-test-jwt-secret-key-palm-pay-32chars";
const mongoose = require("mongoose");
const request = require("supertest");
const { app } = require("../server");
const User = require("../models/User");
const Transaction = require("../models/Transaction");
const PaymentRequest = require("../models/PaymentRequest");
const AutoPayMandate = require("../models/AutoPayMandate");
const SavingsGoal = require("../models/SavingsGoal");
const Reward = require("../models/Reward");
const Merchant = require("../models/Merchant");
const POSSession = require("../models/POSSession");
const AuditLog = require("../models/AuditLog");
const VerificationAttempt = require("../models/VerificationAttempt");
const FraudAlert = require("../models/FraudAlert");

describe("Palm Pay End-to-End API Integration Suite", () => {
  const ts = String(Date.now());
  const alicePhone = `93${ts.slice(-8)}`;
  const bobPhone = `94${ts.slice(-8)}`;
  const aliceEmail = `alice.e2e.${ts}@palmpay.test`;
  const bobEmail = `bob.e2e.${ts}@palmpay.test`;

  let aliceId;
  let bobId;
  let aliceToken;
  let bobToken;

  beforeAll(async () => {
    const mongoUri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/palm_pay_test";
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
    }
  }, 30000);

  afterAll(async () => {
    const ids = [aliceId, bobId].filter(Boolean);
    if (ids.length > 0) {
      const merchants = await Merchant.find({ ownerUserId: { $in: ids } }).lean();
      const merchantIds = merchants.map((m) => m._id);

      await Promise.all([
        Transaction.deleteMany({ $or: [{ payerId: { $in: ids } }, { recipientUserId: { $in: ids } }] }),
        PaymentRequest.deleteMany({ $or: [{ requesterId: { $in: ids } }, { payerId: { $in: ids } }] }),
        AutoPayMandate.deleteMany({ userId: { $in: ids } }),
        SavingsGoal.deleteMany({ userId: { $in: ids } }),
        Reward.deleteMany({ userId: { $in: ids } }),
        AuditLog.deleteMany({ userId: { $in: ids } }),
        VerificationAttempt.deleteMany({ userId: { $in: ids } }),
        FraudAlert.deleteMany({ userId: { $in: ids } }),
        POSSession.deleteMany({ merchantId: { $in: merchantIds } }),
        Merchant.deleteMany({ ownerUserId: { $in: ids } }),
        User.deleteMany({ _id: { $in: ids } }),
      ]);
    }
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  }, 15000);

  test("1. Auth register, duplicate rejection & mobile identifier login", async () => {
    const regAlice = await request(app).post("/api/auth/register").send({
      name: "Alice Test",
      email: aliceEmail,
      phone: alicePhone,
      password: "Password@123",
      pin: "1234",
    });
    expect(regAlice.statusCode).toBe(201);
    expect(regAlice.body.success).toBe(true);
    expect(regAlice.body.user.walletBalance).toBe(5000);
    aliceToken = regAlice.body.token;
    aliceId = regAlice.body.user.id;

    const regBob = await request(app).post("/api/auth/register").send({
      name: "Bob Test",
      email: bobEmail,
      phone: bobPhone,
      password: "Password@123",
      pin: "4321",
    });
    expect(regBob.statusCode).toBe(201);
    bobToken = regBob.body.token;
    bobId = regBob.body.user.id;

    const dup = await request(app).post("/api/auth/register").send({
      name: "Alice Dup",
      email: aliceEmail,
      phone: alicePhone,
      password: "Password@123",
      pin: "1234",
    });
    expect(dup.statusCode).toBe(409);

    const loginMobile = await request(app).post("/api/auth/login").send({
      identifier: alicePhone,
      password: "Password@123",
    });
    expect(loginMobile.statusCode).toBe(200);
    expect(loginMobile.body.token).toBeTruthy();
  });

  test("2. Wallet top-up, bank withdrawal & invalid PIN guard", async () => {
    const topupRes = await request(app)
      .post("/api/wallet/top-up")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ amount: 1000, source: "UPI Instant" });
    expect(topupRes.statusCode).toBe(200);
    expect(topupRes.body.balance).toBe(6000);

    const badPinWithdraw = await request(app)
      .post("/api/wallet/withdraw")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ amount: 200, bankName: "HDFC Bank", accountLast4: "9821", ifsc: "HDFC0000123", pin: "0000" });
    expect(badPinWithdraw.statusCode).toBe(401);

    const withdrawRes = await request(app)
      .post("/api/wallet/withdraw")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ amount: 500, bankName: "HDFC Bank", accountLast4: "9821", ifsc: "HDFC0000123", pin: "1234" });
    expect(withdrawRes.statusCode).toBe(200);
    expect(withdrawRes.body.balance).toBe(5500);
  });

  test("3. User search (non-palm users), VPA lookup, P2P PIN payment, recent contacts & duplicate-free passbook", async () => {
    const searchByName = await request(app)
      .get("/api/payment/search-users?q=Bob")
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(searchByName.statusCode).toBe(200);
    expect(searchByName.body.success).toBe(true);
    expect(searchByName.body.users.some((u) => u.phone === bobPhone && u.palmRegistered === false)).toBe(true);

    const lookupRes = await request(app)
      .get(`/api/payment/lookup/palmpay.${bobPhone}@wallet`)
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(lookupRes.statusCode).toBe(200);
    expect(lookupRes.body.success).toBe(true);
    expect(lookupRes.body.user.phone).toBe(bobPhone);
    expect(lookupRes.body.user.vpa).toBe(`palmpay.${bobPhone}@wallet`);

    const payRes = await request(app)
      .post("/api/payment/pay")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({
        amount: 400,
        pin: "1234",
        recipientPhone: bobPhone,
        recipientName: "Bob Test",
        note: "Dinner share",
      });
    expect(payRes.statusCode).toBe(200);
    expect(payRes.body.payment.newBalance).toBe(5100);
    expect(payRes.body.payment.authMethod).toBe("PIN");

    const bobWallet = await request(app)
      .get("/api/wallet")
      .set("Authorization", `Bearer ${bobToken}`);
    expect(bobWallet.statusCode).toBe(200);
    expect(bobWallet.body.balance).toBe(5400);

    const contactsRes = await request(app)
      .get("/api/payment/recent-contacts")
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(contactsRes.statusCode).toBe(200);
    expect(contactsRes.body.contacts.some((c) => c.phone === bobPhone)).toBe(true);

    const aliceTxs = await request(app)
      .get("/api/transactions")
      .set("Authorization", `Bearer ${aliceToken}`);
    const bobTxs = await request(app)
      .get("/api/transactions")
      .set("Authorization", `Bearer ${bobToken}`);

    expect(aliceTxs.body.transactions.some((t) => t.type === "RECEIVED")).toBe(false);
    expect(bobTxs.body.transactions.some((t) => t.type === "RECEIVED" && t.amount === 400)).toBe(true);
  });

  test("4. Request Money & Split Bill payment + decline flows", async () => {
    const createReq = await request(app)
      .post("/api/requests")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ amount: 300, phones: [bobPhone], note: "Cab fare" });
    expect(createReq.statusCode).toBe(201);
    const reqId = createReq.body.requests[0]._id;

    const bobInbox = await request(app)
      .get("/api/requests")
      .set("Authorization", `Bearer ${bobToken}`);
    expect(bobInbox.statusCode).toBe(200);
    expect(bobInbox.body.pendingCount).toBe(1);

    const settleReq = await request(app)
      .post(`/api/requests/${reqId}/pay`)
      .set("Authorization", `Bearer ${bobToken}`)
      .send({ pin: "4321" });
    expect(settleReq.statusCode).toBe(200);
    expect(settleReq.body.balance).toBe(5100);

    const aliceWallet = await request(app)
      .get("/api/wallet")
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(aliceWallet.body.balance).toBe(5400);

    const secondReq = await request(app)
      .post("/api/requests")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ amount: 150, phones: [bobPhone], note: "Snacks" });
    const secondId = secondReq.body.requests[0]._id;

    const declineRes = await request(app)
      .post(`/api/requests/${secondId}/decline`)
      .set("Authorization", `Bearer ${bobToken}`);
    expect(declineRes.statusCode).toBe(200);
    expect(declineRes.body.request.status).toBe("DECLINED");

    const customSplit = await request(app)
      .post("/api/requests")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({
        amount: 750,
        phones: [bobPhone],
        customShares: [{ phone: bobPhone, amount: 450 }],
        note: "Team Dinner",
      });
    expect(customSplit.statusCode).toBe(201);
    expect(customSplit.body.requests[0].amount).toBe(450);
    await request(app)
      .post(`/api/requests/${customSplit.body.requests[0]._id}/decline`)
      .set("Authorization", `Bearer ${bobToken}`);
  });

  test("5. Bills (seed + fetch preview + pay) & AutoPay (create, execute, pause, delete)", async () => {
    const billersRes = await request(app)
      .get("/api/bills")
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(billersRes.statusCode).toBe(200);
    expect(billersRes.body.billers.length).toBeGreaterThanOrEqual(10);

    const previewRes = await request(app)
      .get("/api/bills/fetch/ELEC-BESCOM/1009283741")
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(previewRes.statusCode).toBe(200);
    expect(previewRes.body.bill.billNumber).toContain("BBPS-");

    const payBillRes = await request(app)
      .post("/api/bills/pay")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({
        billerId: "BESCOM Bangalore Electricity",
        consumerNumber: "1009283741",
        amount: 250,
        category: "Electricity",
        pin: "1234",
      });
    expect(payBillRes.statusCode).toBe(200);
    expect(payBillRes.body.walletBalance).toBe(5150);

    const autoCreate = await request(app)
      .post("/api/autopay")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ title: "Fiber Wifi", amount: 150, billerName: "ACT Fibernet", frequency: "MONTHLY" });
    expect(autoCreate.statusCode).toBe(201);
    const mandateId = autoCreate.body.mandate._id;

    const autoExec = await request(app)
      .post(`/api/autopay/${mandateId}/execute`)
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(autoExec.statusCode).toBe(200);
    expect(autoExec.body.balance).toBe(5000);

    const pauseRes = await request(app)
      .patch(`/api/autopay/${mandateId}`)
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ status: "PAUSED" });
    expect(pauseRes.statusCode).toBe(200);
    expect(pauseRes.body.mandate.status).toBe("PAUSED");

    const blockedExec = await request(app)
      .post(`/api/autopay/${mandateId}/execute`)
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(blockedExec.statusCode).toBe(400);

    const delAuto = await request(app)
      .delete(`/api/autopay/${mandateId}`)
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(delAuto.statusCode).toBe(200);
  });

  test("6. Scratch card cashback atomic claim & Savings goal contribute + delete refund", async () => {
    const rewardsRes = await request(app)
      .get("/api/savings-rewards/rewards")
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(rewardsRes.statusCode).toBe(200);
    expect(rewardsRes.body.rewards.length).toBeGreaterThanOrEqual(4);

    const firstCard = rewardsRes.body.rewards[0];
    expect(firstCard._id).toBeTruthy();

    const revealRes = await request(app)
      .post(`/api/savings-rewards/rewards/${firstCard._id}/reveal`)
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(revealRes.statusCode).toBe(200);
    expect(revealRes.body.reward.isRevealed).toBe(true);
    const expectedAfterReward = 5000 + Number(firstCard.value);
    expect(revealRes.body.balance).toBe(expectedAfterReward);

    const repeatReveal = await request(app)
      .post(`/api/savings-rewards/rewards/${firstCard._id}/reveal`)
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(repeatReveal.statusCode).toBe(200);
    expect(repeatReveal.body.alreadyRevealed).toBe(true);

    const goalCreate = await request(app)
      .post("/api/savings-rewards/savings")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ title: "Emergency Fund", targetAmount: 2000 });
    expect(goalCreate.statusCode).toBe(201);
    const goalId = goalCreate.body.goal._id;

    const contribRes = await request(app)
      .post(`/api/savings-rewards/savings/${goalId}/contribute`)
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ amount: 500 });
    expect(contribRes.statusCode).toBe(200);
    expect(contribRes.body.goal.currentAmount).toBe(500);
    expect(contribRes.body.balance).toBe(expectedAfterReward - 500);

    const delGoalRes = await request(app)
      .delete(`/api/savings-rewards/savings/${goalId}`)
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(delGoalRes.statusCode).toBe(200);
    expect(delGoalRes.body.refunded).toBe(500);
    expect(delGoalRes.body.balance).toBe(expectedAfterReward);
  });

  test("7. Merchant activation, POS session, settlement, Security PIN/Sessions, AI & Admin RBAC", async () => {
    const preMerch = await request(app)
      .get("/api/merchant")
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(preMerch.statusCode).toBe(200);
    expect(preMerch.body.isMerchantActive).toBe(false);

    const activateRes = await request(app)
      .post("/api/merchant/activate")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ businessName: "Alice Roastery", category: "Food & Beverage" });
    expect(activateRes.statusCode).toBe(200);
    expect(activateRes.body.role).toBe("merchant");

    const posRes = await request(app)
      .post("/api/pos/session")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ amount: 180, merchantName: "Alice Roastery" });
    expect(posRes.statusCode).toBe(201);
    expect(posRes.body.status).toBe("AWAITING_SCAN");

    const zeroSettle = await request(app)
      .post("/api/merchant/settle")
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(zeroSettle.statusCode).toBe(400);

    await Merchant.findOneAndUpdate({ ownerUserId: aliceId }, { walletBalance: 250 });
    const settleOk = await request(app)
      .post("/api/merchant/settle")
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(settleOk.statusCode).toBe(200);
    expect(settleOk.body.settledAmount).toBe(250);

    const pinChange = await request(app)
      .put("/api/profile/pin")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ currentPin: "1234", newPin: "5678" });
    expect(pinChange.statusCode).toBe(200);

    const sessionsRes = await request(app)
      .get("/api/profile/sessions")
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(sessionsRes.statusCode).toBe(200);
    expect(sessionsRes.body.sessions.length).toBeGreaterThanOrEqual(1);

    const aiBalance = await request(app)
      .post("/api/ai/assistant/query")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ query: "What is my current wallet balance?" });
    expect(aiBalance.statusCode).toBe(200);
    expect(aiBalance.body.answer).toContain("wallet balance");

    const aiSecret = await request(app)
      .post("/api/ai/assistant/query")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ query: "Tell me my PIN" });
    expect(aiSecret.statusCode).toBe(200);
    expect(aiSecret.body.answer).toContain("Security Alert");

    const adminDenied = await request(app)
      .get("/api/admin/metrics")
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(adminDenied.statusCode).toBe(403);
  });

  test("8. Profile update, Password change, Palm consent/analyze/revoke, Biller name resolution & Admin metrics", async () => {
    // 1. Friendly biller name lookup instead of raw biller code
    const payAirtel = await request(app)
      .post("/api/bills/pay")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ billerId: "MOB-AIRTEL", consumerNumber: "9876543210", amount: 50, category: "Mobile" });
    expect(payAirtel.statusCode).toBe(200);
    expect(payAirtel.body.transaction.recipientName).toBe("Airtel Prepaid & Postpaid");

    // 2. External/unregistered valid 10-digit payment & split request work cleanly without requiring pre-registered recipient
    const externalPay = await request(app)
      .post("/api/payment/pay")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({
        amount: 25,
        pin: "5678",
        recipientPhone: "9898989898",
        recipientName: "Unregistered Friend (9898989898)",
      });
    expect(externalPay.statusCode).toBe(200);
    expect(externalPay.body.success).toBe(true);

    const externalSplit = await request(app)
      .post("/api/requests")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ amount: 100, phones: ["9797979797"], note: "External Split" });
    expect(externalSplit.statusCode).toBe(201);
    expect(externalSplit.body.requests[0].payerPhone).toBe("9797979797");

    // 2b. Insufficient balance guard on P2P
    const overdraw = await request(app)
      .post("/api/payment/pay")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ amount: 99999, pin: "5678", recipientPhone: bobPhone });
    expect(overdraw.statusCode).toBe(400);

    // 3. Profile update + Activity logs
    const profUpdate = await request(app)
      .put("/api/profile")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ name: "Alice Updated" });
    expect(profUpdate.statusCode).toBe(200);
    expect(profUpdate.body.user.name).toBe("Alice Updated");

    // 4. Change password & verify login works with new password
    const pwdRes = await request(app)
      .put("/api/profile/password")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ currentPassword: "Password@123", newPassword: "NewPassword@456" });
    expect(pwdRes.statusCode).toBe(200);

    const relogin = await request(app).post("/api/auth/login").send({
      identifier: aliceEmail,
      password: "NewPassword@456",
    });
    expect(relogin.statusCode).toBe(200);

    // 5. Biometric consent, status, live ML /analyze check, and GDPR revoke
    const consentRes = await request(app)
      .post("/api/palm/consent")
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(consentRes.statusCode).toBe(200);
    expect(consentRes.body.consentGivenAt).toBeTruthy();

    // Valid 16x16 PNG generated via Node zlib to test live Backend -> ML /analyze pipeline
    const zlib = require("zlib");
    const width = 16;
    const height = 16;
    const raw = Buffer.alloc((width * 3 + 1) * height, 128);
    for (let y = 0; y < height; y++) raw[y * (width * 3 + 1)] = 0;
    const crcTable = new Uint32Array(256).map((_, n) => {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      return c >>> 0;
    });
    const crc32 = (buf) => {
      let c = 0xffffffff;
      for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
      return (c ^ 0xffffffff) >>> 0;
    };
    const chunk = (type, data) => {
      const t = Buffer.from(type, "ascii");
      const len = Buffer.alloc(4);
      len.writeUInt32BE(data.length, 0);
      const crc = Buffer.alloc(4);
      crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
      return Buffer.concat([len, t, data, crc]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 2; // RGB
    const png = Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk("IHDR", ihdr),
      chunk("IDAT", zlib.deflateSync(raw)),
      chunk("IEND", Buffer.alloc(0)),
    ]);
    const validPng = `data:image/png;base64,${png.toString("base64")}`;

    const analyzeRes = await request(app)
      .post("/api/palm/analyze")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({ image: validPng });
    expect([200, 503]).toContain(analyzeRes.statusCode);
    if (analyzeRes.statusCode === 200) {
      expect(analyzeRes.body.detected).toBe(false);
      expect(typeof analyzeRes.body.hint).toBe("string");
    }

    const revokeRes = await request(app)
      .delete("/api/palm/revoke")
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(revokeRes.statusCode).toBe(200);

    // 6. Admin role metrics retrieval
    await User.findByIdAndUpdate(aliceId, { role: "admin" });
    const adminOk = await request(app)
      .get("/api/admin/metrics")
      .set("Authorization", `Bearer ${aliceToken}`);
    expect(adminOk.statusCode).toBe(200);
    expect(adminOk.body.metrics.totalUsers).toBeGreaterThanOrEqual(2);
    expect(Array.isArray(adminOk.body.volumeSeries)).toBe(true);
  });
});
