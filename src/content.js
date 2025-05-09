// Content script for yt-channels Chrome extension
// Detects and parses video elements and extracts channel info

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
                console.log(`[yt-channels] Page is ready. Total videos detected: ${videos.length}`);
                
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
            console.log(`[yt-channels] Timeout reached. Total videos detected: ${videos.length}`);
            resolve(videos.length);
        }, 5000);
    });
}

// Automatically run video count detection when script loads
function initializeVideoFiltering() {
    waitForPageAndCountVideos().then((videoCount) => {
        console.log(`[yt-channels] Initializing video filtering for ${videoCount} videos`);
        
        // Run filtering immediately after detection
        const filteredVideos = filterVideosByWhitelist();
        
        console.log(`[yt-channels] Filtering complete. Whitelisted videos: ${filteredVideos.length}`);
    });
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
            console.log('[yt-channels] Dynamic content detected, re-running filtering');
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
            console.log(`[yt-channels] Continuous filtering triggered. Total videos: ${videos.length}`);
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
            console.log('[yt-channels] Dynamic content detected, triggering filtering');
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

// Start continuous filtering when the script loads
const videoFilterManager = setupContinuousVideoFiltering();


/**
 * Utility to get all video items on the YouTube homepage/feed.
 * This targets the main feed, but selectors may need adjustment for other YouTube layouts.
 */
function getVideoElements() {
    // Ultra-comprehensive list of video card selectors across YouTube pages
    const videoSelectors = [
        // Standard video renderers
        'ytd-video-renderer',
        'ytd-rich-item-renderer',
        'ytd-compact-video-renderer',
        'ytd-grid-video-renderer',
        'ytd-playlist-video-renderer',
        'ytd-channel-video-renderer',
        'ytd-reel-item-renderer',

        // More specific and nested selectors
        '#contents ytd-rich-item-renderer',
        '#contents ytd-video-renderer',
        '.ytd-two-column-browse-results-renderer ytd-grid-video-renderer',
        '.ytd-playlist-video-list-renderer ytd-playlist-video-renderer',
        
        // Fallback generic selectors
        '[data-ytid] ytd-thumbnail',
        'a[href*="/watch?v="] ytd-thumbnail',
        'div[class*="video-renderer"]',
        'div[class*="grid-video-renderer"]',

        // Additional selectors
        '#video-title',
        '.title',
        'ytd-thumbnail',

        // More aggressive selectors
        'ytd-browse ytd-grid-renderer ytd-grid-video-renderer',
        'ytd-section-list-renderer ytd-grid-renderer ytd-grid-video-renderer',
        'ytd-browse .ytd-two-column-browse-results-renderer ytd-grid-video-renderer',
        'ytd-browse .ytd-section-list-renderer ytd-grid-video-renderer',
        'ytd-browse #contents ytd-grid-video-renderer',
        'ytd-browse #contents ytd-rich-item-renderer',
        'ytd-browse #contents ytd-video-renderer'
    ];
    
    const videos = [];
    const uniqueVideos = new Set();

    console.log('[yt-channels] Starting comprehensive video detection');
    console.log('[yt-channels] Current Page URL:', window.location.href);

    videoSelectors.forEach(selector => {
        try {
            const found = document.querySelectorAll(selector);
            found.forEach(video => {
                // Use a unique identifier to prevent duplicates
                const videoKey = video.outerHTML;
                if (!uniqueVideos.has(videoKey)) {
                    uniqueVideos.add(videoKey);
                    videos.push(video);
                }
            });

            if (found.length > 0) {
                console.log(`[yt-channels] Found ${found.length} videos with selector: ${selector}`);
            }
        } catch (e) {
            console.error(`[yt-channels] Error finding videos with selector: ${selector}`, e);
        }
    });
    
    // Advanced filtering and validation
    const validVideos = videos.filter(video => {
        if (!video) {
            console.log('[yt-channels] Invalid video: null or undefined');
            return false;
        }

        // Check for video-related attributes and links
        const hasVideoLink = video.querySelector('a[href*="/watch?v="]') || 
                             video.querySelector('a[href*="/shorts/"]') || 
                             video.querySelector('#video-title');

        if (!hasVideoLink) {
            console.log('[yt-channels] Video without valid link, skipping:', video.outerHTML);
            return false;
        }

        return true;
    });

    console.log(`[yt-channels] Total unique videos detected: ${validVideos.length}`);
    return validVideos;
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
                console.log(`[yt-channels] Extracted channel: ${channelName} (${channelUrl})`);
                return { channelName, channelUrl };
            }
        }
    }
    
    // Fallback logging with more context
    console.log('[yt-channels] Could not extract channel info from video element', {
        outerHTML: videoElem.outerHTML,
        textContent: videoElem.textContent
    });
    
    return {
        channelName: 'Unknown Channel',
        channelUrl: ''
    };
}    

// Example: Log all channels found on the page
function filterVideosByWhitelist() {
    const videos = getVideoElements();
    console.log(`[yt-channels] Filtering ${videos.length} videos`);

    const filterStats = {
        totalVideos: videos.length,
        whitelistedVideos: 0,
        removedVideos: 0,
        sponsoredVideos: 0,
        unidentifiedVideos: 0
    };

    function hideVideo(video, reason) {
        // Multiple methods to hide videos
        video.style.display = 'none';
        video.style.visibility = 'hidden';
        video.style.opacity = '0';
        video.style.height = '0';
        video.style.overflow = 'hidden';
        
        // Hide parent containers
        const parentContainers = [
            'ytd-rich-item-renderer',
            'ytd-video-renderer',
            'ytd-grid-video-renderer',
            '.ytd-shelf-renderer'
        ];

        parentContainers.forEach(selector => {
            const container = video.closest(selector);
            if (container) {
                container.style.display = 'none';
                container.style.visibility = 'hidden';
                container.style.height = '0';
                container.style.overflow = 'hidden';
            }
        });

        console.log(`[yt-channels] ${reason}`);
    }

    videos.forEach(function(video) {
        const channelInfo = extractChannelInfo(video);
        const channelName = channelInfo.channelName.toLowerCase();
        
        // More flexible whitelisting
        const isWhitelisted = WHITELIST.some(wlChannel => 
            channelName.includes(wlChannel.toLowerCase())
        );
        
        const isSponsoredVideo = checkIfSponsoredVideo(video);

        if (isSponsoredVideo) {
            hideVideo(video, `Hiding sponsored video from channel: ${channelName}`);
            filterStats.sponsoredVideos++;
            filterStats.removedVideos++;
        } else if (!isWhitelisted) {
            hideVideo(video, `Hiding non-whitelisted video from channel: ${channelName}`);
            filterStats.removedVideos++;
        } else if (channelName === 'unknown channel') {
            hideVideo(video, 'Hiding unidentified video');
            filterStats.unidentifiedVideos++;
        } else {
            // Ensure whitelisted videos are visible
            video.style.display = '';
            video.style.visibility = 'visible';
            video.style.opacity = '1';
            video.style.height = 'auto';
            filterStats.whitelistedVideos++;
        }
    });

    console.log('[yt-channels] Whitelist Filtering Results:', filterStats);
    return videos.filter(video => video.style.display !== 'none');
}

// ... rest of the code remains the same ...

// Mock whitelist for development (channel names)
const WHITELIST = [
    "Veritasium",
    "Kurzgesagt – In a Nutshell",
    "MKBHD",
    "Mr Beast",
    "MrBeast"
    // Add more channel names here for testing
].map(function(name) { 
    return name.trim().toLowerCase(); 
}); // Normalize for case-insensitive match

// Debug function to print whitelist
console.log('[yt-channels] Whitelist:', WHITELIST);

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

    console.log('[yt-channels] Channels found on page:', {
        totalChannels: channels.length,
        channelList: channels
    });

    return channels;
}

function filterVideosByWhitelist() {
    const videos = getVideoElements();
    console.log(`[yt-channels] Filtering ${videos.length} videos`);

    // Track channel statistics
    const channelStats = {
        total: videos.length,
        whitelisted: 0,
        removed: 0,
        sponsored: 0,
        nonWhitelisted: 0,
        unidentified: 0
    };

    function hideVideo(video, reason) {
        // Multiple methods to hide videos
        video.style.display = 'none';
        video.style.visibility = 'hidden';
        video.style.opacity = '0';
        
        // Remove from layout
        if (video.closest('ytd-rich-item-renderer')) {
            video.closest('ytd-rich-item-renderer').style.display = 'none';
        }
        
        // Additional hiding for different YouTube layouts
        const parentContainers = [
            'ytd-rich-item-renderer',
            'ytd-video-renderer',
            'ytd-grid-video-renderer',
            '.ytd-shelf-renderer'
        ];

        parentContainers.forEach(selector => {
            const container = video.closest(selector);
            if (container) {
                container.style.display = 'none';
                container.style.visibility = 'hidden';
                container.style.height = '0';
                container.style.overflow = 'hidden';
            }
        });

        console.log(`[yt-channels] ${reason}`);
    }

    videos.forEach(function(video) {
        const channelInfo = extractChannelInfo(video);
        const channelName = channelInfo.channelName;
        const isWhitelisted = WHITELIST.some(wlChannel => 
            channelName.toLowerCase().includes(wlChannel.toLowerCase())
        );
        const isSponsoredVideo = checkIfSponsoredVideo(video);

        if (isSponsoredVideo) {
            hideVideo(video, `Hiding sponsored video from channel: ${channelName}`);
            channelStats.sponsored++;
            channelStats.removed++;
        } else if (!isWhitelisted) {
            hideVideo(video, `Hiding non-whitelisted video from channel: ${channelName}`);
            channelStats.nonWhitelisted++;
            channelStats.removed++;
        } else {
            video.style.display = '';
            video.style.visibility = 'visible';
            video.style.opacity = '1';
            channelStats.whitelisted++;
        }
    });

    console.log('[yt-channels] Whitelist Filtering Results:', channelStats);
    return videos.filter(video => video.style.display !== 'none');
}

/**
 * Detect sponsored videos on YouTube
 * @param {HTMLElement} videoElem - The video element to check
 * @returns {boolean} True if the video is sponsored, false otherwise
 */
function checkIfSponsoredVideo(videoElem) {
    // Ultra-comprehensive sponsored video detection
    const sponsoredSelectors = [
        // Text indicators of sponsored content
        'span:contains("Sponsored")',
        'span:contains("Ad")',
        'div[aria-label*="Sponsored"]',
        
        // Specific YouTube sponsored content classes or attributes
        '.ytd-ad-slot-renderer',
        '[data-is-paid-brand-placement="true"]',
        
        // Additional text variations
        'span:contains("Promoted")',
        'span:contains("Advertisement")',
        
        // More aggressive detection
        '[class*="sponsored"]',
        '[class*="advertisement"]',
        '[class*="ad-"]'
    ];

    const sponsoredCheck = sponsoredSelectors.some(selector => {
        // Use multiple detection strategies
        const textMatch = videoElem.querySelector(selector);
        const ariaMatch = videoElem.getAttribute('aria-label')?.toLowerCase().includes('sponsored');
        const classMatch = Array.from(videoElem.classList).some(cls => 
            cls.includes('sponsored') || cls.includes('ad') || cls.includes('advertisement')
        );
        
        return textMatch || ariaMatch || classMatch;
    });

    if (sponsoredCheck) {
        console.log('[yt-channels] Detected sponsored video', videoElem);
    }

    return sponsoredCheck;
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
