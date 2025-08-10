# YouTube Channels Filter

A Chrome extension that helps you take control of your YouTube experience by filtering content based on channels you trust.

## Main Features

### 1. Channel Whitelisting
- **Whitelist Your Favorite Channels**: Only see videos from channels you explicitly trust
- **Quick Actions**: Add channels to whitelist with a single click using the green tick (✅) icon
- **Bulk Import**: Import your subscribed channels to quickly build your whitelist

### 2. Channel Blacklisting
- **Block Unwanted Channels**: Automatically hide videos from channels you don't want to see
- **Quick Actions**: Add channels to blacklist using the red cross (❌) icon
- **Import/Export**: Easily share your blacklist across devices or backup your settings

### 3. Content Filtering
- **Hide YouTube Shorts**: Option to remove Shorts content from your feed
- **Hide Sponsored Content**: Automatically filter out sponsored videos
- **Hide YouTube Games**: Remove YouTube's mini-games/playables from your feed
- **Random Discovery**: Set a percentage to show random videos from non-whitelisted channels

### 4. Visual Indicators
- **Status Display**: See how many videos are hidden/shown
- **Channel Actions**: Quick icons to manage channel status
- **Clear Interface**: Easy-to-understand UI for managing your settings

## Use Cases

1. **Focus Mode**
   - Hide all content except from educational channels
   - Remove distracting Shorts and mini-games
   - Stay focused on valuable content

2. **Family-Friendly YouTube**
   - Whitelist only appropriate channels for children
   - Block channels with inappropriate content
   - Ensure a safe viewing experience

3. **Content Curation**
   - Build a curated feed of high-quality channels
   - Discover new content through the random percentage feature
   - Maintain a clean, relevant viewing experience

4. **Productivity**
   - Reduce time spent on entertainment channels
   - Prioritize educational or work-related content
   - Control YouTube's recommendation algorithm

## How to Use

1. **Basic Setup**
   - Install the extension
   - Click the extension icon to access settings
   - Start adding channels to your whitelist

2. **Managing Channels**
   - **Whitelist**: Add trusted channels you want to see
   - **Blacklist**: Add channels you want to hide
   - Use the quick action icons (✅/❌) when browsing YouTube

3. **Advanced Settings**
   - Adjust the random video percentage
   - Toggle Shorts/Games visibility
   - Configure sponsored content filtering

4. **Import/Export**
   - Export your whitelist/blacklist for backup
   - Import settings on other devices
   - Share your curated lists with others

## Tips
- Start with a small whitelist and gradually add channels
- Use the random percentage feature to discover new content
- Regularly review and update your channel lists
- Use the bulk import feature to quickly set up your whitelist from subscriptions

## Support
If you find this extension helpful, consider [buying me a coffee](https://www.buymeacoffee.com/allenlsyf) to support continued development and improvements.

## Privacy
This extension:
- Stores all settings locally on your device
- Doesn't collect any personal data
- Doesn't track your browsing history
- Doesn't require any account registration

## Development

### Prerequisites

- Node.js (v14 or higher)
- npm or yarn
- Google Chrome browser

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd yt-channels
```

2. Install dependencies:
```bash
npm install
```

### Development Workflow

#### Available Scripts

```bash
# Development
npm run dev          # Build for development
npm run watch        # Watch mode with auto-rebuild
npm run serve        # Start development server

# Production
npm run build        # Build for production
npm run build:prod   # Build and package for production
npm run package      # Create distribution package

# Quality Assurance
npm run lint         # Run ESLint
npm run lint:fix     # Fix ESLint issues automatically
npm run test         # Run tests
npm run validate     # Validate build output

# Utilities
npm run clean        # Clean build artifacts
npm run copy-files   # Copy source files to dist
```

#### Development Mode

1. Start watch mode:
```bash
npm run watch
```

2. Load the extension in Chrome:
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked" and select the `dist/` folder
   - The extension will auto-reload when you make changes

#### Production Build

1. Create a production build:
```bash
npm run build:prod
```

2. The packaged extension will be in the `packages/` directory

### Project Structure

```
yt-channels/
├── src/                          # Source code
│   ├── background.js             # Background script
│   ├── content.js                # Content script
│   ├── options.js                # Options page entry point
│   ├── options.html              # Options page HTML
│   ├── options.css               # Options page styles
│   └── options/                  # Modular options page components
│       ├── auth.js               # Authentication management
│       ├── channelManager.js     # Channel list management
│       ├── config.js             # Configuration constants
│       ├── settings.js           # Settings management
│       ├── utils.js              # Utility functions
│       └── README.md             # Options module documentation
├── assets/                       # Static assets
│   └── icons/                    # Extension icons
├── scripts/                      # Build and development scripts
│   ├── build.js                  # Main build script
│   ├── validate-build.js         # Build validation
│   └── watch.js                  # Development watch script
├── dist/                         # Built extension (generated)
├── packages/                     # Packaged extensions (generated)
├── manifest.json                 # Extension manifest
├── package.json                  # Node.js dependencies and scripts
├── .eslintrc.js                  # ESLint configuration
├── .gitignore                    # Git ignore rules
└── README.md                     # This file
```

### Architecture

#### Options Page Refactoring

The options page has been refactored into a modular architecture:

- **`config.js`**: Centralized configuration and constants
- **`utils.js`**: Common utility functions for DOM manipulation, storage, etc.
- **`auth.js`**: Password authentication and security
- **`channelManager.js`**: Whitelist and blacklist management
- **`settings.js`**: Advanced settings and preferences
- **`options.js`**: Main entry point that orchestrates all modules

This modular approach provides:
- Better code organization and maintainability
- Separation of concerns
- Easier testing and debugging
- Improved developer experience

### Build System

#### Build Process

1. **Clean**: Remove previous build artifacts
2. **Copy**: Copy source files to distribution directory
3. **Validate**: Check manifest.json and file integrity
4. **Package**: Create zip file for Chrome Web Store submission

#### Build Configuration

The build system is configured in `scripts/build.js` and includes:

- File copying with exclusion patterns
- Manifest validation
- Build statistics and reporting
- Automatic packaging for distribution

#### Watch Mode

Development watch mode (`npm run watch`) provides:

- Automatic rebuilding on file changes
- Debounced builds to prevent excessive rebuilding
- Interactive commands (rebuild, help, quit)
- Real-time feedback on build status

### Code Quality

#### ESLint Configuration

The project uses ESLint with a comprehensive configuration:

- ES2021 syntax support
- Chrome extension globals
- Consistent code style enforcement
- Best practices for security and performance

### Testing

#### Manual Testing

1. Load the extension in Chrome developer mode
2. Test all features in the options page
3. Verify content script functionality on YouTube
4. Check background script behavior

#### Automated Testing

The project is set up for Jest testing:

```bash
npm run test
```

### Deployment

#### Chrome Web Store

1. Build the production package:
```bash
npm run build:prod
```

2. Upload the generated zip file from `packages/` to the Chrome Web Store Developer Dashboard

#### Local Installation

1. Build the extension:
```bash
npm run build
```

2. Load unpacked extension from the `dist/` folder in Chrome

### Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run linting and tests:
   ```bash
   npm run lint
   npm run test
   ```
5. Build and validate:
   ```bash
   npm run build
   npm run validate
   ```
6. Submit a pull request

### Troubleshooting

#### Common Issues

**Build fails with permission errors:**
- Ensure you have write permissions to the project directory
- Try running with `sudo` on Unix systems (not recommended)

**Extension doesn't load in Chrome:**
- Check that `manifest.json` is valid
- Verify all required files are in the `dist/` directory
- Check Chrome's extension error console

**Watch mode not detecting changes:**
- Ensure file paths are correct
- Check that the file system supports file watching
- Try restarting the watch process

**ESLint errors:**
- Run `npm run lint:fix` to auto-fix issues
- Check `.eslintrc.js` for configuration
- Ensure all dependencies are installed
