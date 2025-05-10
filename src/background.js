// Background script for yt-channels Chrome extension
// Handles storage, authentication, and extension-wide settings

// Migrate legacy storage to sync storage on first install or update
chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install' || details.reason === 'update') {
        // Set default settings
        chrome.storage.sync.set({
            'yt-channels-whitelist': [],
            'yt-channels-hide-shorts': false,
            'yt-channels-hide-sponsored': true
        });
    }
});

// Listen for messages from content script or options page
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    switch (request.action) {
        case 'getWhitelist':
            chrome.storage.sync.get('yt-channels-whitelist', (data) => {
                sendResponse({ whitelist: data['yt-channels-whitelist'] || [] });
            });
            return true; // Indicates we wish to send a response asynchronously

        case 'validatePassword':
            chrome.storage.sync.get('yt-channels-password', (data) => {
                const storedPassword = data['yt-channels-password'];
                sendResponse({ 
                    isValid: request.password === storedPassword 
                });
            });
            return true;

        case 'getSettings':
            chrome.storage.sync.get([
                'yt-channels-hide-shorts', 
                'yt-channels-hide-sponsored'
            ], (data) => {
                sendResponse({
                    hideShorts: data['yt-channels-hide-shorts'] || false,
                    hideSponsored: data['yt-channels-hide-sponsored'] !== false
                });
            });
            return true;
    }
});

// Optional: Badge to show number of whitelisted channels
function updateBadge() {
    chrome.storage.sync.get('yt-channels-whitelist', (data) => {
        const whitelist = data['yt-channels-whitelist'] || [];
        chrome.action.setBadgeText({ text: whitelist.length.toString() });
        chrome.action.setBadgeBackgroundColor({ color: '#4CAF50' });
    });
}

// Update badge when whitelist changes
chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'sync' && changes['yt-channels-whitelist']) {
        updateBadge();
    }
});

// Initial badge update
updateBadge();
