/**
 * Utility functions for the options page
 * @fileoverview Common utility functions used across the options page
 */

import { SELECTORS, CSS_CLASSES, MESSAGE_TYPES, DEFAULTS } from './config.js';

/**
 * DOM utility functions
 */
export const DOM = {
    /**
     * Get element by selector
     * @param {string} selector - CSS selector
     * @returns {Element|null} DOM element
     */
    get(selector) {
        return document.querySelector(selector);
    },

    /**
     * Get all elements by selector
     * @param {string} selector - CSS selector
     * @returns {NodeList} DOM elements
     */
    getAll(selector) {
        return document.querySelectorAll(selector);
    },

    /**
     * Create element with optional attributes and content
     * @param {string} tag - HTML tag name
     * @param {Object} attributes - Element attributes
     * @param {string} content - Inner HTML content
     * @returns {Element} Created element
     */
    create(tag, attributes = {}, content = '') {
        const element = document.createElement(tag);
        Object.entries(attributes).forEach(([key, value]) => {
            if (key === 'className') {
                element.className = value;
            } else if (key === 'dataset') {
                Object.entries(value).forEach(([dataKey, dataValue]) => {
                    element.dataset[dataKey] = dataValue;
                });
            } else {
                element.setAttribute(key, value);
            }
        });
        if (content) {
            element.innerHTML = content;
        }
        return element;
    },

    /**
     * Show element
     * @param {Element} element - DOM element
     */
    show(element) {
        if (element) element.style.display = 'block';
    },

    /**
     * Hide element
     * @param {Element} element - DOM element
     */
    hide(element) {
        if (element) element.style.display = 'none';
    },

    /**
     * Clear element content
     * @param {Element} element - DOM element
     */
    clear(element) {
        if (element) element.innerHTML = '';
    }
};

/**
 * Status message utility
 */
export const StatusMessage = {
    /**
     * Show status message
     * @param {string} message - Message text
     * @param {string} type - Message type (success/error)
     * @param {number} timeout - Auto-hide timeout in ms
     */
    show(message, type = MESSAGE_TYPES.SUCCESS, timeout = DEFAULTS.STATUS_MESSAGE_TIMEOUT) {
        const statusElement = DOM.get(SELECTORS.STATUS_MESSAGE);
        if (!statusElement) return;

        statusElement.textContent = message;
        statusElement.className = `${CSS_CLASSES.STATUS_MESSAGE} ${type}`;
        
        if (timeout > 0) {
            setTimeout(() => {
                statusElement.textContent = '';
                statusElement.className = CSS_CLASSES.STATUS_MESSAGE;
            }, timeout);
        }
    },

    /**
     * Show success message
     * @param {string} message - Message text
     */
    success(message) {
        this.show(message, MESSAGE_TYPES.SUCCESS);
    },

    /**
     * Show error message
     * @param {string} message - Message text
     */
    error(message) {
        this.show(message, MESSAGE_TYPES.ERROR);
    },

    /**
     * Clear status message
     */
    clear() {
        const statusElement = DOM.get(SELECTORS.STATUS_MESSAGE);
        if (statusElement) {
            statusElement.textContent = '';
            statusElement.className = CSS_CLASSES.STATUS_MESSAGE;
        }
    }
};

/**
 * Chrome storage utilities
 */
export const Storage = {
    /**
     * Get data from chrome storage
     * @param {string|string[]} keys - Storage keys
     * @returns {Promise<Object>} Storage data
     */
    get(keys) {
        return new Promise((resolve) => {
            chrome.storage.local.get(keys, resolve);
        });
    },

    /**
     * Set data in chrome storage
     * @param {Object} data - Data to store
     * @returns {Promise<void>}
     */
    set(data) {
        return new Promise((resolve) => {
            chrome.storage.local.set(data, resolve);
        });
    }
};

/**
 * Chrome runtime messaging utilities
 */
export const Messaging = {
    /**
     * Send message to background script
     * @param {Object} message - Message object
     * @returns {Promise<Object>} Response from background script
     */
    send(message) {
        return new Promise((resolve) => {
            chrome.runtime.sendMessage(message, resolve);
        });
    }
};

/**
 * File utilities
 */
export const FileUtils = {
    /**
     * Download data as JSON file
     * @param {Object} data - Data to export
     * @param {string} filename - File name
     */
    downloadJSON(data, filename) {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = DOM.create('a', { href: url, download: filename });
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    },

    /**
     * Read JSON file
     * @param {File} file - File object
     * @returns {Promise<Object>} Parsed JSON data
     */
    readJSON(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const data = JSON.parse(e.target.result);
                    resolve(data);
                } catch (error) {
                    reject(new Error('Invalid JSON format'));
                }
            };
            reader.onerror = () => reject(new Error('Error reading file'));
            reader.readAsText(file);
        });
    }
};

/**
 * Array utilities
 */
export const ArrayUtils = {
    /**
     * Remove duplicates from array
     * @param {Array} array - Input array
     * @returns {Array} Array without duplicates
     */
    unique(array) {
        return [...new Set(array)];
    },

    /**
     * Sort array alphabetically (case-insensitive)
     * @param {Array} array - Input array
     * @returns {Array} Sorted array
     */
    sortAlphabetically(array) {
        return [...array].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    }
};

/**
 * Validation utilities
 */
export const Validation = {
    /**
     * Check if string is not empty after trimming
     * @param {string} str - String to validate
     * @returns {boolean} True if valid
     */
    isNonEmptyString(str) {
        return typeof str === 'string' && str.trim().length > 0;
    },

    /**
     * Check if passwords match
     * @param {string} password1 - First password
     * @param {string} password2 - Second password
     * @returns {boolean} True if passwords match
     */
    passwordsMatch(password1, password2) {
        return password1 === password2 && this.isNonEmptyString(password1);
    }
};

/**
 * Date utilities
 */
export const DateUtils = {
    /**
     * Get current date in ISO format
     * @returns {string} ISO date string
     */
    getCurrentISO() {
        return new Date().toISOString();
    },

    /**
     * Get current date in YYYY-MM-DD format
     * @returns {string} Date string
     */
    getCurrentDateString() {
        return new Date().toISOString().split('T')[0];
    }
};