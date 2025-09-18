import { test, expect } from "bun:test";

import { SmartRowRecorder } from "../frontend/smartrow/recorder";

function fakeNowSequence(times: number[], fn: () => void) {
  const realNow = Date.now;
  let i = -1;
  // @ts-expect-error override Date.now for testing
  Date.now = () => {
    i = Math.min(i + 1, times.length - 1);
    return times[i];
  };
  try {
    fn();
  } finally {
    Date.now = realNow;
  }
}

test("recorder captures RX lines with timestamps while running", () => {
  const r = new SmartRowRecorder();
  fakeNowSequence([1000, 1100, 1200, 1300], () => {
    r.start(); // now=1000
    r.record("RX: abc"); // now=1100
    void Date.now(); // simulate time passing to 1200
    r.record("RX: def"); // now=1300
    r.stop();
  });
  const data = r.toJSON();
  expect(data.active).toBe(false);
  expect(data.items.length).toBe(2);
  expect(data.items[0]?.t).toBe(100);
  expect(data.items[0]?.d).toBe("abc");
  expect(data.items[1]?.t).toBe(300);
  expect(data.items[1]?.d).toBe("def");
});

test("recorder ignores data when not active", () => {
  const r = new SmartRowRecorder();
  r.record("RX: hello");
  expect(r.toJSON().items.length).toBe(0);
});

test("recorder exports blob-like object with filename", () => {
  const r = new SmartRowRecorder();
  fakeNowSequence([2000, 2100, 2200], () => {
    r.start();
    r.record("RX: 123");
    r.stop();
  });
  const { filename, mime, content } = r.export();
  expect(filename.includes("smartrow-raw-"));
  expect(mime).toBe("application/json");
  const parsed = JSON.parse(new TextDecoder().decode(content));
  expect(parsed.items[0].d).toBe("123");
});
