require("dotenv").config({ path: ".env.development" });
const mongoose = require("mongoose");
const Expense = require("../models/Expense");
const Income = require("../models/Income");
const User = require("../models/User");
const RecurringExpense = require("../models/RecurringExpense");
const { bumpDataVersion } = require("../utils/dataVersion");
const { expenseSubcategories, incomeSubcategories } = require("../utils/recurringEligible");
const { escapeRegex } = require("../utils/escapeRegex");

/** Match FE getMonthKey (local calendar month). */
function monthKeyLocal(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function pickDueDay(list) {
  const days = list.map((row) => Math.min(28, Math.max(1, new Date(row.date).getUTCDate())));
  const freq = {};
  for (const day of days) freq[day] = (freq[day] || 0) + 1;
  return Number(
    Object.entries(freq).sort((a, b) => b[1] - a[1] || Number(a[0]) - Number(b[0]))[0][0]
  );
}

async function detectFromRows({ userId, rows, type, defaultIcon, created }) {
  const groups = new Map();
  for (const row of rows) {
    const key = [
      type,
      String(row.subcategory),
      String(row.accountId),
      String(row.title || "")
        .trim()
        .toLowerCase(),
    ].join("::");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }

  for (const [, list] of groups) {
    if (list.length < 2) continue;
    const last = list[list.length - 1];
    const dueDay = pickDueDay(list);

    const existing = await RecurringExpense.findOne({
      userId,
      active: true,
      type,
      subcategory: last.subcategory,
      accountId: last.accountId,
      title: new RegExp(`^${escapeRegex(last.title)}$`, "i"),
    }).lean();
    if (existing) {
      created.push({ skipped: true, type, title: last.title, id: String(existing._id) });
      continue;
    }

    const row = await RecurringExpense.create({
      userId,
      type,
      title: last.title,
      amount: Number(last.amount),
      category: last.category,
      subcategory: last.subcategory,
      icon: last.icon || defaultIcon,
      accountId: last.accountId,
      dueDay,
      lastFulfilledMonthKey: monthKeyLocal(last.date),
      active: true,
    });
    created.push({
      type,
      title: row.title,
      amount: row.amount,
      dueDay: row.dueDay,
      lastFulfilledMonthKey: row.lastFulfilledMonthKey,
      id: String(row._id),
    });
  }
}

(async () => {
  await mongoose.connect(process.env.MONGO_URL);
  const user = await User.findOne({ email: "abhi@spendwise.com" }).select("_id").lean();
  const userId = user._id;
  const created = [];

  // Existing reminders predating `type` stay expense.
  await RecurringExpense.updateMany(
    { userId, type: { $exists: false } },
    { $set: { type: "expense" } }
  );

  const expenses = await Expense.find({
    userId,
    subcategory: { $in: expenseSubcategories() },
  })
    .select("title amount category subcategory icon accountId date")
    .sort({ date: 1 })
    .lean();

  await detectFromRows({
    userId,
    rows: expenses,
    type: "expense",
    defaultIcon: "📈",
    created,
  });

  const incomes = await Income.find({
    userId,
    subcategory: { $in: incomeSubcategories() },
  })
    .select("title amount category subcategory icon accountId date")
    .sort({ date: 1 })
    .lean();

  await detectFromRows({
    userId,
    rows: incomes,
    type: "income",
    defaultIcon: "💼",
    created,
  });

  await bumpDataVersion(userId);
  const active = await RecurringExpense.find({ userId, active: true })
    .select("type title amount dueDay lastFulfilledMonthKey subcategory")
    .lean();
  console.log(JSON.stringify({ created, active }, null, 2));
  await mongoose.disconnect();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
