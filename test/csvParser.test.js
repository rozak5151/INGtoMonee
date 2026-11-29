import test from "node:test";
import assert from "node:assert/strict";
import { parseCsv } from "../src/csvParser.js";

test("parses semicolon-delimited rows", () => {
  assert.deepEqual(parseCsv("one;two\nthree;four"), [
    ["one", "two"],
    ["three", "four"],
  ]);
});

test("preserves delimiters and line breaks inside quoted fields", () => {
  assert.deepEqual(parseCsv('"first; value";"second\nline"'), [
    ["first; value", "second\nline"],
  ]);
});

test("unescapes doubled quotes inside quoted fields", () => {
  assert.deepEqual(parseCsv('"say ""hello""";ok'), [["say \"hello\"", "ok"]]);
});

test("handles CRLF row endings", () => {
  assert.deepEqual(parseCsv("a;b\r\nc;d\r\n"), [
    ["a", "b"],
    ["c", "d"],
  ]);
});
