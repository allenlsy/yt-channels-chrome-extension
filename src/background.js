// Background script for yt-channels Chrome extension
// Handles storage, authentication, and extension-wide settings

// Migrate legacy storage to local storage on first install or update
chrome.runtime.onInstalled.addListener((details) => {
    console.log('[yt-channels] Extension event:', details.reason);
    
    if (details.reason === 'install') {
        console.log('[yt-channels] First time installation - setting default settings');
        // First-time installation: set default settings
        chrome.storage.local.set({
            'yt-channels-whitelist': [],
            'yt-channels-hide-shorts': false,
            'yt-channels-hide-sponsored': true,
            'yt-channels-password-hash': null
        });
    } else {
        // For both 'update' and 'reload' cases
        console.log('[yt-channels] Extension update/reload detected - preserving settings');
        // Preserve existing settings
        chrome.storage.local.get(null, (currentData) => {
            console.log('[yt-channels] Current settings before update:', currentData);
            
            const defaultSettings = {
                'yt-channels-whitelist': currentData['yt-channels-whitelist'] || [],
                'yt-channels-hide-shorts': currentData['yt-channels-hide-shorts'] || false,
                'yt-channels-hide-sponsored': currentData['yt-channels-hide-sponsored'] !== false,
                'yt-channels-password-hash': currentData['yt-channels-password-hash'] || null
            };

            console.log('[yt-channels] Settings to be preserved:', defaultSettings);

            // Merge existing data with any new default settings
            chrome.storage.local.set(defaultSettings, () => {
                if (chrome.runtime.lastError) {
                    console.error('[yt-channels] Error preserving settings:', chrome.runtime.lastError);
                } else {
                    console.log('[yt-channels] Successfully preserved settings during update');
                    // Verify the preservation
                    chrome.storage.local.get('yt-channels-whitelist', (verifyData) => {
                        console.log('[yt-channels] Verification - Whitelist after update:', verifyData['yt-channels-whitelist']);
                    });
                }
            });
        });
    }
});

// Utility function for secure password hashing
async function hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Listen for messages from content script or options page
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    switch (request.action) {
        case 'getWhitelist':
            chrome.storage.local.get('yt-channels-whitelist', (data) => {
                sendResponse({ whitelist: data['yt-channels-whitelist'] || [] });
            });
            return true;

        case 'validatePassword':
            chrome.storage.local.get('yt-channels-password-hash', async (data) => {
                const storedHash = data['yt-channels-password-hash'];
                const inputHash = await hashPassword(request.password);
                sendResponse({ 
                    isValid: inputHash === storedHash 
                });
            });
            return true;

        case 'setPassword':
            (async () => {
                const hashedPassword = await hashPassword(request.password);
                chrome.storage.local.set({ 
                    'yt-channels-password-hash': hashedPassword 
                }, () => {
                    sendResponse({ success: true });
                });
            })();
            return true;

        case 'getSettings':
            chrome.storage.local.get([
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
    chrome.storage.local.get('yt-channels-whitelist', (data) => {
        const whitelist = data['yt-channels-whitelist'] || [];
        chrome.action.setBadgeText({ text: whitelist.length.toString() });
        chrome.action.setBadgeBackgroundColor({ color: '#4CAF50' });
    });
}

// Update badge when whitelist changes
chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local' && changes['yt-channels-whitelist']) {
        updateBadge();
    }
});

// Initial badge update
updateBadge();
