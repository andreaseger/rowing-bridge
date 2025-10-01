/**
 * CircularQueue - A fixed-size circular buffer for telemetry data
 * Used to buffer telemetry between different frequency components
 */

export interface QueuedTelemetry {
  timestamp: number;
  telemetry: any; // Using any to match the existing telemetry types
  source: "smartrow" | "ftms";
}

/**
 * Circular queue implementation for buffering telemetry data
 */
export class CircularQueue<T> {
  private buffer: T[];
  private head: number = 0;
  private tail: number = 0;
  private size: number = 0;

  constructor(private capacity: number) {
    this.buffer = new Array(capacity);
  }

  /**
   * Add an item to the queue
   */
  enqueue(item: T): void {
    this.buffer[this.head] = item;
    this.head = (this.head + 1) % this.capacity;

    if (this.size === this.capacity) {
      // Overwrite oldest item when buffer is full - move tail
      this.tail = (this.tail + 1) % this.capacity;
    } else {
      this.size++;
    }
  }

  /**
   * Remove and return the oldest item from the queue
   */
  dequeue(): T | null {
    if (this.size === 0) {
      return null;
    }

    const item = this.buffer[this.tail];
    this.buffer[this.tail] = undefined as any; // Clear the slot
    this.tail = (this.tail + 1) % this.capacity;
    this.size--;

    return item ?? null;
  }

  /**
   * Get the current size of the queue
   */
  getSize(): number {
    return this.size;
  }

  /**
   * Get the capacity of the queue
   */
  getCapacity(): number {
    return this.capacity;
  }

  /**
   * Check if the queue is empty
   */
  isEmpty(): boolean {
    return this.size === 0;
  }

  /**
   * Check if the queue is full
   */
  isFull(): boolean {
    return this.size === this.capacity;
  }

  /**
   * Get all items in the queue (for debugging)
   */
  getAll(): T[] {
    const items: T[] = [];
    for (let i = 0; i < this.size; i++) {
      const index = (this.tail + i) % this.capacity;
      const item = this.buffer[index];
      if (item !== undefined) {
        items.push(item);
      }
    }
    return items;
  }

  /**
   * Clear the queue
   */
  clear(): void {
    this.head = 0;
    this.tail = 0;
    this.size = 0;
  }

  /**
   * Get the most recent item without removing it
   */
  peek(): T | null {
    if (this.size === 0) {
      return null;
    }

    const index = this.head === 0 ? this.capacity - 1 : this.head - 1;
    const item = this.buffer[index];
    return item ?? null;
  }
}

/**
 * Specialized circular queue for telemetry data
 */
export class TelemetryCircularQueue extends CircularQueue<QueuedTelemetry> {
  constructor(capacity: number = 100) {
    super(capacity);
  }

  /**
   * Add telemetry data to the queue
   */
  addTelemetry(telemetry: any, source: "smartrow" | "ftms"): void {
    this.enqueue({
      timestamp: Date.now(),
      telemetry,
      source,
    });
  }

  /**
   * Get the most recent telemetry data
   */
  getLatestTelemetry(): QueuedTelemetry | null {
    return this.peek();
  }

  /**
   * Get all telemetry data within a time window (in milliseconds)
   */
  getTelemetryInWindow(windowMs: number): QueuedTelemetry[] {
    const now = Date.now();
    const cutoff = now - windowMs;

    return this.getAll().filter((item) => item.timestamp >= cutoff);
  }
}
