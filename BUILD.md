# Build System Documentation

This document provides comprehensive information about the build system for the yt-channels Chrome extension.

## Overview

The project now includes a complete build system with multiple options for different environments:

1. **Node.js-based build system** (recommended for development)
2. **Shell script build system** (fallback for environments without Node.js)
3. **Manual build process** (for basic setups)

## Build System Components

### 1. Node.js Build System

**Files:**
- `package.json` - Dependencies and npm scripts
- `scripts/build.js` - Main build script
- `scripts/validate-build.js` - Build validation
- `scripts/watch.js` - Development watch mode
- `.eslintrc.js` - Code quality configuration

**Prerequisites:**
- Node.js v14+
- npm or yarn

**Usage:**
```bash
# Install dependencies
npm install

# Development build
npm run build

# Production build with packaging
npm run build:prod

# Watch mode for development
npm run watch

# Code quality
npm run lint
npm run lint:fix

# Validation
npm run validate
```

### 2. Shell Script Build System

**Files:**
- `build.sh` - Standalone shell script

**Prerequisites:**
- Bash shell
- Basic Unix utilities (cp, mkdir, zip)

**Usage:**
```bash
# Make executable (first time only)
chmod +x build.sh

# Basic build
./build.sh

# Build with packaging
./build.sh --package

# Show help
./build.sh --help
```

### 3. Manual Build Process

**For environments without Node.js or advanced shell features:**

1. Create `dist/` directory
2. Copy these files to `dist/`:
   - `manifest.json`
   - `src/background.js`
   - `src/content.js`
   - `src/options.js`
   - `src/options.html`
   - `src/options.css`
   - `src/options/` (entire directory)
   - `assets/` (entire directory)
3. Create zip file from `dist/` contents for distribution

## Build Outputs

### Directory Structure

```
yt-channels/
├── dist/                     # Built extension (ready to load in Chrome)
│   ├── manifest.json
│   ├── background.js
│   ├── content.js
│   ├── options.js
│   ├── options.html
│   ├── options.css
│   ├── options/              # Modular options components
│   └── assets/               # Icons and static files
├── packages/                 # Packaged extensions (zip files)
│   └── yt-channels-v*.zip    # Ready for Chrome Web Store
└── ...
```

### File Descriptions

- **`dist/`** - Development build output, load this in Chrome's developer mode
- **`packages/`** - Production packages, upload these to Chrome Web Store
- **`*.zip`** - Compressed extension packages with version numbers

## Development Workflow

### Quick Start

1. **Choose your build method:**
   - Node.js (recommended): `npm run watch`
   - Shell script: `./build.sh`
   - Manual: Copy files as described above

2. **Load in Chrome:**
   - Open `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select the `dist/` folder

3. **Make changes and rebuild:**
   - Node.js: Automatic with watch mode
   - Shell script: Run `./build.sh` again
   - Manual: Copy changed files

### Production Release

1. **Build and package:**
   ```bash
   # Node.js
   npm run build:prod
   
   # Shell script
   ./build.sh --package
   ```

2. **Upload to Chrome Web Store:**
   - Use the zip file from `packages/` directory
   - Upload through Chrome Web Store Developer Dashboard

## Build Features

### Validation

- **Manifest validation**: Ensures `manifest.json` is valid JSON with required fields
- **File integrity**: Checks that all required files are present
- **Syntax checking**: Basic JavaScript syntax validation (Node.js build only)
- **Build statistics**: Reports file counts, sizes, and largest files

### Code Quality

- **ESLint integration**: Comprehensive linting rules for Chrome extensions
- **Consistent formatting**: Enforced code style across the project
- **Security best practices**: Rules to prevent common security issues
- **Chrome extension specific**: Globals and patterns specific to extension development

### Development Tools

- **Watch mode**: Automatic rebuilding on file changes
- **Interactive commands**: Force rebuild, help, quit commands in watch mode
- **Debounced builds**: Prevents excessive rebuilding during rapid changes
- **Real-time feedback**: Status updates and error reporting

## Configuration

### Build Configuration

Edit `scripts/build.js` to modify:

- Files to copy: `BUILD_CONFIG.COPY_FILES`
- Directories to copy: `BUILD_CONFIG.COPY_DIRS`
- Exclusion patterns: `BUILD_CONFIG.EXCLUDE_PATTERNS`

### ESLint Configuration

Edit `.eslintrc.js` to modify:

- Code style rules
- Environment settings
- File-specific overrides

### Package.json Scripts

Edit `package.json` to add or modify npm scripts:

- Development workflows
- Testing commands
- Deployment scripts

## Troubleshooting

### Common Issues

**"npm: command not found"**
- Node.js is not installed
- Use shell script build: `./build.sh`
- Or install Node.js from nodejs.org

**"Permission denied" when running build.sh**
- Make script executable: `chmod +x build.sh`
- Or run with bash: `bash build.sh`

**"zip: command not found"**
- Install zip utility for your system
- Or manually create zip from `dist/` folder
- Package creation will be skipped but build will complete

**Extension doesn't load in Chrome**
- Check `dist/manifest.json` exists and is valid
- Verify all required files are in `dist/`
- Check Chrome's extension error console
- Try rebuilding: delete `dist/` and rebuild

**Watch mode not detecting changes**
- Ensure file paths are correct
- Check file system supports file watching
- Try restarting watch mode
- Use manual rebuild if needed

### Debug Mode

**Node.js build:**
```bash
# Verbose output
DEBUG=1 npm run build

# Skip validation for faster builds
npm run build -- --skip-validation
```

**Shell script build:**
```bash
# Verbose output
bash -x build.sh

# Skip statistics
./build.sh --skip-stats
```

## Advanced Usage

### Custom Build Scripts

Create custom scripts in `scripts/` directory:

```javascript
// scripts/custom-build.js
const { build } = require('./build.js');

// Custom build with specific options
build({
    package: true,
    skipValidation: false,
    customOption: 'value'
});
```

### CI/CD Integration

```yaml
# Example GitHub Actions workflow
name: Build Extension
on: [push, pull_request]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
        with:
          node-version: '16'
      - run: npm install
      - run: npm run lint
      - run: npm run test
      - run: npm run build:prod
      - uses: actions/upload-artifact@v2
        with:
          name: extension-package
          path: packages/
```

### Environment-Specific Builds

```bash
# Development build
NODE_ENV=development npm run build

# Production build
NODE_ENV=production npm run build:prod

# Staging build
NODE_ENV=staging npm run build
```

## Best Practices

1. **Use watch mode during development** for automatic rebuilding
2. **Run linting before commits** to maintain code quality
3. **Validate builds before release** to catch issues early
4. **Test in Chrome developer mode** before packaging
5. **Keep build artifacts in .gitignore** to avoid repository bloat
6. **Use semantic versioning** in manifest.json
7. **Document any custom build modifications** for team members

## Support

For build system issues:

1. Check this documentation
2. Review error messages carefully
3. Try alternative build methods
4. Check file permissions and paths
5. Verify prerequisites are installed

For extension-specific issues, refer to the main README.md file.