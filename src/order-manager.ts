import type { UserOrderUpdateMessage } from './client.js';

export class ThreadSafeOrdersManager {
  private orders: Map<number, UserOrderUpdateMessage> = new Map();
  private processing: Set<number> = new Set();
  private version: number = 0;
  private mutex: Promise<void> = Promise.resolve();

  constructor() {
    this.orders = new Map();
    this.processing = new Set();
    this.version = 0;
    this.mutex = Promise.resolve();
  }

  /**
   * Acquire a lock for thread-safe operations
   */
  private async acquireLock(): Promise<() => void> {
    let releaseFn: () => void;
    const lockPromise = new Promise<void>(resolve => {
      releaseFn = resolve;
    });

    const currentMutex = this.mutex;
    this.mutex = lockPromise;

    await currentMutex;
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    return releaseFn!;
  }

  /**
   * Execute a function with exclusive access (mutex)
   */
  private async withLock<T>(fn: () => T | Promise<T>): Promise<T> {
    const release = await this.acquireLock();
    try {
      return await fn();
    } finally {
      release();
    }
  }

  /**
   * Process an order update with full thread safety
   */
  async processOrderUpdate(orderUpdate: UserOrderUpdateMessage): Promise<boolean> {
    return this.withLock(() => {
      const orderId = orderUpdate.id;

      // Prevent concurrent processing of the same order
      if (this.processing.has(orderId)) {
        console.warn(`Order ${orderId} is already being processed, skipping`);
        return false;
      }

      this.processing.add(orderId);

      try {
        return this.processOrderUpdateInternal(orderUpdate);
      } finally {
        this.processing.delete(orderId);
      }
    });
  }

  /**
   * Internal order processing logic
   */
  private processOrderUpdateInternal(orderUpdate: UserOrderUpdateMessage): boolean {
    const orderId = orderUpdate.id;

    // Validate event time to prevent processing old events
    const existingOrder = this.orders.get(orderId);
    if (existingOrder && existingOrder.event_time > orderUpdate.event_time) {
      console.warn(`Received older event for order ${orderId}, ignoring`);
      return false;
    }

    if (orderUpdate.state === 'active') {
      // Create defensive copy to prevent external mutations
      this.orders.set(orderId, { ...orderUpdate });
      this.version++;
      return true;
    } else if (orderUpdate.state === 'closed') {
      const deleted = this.orders.delete(orderId);
      if (deleted) {
        this.version++;
      }
      return deleted;
    }

    // Ignore other states
    return false;
  }
  /**
   * Get orders filtered by symbol with thread safety
   */
  async getOrdersBySymbol(symbol: string): Promise<UserOrderUpdateMessage[]> {
    return this.withLock(() => {
      return Array.from(this.orders.values())
        .filter(order => order.symbol === symbol)
        .map(order => ({ ...order }));
    });
  }
}
