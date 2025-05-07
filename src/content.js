// Content script for yt-channels Chrome extension
// Detects and parses video elements and extracts channel info

/**
 * Utility to get all video items on the YouTube homepage/feed.
 * This targets the main feed, but selectors may need adjustment for other YouTube layouts.
 */
function getVideoElements() {
    // Target all possible video containers on homepage/feed (including Shorts, Mixes, etc.)
    return Array.from(document.querySelectorAll(
        'ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, ytd-reel-item-renderer'
    ));
}

/**
 * Extracts channel name or channel ID from a video element.
 * Returns { channelName, channelUrl }
 */
function extractChannelInfo(videoElem) {
    // Try several strategies to get channel name
    // 1. Main channel link
    let channelLink = videoElem.querySelector('a.yt-simple-endpoint.style-scope.yt-formatted-string');
    // 2. Alternative selectors (e.g., for Shorts, Mixes)
    if (!channelLink) {
        channelLink = videoElem.querySelector('a.yt-simple-endpoint.style-scope.ytd-channel-name');
    }
    // 3. Try to find by aria-label (for Shorts)
    if (!channelLink) {
        channelLink = videoElem.querySelector('a[aria-label*="channel"]');
    }
    if (channelLink) {
        const channelUrl = channelLink.href;
        const channelName = channelLink.textContent.trim();
        return { channelName, channelUrl };
    }
    return null;
}

// Example: Log all channels found on the page
function logAllChannels() {
    const videos = getVideoElements();
    videos.forEach(video => {
        const info = extractChannelInfo(video);
        if (info) {
            console.log('Channel:', info.channelName, '| URL:', info.channelUrl);
        }
    });
}

// --- Filtering Logic ---

// Mock whitelist for development (channel names)
const WHITELIST = [
    "Veritasium",
    "Kurzgesagt – In a Nutshell",
    "MKBHD"
    // Add more channel names here for testing
].map(name => name.trim().toLowerCase()); // Normalize for case-insensitive match

/**
 * Hides videos whose channel is not in the whitelist
 */
function filterVideosByWhitelist() {
    const videos = getVideoElements();
    let hiddenCount = 0, shownCount = 0;
    videos.forEach(video => {
        const info = extractChannelInfo(video);
        if (info) {
            const normalized = info.channelName.trim().toLowerCase();
            if (!WHITELIST.includes(normalized)) {
                video.style.display = 'none';
                hiddenCount++;
                console.log(`[yt-channels] Hiding video from: '${info.channelName}' (${info.channelUrl})`);
            } else {
                video.style.display = '';
                shownCount++;
                console.log(`[yt-channels] Showing video from: '${info.channelName}' (${info.channelUrl})`);
            }
        } else {
            // If we can't extract channel info, hide by default (optional: comment out if not desired)
            // video.style.display = 'none';
            // hiddenCount++;
            console.log('[yt-channels] Could not extract channel info for a video element.');
        }
    });
    console.log(`[yt-channels] Filtered videos. Hidden: ${hiddenCount}, Whitelisted: ${shownCount}`);
}

// Run on page load
filterVideosByWhitelist();
// logAllChannels(); // Only for debugging

// --- Observe for dynamically loaded videos (infinite scroll) ---

// Throttle filtering to avoid excessive calls
let filterTimeout = null;
function scheduleFiltering() {
    if (filterTimeout) clearTimeout(filterTimeout);
    filterTimeout = setTimeout(() => {
        filterVideosByWhitelist();
    }, 300); // Adjust delay as needed
}

// Observe the main feed/container for changes
function observeVideoFeed() {
    const feed = document.querySelector('ytd-section-list-renderer, #contents');
    if (!feed) return;
    const observer = new MutationObserver(scheduleFiltering);
    observer.observe(feed, { childList: true, subtree: true });
    console.log('[yt-channels] MutationObserver started');
}

observeVideoFeed();
