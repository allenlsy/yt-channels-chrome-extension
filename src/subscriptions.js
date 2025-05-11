// Suppress PWA installation prompt warnings
window.addEventListener('beforeinstallprompt', (e) => {
    console.log('[yt-channels] Suppressing PWA installation prompt');
    e.preventDefault();
});

/**
 * Extract subscriptions from YouTube Subscriptions page
 * @returns {string[]} List of subscribed channel names
 */
function extractAllSubscribedChannels() {
    return new Promise((resolve) => {
        console.log('[yt-channels] Starting subscription extraction');
        const subscriptions = new Set();
        let lastSubscriptionCount = 0;
        let scrollAttempts = 0;
        const maxScrollAttempts = 20;

        function scrollAndExtract() {
            // Scroll incrementally to trigger lazy loading
            console.log(`[yt-channels] Scroll attempt ${scrollAttempts + 1}: Scrolling by ${window.innerHeight}px`);
            
            // Use more robust selectors for YouTube's dynamic content
            const channelSelectors = [
                'ytd-channel-renderer a#channel-title',
                'ytd-subscription-renderer a.ytd-channel-name',
                'a[href^="/channel/"]',
                'a[href^="/c/"]'
            ];

            // Scroll and wait for content to load
            window.scrollBy(0, window.innerHeight);
            scrollAttempts++;

            // Longer timeout to ensure content loads
            setTimeout(() => {
                let newChannelsFound = 0;
                
                // Broader channel name extraction
                channelSelectors.forEach(selector => {
                    document.querySelectorAll(selector).forEach(elem => {
                        // Try multiple ways to extract channel name
                        const channelName = 
                            elem.textContent.trim() || 
                            elem.getAttribute('title') || 
                            elem.getAttribute('aria-label');
                        
                        if (channelName) {
                            const normalizedName = channelName.toLowerCase();
                            if (!subscriptions.has(normalizedName)) {
                                newChannelsFound++;
                                subscriptions.add(normalizedName);
                            }
                        }
                    });
                });

                console.log(`[yt-channels] Found ${newChannelsFound} new channels. Total subscriptions: ${subscriptions.size}`);

                // Check if new subscriptions were added
                if (subscriptions.size > lastSubscriptionCount) {
                    console.log(`[yt-channels] New subscriptions added. Previous: ${lastSubscriptionCount}, Current: ${subscriptions.size}`);
                    lastSubscriptionCount = subscriptions.size;
                    scrollAttempts = 0;
                }

                // Stop conditions
                const shouldStop = 
                    scrollAttempts >= maxScrollAttempts || 
                    (window.innerHeight + window.scrollY) >= document.body.offsetHeight;

                if (shouldStop || newChannelsFound === 0) {
                    console.log(`[yt-channels] Stopping scroll. Attempts: ${scrollAttempts}, Total subscriptions: ${subscriptions.size}`);
                    
                    // Store subscriptions
                    chrome.storage.sync.set({ 
                        'yt-channels-subscriptions': Array.from(subscriptions) 
                    }, () => {
                        console.log('[yt-channels] Subscriptions saved to storage');
                        resolve(Array.from(subscriptions));
                    });
                    return;
                }

                // Continue scrolling
                scrollAndExtract();
            }, 2000); // Increased timeout
        }

        // Start scrolling process
        scrollAndExtract();
    });
}

/**
 * Check if a channel is in the stored subscriptions list
 * @param {string} channelName - Name of the channel to check
 * @returns {Promise<boolean>} Whether the channel is subscribed
 */
function getSubscriptionsList() {
    console.log('[yt-channels] getSubscriptionsList called');
    // Only proceed if on YouTube subscriptions page
    if (!window.location.href.includes('/feed/subscriptions')) {
        return Promise.resolve([]);
    }
    return extractAllSubscribedChannels()
        .then(subscriptions => {
            console.log(`[yt-channels] Found ${subscriptions.length} subscribed channels`);
            // Update whitelist with subscribed channels
            return new Promise((resolve) => {
                chrome.storage.sync.get('yt-channels-whitelist', (data) => {
                    const existingWhitelist = data['yt-channels-whitelist'] || [];
                    
                    // Combine and de-duplicate
                    const updatedWhitelist = Array.from(new Set([
                        ...existingWhitelist, 
                        ...subscriptions
                    ]));

                    chrome.storage.sync.set({
                        'yt-channels-whitelist': updatedWhitelist
                    }, () => {
                        console.log(`[yt-channels] Updated whitelist. Total channels: ${updatedWhitelist.length}`);
                        resolve(subscriptions);
                    });
                });
            });
        });
}

/**
 * Check if a channel is in the stored subscriptions list
 * @param {string} channelName - Name of the channel to check
 * @returns {Promise<boolean>} Whether the channel is subscribed
 */
function isSubscribedChannel(channelName) {
    return new Promise((resolve) => {
        chrome.storage.sync.get('yt-channels-subscriptions', (data) => {
            const subscribedChannels = data['yt-channels-subscriptions'] || [];
            resolve(subscribedChannels.some(sub => 
                channelName.toLowerCase().includes(sub)
            ));
        });
    });
}

// Expose functions for use in other scripts
window.getSubscriptionsList = getSubscriptionsList;
window.isSubscribedChannel = isSubscribedChannel;

// Automatically extract subscriptions when on subscriptions page
(function autoExtractSubscriptions() {
    console.log('[yt-channels] Checking for YouTube domain');
    if (window.location.hostname.includes('youtube.com') && window.location.href.includes('/feed/subscriptions')) {
        console.log('[yt-channels] On YouTube subscriptions page, starting auto-extraction');
        getSubscriptionsList()
            .then(subscriptions => {
                console.log(`[yt-channels] Auto-extracted ${subscriptions.length} subscriptions`);
            })
            .catch(error => {
                console.error('[yt-channels] Error in auto-extraction:', error);
            });
    }
})();
