import { parseCsv } from "./csvParser.js";

const clean = (value) => (value || "").replace(/\s+/g, " ").trim();

function findHeaderIndex(rows) {
  return rows.findIndex((row) => clean(row[0]) === "Data transakcji");
}

function findOwnAccounts(rows, headerIndex) {
  const ownAccounts = new Set();

  for (const row of rows.slice(0, headerIndex)) {
    for (const cell of row) {
      const digits = cell.replace(/\D/g, "");
      if (digits.length === 26) ownAccounts.add(digits);
    }
  }

  return ownAccounts;
}

function createColumnLookup(headerRow) {
  const headers = headerRow.map(clean);
  const indexOf = (name) => headers.indexOf(name);

  return {
    date: indexOf("Data transakcji"),
    payee: indexOf("Dane kontrahenta"),
    title: indexOf("Tytuł"),
    accountNumber: indexOf("Nr rachunku"),
    transactionAmount: indexOf("Kwota transakcji (waluta rachunku)"),
    blockedAmount: indexOf("Kwota blokady/zwolnienie blokady"),
    account: indexOf("Konto"),
  };
}

function validateColumns(columns) {
  if (Object.values(columns).some((index) => index < 0)) {
    throw new Error("Format kolumn ING się zmienił. Brakuje którejś z oczekiwanych kolumn.");
  }
}

function parseAmount(row, columns) {
  const rawAmount = clean(row[columns.transactionAmount])
    || clean(row[columns.blockedAmount]);

  return Math.round(parseFloat(rawAmount.replace(/\s/g, "").replace(",", ".")) * 100);
}

function createDescription(payee, title) {
  if (/^płatność kartą/i.test(title)) return payee;
  return title && title !== payee ? `${payee} – ${title}` : payee;
}

function isOwnTransfer(title, accountNumber, ownAccounts) {
  return /^przelew własny/i.test(title)
    || (accountNumber.length === 26 && ownAccounts.has(accountNumber));
}

function convertRow(row, columns, ownAccounts) {
  const date = clean(row[columns.date]);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;

  const title = clean(row[columns.title]);
  const accountNumber = (row[columns.accountNumber] || "").replace(/\D/g, "");

  if (isOwnTransfer(title, accountNumber, ownAccounts)) {
    return { skipped: true };
  }

  const amount = parseAmount(row, columns);
  if (!isFinite(amount)) return null;

  const payee = clean(row[columns.payee]);
  return {
    item: {
      date,
      g: amount,
      acc: clean(row[columns.account]),
      desc: createDescription(payee, title),
    },
  };
}

function convertRows(rows, headerIndex, columns, ownAccounts) {
  const items = [];
  let skipped = 0;

  for (const row of rows.slice(headerIndex + 1)) {
    const result = convertRow(row, columns, ownAccounts);
    if (result?.skipped) skipped++;
    if (result?.item) items.push(result.item);
  }

  items.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return { items, skipped };
}

export function convertIngCsv(text) {
  const rows = parseCsv(text);
  const headerIndex = findHeaderIndex(rows);

  if (headerIndex < 0) {
    throw new Error("Nie znaleziono tabeli transakcji. To na pewno plik z ING?");
  }

  const ownAccounts = findOwnAccounts(rows, headerIndex);
  const columns = createColumnLookup(rows[headerIndex]);
  validateColumns(columns);

  return convertRows(rows, headerIndex, columns, ownAccounts);
}
