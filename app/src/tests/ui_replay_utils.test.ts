import { describe, test, expect } from "bun:test";

import { getDropzoneMessage } from "../frontend/replay/ui_utils";

describe("getDropzoneMessage", () => {
  test("default prompt when nothing loaded", () => {
    expect(getDropzoneMessage({ isLoading: false, loaded: false })).toContain("Drag & drop");
  });
  test("shows loading state", () => {
    expect(getDropzoneMessage({ isLoading: true, loaded: false })).toBe("Loading recording…");
  });
  test("shows loaded without filename", () => {
    expect(getDropzoneMessage({ isLoading: false, loaded: true })).toBe("Recording loaded");
  });
  test("shows loaded with filename", () => {
    expect(getDropzoneMessage({ isLoading: false, loaded: true, fileName: "foo.json" })).toContain(
      "foo.json",
    );
  });
});
