// Channel Extraction Script for YouTube Channels Page

/**
 * Extract all subscribed channel names from YouTube Channels page
 * @returns {Promise<string[]>} List of subscribed channel names
 */
function extractSubscribedChannels() {
    return new Promise((resolve) => {
        console.log('[yt-channels] Starting channel extraction from /feed/channels');
        
        // Ensure we're on the correct page
        if (!window.location.href.includes('/feed/channels')) {
            console.log('[yt-channels] Not on channels page');
            return resolve([]);
        }

        // Scroll to load all channels
        function scrollAndExtract() {
            const channelSelectors = [
                'ytd-channel-renderer a#channel-title',
                'a.ytd-channel-renderer[href^="/c/"]',
                'a.ytd-channel-renderer[href^="/channel/"]'
            ];

            const channels = new Set();
            let scrollAttempts = 0;
            const maxScrollAttempts = 20;

            function performScroll() {
                console.log(`[yt-channels] Scroll attempt ${scrollAttempts + 1}`);
                window.scrollBy(0, window.innerHeight);
                scrollAttempts++;

                setTimeout(() => {
                    // Extract channel names
                    let newChannelsFound = 0;
                    channelSelectors.forEach(selector => {
                        document.querySelectorAll(selector).forEach(elem => {
                            const channelName = 
                                elem.textContent.trim() || 
                                elem.getAttribute('title') || 
                                elem.getAttribute('aria-label');
                            
                            if (channelName) {
                                const normalizedName = channelName.toLowerCase().trim();
                                if (!channels.has(normalizedName)) {
                                    channels.add(normalizedName);
                                    newChannelsFound++;
                                }
                            }
                        });
                    });

                    console.log(`[yt-channels] Found ${newChannelsFound} new channels. Total: ${channels.size}`);

                    // Stop conditions
                    const shouldStop = 
                        scrollAttempts >= maxScrollAttempts || 
                        (window.innerHeight + window.scrollY) >= document.body.offsetHeight;

                    if (shouldStop || newChannelsFound === 0) {
                        console.log(`[yt-channels] Stopping extraction. Total channels: ${channels.size}`);
                        
                        // Update whitelist
                        chrome.storage.sync.get('yt-channels-whitelist', (data) => {
                            const existingWhitelist = data['yt-channels-whitelist'] || [];
                            
                            const updatedWhitelist = Array.from(new Set([
                                ...existingWhitelist, 
                                ...Array.from(channels)
                            ]));

                            chrome.storage.sync.set({
                                'yt-channels-whitelist': updatedWhitelist
                            }, () => {
                                console.log(`[yt-channels] Updated whitelist. Total channels: ${updatedWhitelist.length}`);
                                resolve(Array.from(channels));
                            });
                        });
                        return;
                    }

                    // Continue scrolling
                    performScroll();
                }, 2000);
            }

            // Start scrolling process
            performScroll();
        }

        // Initiate extraction
        scrollAndExtract();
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
