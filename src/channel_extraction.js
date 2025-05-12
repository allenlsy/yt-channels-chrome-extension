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

        // Create or get status indicator
        let statusIndicator = document.getElementById('yt-channels-channel-extraction-indicator');
        if (!statusIndicator) {
            statusIndicator = document.createElement('div');
            statusIndicator.id = 'yt-channels-channel-extraction-indicator';
            statusIndicator.style.position = 'fixed';
            statusIndicator.style.top = '20px';
            statusIndicator.style.left = '50%';
            statusIndicator.style.transform = 'translateX(-50%)';
            statusIndicator.style.backgroundColor = 'rgba(0, 0, 0, 0.7)';
            statusIndicator.style.color = 'white';
            statusIndicator.style.padding = '10px';
            statusIndicator.style.borderRadius = '5px';
            statusIndicator.style.zIndex = '9999';
            statusIndicator.style.fontSize = '14px';
            statusIndicator.style.display = 'flex';
            statusIndicator.style.alignItems = 'center';
            statusIndicator.style.gap = '10px';
            document.body.appendChild(statusIndicator);
        }

        // Show processing status
        statusIndicator.innerHTML = `
            <span style="font-weight: bold;">🔄</span>
            <span>Processing subscribed channels...</span>
        `;
        statusIndicator.style.display = 'flex';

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
                let lastHeight = document.body.scrollHeight;
                let unchanged = 0;
                const maxUnchanged = 3; // Stop if height doesn't change for 3 consecutive checks

                const scrollInterval = setInterval(() => {
                    window.scrollTo(0, document.body.scrollHeight);
                    
                    // Check if we've reached the bottom by comparing heights
                    const newHeight = document.body.scrollHeight;
                    if (newHeight === lastHeight) {
                        unchanged++;
                        if (unchanged >= maxUnchanged) {
                            clearInterval(scrollInterval);
                            window.scrollTo(0, 0); // Scroll back to top
                            scrollResolve();
                        }
                    } else {
                        unchanged = 0;
                        lastHeight = newHeight;
                    }
                }, 500); // Reduced interval to 500ms
            });
        };

        // Main extraction process
        scrollToBottom()
            .then(() => {
                const channels = extractChannelNames();
                console.log(`[yt-channels] Extracted ${channels.length} channels`);

                // Update status to show extraction progress
                statusIndicator.innerHTML = `
                    <span style="font-weight: bold;">📝</span>
                    <span>Found ${channels.length} channels, updating whitelist...</span>
                `;

                // Directly update the whitelist with new channels
                chrome.storage.local.get('yt-channels-whitelist', (data) => {
                    const currentWhitelist = new Set(data['yt-channels-whitelist'] || []);
                    let newChannelsCount = 0;

                    // Add new channels to the set
                    channels.forEach(channel => {
                        if (!currentWhitelist.has(channel)) {
                            currentWhitelist.add(channel);
                            newChannelsCount++;
                        }
                    });

                    if (newChannelsCount === 0) {
                        statusIndicator.innerHTML = `
                            <span style="font-weight: bold;">ℹ️</span>
                            <span>No new channels to add</span>
                            <span style="margin-left: 10px;">Total: ${currentWhitelist.size} channels</span>
                        `;
                        setTimeout(() => {
                            statusIndicator.style.display = 'none';
                        }, 3000);
                        resolve(channels);
                        return;
                    }

                    // Convert Set back to array and save
                    const updatedWhitelist = Array.from(currentWhitelist);
                    chrome.storage.local.set({ 'yt-channels-whitelist': updatedWhitelist }, () => {
                        if (chrome.runtime.lastError) {
                            console.error('[yt-channels] Error updating whitelist:', chrome.runtime.lastError);
                            statusIndicator.innerHTML = `
                                <span style="font-weight: bold;">❌</span>
                                <span>Error updating whitelist</span>
                            `;
                            setTimeout(() => {
                                statusIndicator.style.display = 'none';
                            }, 3000);
                            reject(chrome.runtime.lastError);
                            return;
                        }

                        // Show success status
                        statusIndicator.innerHTML = `
                            <span style="font-weight: bold;">✅</span>
                            <span>Added ${newChannelsCount} new channels</span>
                            <span style="margin-left: 10px;">Total: ${updatedWhitelist.length}</span>
                        `;
                        
                        setTimeout(() => {
                            statusIndicator.style.display = 'none';
                        }, 3000);
                        
                        resolve(channels);
                    });
                });
            })
            .catch(error => {
                console.error('[yt-channels] Channel extraction error:', error);
                statusIndicator.innerHTML = `
                    <span style="font-weight: bold;">❌</span>
                    <span>Error processing channels</span>
                `;
                setTimeout(() => {
                    statusIndicator.style.display = 'none';
                }, 3000);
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
