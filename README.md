# Brand Ethics Checker - Chrome Extension

A Chrome extension that checks brands for ethical concerns including lawsuits, greenwashing, and supply chain violations using Perplexity AI's search capabilities.

## Features

- 🔍 **Auto-detect brands** from product pages (Amazon, eBay, Walmart, Target, and more)
- ⚖️ **Lawsuit tracking** - Find legal issues, class actions, and settlements
- 🌿 **Greenwashing detection** - Identify false environmental claims
- 🔗 **Supply chain analysis** - Uncover labor violations and ethical concerns
- 🚦 **Visual badges** - Red/Yellow/Green risk indicators at a glance
- 📚 **Source citations** - Links to original sources for verification

## Installation

### From Source (Developer Mode)

1. Clone or download this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" in the top right corner
4. Click "Load unpacked"
5. Select the `brand-ethics-checker` folder

## Setup

1. Get a Perplexity API key from [Perplexity AI Settings](https://www.perplexity.ai/settings/api)
2. Click the extension icon in Chrome
3. Enter your API key and click "Save Key"
4. You're ready to check brands!

## Usage

1. Navigate to any product page (Amazon, eBay, online stores, etc.)
2. Click the Brand Ethics Checker extension icon
3. Click "Auto-Detect" to extract the brand name, or enter it manually
4. Click "Check Brand Ethics"
5. View the results with color-coded risk badges

### Understanding the Badges

| Badge | Risk Level | Meaning |
|-------|------------|---------|
| 🟢 Green | Low Risk | No significant issues found |
| 🟡 Yellow | Moderate Risk | Some concerns or allegations exist |
| 🔴 Red | High Risk | Significant issues, lawsuits, or violations found |

## How It Works

The extension uses Perplexity AI's online search model to query real-time information about brands across three categories:

1. **Lawsuits** - Legal actions, class actions, regulatory fines, settlements
2. **Greenwashing** - False environmental claims, misleading sustainability marketing
3. **Supply Chain** - Labor violations, human rights issues, environmental violations

The AI analyzes the search results and assigns severity ratings based on the findings.

## Privacy

- Your API key is stored locally in Chrome's storage
- Brand queries are sent directly to Perplexity AI
- No data is collected or stored by the extension
- All searches are performed on-demand

## Supported Sites

The brand auto-detection works on:
- Amazon
- eBay
- Walmart
- Target
- Most e-commerce sites with Schema.org markup
- Sites with standard meta tags

## Project Structure

```
brand-ethics-checker/
├── manifest.json      # Extension manifest (v3)
├── popup.html         # Popup UI
├── popup.js           # Popup logic & brand detection
├── background.js      # Service worker (Perplexity API calls)
├── content.js         # Content script (brand extraction)
├── styles.css         # Popup styling
├── icons/             # Extension icons
└── README.md          # This file
```

## API Usage

This extension uses the Perplexity AI API. Each brand check makes 3 API calls (one per category). Monitor your API usage at [Perplexity AI](https://www.perplexity.ai/).

## License

MIT License - Feel free to modify and distribute.

## Disclaimer

This extension provides AI-generated summaries of publicly available information. Always verify important claims from primary sources. The risk assessments are automated and may not capture all nuances.
