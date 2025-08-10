/**
 * Channel management module for whitelist and blacklist functionality
 * @fileoverview Handles channel list operations, display, and storage
 */

import { SELECTORS, STORAGE_KEYS, CSS_CLASSES, EXPORT_SETTINGS } from './config.js';
import { DOM, StatusMessage, Storage, FileUtils, ArrayUtils, Validation, DateUtils } from './utils.js';

/**
 * Base class for channel list management
 */
class ChannelListManager {
    constructor(config) {
        this.config = config;
        this.elements = this.initializeElements();
        this.counter = this.createCounter();
        this.bindEvents();
    }

    /**
     * Initialize DOM elements
     * @returns {Object} Object containing DOM elements
     */
    initializeElements() {
        return {
            input: DOM.get(this.config.selectors.input),
            addBtn: DOM.get(this.config.selectors.addBtn),
            container: DOM.get(this.config.selectors.container),
            removeAllBtn: DOM.get(this.config.selectors.removeAllBtn),
            exportBtn: DOM.get(this.config.selectors.exportBtn),
            importBtn: DOM.get(this.config.selectors.importBtn),
            importInput: DOM.get(this.config.selectors.importInput),
            section: DOM.get(this.config.selectors.section)
        };
    }

    /**
     * Create and insert counter element
     * @returns {Element} Counter element
     */
    createCounter() {
        const counter = DOM.create('div', {
            id: this.config.counterId,
            style: 'margin-bottom: 10px; font-weight: bold;'
        });
        
        if (this.elements.section) {
            this.elements.section.insertBefore(counter, this.elements.section.firstChild);
        }
        
        return counter;
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        this.elements.addBtn?.addEventListener('click', () => this.addChannel());
        this.elements.removeAllBtn?.addEventListener('click', () => this.removeAllChannels());
        this.elements.exportBtn?.addEventListener('click', () => this.exportChannels());
        this.elements.importBtn?.addEventListener('click', () => this.importChannels());
        this.elements.importInput?.addEventListener('change', (e) => this.handleImport(e));
        this.elements.container?.addEventListener('click', (e) => this.handleRemoveChannel(e));
        
        // Allow Enter key to add channel
        this.elements.input?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.addChannel();
        });
    }

    /**
     * Add channel to the list
     */
    async addChannel() {
        const channelName = this.elements.input?.value?.trim() || '';

        if (!Validation.isNonEmptyString(channelName)) {
            StatusMessage.error('Please enter a channel name');
            return;
        }

        try {
            const data = await Storage.get(this.config.storageKey);
            const channels = data[this.config.storageKey] || [];

            if (channels.includes(channelName)) {
                StatusMessage.error(`Channel already in ${this.config.listType}`);
                return;
            }

            channels.push(channelName);
            await Storage.set({ [this.config.storageKey]: channels });
            
            StatusMessage.success(`Channel added to ${this.config.listType} successfully`);
            if (this.elements.input) this.elements.input.value = '';
            await this.loadChannels();
        } catch (error) {
            console.error(`Error adding channel to ${this.config.listType}:`, error);
            StatusMessage.error(`Error adding channel to ${this.config.listType}`);
        }
    }

    /**
     * Remove channel from the list
     * @param {string} channelName - Channel name to remove
     */
    async removeChannel(channelName) {
        try {
            const data = await Storage.get(this.config.storageKey);
            const channels = data[this.config.storageKey] || [];
            const updatedChannels = channels.filter(ch => ch !== channelName);

            await Storage.set({ [this.config.storageKey]: updatedChannels });
            StatusMessage.success(`Channel removed from ${this.config.listType} successfully`);
            await this.loadChannels();
        } catch (error) {
            console.error(`Error removing channel from ${this.config.listType}:`, error);
            StatusMessage.error(`Error removing channel from ${this.config.listType}`);
        }
    }

    /**
     * Remove all channels from the list
     */
    async removeAllChannels() {
        const confirmMessage = `Are you sure you want to remove ALL channels from the ${this.config.listType}? This cannot be undone.`;
        
        if (!confirm(confirmMessage)) return;

        try {
            await Storage.set({ [this.config.storageKey]: [] });
            StatusMessage.success(`All channels removed from ${this.config.listType}`);
            await this.loadChannels();
        } catch (error) {
            console.error(`Error removing all channels from ${this.config.listType}:`, error);
            StatusMessage.error(`Error removing all channels from ${this.config.listType}`);
        }
    }

    /**
     * Handle remove channel button click
     * @param {Event} event - Click event
     */
    handleRemoveChannel(event) {
        if (event.target.classList.contains(CSS_CLASSES.REMOVE_BTN)) {
            const channelName = event.target.dataset.channel;
            if (channelName) {
                this.removeChannel(channelName);
            }
        }
    }

    /**
     * Load and display channels
     */
    async loadChannels() {
        try {
            const data = await Storage.get(this.config.storageKey);
            const channels = data[this.config.storageKey] || [];
            this.displayChannels(channels);
        } catch (error) {
            console.error(`Error loading ${this.config.listType}:`, error);
            this.displayChannels([]);
        }
    }

    /**
     * Display channels in the container
     * @param {string[]} channels - Array of channel names
     */
    displayChannels(channels) {
        if (!this.elements.container) return;

        DOM.clear(this.elements.container);
        
        // Update counter
        if (this.counter) {
            this.counter.textContent = `Total Channels: ${channels.length}`;
        }

        const sortedChannels = ArrayUtils.sortAlphabetically(channels);

        if (sortedChannels.length === 0) {
            this.displayEmptyMessage();
            return;
        }

        sortedChannels.forEach(channel => {
            const channelItem = this.createChannelItem(channel);
            this.elements.container.appendChild(channelItem);
        });
    }

    /**
     * Create channel item element
     * @param {string} channel - Channel name
     * @returns {Element} Channel item element
     */
    createChannelItem(channel) {
        return DOM.create('div', {
            className: CSS_CLASSES.CHANNEL_ITEM
        }, `
            <span class="${CSS_CLASSES.CHANNEL_NAME}">${this.escapeHtml(channel)}</span>
            <button class="${CSS_CLASSES.REMOVE_BTN}" data-channel="${this.escapeHtml(channel)}">×</button>
        `);
    }

    /**
     * Display empty message
     */
    displayEmptyMessage() {
        const emptyMessage = DOM.create('div', {
            className: CSS_CLASSES.CHANNEL_ITEM
        }, `
            <span class="${CSS_CLASSES.CHANNEL_NAME}" style="color: #666;">No channels in ${this.config.listType}</span>
        `);
        this.elements.container.appendChild(emptyMessage);
    }

    /**
     * Export channels to JSON file
     */
    async exportChannels() {
        try {
            const data = await Storage.get(this.config.storageKey);
            const channels = data[this.config.storageKey] || [];
            
            const exportData = {
                [this.config.listType]: channels,
                timestamp: DateUtils.getCurrentISO()
            };
            
            const filename = `${this.config.exportPrefix}-${DateUtils.getCurrentDateString()}.json`;
            FileUtils.downloadJSON(exportData, filename);
            
            StatusMessage.success(`${this.config.listType} exported successfully`);
        } catch (error) {
            console.error(`Error exporting ${this.config.listType}:`, error);
            StatusMessage.error(`Error exporting ${this.config.listType}`);
        }
    }

    /**
     * Trigger import file dialog
     */
    importChannels() {
        this.elements.importInput?.click();
    }

    /**
     * Handle import file selection
     * @param {Event} event - File input change event
     */
    async handleImport(event) {
        const file = event.target.files?.[0];
        if (!file) return;

        try {
            const importData = await FileUtils.readJSON(file);
            await this.processImportData(importData);
        } catch (error) {
            console.error(`Error importing ${this.config.listType}:`, error);
            StatusMessage.error(`Error importing ${this.config.listType}: ${error.message}`);
        } finally {
            // Clear file input
            if (event.target) event.target.value = '';
        }
    }

    /**
     * Process imported data
     * @param {Object} importData - Imported JSON data
     */
    async processImportData(importData) {
        // Try different possible property names for backward compatibility
        const importedChannels = importData[this.config.listType] || 
                               importData.channels || 
                               importData.whitelist || 
                               importData.blacklist || 
                               [];

        if (!Array.isArray(importedChannels)) {
            throw new Error(`Invalid ${this.config.listType} format`);
        }

        const data = await Storage.get(this.config.storageKey);
        const currentChannels = data[this.config.storageKey] || [];
        const mergedChannels = ArrayUtils.unique([...currentChannels, ...importedChannels]);
        
        await Storage.set({ [this.config.storageKey]: mergedChannels });
        
        const addedCount = mergedChannels.length - currentChannels.length;
        StatusMessage.success(`Imported ${addedCount} new channels to ${this.config.listType}`);
        
        await this.loadChannels();
    }

    /**
     * Escape HTML characters
     * @param {string} text - Text to escape
     * @returns {string} Escaped text
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

/**
 * Whitelist manager
 */
class WhitelistManager extends ChannelListManager {
    constructor() {
        super({
            listType: 'whitelist',
            storageKey: STORAGE_KEYS.WHITELIST,
            counterId: 'channel-counter',
            exportPrefix: EXPORT_SETTINGS.WHITELIST_PREFIX,
            selectors: {
                input: SELECTORS.CHANNEL_INPUT,
                addBtn: SELECTORS.ADD_CHANNEL_BTN,
                container: SELECTORS.WHITELIST_CONTAINER,
                removeAllBtn: SELECTORS.REMOVE_ALL_CHANNELS_BTN,
                exportBtn: SELECTORS.EXPORT_WHITELIST_BTN,
                importBtn: SELECTORS.IMPORT_WHITELIST_BTN,
                importInput: SELECTORS.IMPORT_WHITELIST_INPUT,
                section: SELECTORS.WHITELIST_SECTION
            }
        });
    }
}

/**
 * Blacklist manager
 */
class BlacklistManager extends ChannelListManager {
    constructor() {
        super({
            listType: 'blacklist',
            storageKey: STORAGE_KEYS.BLACKLIST,
            counterId: 'blacklist-counter',
            exportPrefix: EXPORT_SETTINGS.BLACKLIST_PREFIX,
            selectors: {
                input: SELECTORS.BLACKLIST_CHANNEL_INPUT,
                addBtn: SELECTORS.ADD_BLACKLIST_CHANNEL_BTN,
                container: SELECTORS.BLACKLIST_CONTAINER,
                removeAllBtn: SELECTORS.REMOVE_ALL_BLACKLIST_CHANNELS_BTN,
                exportBtn: SELECTORS.EXPORT_BLACKLIST_BTN,
                importBtn: SELECTORS.IMPORT_BLACKLIST_BTN,
                importInput: SELECTORS.IMPORT_BLACKLIST_INPUT,
                section: SELECTORS.BLACKLIST_SECTION
            }
        });
    }
}

// Export manager instances
export const whitelistManager = new WhitelistManager();
export const blacklistManager = new BlacklistManager();