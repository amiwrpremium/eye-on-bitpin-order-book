import chalk from 'chalk';

import type { OrderBookEntry, UserOrderUpdateMessage } from './client.js';

export class ColoredTerminalOrderBook {
  private readonly maxDepth: number;
  private lastUpdateTime: number = 0;
  private currentData: OrderBookEntry | null = null;
  private userOrders: UserOrderUpdateMessage[] = []; // Add this

  constructor(maxDepth: number = 10, autoRefresh: boolean = true) {
    this.maxDepth = maxDepth;

    if (autoRefresh) {
      setInterval(() => {
        if (this.currentData) {
          this.display();
        }
      }, 1000);
    }
  }

  // Add method to update user orders
  updateUserOrders(orders: UserOrderUpdateMessage[]): void {
    this.userOrders = orders;
    if (this.currentData) {
      this.display(); // Refresh display when user orders change
    }
  }

  private getRelativeTime(timestamp: number): string {
    const now = Date.now();
    const diff = now - timestamp;

    if (diff < 1000) {
      return chalk.green('just now');
    } else if (diff < 5000) {
      const seconds = Math.floor(diff / 1000);
      return chalk.green(`${seconds}s ago`);
    } else if (diff < 30000) {
      const seconds = Math.floor(diff / 1000);
      return chalk.yellow(`${seconds}s ago`);
    } else if (diff < 60000) {
      const seconds = Math.floor(diff / 1000);
      return chalk.red(`${seconds}s ago`);
    } else if (diff < 3600000) {
      const minutes = Math.floor(diff / 60000);
      return chalk.red(`${minutes}m ago`);
    } else {
      const hours = Math.floor(diff / 3600000);
      return chalk.red(`${hours}h ago`);
    }
  }

  // Helper method to check if a price level contains user orders
  private getUserOrderAtPrice(price: string, side: 'buy' | 'sell'): UserOrderUpdateMessage | null {
    const priceNum = parseFloat(price);
    return (
      this.userOrders.find(order => {
        const orderPrice = parseFloat(order.price);
        const orderSide = order.side === 'buy' ? 'buy' : 'sell';
        return Math.abs(orderPrice - priceNum) < 0.00000001 && orderSide === side;
      }) ?? null
    );
  }

  // Helper method to get total user order amount at a price level
  private getUserOrderAmountAtPrice(price: string, side: 'buy' | 'sell'): number {
    const priceNum = parseFloat(price);
    return this.userOrders
      .filter(order => {
        const orderPrice = parseFloat(order.price);
        const orderSide = order.side === 'buy' ? 'buy' : 'sell';
        return Math.abs(orderPrice - priceNum) < 0.00000001 && orderSide === side;
      })
      .reduce((total, order) => total + parseFloat(order.base_amount), 0);
  }

  updateOrderBook(data: OrderBookEntry): void {
    this.lastUpdateTime = Date.now();
    this.currentData = data;
    this.display();
  }

  private display(): void {
    if (!this.currentData) return;

    const data = this.currentData;
    console.clear();

    console.log(chalk.bold.blue(`\n========== ORDER BOOK - ${data.symbol} ==========`));
    console.log(
      chalk.gray(
        `Last Update: ${this.getRelativeTime(this.lastUpdateTime)} (${new Date(this.lastUpdateTime).toLocaleTimeString()})`
      )
    );

    // Show user orders count
    const userOrdersCount = this.userOrders.length;
    if (userOrdersCount > 0) {
      console.log(chalk.cyan(`Your Active Orders: ${userOrdersCount}`));
    }
    console.log('');

    // Current price info
    if (data.price) {
      console.log(chalk.bold.yellow(`Current Price: ${parseFloat(data.price).toFixed(8)}`));
      if (data.change !== undefined) {
        const changeColor = data.change >= 0 ? chalk.green : chalk.red;
        const changeSymbol = data.change >= 0 ? '+' : '';
        console.log(changeColor(`24h Change: ${changeSymbol}${data.change.toFixed(2)}%`));
      }
      console.log('');
    }

    // ASKS (Sell orders) - Red
    console.log(chalk.red.bold('ASKS (SELL):'));
    console.log(
      chalk.gray(
        'Price'.padStart(15) +
          'Amount'.padStart(20) +
          'Total'.padStart(15) +
          'Your Order'.padStart(15)
      )
    );
    console.log(chalk.gray('-'.repeat(65)));

    const asks = data.asks.slice(0, this.maxDepth).reverse();
    let askTotal = 0;
    asks.forEach(([price, amount]) => {
      const priceNum = parseFloat(price);
      const amountNum = parseFloat(amount);
      askTotal += amountNum;

      const userOrder = this.getUserOrderAtPrice(price, 'sell');
      const userAmount = this.getUserOrderAmountAtPrice(price, 'sell');

      let priceDisplay = priceNum.toFixed(8).padStart(15);
      let amountDisplay = amountNum.toFixed(8).padStart(20);
      let totalDisplay = askTotal.toFixed(8).padStart(15);
      let userOrderDisplay: string;

      if (userOrder) {
        // Highlight the entire row for user orders
        priceDisplay = chalk.bold.magenta(priceDisplay);
        amountDisplay = chalk.bold.white(amountDisplay);
        totalDisplay = chalk.bold.gray(totalDisplay);
        userOrderDisplay = chalk.bold.magenta(`${userAmount.toFixed(8)} ⭐`.padStart(15));
      } else {
        priceDisplay = chalk.red(priceDisplay);
        amountDisplay = chalk.white(amountDisplay);
        totalDisplay = chalk.gray(totalDisplay);
        userOrderDisplay = ''.padStart(15);
      }

      console.log(priceDisplay + amountDisplay + totalDisplay + userOrderDisplay);
    });

    // Spread
    if (data.asks.length > 0 && data.bids.length > 0) {
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const bestAsk = parseFloat(data.asks[0]![0]!);
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const bestBid = parseFloat(data.bids[0]![0]!);
      const spread = bestAsk - bestBid;
      const spreadPercent = ((spread / bestBid) * 100).toFixed(4);

      console.log(chalk.yellow(`\n${'='.repeat(65)}`));
      console.log(chalk.yellow.bold(`SPREAD: ${spread.toFixed(8)} (${spreadPercent}%)`));
      console.log(chalk.yellow(`${'='.repeat(65)}\n`));
    }

    // BIDS (Buy orders) - Green
    console.log(chalk.green.bold('BIDS (BUY):'));
    console.log(
      chalk.gray(
        'Price'.padStart(15) +
          'Amount'.padStart(20) +
          'Total'.padStart(15) +
          'Your Order'.padStart(15)
      )
    );
    console.log(chalk.gray('-'.repeat(65)));

    const bids = data.bids.slice(0, this.maxDepth);
    let bidTotal = 0;
    bids.forEach(([price, amount]) => {
      const priceNum = parseFloat(price);
      const amountNum = parseFloat(amount);
      bidTotal += amountNum;

      const userOrder = this.getUserOrderAtPrice(price, 'buy');
      const userAmount = this.getUserOrderAmountAtPrice(price, 'buy');

      let priceDisplay = priceNum.toFixed(8).padStart(15);
      let amountDisplay = amountNum.toFixed(8).padStart(20);
      let totalDisplay = bidTotal.toFixed(8).padStart(15);
      let userOrderDisplay: string;

      if (userOrder) {
        // Highlight the entire row for user orders
        priceDisplay = chalk.bold.magenta(priceDisplay);
        amountDisplay = chalk.bold.white(amountDisplay);
        totalDisplay = chalk.bold.gray(totalDisplay);
        userOrderDisplay = chalk.bold.magenta(`${userAmount.toFixed(8)} ⭐`.padStart(15));
      } else {
        priceDisplay = chalk.green(priceDisplay);
        amountDisplay = chalk.white(amountDisplay);
        totalDisplay = chalk.gray(totalDisplay);
        userOrderDisplay = ''.padStart(15);
      }

      console.log(priceDisplay + amountDisplay + totalDisplay + userOrderDisplay);
    });

    console.log(chalk.blue(`\n${'='.repeat(65)}`));
    console.log(chalk.gray(`Live Update: ${this.getRelativeTime(this.lastUpdateTime)}`));
  }
}
