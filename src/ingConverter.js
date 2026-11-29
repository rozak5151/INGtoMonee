import { parseCsv } from "./csvParser.js";

const clean = (value) => (value || "").replace(/\s+/g, " ").trim();

export function convertIngCsv(text) {
  const rows = parseCsv(text);
  const headerIndex = rows.findIndex((row) => clean(row[0]) === "Data transakcji");

  if (headerIndex < 0) {
    throw new Error("Nie znaleziono tabeli transakcji. To na pewno plik z ING?");
  }

  const ownAccounts = new Set();

  for (const row of rows.slice(0, headerIndex)) {
    for (const cell of row) {
      const digits = cell.replace(/\D/g, "");
      if (digits.length === 26) ownAccounts.add(digits);
    }
  }

  const headers = rows[headerIndex].map(clean);
  const indexOf = (name) => headers.indexOf(name);
  const dateIndex = indexOf("Data transakcji");
  const payeeIndex = indexOf("Dane kontrahenta");
  const titleIndex = indexOf("Tytuł");
  const accountNumberIndex = indexOf("Nr rachunku");
  const transactionAmountIndex = indexOf("Kwota transakcji (waluta rachunku)");
  const blockedAmountIndex = indexOf("Kwota blokady/zwolnienie blokady");
  const accountIndex = indexOf("Konto");

  if ([dateIndex, payeeIndex, titleIndex, accountNumberIndex, transactionAmountIndex, blockedAmountIndex, accountIndex].some((index) => index < 0)) {
    throw new Error("Format kolumn ING się zmienił. Brakuje którejś z oczekiwanych kolumn.");
  }

  const items = [];
  let skipped = 0;

  for (const row of rows.slice(headerIndex + 1)) {
    const date = clean(row[dateIndex]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;

    const title = clean(row[titleIndex]);
    const accountNumber = (row[accountNumberIndex] || "").replace(/\D/g, "");

    if (/^przelew własny/i.test(title) || (accountNumber.length === 26 && ownAccounts.has(accountNumber))) {
      skipped++;
      continue;
    }

    const rawAmount = clean(row[transactionAmountIndex]) || clean(row[blockedAmountIndex]);
    const amount = Math.round(parseFloat(rawAmount.replace(/\s/g, "").replace(",", ".")) * 100);

    if (!isFinite(amount)) continue;

    const payee = clean(row[payeeIndex]);
    const description = /^płatność kartą/i.test(title)
      ? payee
      : (title && title !== payee ? `${payee} – ${title}` : payee);

    items.push({ date, g: amount, acc: clean(row[accountIndex]), desc: description });
  }

  items.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return { items, skipped };
}
