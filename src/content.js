// Content script for yt-channels Chrome extension
// Detects and parses video elements and extracts channel info

// Global configuration variables
let WHITELIST = [];
let BLACKLIST = [];
let HIDE_SHORTS = false;
let HIDE_SPONSORED = true;
let HIDE_PLAYABLES = false;
let NON_WHITELIST_PERCENTAGE = 0;
let FILTER_SETTINGS_INITIALIZED = false;

/**
 * Fetch settings from background script
 * @returns {Promise<void>}
 */
function fetchExtensionSettings() {
    return new Promise((resolve) => {
        chrome.storage.local.get([
            'yt-channels-whitelist',
            'yt-channels-blacklist',
            'yt-channels-hide-shorts',
            'yt-channels-hide-sponsored',
            'yt-channels-hide-playables',
            'yt-channels-non-whitelist-percentage'
        ], (data) => {
            WHITELIST = data['yt-channels-whitelist'] || [];
            BLACKLIST = data['yt-channels-blacklist'] || [];
            HIDE_SHORTS = data['yt-channels-hide-shorts'] || false;
            HIDE_SPONSORED = data['yt-channels-hide-sponsored'] !== false;
            HIDE_PLAYABLES = data['yt-channels-hide-playables'] || false;
            NON_WHITELIST_PERCENTAGE = data['yt-channels-non-whitelist-percentage'] || 0;
            FILTER_SETTINGS_INITIALIZED = true;
            resolve();
        });
    });
}

/**
 * Wait for page to be fully loaded and log video count
 * @returns {Promise<number>} Number of videos on the page
 */
function waitForPageAndCountVideos() {
    return new Promise((resolve) => {
        // Use MutationObserver to detect when page content is loaded
        const observer = new MutationObserver((mutations, obs) => {
            const videos = getVideoElements();
            
            if (videos.length > 0) {
                // console.log(`[yt-channels] Page is ready. Total videos detected: ${videos.length}`);
                
                // Disconnect observer after finding videos
                obs.disconnect();
                resolve(videos.length);
            }
        });

        // Start observing the entire document
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });

        // Fallback: if no videos found after 5 seconds, resolve anyway
        setTimeout(() => {
            const videos = getVideoElements();
            // console.log(`[yt-channels] Timeout reached. Total videos detected: ${videos.length}`);
            resolve(videos.length);
        }, 5000);
    });
}

// Automatically run video count detection when script loads
async function initializeVideoFiltering() {
    // Fetch settings first
    await fetchExtensionSettings();

    // Wait for page and count videos
    await waitForPageAndCountVideos();

    // Run filtering
    const filteredVideos = filterVideosByWhitelist();
}

// Start the filtering process
initializeVideoFiltering();

// Add MutationObserver to handle dynamically loaded content
function setupDynamicContentObserver() {
    const observer = new MutationObserver((mutations) => {
        const addedNodes = mutations.some(mutation => 
            Array.from(mutation.addedNodes).some(node => 
                node.nodeType === Node.ELEMENT_NODE && 
                (node.matches('ytd-rich-item-renderer') || node.querySelector('ytd-rich-item-renderer'))
            )
        );

        if (addedNodes) {
            // console.log('[yt-channels] Dynamic content detected, re-running filtering');
            filterVideosByWhitelist();
        }
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });
}

// Initialize dynamic content observer
setupDynamicContentObserver();

/**
 * Continuously monitor and filter videos
 */
function setupContinuousVideoFiltering() {
    let lastVideoCount = 0;
    let filterInterval;

    function performContinuousFiltering() {
        const videos = getVideoElements();
        
        // Only filter if new videos have been added
        if (videos.length !== lastVideoCount) {
            // console.log(`[yt-channels] Continuous filtering triggered. Total videos: ${videos.length}`);
            filterVideosByWhitelist();
            lastVideoCount = videos.length;
        }
    }

    // Initial filtering
    filterVideosByWhitelist();

    // Set up interval-based filtering
    filterInterval = setInterval(performContinuousFiltering, 2000); // Check every 2 seconds

    // Add scroll event listener for additional filtering
    window.addEventListener('scroll', () => {
        // Debounce scroll event
        clearTimeout(window.scrollFilterTimeout);
        window.scrollFilterTimeout = setTimeout(performContinuousFiltering, 500);
    });

    // Mutation observer for dynamic content
    const observer = new MutationObserver((mutations) => {
        const addedNodes = mutations.some(mutation => 
            Array.from(mutation.addedNodes).some(node => 
                node.nodeType === Node.ELEMENT_NODE && 
                (node.matches('ytd-rich-item-renderer') || node.querySelector('ytd-rich-item-renderer'))
            )
        );

        if (addedNodes) {
            // console.log('[yt-channels] Dynamic content detected, triggering filtering');
            performContinuousFiltering();
        }
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    // Cleanup function (if needed)
    return {
        stop: () => {
            clearInterval(filterInterval);
            observer.disconnect();
        }
    };
}

// Dedicated function to hide sponsored videos
function hideSponsoredVideos() {
    // Find all rich item renderers
    const richItemRenderers = document.querySelectorAll('.ytd-rich-item-renderer');
    
    let sponsoredVideosHidden = 0;

    richItemRenderers.forEach(renderer => {
        // Check for ad slot renderer
        const adSlot = renderer.querySelector('.ytd-ad-slot-renderer');
        
        if (adSlot) {
            // Multiple hiding techniques
            renderer.style.display = 'none';
            renderer.style.visibility = 'hidden';
            renderer.style.height = '0';
            renderer.style.opacity = '0';
            renderer.style.overflow = 'hidden';

            sponsoredVideosHidden++;
        }
    });

    if (sponsoredVideosHidden > 0) {
        // console.log(`[yt-channels] Hidden ${sponsoredVideosHidden} sponsored videos`);
    }
}

// Start periodic sponsored video hiding
function setupSponsoredVideoHiding() {
    // Remove sponsored videos immediately on page load
    hideSponsoredVideos();

    // Periodically check and remove sponsored videos every 3 seconds
    setInterval(hideSponsoredVideos, 3000);
}

function removeYouTubeShorts() {
    // Comprehensive selectors for YouTube Shorts
    const shortsSelectors = [
        'ytd-rich-shelf-renderer[is-shorts]',  // Shorts shelf on homepage
        'ytd-reel-shelf-renderer',             // Reel/Shorts renderer
        '[is-shorts]',                         // Generic Shorts attribute
        '#shorts-container',                   // Specific Shorts container
        'ytd-video-renderer[is-shorts]'        // Individual Shorts video renderer
    ];

    let removedShortsCount = 0;

    // Iterate through each selector and remove matching elements
    shortsSelectors.forEach(selector => {
        const shortsElements = document.querySelectorAll(selector);
        
        shortsElements.forEach(element => {
            // Multiple methods to ensure complete removal
            element.style.display = 'none';
            element.style.visibility = 'hidden';
            element.style.opacity = '0';
            element.remove();
            
            removedShortsCount++;
        });
    });

    // Log removal statistics if any Shorts were found
    if (removedShortsCount > 0) {
        // console.log(`[yt-channels] Removed ${removedShortsCount} Shorts sections`);
    }
}

// Set up periodic Shorts removal
function setupShortsRemoval() {
    // Remove Shorts immediately on page load
    removeYouTubeShorts();

    // Periodically check and remove Shorts every 3 seconds
    setInterval(removeYouTubeShorts, 3000);
}

/**
 * Hide YouTube Playables (mini-games)
 */
function hideYouTubePlayables() {
    if (!HIDE_PLAYABLES) return;

    const playableSelectors = [
        'ytd-rich-shelf-renderer[is-playable]',  // Playable shelf
        'ytd-rich-item-renderer[is-playable]',   // Individual playable items
        '[data-is-playable="true"]',            // Generic playable attribute
        'ytd-game-details-renderer',            // Game details section
        'ytd-mini-game-renderer',               // Mini game renderer
        '[aria-label*="Play game"]'             // Play game buttons
    ];

    playableSelectors.forEach(selector => {
        const elements = document.querySelectorAll(selector);
        elements.forEach(element => {
            element.style.display = 'none';
            element.remove(); // Completely remove the element
        });
    });
}

// Set up periodic playables hiding
function setupPlayablesHiding() {
    if (!HIDE_PLAYABLES) return;

    // Hide playables immediately
    hideYouTubePlayables();

    // Periodically check and hide playables every 2 seconds
    setInterval(hideYouTubePlayables, 2000);
}

// Start continuous filtering when the script loads
setupSponsoredVideoHiding();
setupShortsRemoval();
setupPlayablesHiding();
const videoFilterManager = setupContinuousVideoFiltering();

// Start sponsored video hiding
const sponsoredVideoHider = setupSponsoredVideoHiding();


/**
 * Utility to get all video items on the YouTube homepage/feed.
 * This targets the main feed, but selectors may need adjustment for other YouTube layouts.
 */
function getVideoElements() {
    // Comprehensive list of video selectors
    const videoSelectors = [
        // Primary YouTube video renderers
        'ytd-video-renderer',
        'ytd-rich-item-renderer',
        'ytd-grid-video-renderer',
        'ytd-compact-video-renderer',
        'ytd-playlist-video-renderer',
        'ytd-channel-video-renderer',
        'ytd-reel-item-renderer',

        // Nested content selectors
        '#contents ytd-rich-item-renderer',
        '#contents ytd-video-renderer',
        '.ytd-two-column-browse-results-renderer ytd-grid-video-renderer',
        
        // Fallback and generic selectors
        '[data-ytid] ytd-thumbnail',
        'a[href*="/watch?v="] ytd-thumbnail',
        'a[href*="/shorts/"] ytd-thumbnail',
        'div[class*="video-renderer"]',
        'div[class*="grid-video-renderer"]',

        // More aggressive selectors
        'ytd-browse ytd-grid-renderer ytd-grid-video-renderer',
        'ytd-section-list-renderer ytd-grid-renderer ytd-grid-video-renderer',
        'ytd-browse #contents ytd-grid-video-renderer',
        'ytd-browse #contents ytd-rich-item-renderer',
        'ytd-browse #contents ytd-video-renderer'
    ];
    
    const videos = [];
    const uniqueVideos = new Set();

    videoSelectors.forEach(selector => {
        try {
            const found = document.querySelectorAll(selector);
            found.forEach(video => {
                // Relaxed video detection
                const videoLink = video.querySelector('a[href*="/watch?v="]') || 
                                  video.querySelector('a[href*="/shorts/"]') || 
                                  video.closest('a[href*="/watch?v="]') || 
                                  video.closest('a[href*="/shorts/"]');
                
                // More lenient unique video identification
                if (videoLink) {
                    const videoKey = videoLink.href || videoLink.getAttribute('href');
                    
                    // Ensure we don't add exact duplicates
                    if (videoKey && !uniqueVideos.has(videoKey)) {
                        uniqueVideos.add(videoKey);
                        videos.push(video);
                    }
                } else {
                    // Fallback: add the video if it looks like a video element
                    const hasTitle = video.querySelector('#video-title, .title');
                    const hasThumbnail = video.querySelector('ytd-thumbnail, img[src*="/vi/"]');
                    
                    if (hasTitle || hasThumbnail) {
                        videos.push(video);
                    }
                }
            });
        } catch (e) {
            console.debug(`Error processing selector: ${selector}`, e);
        }
    });

    return videos;
}

/**
 * Extracts channel name or channel ID from a video element.
 * Returns { channelName, channelUrl }
 */
function extractChannelInfo(videoElem) {
    // Ultra-comprehensive channel name and URL extraction
    const channelSelectors = [
        // Primary selectors
        'a.yt-simple-endpoint.style-scope.yt-formatted-string',
        'yt-formatted-string.ytd-channel-name a',
        '.ytd-channel-name a',
        '[href^="/channel/"]',
        '[href^="/c/"]',
        
        // Additional fallback selectors
        '.channel-title',
        '.ytd-channel-name',
        'a[href*="/channel/"]',
        
        // Fallback selectors
        'a[href*="/channel/"]',
        'a[href*="/user/"]',
        '.yt-simple-endpoint.style-scope.ytd-channel-name',
        
        // More aggressive selectors
        'a[title]',
        '.yt-simple-endpoint',
        'a[href*="/@"]'
    ];

    // Normalization function
    const normalizeChannelName = (name) => {
        return name
            .trim()
            .toLowerCase()
            .replace(/[^\w\s]/gi, '')
            .replace(/\s+/g, ' ');
    };

    // Try multiple extraction strategies
    for (const selector of channelSelectors) {
        const channelLink = videoElem.querySelector(selector);
        if (channelLink) {
            const channelName = normalizeChannelName(
                channelLink.textContent.trim() || 
                channelLink.getAttribute('title') || 
                channelLink.getAttribute('aria-label') || 
                ''
            );
            
            const channelUrl = channelLink.href || 
                              channelLink.getAttribute('href') || 
                              '';
            
            // More flexible validation
            if (channelName && channelName.length > 0 && channelName.length < 100) {
                // console.log(`[yt-channels] Extracted channel: ${channelName} (${channelUrl})`);
                return { channelName, channelUrl };
            }
        }
    }
    
    // Fallback logging with more context
    // console.log('[yt-channels] Could not extract channel info from video element', {
    //     outerHTML: videoElem.outerHTML,
    //     textContent: videoElem.textContent
    // });
    
    return {
        channelName: 'Unknown Channel',
        channelUrl: ''
    };
}

// Utility function to hide videos
function hideVideo(video, reason) {
    // Multiple methods to hide videos
    video.style.display = 'none';
    video.style.visibility = 'hidden';
    video.style.opacity = '0';
    video.style.height = '0';
    // console.log(`[yt-channels] ${reason}`);
}

function isSubscribedChannel(videoElem) {
    // Look for subscribed channel indicators in the video element
    const subscribedSelectors = [
        '[aria-label*="Subscribed"]',
        '.badge-style-type-subscribed',
        '.ytd-video-renderer .ytd-channel-name[subscribed]',
        '.ytd-rich-item-renderer .ytd-channel-name[subscribed]',
        '[title*="Subscribed"]',
        '[aria-label*="Unsubscribe"]'
    ];

    return subscribedSelectors.some(selector => 
        videoElem.querySelector(selector) !== null
    );
}

function filterVideosByWhitelist() {
    // Ensure status indicator is created
    const existingIndicator = document.getElementById('yt-channels-status-indicator');
    if (!existingIndicator) {
        createExtensionStatusIndicator();
    }

    console.log('[yt-channels] filterVideosByWhitelist called: ', WHITELIST);
    // Only filter on specific YouTube pages
    const allowedPaths = [
        '/',
        '/feed/trending',
        '/feed/recommended'
    ];

    const currentPath = window.location.pathname;
    console.log('[yt-channels] currentPath: ', currentPath);
    const isAllowedPage = allowedPaths.some(path => currentPath === path);
    console.log('[yt-channels] isAllowedPage: ', isAllowedPage)

    // If not on an allowed page, return all videos
    if (!isAllowedPage) {
        return getVideoElements();
    }

    console.log('[yt-channels] whitelist: ', WHITELIST);
    const videos = getVideoElements();
    const filterStats = {
        totalVideos: videos.length,
        whitelistedVideos: 0,
        removedVideos: 0,
        extractionFailures: 0
    };

    // Collect non-whitelisted videos for random selection
    const nonWhitelistedVideos = [];
    const processedVideos = [];

    // Get random percentage from storage
    chrome.storage.local.get('yt-channels-non-whitelist-percentage', (data) => {
        const randomPercentage = data['yt-channels-non-whitelist-percentage'] || 0;

        videos.forEach(video => {
            try {
                // Check if video is in breaking news section
                const isInBreakingNews = video.closest('[role="region"][aria-label*="Breaking news"]') !== null;
                
                if (isInBreakingNews) {
                    // Keep breaking news videos visible
                    video.style.display = '';
                    video.style.visibility = 'visible';
                    video.removeAttribute('data-yt-channels-hidden');
                    filterStats.whitelistedVideos++;
                    processedVideos.push(video);
                    return;
                }

                const channelInfo = extractChannelInfo(video);
                console.log(`[yt-channels] Extracted channel: ${channelInfo.channelName}`);

                const isWhitelisted = WHITELIST.some(whitelistItem => 
                    channelInfo.channelName.toLowerCase().includes(whitelistItem.toLowerCase())
                );

                if (isWhitelisted) {
                    // Keep whitelisted videos visible
                    video.style.display = '';
                    video.style.visibility = 'visible';
                    video.removeAttribute('data-yt-channels-hidden');
                    video.removeAttribute('data-yt-channels-random');
                    filterStats.whitelistedVideos++;
                    processedVideos.push(video);
                } else {
                    // Add to non-whitelisted collection for random selection
                    nonWhitelistedVideos.push(video);
                }
            } catch (error) {
                console.error('[yt-channels] Error processing video:', error);
                filterStats.extractionFailures++;
            }
        });

        // Handle random showing of non-whitelisted videos
        if (randomPercentage > 0 && nonWhitelistedVideos.length > 0) {
            const numToShow = Math.ceil(nonWhitelistedVideos.length * (randomPercentage / 100));
            
            // Shuffle array and take first n elements
            const shuffled = nonWhitelistedVideos.sort(() => 0.5 - Math.random());
            const selectedVideos = shuffled.slice(0, numToShow);
            const hiddenVideos = shuffled.slice(numToShow);

            // Show selected videos
            selectedVideos.forEach(video => {
                video.style.display = '';
                video.style.visibility = 'visible';
                video.removeAttribute('data-yt-channels-hidden');
                video.setAttribute('data-yt-channels-random', 'true');
                filterStats.whitelistedVideos++; // Count as whitelisted for stats
                processedVideos.push(video);
            });

            // Hide remaining videos
            hiddenVideos.forEach(video => {
                video.style.display = 'none';
                video.style.visibility = 'hidden';
                video.setAttribute('data-yt-channels-hidden', 'true');
                video.removeAttribute('data-yt-channels-random');
                filterStats.removedVideos++;
            });
        } else {
            // Hide all non-whitelisted videos if percentage is 0
            nonWhitelistedVideos.forEach(video => {
                video.style.display = 'none';
                video.style.visibility = 'hidden';
                video.setAttribute('data-yt-channels-hidden', 'true');
                video.removeAttribute('data-yt-channels-random');
                filterStats.removedVideos++;
            });
        }

        // Optional: Log filtering statistics
        console.log('[yt-channels] Filtering Results:', filterStats);

        // Update status indicator
        updateExtensionStatusIndicator();
    });

    return processedVideos;
}

/**
 * Filters videos based on whitelist
 * @param {Array} videos - List of video elements
 * @returns {Array} Filtered list of videos
 */
// Example: Log all channels found on the page
function logAllChannels() {
    const videos = getVideoElements();
    const channels = [];

    videos.forEach(function(video) {
        const channelInfo = extractChannelInfo(video);
        if (channelInfo && channelInfo.channelName !== 'Unknown Channel') {
            channels.push(channelInfo);
        }
    });

    // console.log('[yt-channels] Channels found on page:', {
    //     totalChannels: channels.length,
    //     channelList: channels
    // });

    return channels;
}

/**
 * Detect sponsored videos on YouTube
 * @param {HTMLElement} videoElem - The video element to check
 * @returns {boolean} True if the video is sponsored, false otherwise
 */
function checkIfSponsoredVideo(videoElem) {
    // Comprehensive sponsored video detection
    function findElementWithText(elem, texts) {
        // Ensure texts is always an array
        const textList = Array.isArray(texts) ? texts : [texts];

        // Recursively search for elements containing specific text
        const checkText = (text) => {
            if (!text) return false;
            const lowerText = text.toLowerCase();
            return elem.textContent && elem.textContent.toLowerCase().includes(lowerText);
        };

        // Check current element
        if (textList.some(checkText)) {
            return true;
        }

        // Check child elements
        for (const child of elem.children) {
            if (findElementWithText(child, textList)) {
                return true;
            }
        }

        return false;
    }

    // Comprehensive list of sponsored indicators
    const sponsoredIndicators = [
        // Specific ad slot detection
        (elem) => {
            // Check if the video is inside a rich item renderer with an ad slot
            const richItemRenderer = elem.closest('.ytd-rich-item-renderer');
            if (richItemRenderer) {
                const adSlot = richItemRenderer.querySelector('.ytd-ad-slot-renderer');
                if (adSlot) return true;
            }
            return false;
        },

        // Text-based checks
        (elem) => findElementWithText(elem, [
            'sponsored', 
            'ad', 
            'promoted', 
            'advertisement'
        ]),
        
        // Attribute-based checks
        (elem) => {
            const ariaLabel = elem.getAttribute('aria-label') || '';
            const classList = elem.getAttribute('class') || '';
            
            return [
                'sponsored', 
                'ad', 
                'promoted', 
                'advertisement'
            ].some(indicator => 
                ariaLabel.toLowerCase().includes(indicator) || 
                classList.toLowerCase().includes(indicator)
            );
        },
        
        // Selector-based checks
        (elem) => {
            const sponsoredSelectors = [
                '[aria-label*="Sponsored"]',
                '.sponsored-label',
                '.badge-style-type-sponsored',
                '[data-is-paid-brand-placement="true"]',
                '.ytd-ad-slot-renderer'
            ];
            return sponsoredSelectors.some(selector => elem.querySelector(selector) !== null);
        }
    ];

    // Check video element and its children
    const isSponsored = sponsoredIndicators.some(check => {
        // Check the video element itself
        if (check(videoElem)) return true;
        
        // Check immediate children
        return Array.from(videoElem.children).some(check);
    });

    return isSponsored;
}

// Wait for page to fully load before first filtering
function initializeExtension() {
    console.log('[yt-channels] Initializing extension');
    
    // Ensure page is fully loaded
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            console.log('[yt-channels] DOM fully loaded');
            filterVideosByWhitelist();
            setupInfiniteScrollObserver();
        });
    } else {
        console.log('[yt-channels] Page already loaded');
        filterVideosByWhitelist();
        setupInfiniteScrollObserver();
    }
}

// Throttle filtering to avoid excessive calls
let filterTimeout = null;
function scheduleFiltering() {
    if (filterTimeout) clearTimeout(filterTimeout);
    filterTimeout = setTimeout(() => {
        filterVideosByWhitelist();
    }, 300); // Adjust delay as needed
}

// Set up MutationObserver for infinite scroll
function setupInfiniteScrollObserver() {
    // Multiple potential target nodes for different YouTube layouts
    const targetSelectors = [
        '#contents.ytd-section-list-renderer',
        '#contents.ytd-browse',
        'ytd-section-list-renderer',
        '#primary'
    ];

    let targetNode = null;
    for (const selector of targetSelectors) {
        targetNode = document.querySelector(selector);
        if (targetNode) break;
    }
    
    if (!targetNode) {
        console.warn('[yt-channels] Could not find content container for MutationObserver');
        return;
    }

    console.log('[yt-channels] Setting up MutationObserver on:', targetNode);

    // More efficient configuration
    const config = { 
        childList: true,  // Observe direct children
        subtree: true,    // Observe all descendants
        attributes: false // Don't observe attribute changes
    };

    // Debounce filtering to reduce unnecessary calls
    let debounceTimer = null;
    const debouncedFiltering = () => {
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            console.log('[yt-channels] Applying delayed filtering');
            filterVideosByWhitelist();
        }, 500); // 500ms delay to reduce rapid successive calls
    };

    // Callback function to execute when mutations are observed
    const callback = function(mutationsList) {
        // Check if mutations include new video-like elements
        const hasVideoMutations = mutationsList.some(mutation => 
            mutation.type === 'childList' && 
            Array.from(mutation.addedNodes).some(node => 
                node.nodeType === Node.ELEMENT_NODE && 
                (node.matches('ytd-rich-item-renderer') || node.querySelector('a[href*="/watch?v="]'))
            )
        );

        if (hasVideoMutations) {
            console.log('[yt-channels] Detected potential video content changes');
            debouncedFiltering();
        }
    };

    // Create and start the observer
    const observer = new MutationObserver(callback);
    observer.observe(targetNode, config);

    console.log('[yt-channels] MutationObserver started successfully');
}

// Initialize the extension
initializeExtension();

// Create floating extension status indicator
function createExtensionStatusIndicator() {
    // Remove any existing indicator
    const existingIndicator = document.getElementById('yt-channels-status-indicator');
    if (existingIndicator) {
        existingIndicator.remove();
    }

    // Create indicator element
    const indicator = document.createElement('div');
    indicator.id = 'yt-channels-status-indicator';
    indicator.innerHTML = `
        <div class="status-content">
            <div class="status-item">
                <span class="label">Whitelisted:</span>
                <span id="whitelisted-channels-count"></span>
            </div>
            <div class="status-item">
                <span class="label">Hidden: </span>
                <span id="hidden-videos-count"></span>
            </div>
            <div class="status-item">
                <span class="label">Randomly show:</span>
                <span id="random-videos-percentage"></span>
            </div>
            <div class="hint-container">
                <a href="#" class="hint-link">Import from subscribed channels</a>
                <span>?</span>
            </div>
            <div class="settings-container">
                <a href="#" class="settings-link" title="Extension Settings">⚙️</a>
            </div>
        </div>
    `;

    // Add to body
    document.body.appendChild(indicator);
    
    // Add click handler for the hint link
    const hintLink = indicator.querySelector('.hint-link');
    if (hintLink) {
        hintLink.addEventListener('click', (e) => {
            e.preventDefault();
            window.location.href = '/feed/channels';
        });
    }

    // Add click handler for the settings link
    const settingsLink = indicator.querySelector('.settings-link');
    if (settingsLink) {
        settingsLink.addEventListener('click', (e) => {
            e.preventDefault();
            chrome.runtime.sendMessage({ action: 'openOptionsPage' });
        });
    }

    // Initial update
    updateExtensionStatusIndicator();

    return indicator;
}

// Update status indicator
function updateExtensionStatusIndicator() {
    const indicator = document.getElementById('yt-channels-status-indicator');
    if (!indicator) return;

    // Get whitelist count and random percentage from storage
    chrome.storage.local.get([
        'yt-channels-whitelist', 
        'yt-channels-non-whitelist-percentage'
    ], (data) => {
        const whitelist = data['yt-channels-whitelist'] || [];
        const whitelistCount = whitelist.length;
        const randomPercentage = data['yt-channels-non-whitelist-percentage'] || 0;
        
        // Update normal status display
        const statusContent = indicator.querySelector('.status-content');
        const hintContainer = indicator.querySelector('.hint-container');
        
        if (whitelistCount === 0) {
            // Show hint for empty whitelist
            if (statusContent) statusContent.style.display = 'none';
            if (hintContainer) {
                hintContainer.style.display = 'flex';
            }
        } else {
            // Show normal status
            if (statusContent) {
                statusContent.style.display = 'flex';
                const whitelistCountElem = indicator.querySelector('#whitelisted-channels-count');
                if (whitelistCountElem) {
                    whitelistCountElem.textContent = `${whitelistCount} Channels`;
                }
                
                // Count hidden and random videos
                const hiddenVideos = document.querySelectorAll('[data-yt-channels-hidden="true"]');
                const hiddenVideosCountElem = indicator.querySelector('#hidden-videos-count');
                if (hiddenVideosCountElem) {
                    hiddenVideosCountElem.textContent = `${hiddenVideos.length}`;
                }

                // Always show random percentage
                const randomPercentageElem = indicator.querySelector('#random-videos-percentage');
                if (randomPercentageElem) {
                    randomPercentageElem.textContent = `${randomPercentage}%`;
                }
            }
            if (hintContainer) hintContainer.style.display = 'none';
        }
        
        // Only show on relevant pages
        const isRelevantPage = window.location.pathname === '/' || 
                             window.location.pathname === '/feed/subscriptions' ||
                             window.location.pathname === '/feed/trending';
        indicator.style.display = isRelevantPage ? 'flex' : 'none';
    });
}

// Create indicator when script loads and after DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', createExtensionStatusIndicator);
} else {
    createExtensionStatusIndicator();
}

// Listen for whitelist changes
chrome.storage.onChanged.addListener((changes, namespace) => {
    if (changes['yt-channels-whitelist']) {
        updateExtensionStatusIndicator();
    }
});

// Add blacklist icon style
const style = document.createElement('style');
style.textContent = `
    .blacklist-icon {
        cursor: pointer;
        margin-right: 4px;
        opacity: 0.7;
        transition: opacity 0.2s;
    }
    .blacklist-icon:hover {
        opacity: 1;
    }
`;
document.head.appendChild(style);

/**
 * Add blacklist icon to a video card
 * @param {HTMLElement} videoCard 
 * @param {string} channelName 
 */
function addBlacklistIcon(videoCard, channelName) {
    const channelElement = videoCard.querySelector('#channel-name, #text > a');
    if (!channelElement || channelElement.querySelector('.blacklist-icon')) return;

    const icon = document.createElement('span');
    icon.className = 'blacklist-icon';
    icon.textContent = '❌';
    icon.title = 'Add to blacklist';
    icon.style.fontSize = '12px';

    icon.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();

        chrome.storage.local.get('yt-channels-blacklist', (data) => {
            const blacklist = data['yt-channels-blacklist'] || [];
            if (!blacklist.includes(channelName)) {
                blacklist.push(channelName);
                chrome.storage.local.set({ 'yt-channels-blacklist': blacklist }, () => {
                    BLACKLIST = blacklist;
                    videoCard.style.display = 'none';
                });
            }
        });
    });

    channelElement.insertBefore(icon, channelElement.firstChild);
}

/**
 * Check if a video should be hidden based on channel and settings
 * @param {HTMLElement} videoCard 
 * @returns {boolean}
 */
function shouldHideVideo(videoCard) {
    const channelElement = videoCard.querySelector('#channel-name, #text > a');
    if (!channelElement) return false;

    const channelName = channelElement.textContent.trim();

    // Always hide blacklisted channels
    if (BLACKLIST.includes(channelName)) {
        return true;
    }

    // Check if it's in breaking news section
    const breakingNewsSection = videoCard.closest('ytd-rich-section-renderer');
    if (breakingNewsSection) {
        const sectionTitle = breakingNewsSection.querySelector('#title');
        if (sectionTitle && sectionTitle.textContent.toLowerCase().includes('breaking news')) {
            return false;
        }
    }

    // If not in whitelist, add blacklist icon
    if (!WHITELIST.includes(channelName)) {
        addBlacklistIcon(videoCard, channelName);

        // Apply random showing based on percentage
        if (NON_WHITELIST_PERCENTAGE > 0) {
            return Math.random() * 100 > NON_WHITELIST_PERCENTAGE;
        }
        return true;
    }

    return false;
}