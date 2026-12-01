import test from "node:test";
import assert from "node:assert/strict";
import { convertVeloPdf } from "../src/veloConverter.js";

test("Velo PDF converter has a separate placeholder implementation", () => {
  assert.throws(
    () => convertVeloPdf(new ArrayBuffer(0)),
    /nie została jeszcze zaimplementowana/,
  );
});
