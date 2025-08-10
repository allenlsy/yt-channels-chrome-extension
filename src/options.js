/**
 * Main options page script
 * @fileoverview Entry point for the options page that initializes all modules
 */

import { authManager } from './options/auth.js';
import { whitelistManager, blacklistManager } from './options/channelManager.js';
import { settingsManager } from './options/settings.js';

/**
 * Options page application class
 */
class OptionsApp {
    constructor() {
        this.managers = {
            auth: authManager,
            whitelist: whitelistManager,
            blacklist: blacklistManager,
            settings: settingsManager
        };
    }

    /**
     * Initialize the application
     */
    async init() {
        console.log('Initializing options page...');
        
        try {
            // Check authentication status and show appropriate UI
            await this.managers.auth.checkAuthStatus();
            
            // Load initial settings (will be called again when authenticated)
            await this.managers.settings.loadSettings();
            
            // Load channel lists
            await Promise.all([
                this.managers.whitelist.loadChannels(),
                this.managers.blacklist.loadChannels()
            ]);
            
            console.log('Options page initialized successfully');
        } catch (error) {
            console.error('Error initializing options page:', error);
        }
    }

    /**
     * Get all managers for external access
     * @returns {Object} Object containing all manager instances
     */
    getManagers() {
        return this.managers;
    }
}

// Initialize the application when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    const app = new OptionsApp();
    app.init();
    
    // Make app available globally for debugging
    if (typeof window !== 'undefined') {
        window.optionsApp = app;
    }
});
