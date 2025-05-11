// Migrate storage and preserve existing data on install or update
chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
        // First-time installation: set default settings
        chrome.storage.local.set({
            'yt-channels-whitelist': [],
            'yt-channels-hide-shorts': false,
            'yt-channels-hide-sponsored': true,
            'yt-channels-password-hash': null
        });
    } else if (details.reason === 'update') {
        // On update, preserve existing settings
        chrome.storage.local.get(null, (currentData) => {
            const defaultSettings = {
                'yt-channels-whitelist': currentData['yt-channels-whitelist'] || [],
                'yt-channels-hide-shorts': currentData['yt-channels-hide-shorts'] || false,
                'yt-channels-hide-sponsored': currentData['yt-channels-hide-sponsored'] !== false,
                'yt-channels-password-hash': currentData['yt-channels-password-hash'] || null
            };

            // Merge existing data with any new default settings
            chrome.storage.local.set(defaultSettings, () => {
                console.log('Extension updated. Preserved existing settings.');
            });
        });
    }
});

// Optional: Add a backup mechanism
function backupExtensionData() {
    chrome.storage.local.get(null, (data) => {
        const backupData = JSON.stringify(data);
        localStorage.setItem('yt-channels-backup', backupData);
        console.log('Extension data backed up');
    });
}

// Optional: Add a restore mechanism
function restoreExtensionData() {
    const backupData = localStorage.getItem('yt-channels-backup');
    if (backupData) {
        const parsedData = JSON.parse(backupData);
        chrome.storage.local.set(parsedData, () => {
            console.log('Extension data restored from backup');
        });
    }
}

// Periodically backup data
setInterval(backupExtensionData, 24 * 60 * 60 * 1000); // Daily backup
