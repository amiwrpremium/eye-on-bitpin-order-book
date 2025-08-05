// index.ts
import axios from 'axios';
import chalk from 'chalk';

import { CentrifugeClient } from './client.js';
import { loadConfigFromEnvOrPrompt, type Config } from './config.js';
import { ColoredTerminalOrderBook } from './order-book.js';
import { ThreadSafeOrdersManager } from './order-manager.js';

async function getToken(config: Config): Promise<string> {
  try {
    const response = await axios.post(
      `${config.baseApiUrl}/usr/authenticate/`,
      {
        api_key: config.bitpin_api_key,
        secret_key: config.bitpin_secret_key,
      },
      {
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 10000, // 10 second timeout
      }
    );

    const token = response.data.access;
    console.log(chalk.green(`🔑 Authentication successful: ${token.slice(0, 20)}...`));
    return token;
  } catch (error) {
    console.error(
      chalk.red('❌ Authentication failed:'),
      error instanceof Error ? error.message : String(error)
    );
    throw new Error('Failed to authenticate with Bitpin API');
  }
}

async function main(): Promise<void> {
  try {
    // Interactive configuration loading
    const config = await loadConfigFromEnvOrPrompt();

    console.log(chalk.blue('\n🚀 Starting EyeOn Bitpin Order Book...\n'));

    const client = new CentrifugeClient(config.baseWsUrl, undefined, {
      getToken: (): Promise<string> => getToken(config),
    });

    const threadSafeOrdersManager = new ThreadSafeOrdersManager();
    const orderBookDisplay = new ColoredTerminalOrderBook(config.depth, true);

    // eslint-disable-next-line no-unused-vars
    client.onConnected(_ctx => {
      console.log(chalk.green('✅ Connected to Centrifuge server'));
    });

    client.onDisconnected(ctx => {
      console.log(chalk.yellow(`⚠️  Disconnected from server: ${ctx.reason}`));
    });

    client.onError(ctx => {
      console.error(chalk.red('❌ Connection error:'), ctx.error);
    });

    console.log(chalk.blue('🔌 Connecting to WebSocket...'));
    client.connect();

    // Subscribe to user orders and update both manager and display
    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    client.subscribeToUserOrders(config.bitpin_user_id, async data => {
      try {
        await threadSafeOrdersManager.processOrderUpdate(data);

        const currentOrders = await threadSafeOrdersManager.getOrdersBySymbol(config.symbol);
        orderBookDisplay.updateUserOrders(currentOrders);
      } catch (error) {
        console.error(chalk.red('❌ Error processing order update:'), error);
      }
    });

    // Subscribe to the order book
    client.subscribeToOrderBook(config.symbol, data => {
      orderBookDisplay.updateOrderBook(data);
    });

    console.log(chalk.green(`📊 Monitoring order book for ${config.symbol}...`));
  } catch (error) {
    console.error(
      chalk.red('❌ Fatal error:'),
      error instanceof Error ? error.message : String(error)
    );
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log(chalk.yellow('\n👋 Shutting down gracefully...'));
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log(chalk.yellow('\n👋 Received termination signal, shutting down...'));
  process.exit(0);
});

main().catch(error => {
  console.error(chalk.red('❌ Unhandled error in main:'), error);
  process.exit(1);
});
