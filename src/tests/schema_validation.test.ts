import Ajv2020 from "ajv/dist/2020";
import { test, expect, describe } from "bun:test";
import { join } from "node:path";

const appRoot = join(import.meta.dir, "..", "..");
const specDir = join(appRoot, "spec");
const schemaPath = join(appRoot, "spec", "schemas", "telemetry.json");

export function recordings(name: string): string {
  return join(appRoot, "src", "tests", "recordings", name);
}

describe("Unified telemetry JSON Schema", () => {
  test("Unified telemetry JSON Schema exists and validates a minimal sample", async () => {
    const exists = await Bun.file(schemaPath).exists();
    expect(exists).toBe(true);

    const schemaText = await Bun.file(schemaPath).text();
    const schema = JSON.parse(schemaText);
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    const validate = ajv.compile(schema);

    const validSample = {
      timestampMs: Date.now(),
      strokeRateSpm: 28,
      strokeCount: 123,
      // optional fields included for realism
      paceSecondsPer500m: 120,
      powerWatts: 200,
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
      // missing timestampMs and strokeCount
      strokeRateSpm: 20,
    } as any;

    const isValid = validate(invalidSample);
    expect(isValid).toBe(false);
  });
});

describe("Recording JSON Schema", () => {
  test("Recording schema exists and validates recording format", async () => {
    const schemaPath = join(specDir, "schemas", "recording.json");
    const exists = await Bun.file(schemaPath).exists();
    expect(exists).toBe(true);

    const schema = await Bun.file(schemaPath).json();
    expect(schema.type).toBe("object");
    expect(schema.properties.version.const).toBe(1);
    expect(schema.properties.items.type).toBe("array");
    expect(schema.properties.items.items.required).toEqual(["t", "d"]);
  });

  test("Recording schema validates existing recording files", async () => {
    const schemaPath = join(specDir, "schemas", "recording.json");
    const schemaText = await Bun.file(schemaPath).text();
    const schema = JSON.parse(schemaText);
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    const validate = ajv.compile(schema);

    // Test with a real recording file
    const recordingPath = recordings("smartrow-raw-2025-09-28T16-44-10-946Z.json");
    const recording = await Bun.file(recordingPath).json();

    // Validate the recording against the schema
    const isValid = validate(recording);
    expect(isValid).toBe(true);

    if (!isValid) {
      console.log("Schema validation errors:", validate.errors);
    }

    // Additional basic structure validation
    expect(recording.version).toBe(1);
    expect(typeof recording.started_ms).toBe("number");
    expect(typeof recording.stopped_ms).toBe("number");
    expect(typeof recording.source).toBe("string");
    expect(Array.isArray(recording.items)).toBe(true);

    if (recording.items.length > 0) {
      const firstItem = recording.items[0];
      expect(typeof firstItem.t).toBe("number");
      expect(typeof firstItem.d).toBe("string");
    }
  });
});
