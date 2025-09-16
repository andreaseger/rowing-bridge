import { test, expect } from "bun:test";
import Ajv2020 from "ajv/dist/2020";
import { join } from "node:path";

const appRoot = join(import.meta.dir, "..", "..");
const schemaPath = join(appRoot, "spec", "schemas", "telemetry.json");

test("Unified telemetry JSON Schema exists and validates a minimal sample", async () => {
  const exists = await Bun.file(schemaPath).exists();
  expect(exists).toBe(true);

  const schemaText = await Bun.file(schemaPath).text();
  const schema = JSON.parse(schemaText);
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const validate = ajv.compile(schema);

  const validSample = {
    timestamp_ms: Date.now(),
    strokeRate_spm: 28,
    strokeCount: 123,
    // optional fields included for realism
    pace_s_500m: 120,
    power_w: 200,
  };

  const isValid = validate(validSample);
  if (!isValid) {
    console.error(validate.errors);
  }
  expect(isValid).toBe(true);
});

test("Unified telemetry schema rejects missing required fields", async () => {
  const schemaText = await Bun.file(schemaPath).text();
  const schema = JSON.parse(schemaText);
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const validate = ajv.compile(schema);

  const invalidSample = {
    // missing timestamp_ms and strokeCount
    strokeRate_spm: 20,
  } as any;

  const isValid = validate(invalidSample);
  expect(isValid).toBe(false);
});


