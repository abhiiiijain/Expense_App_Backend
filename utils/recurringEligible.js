const ALLOWED_EXPENSE = {
  "Mutual Funds": "Savings & Investments",
  Subscriptions: "Entertainment",
  "Software & tools": "Education & Work",
};

const ALLOWED_INCOME = {
  "Monthly Salary": "Salary",
};

function allowedMap(type) {
  return type === "income" ? ALLOWED_INCOME : ALLOWED_EXPENSE;
}

function expenseSubcategories() {
  return Object.keys(ALLOWED_EXPENSE);
}

function incomeSubcategories() {
  return Object.keys(ALLOWED_INCOME);
}

module.exports = {
  ALLOWED_INCOME,
  allowedMap,
  expenseSubcategories,
  incomeSubcategories,
};
