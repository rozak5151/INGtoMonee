export function formatAmount(amount) {
  return (amount / 100).toLocaleString("pl-PL", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + " zł";
}

export function summarize(items) {
  let income = 0;
  let expenses = 0;

  for (const item of items) {
    if (item.g > 0) income += item.g;
    else expenses += item.g;
  }

  return { income, expenses };
}
