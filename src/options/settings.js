/**
 * Settings management module for advanced options
 * @fileoverview Handles advanced settings like hide shorts, sponsored content, etc.
 */

import { SELECTORS, DEFAULTS } from './config.js';
import { DOM, StatusMessage, Messaging } from './utils.js';
import { authManager } from './auth.js';

/**
 * Settings manager class
 */
class SettingsManager {
    constructor() {
        this.elements = this.initializeElements();
        this.bindEvents();
        this.bindCustomEvents();
    }

    /**
     * Initialize DOM elements
     * @returns {Object} Object containing DOM elements
     */
    initializeElements() {
        return {
            hideShortsCb: DOM.get(SELECTORS.HIDE_SHORTS_CB),
            hideSponsoredCb: DOM.get(SELECTORS.HIDE_SPONSORED_CB),
            hidePlayablesCb: DOM.get(SELECTORS.HIDE_PLAYABLES_CB),
            nonWhitelistPercentage: DOM.get(SELECTORS.NON_WHITELIST_PERCENTAGE),
            percentageDisplay: DOM.get(SELECTORS.PERCENTAGE_DISPLAY)
        };
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        // Checkbox event listeners
        this.elements.hideShortsCb?.addEventListener('change', () => {
            this.handleSettingChange('setHideShorts', this.elements.hideShortsCb.checked);
        });

        this.elements.hideSponsoredCb?.addEventListener('change', () => {
            this.handleSettingChange('setHideSponsored', this.elements.hideSponsoredCb.checked);
        });

        this.elements.hidePlayablesCb?.addEventListener('change', () => {
            this.handleSettingChange('setHidePlayables', this.elements.hidePlayablesCb.checked);
        });

        // Percentage slider event listeners
        this.elements.nonWhitelistPercentage?.addEventListener('input', () => {
            this.updatePercentageDisplay();
        });

        this.elements.nonWhitelistPercentage?.addEventListener('change', () => {
            this.handlePercentageChange();
        });
    }

    /**
     * Bind custom events
     */
    bindCustomEvents() {
        document.addEventListener('settingsUnlocked', () => {
            this.loadSettings();
        });

        document.addEventListener('authenticationRequired', () => {
            this.loadSettings();
        });
    }

    /**
     * Handle setting change
     * @param {string} action - Action to send to background script
     * @param {*} value - Setting value
     */
    async handleSettingChange(action, value) {
        try {
            const response = await Messaging.send({
                action: action,
                value: value
            });

            this.handleSettingResponse(response);
        } catch (error) {
            console.error(`Error changing setting ${action}:`, error);
            StatusMessage.error('Error updating setting');
            // Reload settings to reset UI state
            this.loadSettings();
        }
    }

    /**
     * Handle percentage change
     */
    async handlePercentageChange() {
        if (!this.elements.nonWhitelistPercentage) return;

        const value = parseInt(this.elements.nonWhitelistPercentage.value) || 0;
        const clampedValue = Math.max(0, Math.min(100, value));
        
        // Update input value if it was clamped
        this.elements.nonWhitelistPercentage.value = clampedValue;
        this.updatePercentageDisplay();

        try {
            const response = await Messaging.send({
                action: 'setRandomPercentage',
                percentage: clampedValue
            });

            this.handleSettingResponse(response);
        } catch (error) {
            console.error('Error changing percentage:', error);
            StatusMessage.error('Error updating percentage');
            this.loadSettings();
        }
    }

    /**
     * Update percentage display
     */
    updatePercentageDisplay() {
        if (!this.elements.nonWhitelistPercentage || !this.elements.percentageDisplay) return;
        
        const value = parseInt(this.elements.nonWhitelistPercentage.value) || 0;
        this.elements.percentageDisplay.textContent = `${value}%`;
    }

    /**
     * Handle setting response from background script
     * @param {Object} response - Response object
     */
    handleSettingResponse(response) {
        if (!response?.success) {
            if (response?.error === 'Authentication required to change advanced settings') {
                authManager.handleSettingResponse(response);
            } else {
                StatusMessage.error('Error updating setting');
                this.loadSettings(); // Reset UI state
            }
        }
    }

    /**
     * Load settings from background script
     */
    async loadSettings() {
        console.log('Loading settings...');
        
        try {
            const response = await Messaging.send({ action: 'getSettings' });
            console.log('Received settings:', response);
            
            this.updateUI(response);
        } catch (error) {
            console.error('Error loading settings:', error);
            this.updateUI({}); // Use defaults
        }
    }

    /**
     * Update UI with settings data
     * @param {Object} settings - Settings object
     */
    updateUI(settings) {
        // Update checkboxes
        if (this.elements.hideShortsCb) {
            this.elements.hideShortsCb.checked = Boolean(settings.hideShorts);
        }
        
        if (this.elements.hideSponsoredCb) {
            this.elements.hideSponsoredCb.checked = Boolean(settings.hideSponsored);
        }
        
        if (this.elements.hidePlayablesCb) {
            this.elements.hidePlayablesCb.checked = Boolean(settings.hidePlayables);
        }

        // Update percentage slider
        const percentage = settings.randomPercentage ?? DEFAULTS.RANDOM_PERCENTAGE;
        if (this.elements.nonWhitelistPercentage) {
            this.elements.nonWhitelistPercentage.value = percentage;
        }
        
        if (this.elements.percentageDisplay) {
            this.elements.percentageDisplay.textContent = `${percentage}%`;
        }

        console.log('Updated UI with settings:', {
            hideShorts: this.elements.hideShortsCb?.checked,
            hideSponsored: this.elements.hideSponsoredCb?.checked,
            hidePlayables: this.elements.hidePlayablesCb?.checked,
            percentage: percentage
        });
    }

    /**
     * Reset all settings to defaults
     */
    async resetToDefaults() {
        const confirmReset = confirm('Are you sure you want to reset all settings to their default values?');
        if (!confirmReset) return;

        try {
            await Promise.all([
                this.handleSettingChange('setHideShorts', false),
                this.handleSettingChange('setHideSponsored', false),
                this.handleSettingChange('setHidePlayables', false),
                this.handleSettingChange('setRandomPercentage', DEFAULTS.RANDOM_PERCENTAGE)
            ]);

            StatusMessage.success('Settings reset to defaults');
            this.loadSettings();
        } catch (error) {
            console.error('Error resetting settings:', error);
            StatusMessage.error('Error resetting settings');
        }
    }

    /**
     * Get current settings values
     * @returns {Object} Current settings
     */
    getCurrentSettings() {
        return {
            hideShorts: this.elements.hideShortsCb?.checked || false,
            hideSponsored: this.elements.hideSponsoredCb?.checked || false,
            hidePlayables: this.elements.hidePlayablesCb?.checked || false,
            randomPercentage: parseInt(this.elements.nonWhitelistPercentage?.value) || DEFAULTS.RANDOM_PERCENTAGE
        };
    }

    /**
     * Validate percentage input
     * @param {number} value - Percentage value
     * @returns {number} Validated percentage (0-100)
     */
    validatePercentage(value) {
        const numValue = parseInt(value);
        if (isNaN(numValue)) return DEFAULTS.RANDOM_PERCENTAGE;
        return Math.max(0, Math.min(100, numValue));
    }

    /**
     * Export current settings
     * @returns {Object} Settings object for export
     */
    exportSettings() {
        return {
            settings: this.getCurrentSettings(),
            timestamp: new Date().toISOString(),
            version: '1.0'
        };
    }

    /**
     * Import settings from data
     * @param {Object} importData - Imported settings data
     */
    async importSettings(importData) {
        if (!importData.settings) {
            throw new Error('Invalid settings format');
        }

        const settings = importData.settings;
        
        try {
            const promises = [];
            
            if (typeof settings.hideShorts === 'boolean') {
                promises.push(this.handleSettingChange('setHideShorts', settings.hideShorts));
            }
            
            if (typeof settings.hideSponsored === 'boolean') {
                promises.push(this.handleSettingChange('setHideSponsored', settings.hideSponsored));
            }
            
            if (typeof settings.hidePlayables === 'boolean') {
                promises.push(this.handleSettingChange('setHidePlayables', settings.hidePlayables));
            }
            
            if (typeof settings.randomPercentage === 'number') {
                const validPercentage = this.validatePercentage(settings.randomPercentage);
                promises.push(this.handleSettingChange('setRandomPercentage', validPercentage));
            }

            await Promise.all(promises);
            StatusMessage.success('Settings imported successfully');
            this.loadSettings();
        } catch (error) {
            console.error('Error importing settings:', error);
            StatusMessage.error('Error importing settings');
            throw error;
        }
    }
}

// Export singleton instance
export const settingsManager = new SettingsManager();