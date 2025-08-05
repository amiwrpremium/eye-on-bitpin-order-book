# 🚀 Eye on Bitpin Order Book

<div align="center">

[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Yarn](https://img.shields.io/badge/Yarn-2C8EBB?style=for-the-badge&logo=yarn&logoColor=white)](https://yarnpkg.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

**Real-time Bitpin cryptocurrency exchange order book monitoring with encrypted configuration**

[Features](#-features) • [Installation](#-installation) • [Usage](#-usage) • [Configuration](#-configuration) • [Development](#-development)

</div>

---

> ⚠️ **DISCLAIMER**: This software is provided "as-is" without any warranty. The author is not affiliated with Bitpin exchange in any way. Use at your own risk. Always ensure you understand the risks involved in cryptocurrency trading and API usage.

---

## 📸 Screenshots

<div align="center">

### Welcome

![Welcome](./.github/assets/welcome.png)

### Previously Configured

![Previously Configured](./.github/assets/previously-configured.png)

### Live Order Book

![Live Order Book](./.github/assets/order-book.png)

</div>

## ✨ Features

- 🔐 **Encrypted Credential Storage** - AES-256-CBC encryption with system keychain integration
- 📊 **Real-time Order Book Display** - Live WebSocket connection to Bitpin exchange
- ⭐ **User Order Highlighting** - Your orders are highlighted in magenta with star indicators
- 🔄 **Thread-safe Order Management** - Concurrent order processing with mutex locks
- 🎨 **Beautiful Terminal Interface** - Color-coded display with professional styling
- 🌐 **Multi-transport Support** - WebSocket, SSE, and HTTP streaming fallbacks
- 📈 **Market Data Streaming** - Real-time price updates, spreads, and market depth
- 🔧 **Interactive Configuration** - Secure setup wizard for API credentials
- 🚀 **Production Ready** - Comprehensive error handling and reconnection logic

## 🚀 Quick Start

```bash
# Clone the repository
git clone https://github.com/amiwrpremium/eye-on-bitpin-order-book.git
cd eye-on-bitpin-order-book

# Install dependencies
yarn install

# Build the project
yarn build

# Run with interactive configuration
yarn start
```

## 📦 Installation

### Prerequisites

- **Node.js** >= 18.0.0
- **Yarn** >= 1.22.0
- **Bitpin API credentials** (API Key, Secret Key, User ID)

### System Requirements

- **Operating System**: Linux, macOS, or Windows
- **Memory**: 512MB RAM minimum
- **Network**: Stable internet connection for WebSocket streaming

### Install Dependencies

```bash
# Using Yarn (recommended)
yarn install

# Or using npm
npm install
```

## 🎯 Usage

### Basic Usage

```bash
# Start the application
yarn start
```

The application will guide you through an interactive configuration setup on first run.

### Advanced Usage

```bash
# Development mode with file watching
yarn dev

# Type checking only
yarn type-check

# Code quality checks
yarn check-all

# Format and fix code issues
yarn fix-all
```

### Environment Variables

You can also configure via environment variables:

```bash
export BITPIN_API_KEY="your-api-key"
export BITPIN_SECRET_KEY="your-secret-key"
export BITPIN_USER_ID="your-user-id"
export SYMBOL="USDT_IRT"
export DEPTH="10"

yarn start
```

## ⚙️ Configuration

### Interactive Setup

On first run, you'll be guided through a secure configuration wizard:

1. **API Credentials** - Enter your Bitpin API key, secret, and user ID
2. **Trading Symbol** - Choose from popular pairs or enter a custom symbol
3. **Display Settings** - Configure order book depth and URLs
4. **Security Options** - Credentials are automatically encrypted and stored

### Configuration Files

- `.config.enc` - Encrypted sensitive data (API keys)
- `.config.json` - Public configuration (URLs, symbol, depth)
- `.master.key` - Encryption key (if system keychain unavailable)

### Supported Trading Pairs

| Symbol      | Description              |
| ----------- | ------------------------ |
| `USDT_IRT`  | Tether to Iranian Rial   |
| `BTC_IRT`   | Bitcoin to Iranian Rial  |
| `ETH_IRT`   | Ethereum to Iranian Rial |
| `BTC_USDT`  | Bitcoin to Tether        |
| `ETH_USDT`  | Ethereum to Tether       |
| And more... | Custom symbols supported |

## 🛠️ Development

### Setup Development Environment

```bash
# Clone and install
git clone https://github.com/amiwrpremium/eye-on-bitpin-order-book.git
cd eye-on-bitpin-order-book
yarn install

# Start development mode
yarn dev
```

### Code Quality

This project uses a comprehensive code quality setup:

```bash
# Lint TypeScript code
yarn lint

# Fix auto-fixable linting issues
yarn lint:fix

# Format code with Prettier
yarn format

# Check formatting
yarn format:check

# Run all quality checks
yarn check-all

# Fix all auto-fixable issues
yarn fix-all
```

### Git Hooks

Pre-commit hooks automatically:

- ✅ Lint and fix TypeScript code
- ✅ Format code with Prettier
- ✅ Run type checking
- ✅ Validate commit messages

## 🔒 Security

### Encryption Details

- **Algorithm**: AES-256-CBC encryption
- **Key Derivation**: scrypt with salt
- **Storage**: System keychain (macOS/Linux) or secure local file
- **Permissions**: Restricted file permissions (600)

### Best Practices

- ✅ API credentials never stored in plain text
- ✅ Master encryption key stored in system keychain
- ✅ Separate storage for public and sensitive configuration
- ✅ Input validation and sanitization
- ✅ Secure WebSocket connections

## 🐛 Troubleshooting

### Common Issues

**WebSocket Connection Failed**

```bash
# Check network connectivity
ping centrifugo.bitpin.ir

# Verify API credentials
curl -X POST https://api.bitpin.org/api/v1/usr/authenticate/ \
  -H "Content-Type: application/json" \
  -d '{"api_key":"your_key","secret_key":"your_secret"}'
```

**Configuration Decryption Error**

```bash
# Reset configuration
yarn start
# Choose "Reset configuration" option
```

**Build Errors**

```bash
# Clean and rebuild
yarn clean
yarn build:clean
```

### Debug Mode

```bash
# Enable debug logging
DEBUG=* yarn start

# TypeScript compilation issues
yarn type-check
```

## 📜 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Bitpin Exchange](https://bitpin.org) - For providing the API and WebSocket services
- [Centrifuge](https://github.com/centrifugal/centrifuge-js) - Excellent WebSocket client library
- [Inquirer.js](https://github.com/SBoudrias/Inquirer.js) - Beautiful interactive command line interfaces
- [Chalk](https://github.com/chalk/chalk) - Terminal string styling

## 📞 Support

- 🐛 **Issues**: [GitHub Issues](https://github.com/amiwrpremium/eye-on-bitpin-order-book/issues)
- 💬 **Discussions**: [GitHub Discussions](https://github.com/amiwrpremium/eye-on-bitpin-order-book/discussions)

---

<div align="center">

**Made with ❤️ for the crypto trading community**

[⭐ Star this repository](https://github.com/amiwrpremium/eye-on-bitpin-order-book) if you find it helpful!

</div>

---

_This README was crafted with care to provide comprehensive documentation for developers and users alike. Star ⭐ the repository if you find it useful!_
