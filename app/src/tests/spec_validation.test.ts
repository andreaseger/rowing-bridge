import { test, expect } from "bun:test";
import { parse } from "yaml";
import { join } from "node:path";

async function readYaml(filePath: string) {
  const text = await Bun.file(filePath).text();
  return parse(text);
}

const appRoot = join(import.meta.dir, "..", "..");
const specDir = join(appRoot, "spec");

test("OpenAPI spec exists and provides /healthz GET", async () => {
  const openapiPath = join(specDir, "openapi.yaml");
  const exists = await Bun.file(openapiPath).exists();
  expect(exists).toBe(true);

  const doc: any = await readYaml(openapiPath);
  expect(typeof doc).toBe("object");
  expect(String(doc.openapi)).toMatch(/^3\.1\./);
  expect(doc.info?.title).toBeTruthy();
  expect(doc.paths?.["/healthz"]?.get).toBeTruthy();
});

test("AsyncAPI spec exists and defines required channels", async () => {
  const asyncapiPath = join(specDir, "asyncapi.yaml");
  const exists = await Bun.file(asyncapiPath).exists();
  expect(exists).toBe(true);

  const doc: any = await readYaml(asyncapiPath);
  expect(typeof doc).toBe("object");
  expect(String(doc.asyncapi)).toMatch(/^2\./);
  const channels = doc.channels ?? {};
  expect(channels["telemetry.stream"]).toBeTruthy();
  expect(channels["control.command"]).toBeTruthy();
  expect(channels["server.event"]).toBeTruthy();
});


