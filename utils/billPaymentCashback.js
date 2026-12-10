const Account = require("../models/Account");
const Income = require("../models/Income");
const { HttpError } = require("./HttpError");
const { CARD_PAYMENT_SUBCATEGORY, accountIdOf } = require("./creditCardPayments");

const BILL_CASHBACK_CATEGORY = "Refunds & Cashback";
const BILL_CASHBACK_SUBCATEGORY = "Cashback";
const BILL_CASHBACK_ICON = "💸";

function roundMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return null;
  }
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

function parsePaymentCashback(value) {
  if (value === undefined || value === null || value === "") {
    return { amount: 0 };
  }
  const rounded = roundMoney(value);
  if (rounded === null || rounded < 0) {
    return { error: "Cashback must be a valid amount" };
  }
  return { amount: rounded };
}

function cashbackTitle(paymentTitle) {
  const base = String(paymentTitle || "Bill payment").trim() || "Bill payment";
  return `${base} cashback`.slice(0, 50);
}

function isBillPaymentCashbackIncome(record) {
  return Boolean(record?.billCashbackOfExpenseId);
}

async function resolveCreditAccountId(userId, payment) {
  if (payment.settlesAccountId) {
    return String(payment.settlesAccountId);
  }
  const account = await Account.findOne({ _id: payment.accountId, userId }).select("type").lean();
  if (account?.type === "credit") {
    return accountIdOf(account) || String(payment.accountId);
  }
  throw new HttpError(400, "Select which credit card this cashback applies to");
}

/** Validates cashback target; returns credit account id when amount > 0. */
async function assertBillCashbackTarget(userId, payment, cashbackAmount) {
  const amount = roundMoney(cashbackAmount) || 0;
  if (amount <= 0) return null;
  if (payment.subcategory !== CARD_PAYMENT_SUBCATEGORY) {
    throw new HttpError(400, "Cashback only applies to credit card bill payments");
  }
  return resolveCreditAccountId(userId, payment);
}

async function linkedCashbackAmount(userId, expenseId) {
  const existing = await Income.findOne({
    userId,
    billCashbackOfExpenseId: expenseId,
  })
    .select("amount")
    .lean();
  return existing ? Number(existing.amount) || 0 : null;
}

async function syncBillPaymentCashback(userId, payment, cashbackAmount, { creditAccountId } = {}) {
  if (payment.subcategory !== CARD_PAYMENT_SUBCATEGORY) {
    await deleteBillPaymentCashback(userId, payment._id);
    return;
  }

  const amount = roundMoney(cashbackAmount) || 0;
  if (amount <= 0) {
    await deleteBillPaymentCashback(userId, payment._id);
    return;
  }

  const accountId = creditAccountId || (await resolveCreditAccountId(userId, payment));
  await Income.findOneAndUpdate(
    { userId, billCashbackOfExpenseId: payment._id },
    {
      $set: {
        userId,
        accountId,
        title: cashbackTitle(payment.title),
        amount,
        date: payment.date,
        category: BILL_CASHBACK_CATEGORY,
        subcategory: BILL_CASHBACK_SUBCATEGORY,
        icon: BILL_CASHBACK_ICON,
        billCashbackOfExpenseId: payment._id,
      },
    },
    { upsert: true, setDefaultsOnInsert: true, returnDocument: "after" }
  );
}

async function deleteBillPaymentCashback(userId, expenseId) {
  await Income.deleteOne({ userId, billCashbackOfExpenseId: expenseId });
}

module.exports = {
  parsePaymentCashback,
  isBillPaymentCashbackIncome,
  assertBillCashbackTarget,
  linkedCashbackAmount,
  syncBillPaymentCashback,
  deleteBillPaymentCashback,
};
