const { roundMoney } = require("./money");

const RESALE_INCOME_SUBCATEGORY = "Resale";
const CAPITAL_GAINS_SUBCATEGORY = "Capital Gains";

function idOf(tx) {
  return String(tx?._id || tx?.id || "");
}

function linkedResaleExpenseId(tx) {
  return tx?.resaleOfExpenseId ? String(tx.resaleOfExpenseId) : "";
}

function txTime(tx) {
  const date = new Date(tx?.date || tx?.createdAt || 0).getTime();
  return Number.isFinite(date) ? date : 0;
}

/** FIFO: recover inventory cost first; leftover sale amount is profit. */
function resaleProfitByIncomeId(lots, sales) {
  const remaining = {};
  for (const lot of lots || []) {
    remaining[idOf(lot)] = Number(lot.amount) || 0;
  }

  const ordered = [...(sales || [])]
    .filter((sale) => {
      const lotId = linkedResaleExpenseId(sale);
      return lotId && remaining[lotId] != null;
    })
    .sort((a, b) => txTime(a) - txTime(b) || idOf(a).localeCompare(idOf(b)));

  const profitById = {};
  for (const sale of ordered) {
    const lotId = linkedResaleExpenseId(sale);
    const saleAmt = Number(sale.amount) || 0;
    const cost = Math.min(saleAmt, Math.max(0, remaining[lotId] || 0));
    remaining[lotId] = roundMoney((remaining[lotId] || 0) - cost) ?? 0;
    profitById[idOf(sale)] = roundMoney(saleAmt - cost) ?? 0;
  }
  return profitById;
}

module.exports = {
  RESALE_INCOME_SUBCATEGORY,
  CAPITAL_GAINS_SUBCATEGORY,
  resaleProfitByIncomeId,
};
