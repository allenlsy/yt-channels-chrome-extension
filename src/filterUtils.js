// Utility functions for yt-channels filtering logic

/**
 * Normalize a channel name for comparison (trim and lowercase)
 */
function normalizeChannelName(name) {
    return (name || '').trim().toLowerCase();
}

/**
 * Check if a channel is in the whitelist
 * @param {string} channelName
 * @param {string[]} whitelist (assumed already normalized)
 */
function isChannelWhitelisted(channelName, whitelist) {
    return whitelist.includes(normalizeChannelName(channelName));
}

module.exports = {
    normalizeChannelName,
    isChannelWhitelisted,
};
