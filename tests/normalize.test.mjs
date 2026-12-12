import assert from "node:assert/strict";
import test from "node:test";
import { normalizePair } from "../src/lib/normalize.ts";

test("adjacent unsafe numeric IDs remain distinct", () => {
  const left = '{"id":9007199254740992}';
  const right = '{"id":9007199254740993}';
  const [a, b] = normalizePair(left, right, "json");
  assert.equal(a.text, left);
  assert.equal(b.text, right);
  assert.notEqual(a.text, b.text);
  assert.ok(a.precisionWarning);
  assert.ok(b.precisionWarning);
});

test("unsafe number in one nested input leaves both inputs raw", () => {
  const left = '{"z":1,"a":[{"id":-9007199254740993}]}';
  const right = '{"z":1,"a":[{"id":-9007199254740991}]}';
  const [a, b] = normalizePair(left, right, "json");
  assert.equal(a.text, left);
  assert.equal(b.text, right);
  assert.ok(a.precisionWarning);
  assert.equal(b.precisionWarning, undefined);
});

test("quoted IDs stay distinct without disabling normalization", () => {
  const left = '{"z":1,"id":"9007199254740992"}';
  const right = '{"id":"9007199254740993","z":1}';
  const [a, b] = normalizePair(left, right, "json");
  assert.equal(a.text, '{\n  "id": "9007199254740992",\n  "z": 1\n}\n');
  assert.equal(b.text, '{\n  "id": "9007199254740993",\n  "z": 1\n}\n');
  assert.equal(a.precisionWarning, undefined);
});

test("safe values normalize and key-order-only changes disappear", () => {
  const [a, b] = normalizePair('{"z":9007199254740991,"a":0.25}', '{"a":0.25,"z":9007199254740991}', "json");
  assert.equal(a.text, '{\n  "a": 0.25,\n  "z": 9007199254740991\n}\n');
  assert.equal(a.text, b.text);
  assert.equal(a.precisionWarning, undefined);
});

test("overflowed number is not silently normalized to null", () => {
  const [a, b] = normalizePair('{"n":1e400}', '{"n":null}', "json");
  assert.notEqual(a.text, b.text);
  assert.ok(a.precisionWarning);
});

test("the shared YAML path also keeps unsafe numeric input raw", () => {
  const [a, b] = normalizePair("id: 9007199254740993\n", "id: 12\n", "yaml");
  assert.equal(a.text, "id: 9007199254740993\n");
  assert.equal(b.text, "id: 12\n");
  assert.ok(a.precisionWarning);
});
