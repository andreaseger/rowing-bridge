import { test, expect } from "bun:test";
import { parse } from "yaml";
import SwaggerParser from "@apidevtools/swagger-parser";
import { Parser as AsyncAPIParser } from "@asyncapi/parser";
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

test("AsyncAPI spec exists and defines required channels and operations (v3)", async () => {
  const asyncapiPath = join(specDir, "asyncapi.yaml");
  const exists = await Bun.file(asyncapiPath).exists();
  expect(exists).toBe(true);

  const doc: any = await readYaml(asyncapiPath);
  expect(typeof doc).toBe("object");
  expect(String(doc.asyncapi)).toMatch(/^3\./);
  const channels = doc.channels ?? {};
  expect(channels["telemetry.stream"]).toBeTruthy();
  expect(channels["control.command"]).toBeTruthy();
  expect(channels["server.event"]).toBeTruthy();

  const operations = doc.operations ?? {};
  expect(operations["sendTelemetry"]).toBeTruthy();
  expect(operations["sendTelemetry"].channel?.$ref).toBe("#/channels/telemetry.stream");
  expect(operations["sendCommand"]).toBeTruthy();
  expect(operations["sendCommand"].channel?.$ref).toBe("#/channels/control.command");
  expect(operations["receiveCommand"]).toBeTruthy();
  expect(operations["receiveCommand"].channel?.$ref).toBe("#/channels/control.command");
  expect(operations["receiveServerEvent"]).toBeTruthy();
  expect(operations["receiveServerEvent"].channel?.$ref).toBe("#/channels/server.event");
});

test("OpenAPI spec conforms to 3.1", async () => {
  const openapiPath = join(specDir, "openapi.yaml");
  const api: any = await SwaggerParser.validate(openapiPath);
  expect(String(api.openapi)).toMatch(/^3\.1\./);
});

test("AsyncAPI spec conforms to 3.0 (no validation errors)", async () => {
  const asyncapiPath = join(specDir, "asyncapi.yaml");
  const text = await Bun.file(asyncapiPath).text();
  const parser = new AsyncAPIParser();
  const diagnostics = await parser.validate(text, { source: asyncapiPath });
  const errors = diagnostics.filter((d: any) => d?.severity === 0);
  if (errors.length) {
    console.error(errors);
  }
  expect(errors.length).toBe(0);
});


