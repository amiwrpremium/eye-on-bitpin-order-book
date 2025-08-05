import { Centrifuge, Subscription, type TransportEndpoint } from 'centrifuge';
import type {
  ConnectedContext,
  DisconnectedContext,
  ErrorContext,
  Options,
} from 'centrifuge/build/types.js';

export type NumberInString = `${number}`;

export interface OrderBookEntry {
  asks: [NumberInString, NumberInString][];
  bids: [NumberInString, NumberInString][];
  price: NumberInString;
  min: NumberInString;
  max: NumberInString;
  mean: NumberInString;
  value: NumberInString;
  amount: NumberInString;
  change: number;
  symbol: string;
  event_time: string;
  event: string;
}

export interface Candle {
  open: NumberInString;
  close: NumberInString;
  low: NumberInString;
  high: NumberInString;
  volume: NumberInString;
  ts: number;
  resolution: string;
  time: number;
}

export interface Market {
  id: number;
  code: string;
}

export interface CandleUpdateMessage {
  candles: Candle[];
  market: Market;
  event: string;
  event_time: string;
}

export interface Match {
  id: string;
  price: NumberInString;
  base_amount: NumberInString;
  quote_amount: NumberInString;
  side: 'sell' | 'buy';
}

export interface MatchesUpdateMessage {
  matches: Match[];
  symbol: string;
  event_time: string;
  event: string;
}

export interface TickerData {
  timestamp: number;
  price: NumberInString;
  daily_change_price: number;
  low: NumberInString;
  high: NumberInString;
}

export interface TickersUpdateMessage {
  // @ts-ignore
  event_time: string;
  // @ts-ignore
  event: string;

  [symbol: string]: TickerData;
}

export interface UserOrderUpdateMessage {
  id: number;
  side: string;
  type: string;
  state: string;
  symbol: string;
  base_amount: NumberInString;
  commission: NumberInString;
  created_at: string;
  dealed_base_amount: NumberInString;
  dealed_quote_amount: NumberInString;
  identifier: string;
  price: NumberInString;
  quote_amount: NumberInString;
  req_to_cancel: boolean;
  stop_price: NumberInString;
  oco_target_price: NumberInString;
  closed_at: string;
  event: string;
  event_time: string;
}

export interface UserMatchUpdateMessage {
  base_amount: NumberInString;
  commission: NumberInString;
  commission_currency: string;
  created_at: string;
  identifier: string;
  order_id: number;
  price: NumberInString;
  quote_amount: NumberInString;
  side: string;
  symbol: string;
  event: string;
  event_time: string;
}

// eslint-disable-next-line no-unused-vars
export type SubscriptionCallback<T> = (data: T) => void;

export class CentrifugeClient {
  private centrifuge: Centrifuge;
  private subscriptions: Map<string, Subscription> = new Map();

  constructor(baseUrl: string, transports?: TransportEndpoint[], options?: Partial<Options>) {
    const tpst: TransportEndpoint[] = transports ?? [
      {
        transport: 'websocket',
        endpoint: `${baseUrl}/connection/websocket`,
      },
      {
        transport: 'sse',
        endpoint: `${baseUrl}/connection/sse`,
      },
      {
        transport: 'http_stream',
        endpoint: `${baseUrl}/connection/http_stream`,
      },
    ];

    const opts: Partial<Options> = options ?? {};
    opts.emulationEndpoint = `${baseUrl}/emulation`;

    this.centrifuge = new Centrifuge(tpst, opts);
  }

  setToken(token: string): void {
    this.centrifuge.setToken(token);
  }

  connect(): void {
    this.centrifuge.connect();
  }

  disconnect(): void {
    this.centrifuge.disconnect();
  }

  // eslint-disable-next-line no-unused-vars
  onConnected(callback: (_ctx: ConnectedContext) => void): void {
    this.centrifuge.on('connected', callback);
  }

  // eslint-disable-next-line no-unused-vars
  onDisconnected(callback: (ctx: DisconnectedContext) => void): void {
    this.centrifuge.on('disconnected', callback);
  }

  // eslint-disable-next-line no-unused-vars
  onError(callback: (ctx: ErrorContext) => void): void {
    this.centrifuge.on('error', callback);
  }

  isSubscribed(channel: string): boolean {
    return (
      this.subscriptions.has(channel) && this.subscriptions.get(channel)?.state === 'subscribed'
    );
  }

  subscribe<T>(channel: string, callback: SubscriptionCallback<T>, options: object = {}): void {
    if (this.subscriptions.has(channel)) {
      console.warn(`Already subscribed to channel: ${channel}`);
      return;
    }

    const subscription = this.centrifuge
      .newSubscription(channel, options)
      .on('publication', ctx => {
        callback(ctx.data as T);
      });

    subscription.subscribe();
    this.subscriptions.set(channel, subscription);
  }

  unsubscribe(channel: string): void {
    const subscription = this.subscriptions.get(channel);
    if (subscription) {
      subscription.unsubscribe();
      this.subscriptions.delete(channel);
    }
  }

  unsubscribeAll(): void {
    for (const [channel, subscription] of this.subscriptions.entries()) {
      subscription.unsubscribe();
      this.subscriptions.delete(channel);
    }
  }

  subscribeToOrderBook(
    symbol: string,
    callback: SubscriptionCallback<OrderBookEntry>,
    options: object = {}
  ): void {
    const channel = `orderbook:${symbol}`;
    this.subscribe<OrderBookEntry>(channel, callback, options);
  }

  subscribeToMarketCandles(
    marketId: number | string,
    callback: SubscriptionCallback<CandleUpdateMessage>,
    options: object = {}
  ): void {
    const channel = `market:${marketId}`;
    this.subscribe<CandleUpdateMessage>(channel, callback, options);
  }

  subscribeToMarketMatches(
    symbol: string,
    callback: SubscriptionCallback<MatchesUpdateMessage>,
    options: object = {}
  ): void {
    const channel = `matches:${symbol}`;
    this.subscribe<MatchesUpdateMessage>(channel, callback, options);
  }

  subscribeToAllTickers(
    callback: SubscriptionCallback<TickersUpdateMessage>,
    options: object = {}
  ): void {
    const channel = 'tickers:all';
    this.subscribe<TickersUpdateMessage>(channel, callback, options);
  }

  subscribeToUserOrders(
    userId: number | string,
    callback: SubscriptionCallback<UserOrderUpdateMessage>,
    options: object = {}
  ): void {
    const channel = `user:order_info#${userId}`;
    this.subscribe<UserOrderUpdateMessage>(channel, callback, options);
  }

  subscribeToUserMatches(
    userId: number | string,
    callback: SubscriptionCallback<UserMatchUpdateMessage>,
    options: object = {}
  ): void {
    const channel = `user:order_info#${userId}`;

    this.subscribe<UserMatchUpdateMessage | UserOrderUpdateMessage>(
      channel,
      data => {
        if (data.event === 'user_match_update') {
          callback(data as UserMatchUpdateMessage);
        }
      },
      options
    );
  }
}

// // Main function to test the CentrifugeClient
// async function main() {
//     // Initialize the client with a base URL
//     const baseUrl = "https://centrifugo.bitpin.ir";
//     const client = new CentrifugeClient(baseUrl, undefined, {getToken});
//
//     // Set up event handlers
//     client.onConnected((ctx) => {
//         console.log("Connected to Centrifuge server:", ctx);
//     });
//
//     client.onDisconnected((ctx) => {
//         console.log("Disconnected from Centrifuge server:", ctx.reason);
//     });
//
//     client.onError((ctx) => {
//         console.error("Error occurred:", ctx.error);
//     });
//
//     // Connect to the server
//     client.connect();
//
//     // Test orderbook subscription
//     // client.subscribeToOrderBook("USDT_IRT", (data) => {
//     //     console.log("OrderBook update received:", data);
//     // });
//
//     // // Test market candles subscription
//     // client.subscribeToMarketCandles(5, (data) => {
//     //     console.log("Market candles update received:", data);
//     // });
//     //
//     // // Test market matches subscription
//     // client.subscribeToMarketMatches("USDT_IRT", (data) => {
//     //     console.log("Market matches update received:", data);
//     // });
//     //
//     // // Test tickers subscription
//     // client.subscribeToAllTickers((data) => {
//     //     console.log("Tickers update received:", data);
//     // });
//
//     // Test user orders subscription
//     client.subscribeToUserOrders(BITPIN_USER_ID, (data) => {
//         console.log("User order update received:", data);
//     });
//     //
//     // // Test user matches subscription
//     // client.subscribeToUserMatches(BITPIN_USER_ID, (data) => {
//     //     console.log("User match update received:", data);
//     // });
//     //
//     // // Check subscription status
//     // console.log("Is subscribed to orderbook:", client.isSubscribed("orderbook:BTC/USDT"));
//     //
//     // // Test unsubscribe from a specific channel
//     // client.unsubscribe("orderbook:BTC/USDT");
//     // console.log("Unsubscribed from orderbook channel");
//     //
//     // // Test unsubscribe from all channels
//     // client.unsubscribeAll();
//     // console.log("Unsubscribed from all channels");
//     //
//     // // Disconnect from the server
//     // client.disconnect();
//     // console.log("Disconnected from server");
// }
//
// // Run the main function
// main().catch(error => {
//     console.error("Error in main function:", error);
// });
