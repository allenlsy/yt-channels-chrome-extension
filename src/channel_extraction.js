// Channel Extraction Script for YouTube Channels Page

/**
 * Extract all subscribed channel names from YouTube Channels page
 * @returns {Promise<string[]>} List of subscribed channel names
 */
function extractSubscribedChannels() {
    return new Promise((resolve, reject) => {
        // Ensure we're on the correct page
        if (!window.location.href.includes('/feed/channels')) {
            console.log('[yt-channels] Not on channels page');
            return resolve([]);
        }

        // Comprehensive channel name extraction
        const extractChannelNames = () => {
            const channelSelectors = [
                'ytd-channel-renderer .ytd-channel-name #text'
            ];

            const channels = new Set();
            
            channelSelectors.forEach(selector => {
                document.querySelectorAll(selector).forEach(elem => {
                    const channelName = elem.textContent.trim();
                    
                    if (channelName) {
                        const normalizedName = channelName.toLowerCase().trim();
                        if (normalizedName && !channels.has(normalizedName)) {
                            channels.add(normalizedName);
                        }
                    }
                });
            });

            return Array.from(channels);
        };

        // Scroll to load all channels
        const scrollToBottom = () => {
            return new Promise((scrollResolve) => {
                let lastHeight = 0;
                let attempts = 0;
                const maxAttempts = 10;

                const scrollInterval = setInterval(() => {
                    window.scrollBy(0, window.innerHeight);
                    attempts++;

                    // Check if we've reached the bottom
                    if (window.innerHeight + window.scrollY >= document.body.offsetHeight || attempts >= maxAttempts) {
                        clearInterval(scrollInterval);
                        scrollResolve();
                    }
                }, 1500);
            });
        };

        // Main extraction process
        scrollToBottom()
            .then(() => {
                const extractedChannels = extractChannelNames();
                
                console.log(`[yt-channels] Extracted ${extractedChannels.length} channels`);
                // Print out all extracted channels
                console.log('[yt-channels] Extracted Channels:');
                extractedChannels.forEach((channel, index) => {
                    console.log(`${index + 1}. ${channel}`);
                });

                // Update whitelist
                chrome.storage.local.get('yt-channels-whitelist', (data) => {
                    const existingWhitelist = data['yt-channels-whitelist'] || [];
                    
                    const updatedWhitelist = Array.from(new Set([
                        ...existingWhitelist, 
                        ...extractedChannels
                    ]));

                    chrome.storage.local.set({
                        'yt-channels-whitelist': updatedWhitelist
                    }, () => {
                        // Check if there was an error during storage update
                        if (chrome.runtime.lastError) {
                            console.error('[yt-channels] Error updating whitelist:', chrome.runtime.lastError);
                            // Reject the promise or handle the error appropriately
                            reject(chrome.runtime.lastError);
                        } else {
                            console.log(`[yt-channels] Updated whitelist. Total channels: ${updatedWhitelist.length}`);
                            console.log('[yt-channels] Detailed Whitelist Update:');
                            console.log('Existing Whitelist:', existingWhitelist);
                            console.log('Extracted Channels:', extractedChannels);
                            console.log('Updated Whitelist:', updatedWhitelist);
                            
                            // Verify the update by immediately retrieving the stored whitelist
                            chrome.storage.local.get('yt-channels-whitelist', (verifyData) => {
                                const storedWhitelist = verifyData['yt-channels-whitelist'] || [];
                                console.log('[yt-channels] Verification - Stored Whitelist:', storedWhitelist);
                                
                                if (storedWhitelist.length !== updatedWhitelist.length) {
                                    console.error('[yt-channels] Whitelist update verification failed!');
                                    console.error('Expected length:', updatedWhitelist.length);
                                    console.error('Actual stored length:', storedWhitelist.length);
                                }
                            });
                                            
                            resolve(extractedChannels);
                        }
                    });
                });
            })
            .catch(error => {
                console.error('[yt-channels] Channel extraction error:', error);
                reject(error);
            });
    });
}

// Automatically extract channels when on channels page
(function autoExtractChannels() {
    if (window.location.hostname.includes('youtube.com') && window.location.href.includes('/feed/channels')) {
        console.log('[yt-channels] On YouTube channels page, starting auto-extraction');
        extractSubscribedChannels()
            .then(channels => {
                console.log(`[yt-channels] Auto-extracted ${channels.length} channels`);
            })
            .catch(error => {
                console.error('[yt-channels] Error in channel extraction:', error);
            });
    }
})();

// Expose function for manual invocation if needed
window.extractSubscribedChannels = extractSubscribedChannels;
