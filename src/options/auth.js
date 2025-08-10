/**
 * Authentication module for the options page
 * @fileoverview Handles password setup, validation, and authentication state
 */

import { SELECTORS, STORAGE_KEYS } from './config.js';
import { DOM, StatusMessage, Messaging, Storage, Validation } from './utils.js';

/**
 * Authentication manager class
 */
class AuthManager {
    constructor() {
        this.elements = this.initializeElements();
        this.bindEvents();
    }

    /**
     * Initialize DOM elements
     * @returns {Object} Object containing DOM elements
     */
    initializeElements() {
        return {
            passwordSection: DOM.get(SELECTORS.PASSWORD_SECTION),
            passwordSetup: DOM.get(SELECTORS.PASSWORD_SETUP),
            passwordPrompt: DOM.get(SELECTORS.PASSWORD_PROMPT),
            newPasswordInput: DOM.get(SELECTORS.NEW_PASSWORD),
            confirmPasswordInput: DOM.get(SELECTORS.CONFIRM_PASSWORD),
            setPasswordBtn: DOM.get(SELECTORS.SET_PASSWORD_BTN),
            currentPasswordInput: DOM.get(SELECTORS.CURRENT_PASSWORD),
            unlockBtn: DOM.get(SELECTORS.UNLOCK_BTN),
            authMessage: DOM.get(SELECTORS.AUTH_MESSAGE),
            settingsContainer: DOM.get(SELECTORS.SETTINGS_CONTAINER),
            whitelistSection: DOM.get(SELECTORS.WHITELIST_SECTION),
            blacklistSection: DOM.get(SELECTORS.BLACKLIST_SECTION),
            advancedSettings: DOM.get(SELECTORS.ADVANCED_SETTINGS)
        };
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        this.elements.setPasswordBtn?.addEventListener('click', () => this.handlePasswordSetup());
        this.elements.unlockBtn?.addEventListener('click', () => this.handleUnlock());
        
        // Allow Enter key to submit forms
        this.elements.newPasswordInput?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handlePasswordSetup();
        });
        this.elements.confirmPasswordInput?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handlePasswordSetup();
        });
        this.elements.currentPasswordInput?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleUnlock();
        });
    }

    /**
     * Handle password setup
     */
    async handlePasswordSetup() {
        const newPassword = this.elements.newPasswordInput?.value || '';
        const confirmPassword = this.elements.confirmPasswordInput?.value || '';

        // Validate inputs
        if (!Validation.isNonEmptyString(newPassword) || !Validation.isNonEmptyString(confirmPassword)) {
            this.showAuthMessage('Please enter and confirm password', 'error');
            return;
        }

        if (!Validation.passwordsMatch(newPassword, confirmPassword)) {
            this.showAuthMessage('Passwords do not match', 'error');
            return;
        }

        try {
            const response = await Messaging.send({
                action: 'setPassword',
                password: newPassword
            });

            if (response?.success) {
                this.showAuthMessage('Password set successfully', 'success');
                setTimeout(() => this.showSettings(), 1000);
            } else {
                this.showAuthMessage('Error setting password', 'error');
            }
        } catch (error) {
            console.error('Error setting password:', error);
            this.showAuthMessage('Error setting password', 'error');
        }
    }

    /**
     * Handle unlock attempt
     */
    async handleUnlock() {
        const password = this.elements.currentPasswordInput?.value || '';
        
        if (!Validation.isNonEmptyString(password)) {
            this.showAuthMessage('Please enter password', 'error');
            return;
        }

        try {
            const response = await Messaging.send({
                action: 'validatePassword',
                password: password
            });

            if (response?.isValid) {
                this.showAuthMessage('Settings unlocked', 'success');
                setTimeout(() => this.showSettings(), 1000);
            } else {
                this.showAuthMessage('Invalid password', 'error');
                if (this.elements.currentPasswordInput) {
                    this.elements.currentPasswordInput.value = '';
                }
            }
        } catch (error) {
            console.error('Error validating password:', error);
            this.showAuthMessage('Error validating password', 'error');
        }
    }

    /**
     * Show settings sections
     */
    showSettings() {
        console.log('Showing settings...');
        
        // Hide password section
        DOM.hide(this.elements.passwordSection);
        
        // Show settings container and all sections
        DOM.show(this.elements.settingsContainer);
        DOM.show(this.elements.whitelistSection);
        DOM.show(this.elements.blacklistSection);
        DOM.show(this.elements.advancedSettings);

        // Dispatch custom event to notify other modules
        document.dispatchEvent(new CustomEvent('settingsUnlocked'));
    }

    /**
     * Show authentication message
     * @param {string} message - Message text
     * @param {string} type - Message type (success/error)
     */
    showAuthMessage(message, type) {
        if (!this.elements.authMessage) return;
        
        this.elements.authMessage.textContent = message;
        this.elements.authMessage.className = `status-message ${type}`;
        DOM.show(this.elements.authMessage);
        
        setTimeout(() => {
            DOM.hide(this.elements.authMessage);
        }, 3000);
    }

    /**
     * Check authentication status and initialize appropriate UI
     */
    async checkAuthStatus() {
        try {
            const response = await Messaging.send({ action: 'checkAuth' });
            console.log('Auth check response:', response);
            
            if (response?.isAuthenticated) {
                this.showSettings();
            } else {
                await this.showAuthenticationUI();
            }
        } catch (error) {
            console.error('Error checking auth status:', error);
            await this.showAuthenticationUI();
        }
    }

    /**
     * Show appropriate authentication UI (setup or prompt)
     */
    async showAuthenticationUI() {
        try {
            const data = await Storage.get(STORAGE_KEYS.PASSWORD_HASH);
            
            if (!data[STORAGE_KEYS.PASSWORD_HASH]) {
                // No password set, show password setup
                DOM.show(this.elements.passwordSetup);
                DOM.hide(this.elements.passwordPrompt);
            } else {
                // Password exists, show password prompt
                DOM.hide(this.elements.passwordSetup);
                DOM.show(this.elements.passwordPrompt);
            }
            
            DOM.show(this.elements.passwordSection);
        } catch (error) {
            console.error('Error showing authentication UI:', error);
            DOM.show(this.elements.passwordSection);
            DOM.show(this.elements.passwordSetup);
        }
    }

    /**
     * Handle setting response for authentication requirements
     * @param {Object} response - Response from background script
     */
    handleSettingResponse(response) {
        if (!response?.success && response?.error === 'Authentication required to change advanced settings') {
            // Hide advanced settings and show auth section
            DOM.hide(this.elements.advancedSettings);
            DOM.show(this.elements.passwordSection);
            this.showAuthMessage('Authentication required to change settings', 'error');
            
            // Dispatch event to reload settings
            document.dispatchEvent(new CustomEvent('authenticationRequired'));
        }
    }

    /**
     * Clear password inputs
     */
    clearPasswordInputs() {
        if (this.elements.newPasswordInput) this.elements.newPasswordInput.value = '';
        if (this.elements.confirmPasswordInput) this.elements.confirmPasswordInput.value = '';
        if (this.elements.currentPasswordInput) this.elements.currentPasswordInput.value = '';
    }
}

// Export singleton instance
export const authManager = new AuthManager();