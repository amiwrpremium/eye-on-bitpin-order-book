import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

import boxen from 'boxen';
import chalk from 'chalk';
import inquirer from 'inquirer';
import keytar from 'keytar';
import ora from 'ora';

export interface Config {
  bitpin_api_key: string;
  bitpin_secret_key: string;
  bitpin_user_id: string;
  baseApiUrl: string;
  baseWsUrl: string;
  symbol: string;
  depth: number;
}

const DEFAULT_CONFIG: Partial<Config> = {
  baseApiUrl: 'https://api.bitpin.org/api/v1',
  baseWsUrl: 'https://centrifugo.bitpin.ir',
  symbol: 'USDT_IRT',
  depth: 10,
};

const POPULAR_SYMBOLS = [
  'USDT_IRT',
  'BTC_IRT',
  'ETH_IRT',
  'BTC_USDT',
  'ETH_USDT',
  'ADA_IRT',
  'DOT_IRT',
  'LTC_IRT',
  'XRP_IRT',
];

const SERVICE_NAME = 'eye-on-bitpin-order-book';
const CONFIG_FILE_PATH = path.join(process.cwd(), '.config.enc');
const PUBLIC_CONFIG_PATH = path.join(process.cwd(), '.config.json');

// Encryption utilities
class ConfigEncryption {
  private static algorithm = 'aes-256-cbc';

  static async getOrCreateMasterKey(): Promise<string> {
    try {
      // Try to get existing key from system keychain
      let masterKey = await keytar.getPassword(SERVICE_NAME, 'master-key');

      if (!masterKey) {
        // Generate new master key
        masterKey = crypto.randomBytes(32).toString('hex');
        await keytar.setPassword(SERVICE_NAME, 'master-key', masterKey);
        console.log(
          chalk.green('🔐 New master encryption key generated and stored in system keychain')
        );
      }

      return masterKey;
      // eslint-disable-next-line no-unused-vars,@typescript-eslint/no-unused-vars
    } catch (error) {
      // Fallback: create a local key file if keychain is not available
      console.log(chalk.yellow('⚠️  System keychain not available, using local key file'));
      return this.getOrCreateLocalKey();
    }
  }

  private static getOrCreateLocalKey(): string {
    const keyPath = path.join(process.cwd(), '.master.key');

    try {
      if (fs.existsSync(keyPath)) {
        return fs.readFileSync(keyPath, 'utf8').trim();
      } else {
        const masterKey = crypto.randomBytes(32).toString('hex');
        fs.writeFileSync(keyPath, masterKey, { mode: 0o600 }); // Restrict file permissions
        console.log(chalk.yellow('🔑 Master key created at .master.key (keep this file secure!)'));
        return masterKey;
      }
      // eslint-disable-next-line no-unused-vars,@typescript-eslint/no-unused-vars
    } catch (error) {
      throw new Error('Failed to create or read master key file');
    }
  }

  static encrypt(text: string, masterKey: string): string {
    try {
      // Generate random IV
      const iv = crypto.randomBytes(16);

      // Create key from master key using scrypt
      const key = crypto.scryptSync(masterKey, 'salt', 32);

      // Create cipher with IV
      const cipher = crypto.createCipheriv(this.algorithm, key, iv);

      // Encrypt the text
      let encrypted = cipher.update(text, 'utf8', 'hex');
      encrypted += cipher.final('hex');

      // Return IV:EncryptedData
      return `${iv.toString('hex')}:${encrypted}`;
    } catch (error) {
      throw new Error(
        `Failed to encrypt configuration: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  static decrypt(encryptedData: string, masterKey: string): string {
    try {
      const parts = encryptedData.split(':');
      if (parts.length !== 2) {
        throw new Error('Invalid encrypted data format');
      }

      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const iv = Buffer.from(parts[0]!, 'hex');
      const encrypted = parts[1];

      // Create key from master key using scrypt (same as encryption)
      const key = crypto.scryptSync(masterKey, 'salt', 32);

      // Create decipher with IV
      const decipher = crypto.createDecipheriv(this.algorithm, key, iv);

      // Decrypt the data
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      let decrypted = decipher.update(encrypted!, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error) {
      throw new Error(
        `Failed to decrypt configuration: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
}

// Show welcome banner
const showWelcomeBanner = (): void => {
  const banner = boxen(
    `${chalk.bold.cyan('🚀 EyeOn Bitpin Order Book')}\n\n${chalk.gray(
      'Secure Interactive Configuration Setup'
    )}\n${chalk.yellow('━'.repeat(35))}\n${chalk.green('🔐 All credentials are encrypted')}`,
    {
      padding: 1,
      margin: 1,
      borderStyle: 'double',
      borderColor: 'cyan',
    }
  );
  console.log(banner);
};

// Save encrypted config
const saveSecureConfig = async (config: Config): Promise<void> => {
  const spinner = ora('Saving encrypted configuration...').start();

  try {
    const masterKey = await ConfigEncryption.getOrCreateMasterKey();

    // Separate sensitive and non-sensitive data
    const sensitiveData = {
      bitpin_api_key: config.bitpin_api_key,
      bitpin_secret_key: config.bitpin_secret_key,
      bitpin_user_id: config.bitpin_user_id,
    };

    const publicData = {
      baseApiUrl: config.baseApiUrl,
      baseWsUrl: config.baseWsUrl,
      symbol: config.symbol,
      depth: config.depth,
      created: new Date().toISOString(),
      version: '1.0',
      encrypted: true,
    };

    // Encrypt sensitive data
    const encryptedSensitive = ConfigEncryption.encrypt(JSON.stringify(sensitiveData), masterKey);

    // Save encrypted sensitive data
    fs.writeFileSync(CONFIG_FILE_PATH, encryptedSensitive, { mode: 0o600 });

    // Save public configuration
    fs.writeFileSync(PUBLIC_CONFIG_PATH, JSON.stringify(publicData, null, 2), 'utf8');

    spinner.succeed(chalk.green('Configuration saved securely'));
    console.log(chalk.gray(`🔒 Encrypted secrets: ${chalk.cyan(CONFIG_FILE_PATH)}`));
    console.log(chalk.gray(`📄 Public config: ${chalk.cyan(PUBLIC_CONFIG_PATH)}`));
  } catch (error) {
    spinner.fail(chalk.red('Failed to save secure configuration'));
    console.error(chalk.red(error instanceof Error ? error.message : String(error)));
    throw error;
  }
};

// Load encrypted config
const loadSecureConfig = async (): Promise<Partial<Config>> => {
  const spinner = ora('Loading encrypted configuration...').start();

  try {
    if (!fs.existsSync(CONFIG_FILE_PATH) || !fs.existsSync(PUBLIC_CONFIG_PATH)) {
      spinner.info(chalk.yellow('No encrypted configuration found'));
      return {};
    }

    const masterKey = await ConfigEncryption.getOrCreateMasterKey();

    // Load and decrypt sensitive data
    const encryptedData = fs.readFileSync(CONFIG_FILE_PATH, 'utf8');
    const sensitiveDataStr = ConfigEncryption.decrypt(encryptedData, masterKey);
    const sensitiveData = JSON.parse(sensitiveDataStr);

    // Load public data
    const publicDataStr = fs.readFileSync(PUBLIC_CONFIG_PATH, 'utf8');
    const publicData = JSON.parse(publicDataStr);

    spinner.succeed(chalk.green('Encrypted configuration loaded successfully'));

    return { ...sensitiveData, ...publicData };
  } catch (error) {
    spinner.fail(chalk.red('Failed to load encrypted configuration'));
    console.log(
      chalk.yellow('💡 You may need to reconfigure if the master key was lost or corrupted')
    );
    console.error(chalk.red(error instanceof Error ? error.message : String(error)));
    return {};
  }
};

// Load existing config from environment variables
const loadEnvironmentConfig = (): Partial<Config> => {
  const envConfig: Partial<Config> = {};

  if (process.env['BITPIN_API_KEY']) envConfig.bitpin_api_key = process.env['BITPIN_API_KEY'];
  if (process.env['BITPIN_SECRET_KEY'])
    envConfig.bitpin_secret_key = process.env['BITPIN_SECRET_KEY'];
  if (process.env['BITPIN_USER_ID']) envConfig.bitpin_user_id = process.env['BITPIN_USER_ID'];
  if (process.env['BASE_API_URL']) envConfig.baseApiUrl = process.env['BASE_API_URL'];
  if (process.env['BASE_WS_URL']) envConfig.baseWsUrl = process.env['BASE_WS_URL'];
  if (process.env['SYMBOL']) envConfig.symbol = process.env['SYMBOL'];
  if (process.env['DEPTH']) envConfig.depth = parseInt(process.env['DEPTH']);

  return envConfig;
};

// Show current config status
const showConfigStatus = (config: Partial<Config>): void => {
  console.log(chalk.bold.blue('\n📋 Current Configuration Status:\n'));

  const statusItems = [
    {
      key: 'API Key',
      value: config.bitpin_api_key,
      mask: true,
      required: true,
    },
    {
      key: 'Secret Key',
      value: config.bitpin_secret_key,
      mask: true,
      required: true,
    },
    {
      key: 'User ID',
      value: config.bitpin_user_id,
      required: true,
    },
    {
      key: 'API URL',
      value: config.baseApiUrl ?? DEFAULT_CONFIG.baseApiUrl,
      required: false,
    },
    {
      key: 'WebSocket URL',
      value: config.baseWsUrl ?? DEFAULT_CONFIG.baseWsUrl,
      required: false,
    },
    {
      key: 'Trading Symbol',
      value: config.symbol ?? DEFAULT_CONFIG.symbol,
      required: false,
    },
    {
      key: 'Order Book Depth',
      value: config.depth ?? DEFAULT_CONFIG.depth,
      required: false,
    },
  ];

  statusItems.forEach(item => {
    // eslint-disable-next-line no-nested-ternary
    const status = item.value
      ? chalk.green('✅ SET')
      : item.required
        ? chalk.red('❌ REQUIRED')
        : chalk.yellow('⚠️  DEFAULT');

    let displayValue = '';
    if (item.value) {
      displayValue = item.mask
        ? chalk.gray(`(${String(item.value).substring(0, 8)}...)`)
        : chalk.cyan(String(item.value));
    }

    console.log(`  ${item.key.padEnd(16)} ${status} ${displayValue}`);
  });

  console.log('');
};

// Show security information
const showSecurityInfo = (): void => {
  const securityInfo = boxen(
    `${chalk.bold.green('🔐 Security Features')}\n\n${chalk.gray(
      '✓ API keys encrypted with AES-256-CBC'
    )}\n${chalk.gray('✓ scrypt key derivation function')}\n${chalk.gray(
      '✓ Random IV for each encryption'
    )}\n${chalk.gray('✓ Master key stored in system keychain')}\n${chalk.gray(
      '✓ Config files have restricted permissions'
    )}\n${chalk.gray('✓ Public settings stored separately')}\n\n${chalk.yellow(
      '⚠️  Keep your .master.key file secure if keychain is unavailable'
    )}`,
    {
      padding: 1,
      margin: 1,
      borderStyle: 'round',
      borderColor: 'green',
    }
  );

  console.log(securityInfo);
};

// Reset configuration
const resetConfiguration = async (): Promise<void> => {
  const { confirmReset } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirmReset',
      message: chalk.red('⚠️  This will delete all saved configuration. Are you sure?'),
      default: false,
    },
  ]);

  if (confirmReset) {
    const spinner = ora('Resetting configuration...').start();

    try {
      // Remove config files
      if (fs.existsSync(CONFIG_FILE_PATH)) fs.unlinkSync(CONFIG_FILE_PATH);
      if (fs.existsSync(PUBLIC_CONFIG_PATH)) fs.unlinkSync(PUBLIC_CONFIG_PATH);

      // Remove master key from keychain
      try {
        await keytar.deletePassword(SERVICE_NAME, 'master-key');
        // eslint-disable-next-line no-unused-vars,@typescript-eslint/no-unused-vars
      } catch (error) {
        // Keychain might not be available, remove local key file
        const keyPath = path.join(process.cwd(), '.master.key');
        if (fs.existsSync(keyPath)) fs.unlinkSync(keyPath);
      }

      spinner.succeed(chalk.green('Configuration reset successfully'));
    } catch (error) {
      spinner.fail(chalk.red('Failed to reset configuration'));
      throw error;
    }
  }
};

// Interactive configuration prompts
export const loadConfigFromEnvOrPrompt = async (): Promise<Config> => {
  console.clear();
  showWelcomeBanner();

  // Load existing configurations in priority order:
  // 1. Environment variables (highest priority)
  // 2. Encrypted saved config
  // 3. Default values (lowest priority)
  const envConfig = loadEnvironmentConfig();
  const savedConfig = await loadSecureConfig();
  const currentConfig = { ...DEFAULT_CONFIG, ...savedConfig, ...envConfig };

  showConfigStatus(currentConfig);

  // Check if we need to prompt for anything
  const needsPrompting =
    !currentConfig.bitpin_api_key ||
    !currentConfig.bitpin_secret_key ||
    !currentConfig.bitpin_user_id;

  if (!needsPrompting) {
    const { action } = await inquirer.prompt([
      {
        type: 'list',
        name: 'action',
        message: 'All required configuration found. What would you like to do?',
        choices: [
          { name: '🚀 Continue with current settings', value: 'continue' },
          { name: '⚙️  Modify configuration', value: 'modify' },
          { name: '🔄 Reset configuration', value: 'reset' },
          { name: '🔐 Show security info', value: 'security' },
        ],
        default: 'continue',
      },
    ]);

    switch (action) {
      case 'continue':
        console.log(chalk.green('\n✅ Using existing configuration\n'));
        return currentConfig as Config;
      case 'reset':
        await resetConfiguration();
        return loadConfigFromEnvOrPrompt(); // Restart the process
      case 'security':
        showSecurityInfo();
        await inquirer.prompt([
          { type: 'input', name: 'continue', message: 'Press Enter to continue...' },
        ]);
        return loadConfigFromEnvOrPrompt(); // Restart the process
      case 'modify':
        // Continue with modification prompts
        break;
    }
  }

  // Interactive prompts for missing or user-requested changes
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const questions: any[] = [];

  if (!currentConfig.bitpin_api_key) {
    questions.push({
      type: 'password',
      name: 'bitpin_api_key',
      message: '🔑 Enter your Bitpin API Key:',
      mask: '*',
      validate: (input: string) => {
        if (input.length === 0) return 'API Key is required';
        if (input.length < 10) return 'API Key seems too short';
        return true;
      },
    });
  }

  if (!currentConfig.bitpin_secret_key) {
    questions.push({
      type: 'password',
      name: 'bitpin_secret_key',
      message: '🔐 Enter your Bitpin Secret Key:',
      mask: '*',
      validate: (input: string) => {
        if (input.length === 0) return 'Secret Key is required';
        if (input.length < 10) return 'Secret Key seems too short';
        return true;
      },
    });
  }

  if (!currentConfig.bitpin_user_id) {
    questions.push({
      type: 'input',
      name: 'bitpin_user_id',
      message: '👤 Enter your Bitpin User ID:',
      validate: (input: string) => {
        if (input.length === 0) return 'User ID is required';
        if (!/^\d+$/.test(input)) return 'User ID should be numeric';
        return true;
      },
    });
  }

  // Always ask for optional settings if modifying
  questions.push({
    type: 'input',
    name: 'baseApiUrl',
    message: '🌐 API Base URL:',
    default: currentConfig.baseApiUrl ?? DEFAULT_CONFIG.baseApiUrl,
    validate: (input: string) => {
      try {
        new URL(input);
        return true;
      } catch {
        return 'Please enter a valid URL';
      }
    },
  });

  questions.push({
    type: 'input',
    name: 'baseWsUrl',
    message: '🔌 WebSocket Base URL:',
    default: currentConfig.baseWsUrl ?? DEFAULT_CONFIG.baseWsUrl,
    validate: (input: string) => {
      try {
        new URL(input);
        return true;
      } catch {
        return 'Please enter a valid URL';
      }
    },
  });

  questions.push({
    type: 'list',
    name: 'symbol',
    message: '💱 Choose Trading Symbol:',
    choices: [
      ...POPULAR_SYMBOLS,
      new inquirer.Separator(),
      { name: '➕ Custom Symbol...', value: 'CUSTOM' },
    ],
    default: currentConfig.symbol ?? DEFAULT_CONFIG.symbol,
  });

  questions.push({
    type: 'input',
    name: 'customSymbol',
    message: '💱 Enter custom trading symbol (e.g., BTC_USDT):',
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    when: (answers: any) => answers.symbol === 'CUSTOM',
    validate: (input: string) => {
      if (input.length === 0) return 'Symbol is required';
      if (!/^[A-Z]+_[A-Z]+$/.test(input))
        return 'Symbol should be in format: BASE_QUOTE (e.g., BTC_USDT)';
      return true;
    },
    transformer: (input: string) => input.toUpperCase(),
  });

  questions.push({
    type: 'number',
    name: 'depth',
    message: '📊 Order Book Depth (1-50):',
    default: currentConfig.depth ?? DEFAULT_CONFIG.depth,
    validate: (input: number) => {
      if (isNaN(input)) return 'Please enter a valid number';
      if (input < 1 || input > 50) return 'Depth must be between 1 and 50';
      return true;
    },
  });

  const answers = await inquirer.prompt(questions);

  // Build final config
  const finalConfig: Config = {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    bitpin_api_key: answers['bitpin_api_key'] ?? currentConfig.bitpin_api_key!,
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    bitpin_secret_key: answers['bitpin_secret_key'] ?? currentConfig.bitpin_secret_key!,
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    bitpin_user_id: answers['bitpin_user_id'] ?? currentConfig.bitpin_user_id!,
    baseApiUrl: answers['baseApiUrl'],
    baseWsUrl: answers['baseWsUrl'],
    symbol: answers['symbol'] === 'CUSTOM' ? answers['customSymbol'] : answers['symbol'],
    depth: answers['depth'],
  };

  // Ask to save configuration
  const { shouldSave } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'shouldSave',
      message: '💾 Save this configuration securely for future use?',
      default: true,
    },
  ]);

  if (shouldSave) {
    await saveSecureConfig(finalConfig);
  }

  // Show final configuration summary
  const summary = boxen(
    `${chalk.bold.green('✅ Configuration Complete!')}\n\n${chalk.gray(
      'Trading Symbol: '
    )}${chalk.cyan(finalConfig.symbol)}\n${chalk.gray('Order Book Depth: ')}${chalk.cyan(
      finalConfig.depth.toString()
    )}\n${chalk.gray('API Endpoint: ')}${chalk.cyan(finalConfig.baseApiUrl)}\n${chalk.gray(
      'WebSocket: '
    )}${chalk.cyan(finalConfig.baseWsUrl)}\n\n${chalk.green(
      '🔐 Credentials encrypted and secured'
    )}`,
    {
      padding: 1,
      margin: 1,
      borderStyle: 'round',
      borderColor: 'green',
    }
  );

  console.log(summary);

  // Small delay for better UX

  await new Promise(resolve => setTimeout(resolve, 2000));

  return finalConfig;
};
