const ALLOWED_EXPENSE = {
  "Mutual Funds": "Savings & Investments",
  Subscriptions: "Entertainment",
  "Cloud & Hosting": "Education & Work",
};

const ALLOWED_INCOME = {
  "Monthly Salary": "Salary",
};

function allowedMap(type) {
  return type === "income" ? ALLOWED_INCOME : ALLOWED_EXPENSE;
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function expenseSubcategories() {
  return Object.keys(ALLOWED_EXPENSE);
}

function incomeSubcategories() {
  return Object.keys(ALLOWED_INCOME);
}

module.exports = {
  ALLOWED_EXPENSE,
  ALLOWED_INCOME,
  allowedMap,
  escapeRegex,
  expenseSubcategories,
  incomeSubcategories,
};
