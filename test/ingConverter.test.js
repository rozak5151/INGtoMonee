import test from "node:test";
import assert from "node:assert/strict";
import { convertIngCsv } from "../src/ingConverter.js";

const headers = [
  "Data transakcji",
  "Dane kontrahenta",
  "Tytuł",
  "Nr rachunku",
  "Kwota transakcji (waluta rachunku)",
  "Kwota blokady/zwolnienie blokady",
  "Konto",
];

function row({ date, payee = "", title = "", accountNumber = "", amount = "", blockedAmount = "", account = "" }) {
  return [date, payee, title, accountNumber, amount, blockedAmount, account].join(";");
}

function statement(transactions, preamble = "") {
  return [preamble, headers.join(";"), ...transactions].filter(Boolean).join("\n");
}

test("converts transactions and sorts them by date", () => {
  const csv = statement([
    row({ date: "2025-02-02", payee: "Market", title: "Zakupy", amount: "-12,50", account: "Konto 1" }),
    row({ date: "2025-01-03", payee: "Employer", title: "Wynagrodzenie", amount: "3000,00", account: "Konto 1" }),
  ]);

  assert.deepEqual(convertIngCsv(csv), {
    skipped: 0,
    items: [
      { date: "2025-01-03", g: 300000, acc: "Konto 1", desc: "Employer – Wynagrodzenie" },
      { date: "2025-02-02", g: -1250, acc: "Konto 1", desc: "Market – Zakupy" },
    ],
  });
});

test("skips own transfers by title and by a known account number", () => {
  const ownAccount = "12345678901234567890123456";
  const csv = statement([
    row({ date: "2025-01-01", title: "Przelew własny na oszczędności", amount: "-10,00" }),
    row({ date: "2025-01-02", payee: "Ja", title: "Przelew", accountNumber: ownAccount, amount: "10,00" }),
    row({ date: "2025-01-03", payee: "Shop", title: "Zakupy", amount: "-5,00" }),
  ], `Numer rachunku;${ownAccount}`);

  const result = convertIngCsv(csv);
  assert.equal(result.skipped, 2);
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].desc, "Shop – Zakupy");
});

test("uses payee alone for card payments", () => {
  const csv = statement([
    row({ date: "2025-03-01", payee: "Coffee Shop", title: "Płatność kartą 1234", amount: "-8,20" }),
  ]);

  assert.equal(convertIngCsv(csv).items[0].desc, "Coffee Shop");
});

test("ignores rows with invalid dates or amounts", () => {
  const csv = statement([
    row({ date: "not-a-date", payee: "Shop", amount: "-2,00" }),
    row({ date: "2025-01-01", payee: "Shop", amount: "not an amount" }),
  ]);

  assert.deepEqual(convertIngCsv(csv), { items: [], skipped: 0 });
});

test("reports a missing transaction table", () => {
  assert.throws(
    () => convertIngCsv("Some ING export without a transaction table"),
    /Nie znaleziono tabeli transakcji/,
  );
});

test("reports missing expected columns", () => {
  assert.throws(
    () => convertIngCsv("Data transakcji;Tytuł\n2025-01-01;Zakupy"),
    /Brakuje którejś z oczekiwanych kolumn/,
  );
});
