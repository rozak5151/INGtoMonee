import test from "node:test";
import assert from "node:assert/strict";
import { validateImportFile } from "../src/fileImporter.js";

function file(name, type = "") {
  return { name, type, arrayBuffer: async () => new ArrayBuffer(0) };
}

test("accepts CSV files for ING", () => {
  assert.doesNotThrow(() => validateImportFile("ing", file("wyciąg.csv", "text/csv")));
  assert.doesNotThrow(() => validateImportFile("ing", file("wyciąg.txt", "text/plain")));
});

test("rejects non-CSV files for ING", () => {
  assert.throws(
    () => validateImportFile("ing", file("wyciąg.pdf", "application/pdf")),
    /oczekuje pliku CSV/,
  );
});

test("accepts PDF files for Velo", () => {
  assert.doesNotThrow(() => validateImportFile("velo", file("wyciąg.pdf", "application/pdf")));
  assert.doesNotThrow(() => validateImportFile("velo", file("wyciąg.pdf")));
});

test("rejects non-PDF files for Velo", () => {
  assert.throws(
    () => validateImportFile("velo", file("wyciąg.csv", "text/csv")),
    /oczekuje pliku PDF/,
  );
});

test("rejects missing files", () => {
  assert.throws(() => validateImportFile("velo", null), /Nie wybrano pliku/);
});
