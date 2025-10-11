import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "bun:test";
import React from "react";

import App from "./App";

describe("App UI", () => {
  test("renders ANT USB setup button", () => {
    render(<App initialMode="smartrow" />);
    expect(screen.getByRole("button", { name: /setup ant usb/i })).toBeTruthy();
  });
});
