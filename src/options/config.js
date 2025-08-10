/**
 * Configuration constants for the options page
 * @fileoverview Central configuration file for options page constants and settings
 */

// Storage keys
export const STORAGE_KEYS = {
    WHITELIST: 'yt-channels-whitelist',
    BLACKLIST: 'yt-channels-blacklist',
    PASSWORD_HASH: 'yt-channels-password-hash'
};

// UI selectors
export const SELECTORS = {
    // Password section
    PASSWORD_SECTION: '#password-section',
    PASSWORD_SETUP: '#password-setup',
    PASSWORD_PROMPT: '#password-prompt',
    NEW_PASSWORD: '#new-password',
    CONFIRM_PASSWORD: '#confirm-password',
    SET_PASSWORD_BTN: '#set-password-btn',
    CURRENT_PASSWORD: '#current-password',
    UNLOCK_BTN: '#unlock-btn',
    AUTH_MESSAGE: '#auth-message',
    
    // Settings container
    SETTINGS_CONTAINER: '#settings-container',
    WHITELIST_SECTION: '#whitelist-section',
    BLACKLIST_SECTION: '#blacklist-section',
    ADVANCED_SETTINGS: '#advanced-settings',
    
    // Whitelist elements
    CHANNEL_INPUT: '#channel-input',
    ADD_CHANNEL_BTN: '#add-channel-btn',
    WHITELIST_CONTAINER: '#whitelist-container',
    REMOVE_ALL_CHANNELS_BTN: '#remove-all-channels-btn',
    EXPORT_WHITELIST_BTN: '#export-whitelist-btn',
    IMPORT_WHITELIST_BTN: '#import-whitelist-btn',
    IMPORT_WHITELIST_INPUT: '#import-whitelist-input',
    
    // Blacklist elements
    BLACKLIST_CHANNEL_INPUT: '#blacklist-channel-input',
    ADD_BLACKLIST_CHANNEL_BTN: '#add-blacklist-channel-btn',
    BLACKLIST_CONTAINER: '#blacklist-container',
    REMOVE_ALL_BLACKLIST_CHANNELS_BTN: '#remove-all-blacklist-channels-btn',
    EXPORT_BLACKLIST_BTN: '#export-blacklist-btn',
    IMPORT_BLACKLIST_BTN: '#import-blacklist-btn',
    IMPORT_BLACKLIST_INPUT: '#import-blacklist-input',
    
    // Advanced settings
    HIDE_SHORTS_CB: '#hide-shorts',
    HIDE_SPONSORED_CB: '#hide-sponsored',
    HIDE_PLAYABLES_CB: '#hide-playables',
    NON_WHITELIST_PERCENTAGE: '#non-whitelist-percentage',
    PERCENTAGE_DISPLAY: '#percentage-display',
    
    // Status message
    STATUS_MESSAGE: '#status-message'
};

// CSS classes
export const CSS_CLASSES = {
    CHANNEL_ITEM: 'channel-item',
    CHANNEL_NAME: 'channel-name',
    REMOVE_BTN: 'remove-btn',
    STATUS_MESSAGE: 'status-message',
    SUCCESS: 'success',
    ERROR: 'error'
};

// Message types
export const MESSAGE_TYPES = {
    SUCCESS: 'success',
    ERROR: 'error'
};

// Default values
export const DEFAULTS = {
    RANDOM_PERCENTAGE: 0,
    STATUS_MESSAGE_TIMEOUT: 3000
};

// File export settings
export const EXPORT_SETTINGS = {
    WHITELIST_PREFIX: 'yt-channels-whitelist',
    BLACKLIST_PREFIX: 'youtube-channels-blacklist',
    FILE_TYPE: 'application/json'
};