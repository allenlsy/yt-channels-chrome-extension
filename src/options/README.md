# Options Page Architecture

This directory contains the refactored options page code, organized into modular JavaScript files for better maintainability and code organization.

## File Structure

### Core Files
- `config.js` - Configuration constants and selectors
- `utils.js` - Common utility functions and helpers
- `auth.js` - Authentication and password management
- `channelManager.js` - Whitelist and blacklist management
- `settings.js` - Advanced settings management

### Main Entry Point
- `../options.js` - Main application entry point that initializes all modules
- `../options.html` - HTML structure for the options page
- `../options.css` - Comprehensive styling for the options page

## Module Overview

### config.js
Centralizes all configuration constants including:
- Storage keys for Chrome extension storage
- DOM selectors for UI elements
- CSS class names
- Default values
- Export/import settings

### utils.js
Provides utility functions for:
- DOM manipulation
- Status message display
- Chrome storage operations
- Chrome messaging
- File handling (JSON export/import)
- Array operations
- Input validation
- Date utilities

### auth.js
Manages authentication features:
- Password setup and validation
- Authentication state management
- Settings access control
- UI state transitions

### channelManager.js
Handles channel list management:
- Base `ChannelListManager` class with common functionality
- `WhitelistManager` for whitelist operations
- `BlacklistManager` for blacklist operations
- Channel adding, removing, and display
- Export/import functionality
- Real-time UI updates

### settings.js
Manages advanced settings:
- Toggle settings (hide shorts, sponsored videos, playables)
- Range settings (random percentage)
- Settings persistence
- UI synchronization
- Export/import capabilities

## Key Improvements

1. **Modular Architecture**: Code is split into logical modules with clear responsibilities
2. **Reusable Components**: Common functionality is abstracted into utility functions
3. **Consistent Error Handling**: Standardized error handling across all modules
4. **Type Safety**: JSDoc comments provide type information
5. **Maintainability**: Clear separation of concerns makes the code easier to maintain
6. **Extensibility**: New features can be easily added by extending existing classes

## Usage

The options page is initialized automatically when the DOM is ready. All modules are imported as ES6 modules and work together to provide a cohesive user experience.

```javascript
// Main initialization in options.js
const app = new OptionsApp();
app.init();
```

Each manager can be accessed through the main app instance for debugging or external integration:

```javascript
// Access managers for debugging
window.optionsApp.getManagers().auth
window.optionsApp.getManagers().whitelist
window.optionsApp.getManagers().blacklist
window.optionsApp.getManagers().settings
```