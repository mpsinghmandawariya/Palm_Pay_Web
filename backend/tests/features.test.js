require("dotenv").config();
const mongoose = require("mongoose");
const request = require("supertest");
const { app } = require("../server");
const User = require("../models/User");
const Transaction = require("../models/Transaction");
const Merchant = require("../models/Merchant");
const Reward = require("../models/Reward");
const { runWithOptionalTransaction } = require("../utils/runAtomicTransfer");
const walletService = require("../services/walletService");

describe("Backend Bugfix & Feature Verification Tests", () => {
  let sender;
  let recipient;

  beforeAll(async () => {
    const mongoUri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/palm_pay_test";
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
    }
  }, 30000);

  afterAll(async () => {
    if (sender) {
      await Transaction.deleteMany({ $or: [{ payerId: sender._id }, { recipientUserId: sender._id }] });
      await Reward.deleteMany({ userId: sender._id });
      await Merchant.deleteMany({ ownerUserId: sender._id });
      await User.findByIdAndDelete(sender._id);
    }
    if (recipient) {
      await Transaction.deleteMany({ $or: [{ payerId: recipient._id }, { recipientUserId: recipient._id }] });
      await User.findByIdAndDelete(recipient._id);
    }
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  }, 15000);

  beforeEach(async () => {
    const ts = Date.now();
    sender = await User.create({
      name: "Sender Test",
      email: `sender_${ts}@palmpay.internal`,
      phone: `91${String(ts).slice(-8)}`,
      passwordHash: "hash",
      pin: "pinhash",
      walletBalance: 2000,
    });
    recipient = await User.create({
      name: "Recipient Test",
      email: `recip_${ts}@palmpay.internal`,
      phone: `92${String(ts).slice(-8)}`,
      passwordHash: "hash",
      pin: "pinhash",
      walletBalance: 500,
    });
  });

  afterEach(async () => {
    if (sender) {
      await Transaction.deleteMany({ $or: [{ payerId: sender._id }, { recipientUserId: sender._id }] });
      await Reward.deleteMany({ userId: sender._id });
      await Merchant.deleteMany({ ownerUserId: sender._id });
      await User.findByIdAndDelete(sender._id);
    }
    if (recipient) {
      await Transaction.deleteMany({ $or: [{ payerId: recipient._id }, { recipientUserId: recipient._id }] });
      await User.findByIdAndDelete(recipient._id);
    }
  });

  test("runWithOptionalTransaction transfers funds cleanly on standalone MongoDB", async () => {
    const newBal = await runWithOptionalTransaction(async (session) => {
      const opts = session ? { session } : {};
      const bal = await walletService.debit(sender._id, 450, opts);
      await walletService.credit(recipient._id, 450, opts);
      return bal;
    });

    expect(newBal).toBe(1550);
    const updatedRecipient = await User.findById(recipient._id);
    expect(updatedRecipient.walletBalance).toBe(950);
  });

  test("runWithOptionalTransaction executes compensating rollback if second step fails", async () => {
    let debited = false;
    await expect(
      runWithOptionalTransaction(
        async (session) => {
          const opts = session ? { session } : {};
          await walletService.debit(sender._id, 300, opts);
          if (!session) debited = true;
          throw new Error("Simulated credit failure");
        },
        async () => {
          if (debited) await walletService.credit(sender._id, 300);
        }
      )
    ).rejects.toThrow("Simulated credit failure");

    const refreshedSender = await User.findById(sender._id);
    expect(refreshedSender.walletBalance).toBe(2000);
  });

  test("Transaction ownership filter separates sender TRANSFER from recipient RECEIVED without duplicates", async () => {
    await Transaction.create([
      {
        payerId: sender._id,
        recipientUserId: recipient._id,
        recipientName: `${recipient.name} (${recipient.phone})`,
        amount: 250,
        type: "TRANSFER",
        status: "SUCCESS",
      },
      {
        payerId: sender._id,
        recipientUserId: recipient._id,
        recipientName: `Received from ${sender.name} (${sender.phone})`,
        amount: 250,
        type: "RECEIVED",
        status: "SUCCESS",
      },
    ]);

    const senderTxs = await Transaction.find({
      $or: [
        { payerId: sender._id, type: { $ne: "RECEIVED" } },
        { recipientUserId: sender._id, type: "RECEIVED" },
      ],
    }).lean();

    const recipientTxs = await Transaction.find({
      $or: [
        { payerId: recipient._id, type: { $ne: "RECEIVED" } },
        { recipientUserId: recipient._id, type: "RECEIVED" },
      ],
    }).lean();

    expect(senderTxs.length).toBe(1);
    expect(senderTxs[0].type).toBe("TRANSFER");
    expect(recipientTxs.length).toBe(1);
    expect(recipientTxs[0].type).toBe("RECEIVED");
  });

  test("Transaction enum accepts BILL_PAYMENT, WITHDRAWAL, and CASHBACK", async () => {
    const created = await Transaction.create([
      { payerId: sender._id, recipientName: "BESCOM", amount: 500, type: "BILL_PAYMENT" },
      { payerId: sender._id, recipientName: "HDFC Bank", amount: 400, type: "WITHDRAWAL" },
      { payerId: sender._id, recipientName: "Welcome Cashback", amount: 100, type: "CASHBACK" },
    ]);
    expect(created.length).toBe(3);
  });

  test("Security filter blocks SQL injection, NoSQL operator injection, and prototype keys while allowing names like O'Brien", async () => {
    const sqlRes = await request(app)
      .post("/api/auth/login")
      .send({ identifier: "' OR 1=1--", password: "SecretPassword123!" });
    expect(sqlRes.status).toBe(400);
    expect(sqlRes.body.code).toBe("INJECTION_BLOCKED");

    const unionRes = await request(app)
      .get("/api/bills?search=" + encodeURIComponent("test UNION SELECT password FROM users"));
    expect(unionRes.status).toBe(400);
    expect(unionRes.body.code).toBe("INJECTION_BLOCKED");

    const nosqlRes = await request(app)
      .post("/api/auth/login")
      .send({ identifier: { $ne: "" }, password: "SecretPassword123!" });
    expect(nosqlRes.status).toBe(400);
    expect(nosqlRes.body.code).toBe("INJECTION_BLOCKED");

    const protoRes = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send('{"identifier":"user@palmpay.internal","password":"Secret123!","__proto__":{"isAdmin":true}}');
    expect(protoRes.status).toBe(400);
    expect(protoRes.body.code).toBe("INJECTION_BLOCKED");

    // Legitimate apostrophe name + symbol password should pass sanitizer and hit normal controller/validation
    const obrienEmail = `obrien_${Date.now()}@palmpay.internal`;
    const validRes = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Liam O'Brien",
        email: obrienEmail,
        phone: `99${String(Date.now()).slice(-8)}`,
        password: "Strong#Pass--2026!",
        pin: "4826",
      });
    expect(validRes.status).not.toBe(400);
    await User.deleteOne({ email: obrienEmail });
  });
});
