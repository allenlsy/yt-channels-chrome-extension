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
 * Check if the current page is a YouTube Shorts page
 * @returns {boolean} True if on a YouTube Shorts page, false otherwise
 */
function isYouTubeShortsPage() {
    // Check for various YouTube Shorts URL patterns
    const currentPath = window.location.pathname;
    const currentHref = window.location.href;
    
    // Common YouTube Shorts URL patterns
    const shortsPatterns = [
        '/shorts/',           // Standard shorts path
        '/watch?v=',          // Video watch page (may contain shorts)
        '/youtube.com/shorts/', // Direct shorts URL
        '/youtu.be/'          // YouTube short video URLs
    ];
    
    // More comprehensive check using regex patterns
    const shortsRegexPatterns = [
        /^\/shorts\/.*/,      // /shorts/ followed by anything
        /^\/watch\?v=[^&]*&list=shorts/, // Shorts in playlist
        /\/youtube\.com\/shorts\//,  // Direct YouTube shorts URLs
        /\/youtu\.be\/.*/,    // YouTube short video URLs (youtu.be)
        /^\/watch\?v=[^&]*&.*shorts/, // Shorts in query parameters
        /\/shorts\/[A-Za-z0-9_-]{11}/, // YouTube Shorts video IDs (11 character IDs)
    ];
    
    // Check if any of the patterns match in path or href
    const isShortsPath = shortsPatterns.some(pattern =>
        currentPath.includes(pattern) ||
        currentHref.includes(pattern)
    );
    
    const isShortsRegex = shortsRegexPatterns.some(pattern =>
        pattern.test(currentPath) ||
        pattern.test(currentHref)
    );
    
    // Additional check for YouTube Shorts URLs using URL object
    try {
        const url = new URL(currentHref);
        const isYouTubeShorts =
            (url.hostname.includes('youtube.com') && url.pathname.startsWith('/shorts/')) ||
            (url.hostname.includes('youtu.be') && url.pathname.startsWith('/shorts/'));
        
        if (isYouTubeShorts) {
            return true;
        }
    } catch (e) {
        // If URL parsing fails, continue with other checks
    }
    
    return isShortsPath || isShortsRegex;
}

/**
 * Update body attribute to indicate if we're on a Shorts page
 * This allows CSS to conditionally apply styles
 */
function updateShortsPageAttribute() {
    const isShorts = isYouTubeShortsPage();
    if (isShorts) {
        document.body.setAttribute('data-yt-shorts-page', 'true');
        console.log('[yt-channels] Set data-yt-shorts-page attribute - CSS hiding disabled');
    } else {
        document.body.removeAttribute('data-yt-shorts-page');
        console.log('[yt-channels] Removed data-yt-shorts-page attribute - CSS hiding enabled');
    }
}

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
    // Don't do anything on shorts pages
    if (isYouTubeShortsPage()) {
        return;
    }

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

        // Don't do anything on shorts pages
    if (isYouTubeShortsPage()) {
        console.log('[yt-channels] Shorts page detected, skipping filtering');
        return;
    }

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
    // Don't do anything on shorts pages
    if (isYouTubeShortsPage()) {
        return;
    }

    // Find all rich item renderers
    const richItemRenderers = document.querySelectorAll('.ytd-rich-item-renderer');
    
    let sponsoredVideosHidden = 0;

    richItemRenderers.forEach(renderer => {
        // Check for ad slot renderer
        const adSlot = renderer.querySelector('.ytd-ad-slot-renderer');
        
        if (adSlot) {
            console.log(`[yt-channels] hideSponsoredVideos() - About to hide sponsored video element:`, renderer);
            // Multiple hiding techniques
            renderer.style.display = 'none';
            renderer.style.visibility = 'hidden';
            renderer.style.height = '0';
            renderer.style.opacity = '0';
            renderer.style.overflow = 'hidden';
            console.log(`[yt-channels] hideSponsoredVideos() - Sponsored video element hidden`);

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
    // Don't do anything on shorts pages
    if (isYouTubeShortsPage()) {
        console.log('[yt-channels] Shorts page detected, skipping initialization');
        return;
    }

    // Only hide shorts on specific pages, not on shorts pages themselves
    const currentPath = window.location.pathname;
    const isOnShortsPage = isYouTubeShortsPage();
    
    // Don't hide shorts if user is on a shorts page
    if (isOnShortsPage) {
        console.log("[yt-channels] Shorts page detected, skipping removal");
        return;
    }
    
    // Only hide shorts on home page and feed pages
    const allowedPages = ['/', '/feed/subscriptions', '/feed/trending', '/feed/recommended'];
    const isOnAllowedPage = allowedPages.includes(currentPath);
    
    if (!isOnAllowedPage) {
        return;
    }
    
    // Specific selectors for YouTube Shorts sections/shelves only
    // Avoid generic selectors that might affect individual video players
    const shortsSelectors = [
        'ytd-rich-shelf-renderer[is-shorts]',  // Shorts shelf on homepage
        'ytd-reel-shelf-renderer',             // Reel/Shorts renderer
        '#shorts-container',                   // Specific Shorts container
        'ytd-rich-section-renderer:has([aria-label*="Shorts"])', // Shorts sections
        'div[aria-label*="Shorts"]'           // Shorts labeled sections
    ];

    let removedShortsCount = 0;

    // Iterate through each selector and remove matching elements
    shortsSelectors.forEach(selector => {
        const shortsElements = document.querySelectorAll(selector);
        
        shortsElements.forEach(element => {
            console.log(`[yt-channels] removeYouTubeShorts() - About to remove shorts element:`, element, `Selector: ${selector}`);
            // Multiple methods to ensure complete removal
            element.style.display = 'none';
            element.style.visibility = 'hidden';
            element.style.opacity = '0';
            element.remove();
            console.log(`[yt-channels] removeYouTubeShorts() - Shorts element removed`);
            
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
    if (!HIDE_SHORTS) return;
    
    let shortsInterval = null;
    
    // Function to start/stop shorts removal based on current page
    function manageShortsRemoval() {
        const currentPath = window.location.pathname;
        const isOnShortsPage = isYouTubeShortsPage();
        const allowedPages = ['/', '/feed/subscriptions', '/feed/trending', '/feed/recommended'];
        const isOnAllowedPage = allowedPages.includes(currentPath);
        
        // Stop interval if on shorts page or not on allowed page
        if (isOnShortsPage || !isOnAllowedPage) {
            if (shortsInterval) {
                clearInterval(shortsInterval);
                shortsInterval = null;
            }
            return;
        }
        
        // Start interval if not already running and on allowed page
        if (!shortsInterval && isOnAllowedPage) {
            removeYouTubeShorts(); // Run immediately
            shortsInterval = setInterval(removeYouTubeShorts, 3000);
        }
    }
    
    // Initial setup
    manageShortsRemoval();
    
    // Listen for page navigation changes
    let lastPath = window.location.pathname;
    const navigationObserver = new MutationObserver(() => {
        const currentPath = window.location.pathname;
        if (currentPath !== lastPath) {
            lastPath = currentPath;
            // Re-evaluate shorts removal after navigation
            setTimeout(manageShortsRemoval, 500);
        }
    });
    
    navigationObserver.observe(document.body, {
        childList: true,
        subtree: true
    });
}

/**
 * Hide YouTube Playables (mini-games)
 */
function hideYouTubePlayables() {
    if (!HIDE_PLAYABLES) return;

    // Don't do anything on shorts pages
    if (isYouTubeShortsPage()) {
        return;
    }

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
            console.log(`[yt-channels] hideYouTubePlayables() - About to hide playable element:`, element, `Selector: ${selector}`);
            element.style.display = 'none';
            element.remove(); // Completely remove the element
            console.log(`[yt-channels] hideYouTubePlayables() - Playable element removed`);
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
    // Primary selectors for channel name
    const channelSelectors = [
        'ytd-channel-name a.yt-formatted-string',  // Main channel name in video cards
        '#channel-name a.yt-formatted-string',     // Channel name in video details
        'a.ytd-channel-name',                      // Alternative channel name format
        'a[href^="/channel/"]',                    // Channel links
        'a[href^="/c/"]',                          // Custom channel URLs
        'a[href^="/@"]'                           // Handle-based channel URLs
    ];

    // Try each selector in order of preference
    for (const selector of channelSelectors) {
        const channelLink = videoElem.querySelector(selector);
        if (channelLink) {
            // Get channel name from the most reliable source
            const channelName = (
                channelLink.getAttribute('aria-label') ||  // Try aria-label first
                channelLink.textContent ||                 // Then visible text
                ''
            ).replace('Go to channel ', '')               // Clean up aria-label prefix
             .replace(' - Channel', '')                   // Clean up channel suffix
             .trim();                                     // Remove extra spaces

            if (channelName && channelName.length > 0 && channelName.length < 100) {
                console.log(`[yt-channels] Successfully extracted channel name: "${channelName}" using selector: ${selector}`);
                return {
                    channelName,
                    channelUrl: channelLink.href || channelLink.getAttribute('href') || ''
                };
            }
        }
    }
    
    console.warn('[yt-channels] Could not extract channel info from video element');
    return {
        channelName: 'Unknown Channel',
        channelUrl: ''
    };
}

// Utility function to hide videos
function hideVideo(video, reason) {
    console.log(`[yt-channels] hideVideo() - About to hide element:`, video, `Reason: ${reason}`);
    // Multiple methods to hide videos
    video.style.display = 'none';
    video.style.visibility = 'hidden';
    video.style.opacity = '0';
    video.style.height = '0';
    console.log(`[yt-channels] hideVideo() - Element hidden successfully`);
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

function addListIcons(videoCard, channelName) {
    // Don't do anything on shorts pages
    if (isYouTubeShortsPage()) {
        console.log('[yt-channels] Shorts page detected, skipping adding list icons');
        return;
    }

    const channelElement = videoCard.querySelector('#channel-name, #text > a, .ytd-channel-name a');
    if (!channelElement || channelElement.querySelector('.whitelist-icon')) return;

    // Add whitelist (green tick) icon
    const whitelistIcon = document.createElement('span');
    whitelistIcon.className = 'whitelist-icon';
    whitelistIcon.textContent = '✅';
    whitelistIcon.title = 'Add to whitelist';

    whitelistIcon.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();

        chrome.storage.local.get('yt-channels-whitelist', (data) => {
            const whitelist = data['yt-channels-whitelist'] || [];
            if (!whitelist.includes(channelName)) {
                whitelist.push(channelName);
                chrome.storage.local.set({ 'yt-channels-whitelist': whitelist }, () => {
                    WHITELIST = whitelist;
                    // Show the video
                    videoCard.style.display = '';
                    videoCard.style.visibility = 'visible';
                    videoCard.removeAttribute('data-yt-channels-hidden');
                    // Remove both icons
                    whitelistIcon.remove();
                    const blacklistIcon = videoCard.querySelector('.blacklist-icon');
                    if (blacklistIcon) blacklistIcon.remove();
                    updateExtensionStatusIndicator();
                });
            }
        });
    });

    // Add blacklist (cross) icon
    const blacklistIcon = document.createElement('span');
    blacklistIcon.className = 'blacklist-icon';
    blacklistIcon.textContent = '❌';
    blacklistIcon.title = 'Add to blacklist';

    blacklistIcon.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();

        chrome.storage.local.get('yt-channels-blacklist', (data) => {
            const blacklist = data['yt-channels-blacklist'] || [];
            if (!blacklist.includes(channelName)) {
                blacklist.push(channelName);
                chrome.storage.local.set({ 'yt-channels-blacklist': blacklist }, () => {
                    BLACKLIST = blacklist;
                    videoCard.style.display = 'none';
                    videoCard.style.visibility = 'hidden';
                    videoCard.setAttribute('data-yt-channels-hidden', 'true');
                    updateExtensionStatusIndicator();
                });
            }
        });
    });

    // Add icons in order: tick first, then cross
    channelElement.insertBefore(blacklistIcon, channelElement.firstChild);
    channelElement.insertBefore(whitelistIcon, channelElement.firstChild);
}

function filterVideosByWhitelist() {
    // Don't do anything on shorts pages
    if (isYouTubeShortsPage()) {
        console.log('[yt-channels] filterVideosByWhitelist() - Shorts page detected, skipping filtering');
        return getVideoElements();
    }
    
    console.log('[yt-channels] filterVideosByWhitelist() - Starting video filtering');


    // Ensure status indicator is created
    const existingIndicator = document.getElementById('yt-channels-status-indicator');
    if (!existingIndicator) {
        createExtensionStatusIndicator();
    }

    // Don't filter search results
    if (window.location.pathname === '/results') {
        return getVideoElements();
    }

    // Only filter on specific YouTube pages
    const allowedPaths = [
        '/',
        '/feed/trending',
        '/feed/recommended'
    ];

    const currentPath = window.location.pathname;
    const isAllowedPage = allowedPaths.some(path => currentPath === path);

    // If not on an allowed page, return all videos
    if (!isAllowedPage) {
        return getVideoElements();
    }

    const videos = getVideoElements();
    const filterStats = {
        totalVideos: videos.length,
        whitelistedVideos: 0,
        removedVideos: 0
    };

    // Get random percentage from storage
    chrome.storage.local.get('yt-channels-non-whitelist-percentage', (data) => {
        const randomPercentage = data['yt-channels-non-whitelist-percentage'] || 0;

        videos.forEach(video => {
            try {
                const channelInfo = extractChannelInfo(video);
                const channelName = channelInfo.channelName;
                const channelNameLower = channelName.toLowerCase();

                // Check whitelist first
                if (WHITELIST.some(name => name.toLowerCase() === channelNameLower)) {
                    // Show whitelisted videos
                    video.style.display = '';
                    video.style.visibility = 'visible';
                    video.removeAttribute('data-yt-channels-hidden');
                    video.removeAttribute('data-yt-channels-random');
                    filterStats.whitelistedVideos++;
                    return;
                }

                // Then check blacklist
                if (BLACKLIST.some(name => name.toLowerCase() === channelNameLower)) {
                    console.log(`[yt-channels] filterVideosByWhitelist() - Hiding blacklisted video from channel: ${channelName}`, video);
                    // Hide blacklisted videos
                    video.style.display = 'none';
                    video.style.visibility = 'hidden';
                    video.setAttribute('data-yt-channels-hidden', 'true');
                    console.log(`[yt-channels] filterVideosByWhitelist() - Blacklisted video hidden successfully`);
                    filterStats.removedVideos++;
                    return;
                }

                // For non-whitelisted, non-blacklisted videos, apply random logic
                const shouldShow = Math.random() * 100 < randomPercentage;
                if (shouldShow) {
                    // Show video and add both icons
                    video.style.display = '';
                    video.style.visibility = 'visible';
                    video.removeAttribute('data-yt-channels-hidden');
                    video.setAttribute('data-yt-channels-random', 'true');
                    addListIcons(video, channelName);
                    filterStats.whitelistedVideos++; // Count as shown for stats
                } else {
                    console.log(`[yt-channels] filterVideosByWhitelist() - Hiding non-whitelisted video from channel: ${channelName} (random percentage: ${randomPercentage}%)`, video);
                    // Hide video
                    video.style.display = 'none';
                    video.style.visibility = 'hidden';
                    video.setAttribute('data-yt-channels-hidden', 'true');
                    video.removeAttribute('data-yt-channels-random');
                    console.log(`[yt-channels] filterVideosByWhitelist() - Non-whitelisted video hidden successfully`);
                    filterStats.removedVideos++;
                }
            } catch (error) {
                console.error('[yt-channels] Error processing video:', error);
            }
        });

        // Update status indicator
        updateExtensionStatusIndicator();
    });
}

/**
 * Filters videos based on whitelist
 * @param {Array} videos - List of video elements
 * @returns {Array} Filtered list of videos
 */
// Example: Log all channels found on the page
function logAllChannels() {
    // Don't do anything on shorts pages
    if (isYouTubeShortsPage()) {
        return [];
    }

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
    // Don't do anything on shorts pages
    if (isYouTubeShortsPage()) {
        console.log('[yt-channels] initializeExtension() - Shorts page detected, skipping filtering');
        return;
    }
    
    console.log('[yt-channels] Initializing extension');
    
    // Don't initialize on search results page
    if (window.location.pathname === '/results') {
        console.log('[yt-channels] On search results page, skipping initialization');
        return;
    }
    
    // Don't initialize on shorts pages
    if (isYouTubeShortsPage()) {
        console.log('[yt-channels] On shorts page, skipping initialization');
        return;
    }
    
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
    // Don't do anything on shorts pages
    if (isYouTubeShortsPage()) {
        return;
    }

    if (filterTimeout) clearTimeout(filterTimeout);
    filterTimeout = setTimeout(() => {
        filterVideosByWhitelist();
    }, 300); // Adjust delay as needed
}

// Set up MutationObserver for infinite scroll
function setupInfiniteScrollObserver() {
    // Don't do anything on shorts pages
    if (isYouTubeShortsPage()) {
        return;
    }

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
    // Don't do anything on shorts pages
    if (isYouTubeShortsPage()) {
        return;
    }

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
            <div class="settings-container">
                <a href="#" class="settings-link" title="Extension Settings">⚙️</a>
            </div>
        </div>
        <div class="hint-container" style="display: none;">
            <div class="hint-message">
                <span>Your whitelist is empty. </span>
                <a href="/feed/channels" class="hint-link">Click here to import your subscribed channels</a>
                <span> to get started.</span>
            </div>
        </div>
    `;

    // Add styles for the hint container
    const style = document.createElement('style');
    style.textContent = `
        .hint-container {
            padding: 10px;
            background-color: #f8f9fa;
            border-radius: 8px;
            margin: 5px;
            text-align: center;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        .hint-message {
            color: #666;
            font-size: 14px;
            line-height: 1.4;
        }
        .hint-link {
            color: #065fd4;
            text-decoration: none;
            font-weight: 500;
        }
        .hint-link:hover {
            text-decoration: underline;
        }
    `;
    document.head.appendChild(style);

    // Add to body
    document.body.appendChild(indicator);
    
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

    // Hide indicator on search pages, video watch pages, and shorts pages
    if (window.location.pathname === '/results' || window.location.pathname === '/watch' || isYouTubeShortsPage()) {
        indicator.style.display = 'none';
        return;
    }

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
            if (hintContainer) hintContainer.style.display = 'block';
        } else {
            // Show normal status
            if (statusContent) {
                statusContent.style.display = 'flex';
                const whitelistCountElem = indicator.querySelector('#whitelisted-channels-count');
                if (whitelistCountElem) {
                    whitelistCountElem.textContent = `${whitelistCount} Channels`;
                }
                
                // Count hidden videos only on allowed pages
                const hiddenVideosCountElem = indicator.querySelector('#hidden-videos-count');
                if (hiddenVideosCountElem) {
                    // Reset counter when not on main feed pages
                    const isMainFeedPage = ['/', '/feed/trending', '/feed/recommended'].includes(window.location.pathname);
                    const hiddenCount = isMainFeedPage ? document.querySelectorAll('[data-yt-channels-hidden="true"]').length : 0;
                    hiddenVideosCountElem.textContent = `${hiddenCount}`;
                }

                // Always show random percentage
                const randomPercentageElem = indicator.querySelector('#random-videos-percentage');
                if (randomPercentageElem) {
                    randomPercentageElem.textContent = `${randomPercentage}%`;
                }
            }
            if (hintContainer) hintContainer.style.display = 'none';
        }
        
        // Only show on relevant pages (home, subscriptions, trending)
        const isRelevantPage = ['/', '/feed/subscriptions', '/feed/trending'].includes(window.location.pathname);
        indicator.style.display = isRelevantPage ? 'flex' : 'none';
    });
}

// Listen for page navigation
let lastPath = window.location.pathname;
const observer = new MutationObserver(() => {
    const currentPath = window.location.pathname;
    if (currentPath !== lastPath) {
        lastPath = currentPath;
        updateExtensionStatusIndicator();
        updateShortsPageAttribute(); // Update Shorts page attribute on navigation
    }
});

// Observe changes to the URL (YouTube is a SPA)
observer.observe(document.body, {
    childList: true,
    subtree: true
});

// Create indicator and set Shorts attribute when script loads and after DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        createExtensionStatusIndicator();
        updateShortsPageAttribute();
    });
} else {
    createExtensionStatusIndicator();
    updateShortsPageAttribute();
}

// Listen for whitelist changes
chrome.storage.onChanged.addListener((changes, namespace) => {
    if (changes['yt-channels-whitelist']) {
        updateExtensionStatusIndicator();
    }
});

// Listen for messages from background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'updateRandomPercentage') {
        NON_WHITELIST_PERCENTAGE = request.percentage;
        filterVideosByWhitelist(); // Re-filter videos with new percentage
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
        color: #cc0000;
        font-size: 12px !important;
        vertical-align: middle;
        position: relative;
        top: -1px;
    }
    .blacklist-icon:hover {
        opacity: 1;
        transform: scale(1.1);
    }
`;
document.head.appendChild(style);

/**
 * Check if a video should be hidden based on channel and settings
 * @param {HTMLElement} videoCard 
 * @returns {boolean}
 */
function shouldHideVideo(videoCard) {
    console.log('[yt-channels] shouldHideVideo() - Evaluating video card:', videoCard);
    // Don't do anything on shorts pages
    if (isYouTubeShortsPage()) {
        console.log('[yt-channels] shouldHideVideo() - Shorts page detected, returning false');
        return false;
    }

    const channelElement = videoCard.querySelector('#channel-name, #text > a');
    if (!channelElement) {
        console.log('[yt-channels] shouldHideVideo() - No channel element found, returning false');
        return false;
    }

    const channelName = channelElement.textContent.trim();
    console.log(`[yt-channels] shouldHideVideo() - Found channel: ${channelName}`);

    // Always hide blacklisted channels
    if (BLACKLIST.includes(channelName)) {
        console.log(`[yt-channels] shouldHideVideo() - Channel ${channelName} is blacklisted, returning true`);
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
        addListIcons(videoCard, channelName);

        // Apply random showing based on percentage
        if (NON_WHITELIST_PERCENTAGE > 0) {
            const randomValue = Math.random() * 100;
            const shouldHide = randomValue > NON_WHITELIST_PERCENTAGE;
            console.log(`[yt-channels] shouldHideVideo() - Random logic: ${randomValue} > ${NON_WHITELIST_PERCENTAGE} = ${shouldHide}`);
            return shouldHide;
        }
        console.log(`[yt-channels] shouldHideVideo() - Non-whitelisted channel ${channelName}, returning true (hide)`);
        return true;
    }

    console.log(`[yt-channels] shouldHideVideo() - Channel ${channelName} is whitelisted, returning false (show)`);
    return false;
}