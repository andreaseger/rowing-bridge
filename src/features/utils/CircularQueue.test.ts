import { test, expect } from "bun:test";

import { CircularQueue, TelemetryCircularQueue } from "./CircularQueue";

test("CircularQueue basic operations", () => {
  const queue = new CircularQueue<number>(3);

  // Test initial state
  expect(queue.getSize()).toBe(0);
  expect(queue.getCapacity()).toBe(3);
  expect(queue.isEmpty()).toBe(true);
  expect(queue.isFull()).toBe(false);

  // Test enqueue
  queue.enqueue(1);
  expect(queue.getSize()).toBe(1);
  expect(queue.isEmpty()).toBe(false);

  queue.enqueue(2);
  expect(queue.getSize()).toBe(2);

  // Test dequeue
  const item = queue.dequeue();
  expect(item).toBe(1);
  expect(queue.getSize()).toBe(1);

  // Test full capacity
  queue.enqueue(3);
  queue.enqueue(4);
  expect(queue.isFull()).toBe(true);

  // Test overflow behavior (overwrites oldest item)
  queue.enqueue(5);
  expect(queue.getSize()).toBe(3);
  expect(queue.dequeue()).toBe(3); // Should be the oldest remaining item
});

test("CircularQueue circular behavior", () => {
  const queue = new CircularQueue<string>(3);

  // Fill queue
  queue.enqueue("first");
  queue.enqueue("second");
  queue.enqueue("third");

  // Add one more to trigger wrap-around
  queue.enqueue("fourth");

  // Should have overwritten "first"
  expect(queue.dequeue()).toBe("second");
  expect(queue.dequeue()).toBe("third");
  expect(queue.dequeue()).toBe("fourth");
  expect(queue.isEmpty()).toBe(true);
});

test("CircularQueue peek functionality", () => {
  const queue = new CircularQueue<number>(3);

  // Test peek on empty queue
  expect(queue.peek()).toBeNull();

  // Test peek after adding items
  queue.enqueue(1);
  expect(queue.peek()).toBe(1);

  queue.enqueue(2);
  expect(queue.peek()).toBe(2); // Should be the most recent

  // Peek shouldn't remove items
  expect(queue.getSize()).toBe(2);
});

test("CircularQueue clear functionality", () => {
  const queue = new CircularQueue<string>(3);

  queue.enqueue("test1");
  queue.enqueue("test2");
  queue.enqueue("test3");

  expect(queue.getSize()).toBe(3);
  expect(queue.isFull()).toBe(true);

  queue.clear();

  expect(queue.getSize()).toBe(0);
  expect(queue.isEmpty()).toBe(true);
  expect(queue.isFull()).toBe(false);
});

test("CircularQueue getAll functionality", () => {
  const queue = new CircularQueue<number>(3);

  // Test getAll on empty queue
  expect(queue.getAll()).toEqual([]);

  // Test getAll with items
  queue.enqueue(1);
  queue.enqueue(2);
  queue.enqueue(3);

  const allItems = queue.getAll();
  expect(allItems).toEqual([1, 2, 3]);

  // getAll shouldn't modify the queue
  expect(queue.getSize()).toBe(3);
});

test("CircularQueue with different data types", () => {
  // Test with objects
  interface TestObject {
    id: number;
    name: string;
  }

  const objectQueue = new CircularQueue<TestObject>(2);

  const obj1: TestObject = { id: 1, name: "first" };
  const obj2: TestObject = { id: 2, name: "second" };
  const obj3: TestObject = { id: 3, name: "third" };

  objectQueue.enqueue(obj1);
  objectQueue.enqueue(obj2);

  expect(objectQueue.dequeue()).toEqual(obj1);

  objectQueue.enqueue(obj3);
  expect(objectQueue.dequeue()).toEqual(obj2);
  expect(objectQueue.dequeue()).toEqual(obj3);
});

test("TelemetryCircularQueue basic functionality", () => {
  const telemetryQueue = new TelemetryCircularQueue(5);

  // Test initial state
  expect(telemetryQueue.getSize()).toBe(0);
  expect(telemetryQueue.isEmpty()).toBe(true);

  // Test adding telemetry
  const telemetry1 = { power: 100, cadence: 85 };
  telemetryQueue.addTelemetry(telemetry1, "smartrow");

  expect(telemetryQueue.getSize()).toBe(1);
  expect(telemetryQueue.getLatestTelemetry()).toEqual({
    timestamp: expect.any(Number),
    telemetry: telemetry1,
    source: "smartrow",
  });
});

test("TelemetryCircularQueue time window filtering", () => {
  const telemetryQueue = new TelemetryCircularQueue(10);

  // Add telemetry with known timestamps
  const now = Date.now();

  // Mock Date.now() for consistent testing
  const originalNow = Date.now;
  let mockTime = now;
  Date.now = () => mockTime;

  try {
    const telemetry1 = { power: 100 };
    telemetryQueue.addTelemetry(telemetry1, "smartrow");
    mockTime += 1000; // 1 second later

    const telemetry2 = { power: 150 };
    telemetryQueue.addTelemetry(telemetry2, "ftms");
    mockTime += 1000; // 1 second later

    const telemetry3 = { power: 200 };
    telemetryQueue.addTelemetry(telemetry3, "smartrow");
    mockTime += 1000; // 1 second later, now we're at now + 3000ms

    // Test getting telemetry within time window (2000ms window from current mockTime)
    const recentTelemetry = telemetryQueue.getTelemetryInWindow(2000);

    expect(recentTelemetry).toHaveLength(2);
    expect(recentTelemetry[0]?.telemetry.power).toBe(150); // telemetry2 (2000ms)
    expect(recentTelemetry[1]?.telemetry.power).toBe(200); // telemetry3 (3000ms)
  } finally {
    // Restore original Date.now
    Date.now = originalNow;
  }
});

test("TelemetryCircularQueue multiple sources", () => {
  const telemetryQueue = new TelemetryCircularQueue(10);

  const smartrowTelemetry = { power: 100, cadence: 85 };
  const ftmsTelemetry = { power: 120, heartRate: 140 };

  telemetryQueue.addTelemetry(smartrowTelemetry, "smartrow");
  telemetryQueue.addTelemetry(ftmsTelemetry, "ftms");

  const latest = telemetryQueue.getLatestTelemetry();
  expect(latest?.source).toBe("ftms");
  expect(latest?.telemetry).toEqual(ftmsTelemetry);

  const all = telemetryQueue.getAll();
  expect(all).toHaveLength(2);
  expect(all[0]?.source).toBe("smartrow");
  expect(all[1]?.source).toBe("ftms");
});
