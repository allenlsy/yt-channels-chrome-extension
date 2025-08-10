/**
 * YouTube Channels Extension - Content Script
 * 
 * This content script manages video filtering on YouTube based on user-defined
 * whitelists and blacklists. It provides functionality to:
 * - Filter videos by channel whitelist/blacklist
 * - Hide sponsored content, YouTube Shorts, and playables
 * - Show a draggable status indicator
 * - Add interactive icons for quick channel management
 * 
 * @author YouTube Channels Extension
 * @version 2.0.0
 */

// ============================================================================
// CONSTANTS AND CONFIGURATION
// ============================================================================

/**
 * Extension configuration and state
 */
const ExtensionConfig = {
    // Storage keys
    STORAGE_KEYS: {
        WHITELIST: 'yt-channels-whitelist',
        BLACKLIST: 'yt-channels-blacklist',
        HIDE_SHORTS: 'yt-channels-hide-shorts',
        HIDE_SPONSORED: 'yt-channels-hide-sponsored',
        HIDE_PLAYABLES: 'yt-channels-hide-playables',
        NON_WHITELIST_PERCENTAGE: 'yt-channels-non-whitelist-percentage',
        INDICATOR_POSITION: 'yt-channels-indicator-position'
    },
    
    // Selectors for different video types
    SELECTORS: {
        VIDEO_RENDERERS: [
            'ytd-video-renderer',
            'ytd-rich-item-renderer',
            'ytd-grid-video-renderer',
            'ytd-compact-video-renderer',
            'ytd-playlist-video-renderer',
            'ytd-channel-video-renderer',
            'ytd-reel-item-renderer'
        ],
        CHANNEL_ELEMENTS: [
            'ytd-channel-name a.yt-formatted-string',
            '#channel-name a.yt-formatted-string',
            'a.ytd-channel-name',
            'a[href^="/channel/"]',
            'a[href^="/c/"]',
            'a[href^="/@"]'
        ],
        SPONSORED_INDICATORS: [
            '[aria-label*="Sponsored"]',
            '.sponsored-label',
            '.badge-style-type-sponsored',
            '[data-is-paid-brand-placement="true"]',
            '.ytd-ad-slot-renderer'
        ],
        SHORTS_ELEMENTS: [
            'ytd-rich-shelf-renderer[is-shorts]',
            'ytd-reel-shelf-renderer',
            '#shorts-container',
            'ytd-rich-section-renderer:has([aria-label*="Shorts"])',
            'div[aria-label*="Shorts"]'
        ],
        PLAYABLE_ELEMENTS: [
            'ytd-rich-shelf-renderer[is-playable]',
            'ytd-rich-item-renderer[is-playable]',
            '[data-is-playable="true"]',
            'ytd-game-details-renderer',
            'ytd-mini-game-renderer',
            '[aria-label*="Play game"]'
        ]
    },
    
    // Page paths where filtering should be active
    ALLOWED_FILTER_PATHS: ['/', '/feed/trending', '/feed/recommended'],
    
    // Timing configuration
    TIMING: {
        FILTER_DEBOUNCE: 500,
        CONTINUOUS_FILTER_INTERVAL: 2000,
        SPONSORED_CHECK_INTERVAL: 3000,
        SHORTS_CHECK_INTERVAL: 3000,
        PLAYABLES_CHECK_INTERVAL: 2000,
        PAGE_LOAD_TIMEOUT: 5000
    }
};

// ============================================================================
// STATE MANAGEMENT
// ============================================================================

/**
 * Global extension state
 */
const ExtensionState = {
    whitelist: [],
    blacklist: [],
    hideShorts: false,
    hideSponsored: true,
    hidePlayables: false,
    nonWhitelistPercentage: 0,
    settingsInitialized: false,
    observers: new Map(),
    intervals: new Map(),
    lastPath: window.location.pathname
};

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Utility functions for common operations
 */
const Utils = {
    /**
     * Check if current page is a YouTube Shorts page
     * @returns {boolean} True if on a Shorts page
     */
    isYouTubeShortsPage() {
        const currentPath = window.location.pathname;
        const currentHref = window.location.href;
        
        const shortsPatterns = [
            '/shorts/',
            '/watch?v=',
            '/youtube.com/shorts/',
            '/youtu.be/'
        ];
        
        const shortsRegexPatterns = [
            /^\/shorts\/.*/,
            /^\/watch\?v=[^&]*&list=shorts/,
            /\/youtube\.com\/shorts\//,
            /\/youtu\.be\/.*/,
            /^\/watch\?v=[^&]*&.*shorts/,
            /\/shorts\/[A-Za-z0-9_-]{11}/
        ];
        
        const isShortsPath = shortsPatterns.some(pattern =>
            currentPath.includes(pattern) || currentHref.includes(pattern)
        );
        
        const isShortsRegex = shortsRegexPatterns.some(pattern =>
            pattern.test(currentPath) || pattern.test(currentHref)
        );
        
        try {
            const url = new URL(currentHref);
            const isYouTubeShorts =
                (url.hostname.includes('youtube.com') && url.pathname.startsWith('/shorts/')) ||
                (url.hostname.includes('youtu.be') && url.pathname.startsWith('/shorts/'));
            
            if (isYouTubeShorts) return true;
        } catch (e) {
            // URL parsing failed, continue with other checks
        }
        
        return isShortsPath || isShortsRegex;
    },

    /**
     * Update body attribute to indicate Shorts page status
     */
    updateShortsPageAttribute() {
        const isShorts = this.isYouTubeShortsPage();
        if (isShorts) {
            document.body.setAttribute('data-yt-shorts-page', 'true');
            console.log('[yt-channels] Set data-yt-shorts-page attribute - CSS hiding disabled');
        } else {
            document.body.removeAttribute('data-yt-shorts-page');
            console.log('[yt-channels] Removed data-yt-shorts-page attribute - CSS hiding enabled');
        }
    },

    /**
     * Check if current page allows filtering
     * @returns {boolean} True if filtering is allowed on current page
     */
    isFilteringAllowed() {
        if (this.isYouTubeShortsPage()) return false;
        if (window.location.pathname === '/results') return false;
        return ExtensionConfig.ALLOWED_FILTER_PATHS.includes(window.location.pathname);
    },

    /**
     * Debounce function execution
     * @param {Function} func - Function to debounce
     * @param {number} wait - Wait time in milliseconds
     * @returns {Function} Debounced function
     */
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },

    /**
     * Log extension messages with consistent formatting
     * @param {string} message - Message to log
     * @param {any} data - Optional data to log
     */
    log(message, data = null) {
        if (data) {
            console.log(`[yt-channels] ${message}`, data);
        } else {
            console.log(`[yt-channels] ${message}`);
        }
    },

    /**
     * Hide video element with multiple methods
     * @param {HTMLElement} video - Video element to hide
     * @param {string} reason - Reason for hiding
     */
    hideVideoElement(video, reason) {
        this.log(`Hiding video element - Reason: ${reason}`, video);
        video.style.display = 'none';
        video.style.visibility = 'hidden';
        video.style.opacity = '0';
        video.style.height = '0';
        video.setAttribute('data-yt-channels-hidden', 'true');
    },

    /**
     * Show video element
     * @param {HTMLElement} video - Video element to show
     */
    showVideoElement(video) {
        video.style.display = '';
        video.style.visibility = 'visible';
        video.style.opacity = '';
        video.style.height = '';
        video.removeAttribute('data-yt-channels-hidden');
    }
};

// ============================================================================
// STORAGE MANAGEMENT
// ============================================================================

/**
 * Handles all storage-related operations
 */
const StorageManager = {
    /**
     * Fetch all extension settings from storage
     * @returns {Promise<void>}
     */
    async fetchSettings() {
        return new Promise((resolve) => {
            const keys = Object.values(ExtensionConfig.STORAGE_KEYS);
            chrome.storage.local.get(keys, (data) => {
                ExtensionState.whitelist = data[ExtensionConfig.STORAGE_KEYS.WHITELIST] || [];
                ExtensionState.blacklist = data[ExtensionConfig.STORAGE_KEYS.BLACKLIST] || [];
                ExtensionState.hideShorts = data[ExtensionConfig.STORAGE_KEYS.HIDE_SHORTS] || false;
                ExtensionState.hideSponsored = data[ExtensionConfig.STORAGE_KEYS.HIDE_SPONSORED] !== false;
                ExtensionState.hidePlayables = data[ExtensionConfig.STORAGE_KEYS.HIDE_PLAYABLES] || false;
                ExtensionState.nonWhitelistPercentage = data[ExtensionConfig.STORAGE_KEYS.NON_WHITELIST_PERCENTAGE] || 0;
                ExtensionState.settingsInitialized = true;
                resolve();
            });
        });
    },

    /**
     * Add channel to whitelist
     * @param {string} channelName - Channel name to add
     * @returns {Promise<void>}
     */
    async addToWhitelist(channelName) {
        return new Promise((resolve) => {
            chrome.storage.local.get(ExtensionConfig.STORAGE_KEYS.WHITELIST, (data) => {
                const whitelist = data[ExtensionConfig.STORAGE_KEYS.WHITELIST] || [];
                if (!whitelist.includes(channelName)) {
                    whitelist.push(channelName);
                    chrome.storage.local.set({ [ExtensionConfig.STORAGE_KEYS.WHITELIST]: whitelist }, () => {
                        ExtensionState.whitelist = whitelist;
                        resolve();
                    });
                } else {
                    resolve();
                }
            });
        });
    },

    /**
     * Add channel to blacklist
     * @param {string} channelName - Channel name to add
     * @returns {Promise<void>}
     */
    async addToBlacklist(channelName) {
        return new Promise((resolve) => {
            chrome.storage.local.get(ExtensionConfig.STORAGE_KEYS.BLACKLIST, (data) => {
                const blacklist = data[ExtensionConfig.STORAGE_KEYS.BLACKLIST] || [];
                if (!blacklist.includes(channelName)) {
                    blacklist.push(channelName);
                    chrome.storage.local.set({ [ExtensionConfig.STORAGE_KEYS.BLACKLIST]: blacklist }, () => {
                        ExtensionState.blacklist = blacklist;
                        resolve();
                    });
                } else {
                    resolve();
                }
            });
        });
    }
};

// ============================================================================
// VIDEO DETECTION AND FILTERING
// ============================================================================

/**
 * Handles video detection and filtering logic
 */
const VideoManager = {
    /**
     * Get all video elements on the page
     * @returns {HTMLElement[]} Array of video elements
     */
    getVideoElements() {
        const videos = [];
        const uniqueVideos = new Set();

        ExtensionConfig.SELECTORS.VIDEO_RENDERERS.forEach(selector => {
            try {
                const found = document.querySelectorAll(selector);
                found.forEach(video => {
                    const videoLink = video.querySelector('a[href*="/watch?v="]') || 
                                      video.querySelector('a[href*="/shorts/"]') || 
                                      video.closest('a[href*="/watch?v="]') || 
                                      video.closest('a[href*="/shorts/"]');
                    
                    if (videoLink) {
                        const videoKey = videoLink.href || videoLink.getAttribute('href');
                        
                        if (videoKey && !uniqueVideos.has(videoKey)) {
                            uniqueVideos.add(videoKey);
                            videos.push(video);
                        }
                    } else {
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
    },

    /**
     * Extract channel information from video element
     * @param {HTMLElement} videoElem - Video element
     * @returns {Object} Channel information {channelName, channelUrl}
     */
    extractChannelInfo(videoElem) {
        for (const selector of ExtensionConfig.SELECTORS.CHANNEL_ELEMENTS) {
            const channelLink = videoElem.querySelector(selector);
            if (channelLink) {
                const channelName = (
                    channelLink.getAttribute('aria-label') ||
                    channelLink.textContent ||
                    ''
                ).replace('Go to channel ', '')
                 .replace(' - Channel', '')
                 .trim();

                if (channelName && channelName.length > 0 && channelName.length < 100) {
                    Utils.log(`Successfully extracted channel name: "${channelName}" using selector: ${selector}`);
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
    },

    /**
     * Check if video should be hidden based on filtering rules
     * @param {HTMLElement} videoCard - Video element
     * @returns {boolean} True if video should be hidden
     */
    shouldHideVideo(videoCard) {
        Utils.log('Evaluating video card for hiding', videoCard);
        
        if (Utils.isYouTubeShortsPage()) {
            Utils.log('Shorts page detected, not hiding video');
            return false;
        }

        const channelInfo = this.extractChannelInfo(videoCard);
        const channelName = channelInfo.channelName;
        const channelNameLower = channelName.toLowerCase();
        
        Utils.log(`Found channel: ${channelName}`);

        // Always hide blacklisted channels
        if (ExtensionState.blacklist.some(name => name.toLowerCase() === channelNameLower)) {
            Utils.log(`Channel ${channelName} is blacklisted, hiding`);
            return true;
        }

        // Check if it's in breaking news section (don't hide)
        const breakingNewsSection = videoCard.closest('ytd-rich-section-renderer');
        if (breakingNewsSection) {
            const sectionTitle = breakingNewsSection.querySelector('#title');
            if (sectionTitle && sectionTitle.textContent.toLowerCase().includes('breaking news')) {
                return false;
            }
        }

        // Show whitelisted channels
        if (ExtensionState.whitelist.some(name => name.toLowerCase() === channelNameLower)) {
            Utils.log(`Channel ${channelName} is whitelisted, showing`);
            return false;
        }

        // For non-whitelisted channels, apply random percentage logic
        if (ExtensionState.nonWhitelistPercentage > 0) {
            const randomValue = Math.random() * 100;
            const shouldHide = randomValue > ExtensionState.nonWhitelistPercentage;
            Utils.log(`Random logic: ${randomValue} > ${ExtensionState.nonWhitelistPercentage} = ${shouldHide}`);
            return shouldHide;
        }

        Utils.log(`Non-whitelisted channel ${channelName}, hiding`);
        return true;
    },

    /**
     * Filter videos based on whitelist/blacklist rules
     * @returns {HTMLElement[]} Array of processed video elements
     */
    filterVideosByWhitelist() {
        if (!Utils.isFilteringAllowed()) {
            Utils.log('Filtering not allowed on current page');
            return this.getVideoElements();
        }
        
        Utils.log('Starting video filtering');
        
        const videos = this.getVideoElements();
        const filterStats = {
            totalVideos: videos.length,
            whitelistedVideos: 0,
            removedVideos: 0
        };

        videos.forEach(video => {
            try {
                const channelInfo = this.extractChannelInfo(video);
                const channelName = channelInfo.channelName;
                const channelNameLower = channelName.toLowerCase();

                // Check whitelist first
                if (ExtensionState.whitelist.some(name => name.toLowerCase() === channelNameLower)) {
                    Utils.showVideoElement(video);
                    video.removeAttribute('data-yt-channels-random');
                    filterStats.whitelistedVideos++;
                    return;
                }

                // Check blacklist
                if (ExtensionState.blacklist.some(name => name.toLowerCase() === channelNameLower)) {
                    Utils.hideVideoElement(video, `Blacklisted channel: ${channelName}`);
                    filterStats.removedVideos++;
                    return;
                }

                // Apply random percentage logic for non-whitelisted channels
                const shouldShow = Math.random() * 100 < ExtensionState.nonWhitelistPercentage;
                if (shouldShow) {
                    Utils.showVideoElement(video);
                    video.setAttribute('data-yt-channels-random', 'true');
                    UIManager.addListIcons(video, channelName);
                    filterStats.whitelistedVideos++;
                } else {
                    Utils.hideVideoElement(video, `Non-whitelisted channel: ${channelName} (random: ${ExtensionState.nonWhitelistPercentage}%)`);
                    video.removeAttribute('data-yt-channels-random');
                    filterStats.removedVideos++;
                }
            } catch (error) {
                console.error('[yt-channels] Error processing video:', error);
            }
        });

        UIManager.updateStatusIndicator();
        return videos;
    }
};

// ============================================================================
// CONTENT FILTERING (SPONSORED, SHORTS, PLAYABLES)
// ============================================================================

/**
 * Handles filtering of specific content types
 */
const ContentFilter = {
    /**
     * Hide sponsored videos
     */
    hideSponsoredVideos() {
        if (Utils.isYouTubeShortsPage()) return;

        const richItemRenderers = document.querySelectorAll('.ytd-rich-item-renderer');
        let sponsoredVideosHidden = 0;

        richItemRenderers.forEach(renderer => {
            const adSlot = renderer.querySelector('.ytd-ad-slot-renderer');
            if (adSlot) {
                Utils.log('Hiding sponsored video element', renderer);
                Utils.hideVideoElement(renderer, 'Sponsored content');
                sponsoredVideosHidden++;
            }
        });

        if (sponsoredVideosHidden > 0) {
            Utils.log(`Hidden ${sponsoredVideosHidden} sponsored videos`);
        }
    },

    /**
     * Remove YouTube Shorts sections
     */
    removeYouTubeShorts() {
        if (Utils.isYouTubeShortsPage()) {
            Utils.log('Shorts page detected, skipping Shorts removal');
            return;
        }

        if (!Utils.isFilteringAllowed()) return;

        let removedShortsCount = 0;

        ExtensionConfig.SELECTORS.SHORTS_ELEMENTS.forEach(selector => {
            const shortsElements = document.querySelectorAll(selector);
            
            shortsElements.forEach(element => {
                Utils.log(`Removing shorts element with selector: ${selector}`, element);
                element.style.display = 'none';
                element.style.visibility = 'hidden';
                element.style.opacity = '0';
                element.remove();
                removedShortsCount++;
            });
        });

        if (removedShortsCount > 0) {
            Utils.log(`Removed ${removedShortsCount} Shorts sections`);
        }
    },

    /**
     * Hide YouTube Playables (mini-games)
     */
    hideYouTubePlayables() {
        if (!ExtensionState.hidePlayables || Utils.isYouTubeShortsPage()) return;

        ExtensionConfig.SELECTORS.PLAYABLE_ELEMENTS.forEach(selector => {
            const elements = document.querySelectorAll(selector);
            elements.forEach(element => {
                Utils.log(`Hiding playable element with selector: ${selector}`, element);
                element.style.display = 'none';
                element.remove();
            });
        });
    },

    /**
     * Check if video element is sponsored
     * @param {HTMLElement} videoElem - Video element to check
     * @returns {boolean} True if sponsored
     */
    checkIfSponsoredVideo(videoElem) {
        const findElementWithText = (elem, texts) => {
            const textList = Array.isArray(texts) ? texts : [texts];
            
            const checkText = (text) => {
                if (!text) return false;
                const lowerText = text.toLowerCase();
                return elem.textContent && elem.textContent.toLowerCase().includes(lowerText);
            };

            if (textList.some(checkText)) return true;

            for (const child of elem.children) {
                if (findElementWithText(child, textList)) return true;
            }

            return false;
        };

        const sponsoredIndicators = [
            (elem) => {
                const richItemRenderer = elem.closest('.ytd-rich-item-renderer');
                if (richItemRenderer) {
                    const adSlot = richItemRenderer.querySelector('.ytd-ad-slot-renderer');
                    if (adSlot) return true;
                }
                return false;
            },
            (elem) => findElementWithText(elem, ['sponsored', 'ad', 'promoted', 'advertisement']),
            (elem) => {
                const ariaLabel = elem.getAttribute('aria-label') || '';
                const classList = elem.getAttribute('class') || '';
                
                return ['sponsored', 'ad', 'promoted', 'advertisement'].some(indicator => 
                    ariaLabel.toLowerCase().includes(indicator) || 
                    classList.toLowerCase().includes(indicator)
                );
            },
            (elem) => {
                return ExtensionConfig.SELECTORS.SPONSORED_INDICATORS.some(selector => 
                    elem.querySelector(selector) !== null
                );
            }
        ];

        return sponsoredIndicators.some(check => {
            if (check(videoElem)) return true;
            return Array.from(videoElem.children).some(check);
        });
    }
};

// ============================================================================
// USER INTERFACE MANAGEMENT
// ============================================================================

/**
 * Handles all UI-related functionality
 */
const UIManager = {
    /**
     * Add whitelist/blacklist icons to video elements
     * @param {HTMLElement} videoCard - Video element
     * @param {string} channelName - Channel name
     */
    addListIcons(videoCard, channelName) {
        if (Utils.isYouTubeShortsPage()) {
            Utils.log('Shorts page detected, skipping icon addition');
            return;
        }

        const channelElement = videoCard.querySelector('#channel-name, #text > a, .ytd-channel-name a');
        if (!channelElement || channelElement.querySelector('.whitelist-icon')) return;

        // Create whitelist icon
        const whitelistIcon = document.createElement('span');
        whitelistIcon.className = 'whitelist-icon';
        whitelistIcon.textContent = '✅';
        whitelistIcon.title = 'Add to whitelist';

        whitelistIcon.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();

            await StorageManager.addToWhitelist(channelName);
            Utils.showVideoElement(videoCard);
            whitelistIcon.remove();
            const blacklistIcon = videoCard.querySelector('.blacklist-icon');
            if (blacklistIcon) blacklistIcon.remove();
            this.updateStatusIndicator();
        });

        // Create blacklist icon
        const blacklistIcon = document.createElement('span');
        blacklistIcon.className = 'blacklist-icon';
        blacklistIcon.textContent = '❌';
        blacklistIcon.title = 'Add to blacklist';

        blacklistIcon.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();

            await StorageManager.addToBlacklist(channelName);
            Utils.hideVideoElement(videoCard, `User blacklisted: ${channelName}`);
            this.updateStatusIndicator();
        });

        channelElement.insertBefore(blacklistIcon, channelElement.firstChild);
        channelElement.insertBefore(whitelistIcon, channelElement.firstChild);
    },

    /**
     * Create the floating status indicator
     * @returns {HTMLElement} The created indicator element
     */
    createStatusIndicator() {
        if (Utils.isYouTubeShortsPage()) return null;

        const existingIndicator = document.getElementById('yt-channels-status-indicator');
        if (existingIndicator) existingIndicator.remove();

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

        document.body.appendChild(indicator);
        
        const settingsLink = indicator.querySelector('.settings-link');
        if (settingsLink) {
            settingsLink.addEventListener('click', (e) => {
                e.preventDefault();
                chrome.runtime.sendMessage({ action: 'openOptionsPage' });
            });
        }

        this.makeDraggable(indicator);
        this.updateStatusIndicator();

        return indicator;
    },

    /**
     * Make an element draggable
     * @param {HTMLElement} element - Element to make draggable
     */
    makeDraggable(element) {
        let isDragging = false;
        let currentX, currentY, initialX, initialY;
        let xOffset = 0, yOffset = 0;

        // Load stored position
        const storedPosition = localStorage.getItem(ExtensionConfig.STORAGE_KEYS.INDICATOR_POSITION);
        if (storedPosition) {
            const position = JSON.parse(storedPosition);
            element.style.left = position.x + 'px';
            element.style.top = position.y + 'px';
            element.style.transform = 'none';
            xOffset = position.x;
            yOffset = position.y;
        } else {
            const rect = element.getBoundingClientRect();
            const centerX = (window.innerWidth - rect.width) / 2;
            const centerY = rect.top;
            xOffset = centerX;
            yOffset = centerY;
        }

        const dragStart = (e) => {
            if (e.target.tagName === 'A' || e.target.tagName === 'BUTTON') return;

            if (e.type === "touchstart") {
                initialX = e.touches[0].clientX - xOffset;
                initialY = e.touches[0].clientY - yOffset;
            } else {
                initialX = e.clientX - xOffset;
                initialY = e.clientY - yOffset;
            }

            if (e.target === element || element.contains(e.target)) {
                isDragging = true;
                element.style.cursor = 'grabbing';
                
                if (!storedPosition && element.style.transform.includes('translateX')) {
                    const rect = element.getBoundingClientRect();
                    element.style.left = rect.left + 'px';
                    element.style.top = rect.top + 'px';
                    element.style.transform = 'none';
                    xOffset = rect.left;
                    yOffset = rect.top;
                }
            }
        };

        const dragEnd = () => {
            initialX = currentX;
            initialY = currentY;
            isDragging = false;
            element.style.cursor = 'grab';

            if (currentX !== undefined && currentY !== undefined) {
                localStorage.setItem(ExtensionConfig.STORAGE_KEYS.INDICATOR_POSITION, JSON.stringify({
                    x: currentX,
                    y: currentY
                }));
            }
        };

        const drag = (e) => {
            if (isDragging) {
                e.preventDefault();

                if (e.type === "touchmove") {
                    currentX = e.touches[0].clientX - initialX;
                    currentY = e.touches[0].clientY - initialY;
                } else {
                    currentX = e.clientX - initialX;
                    currentY = e.clientY - initialY;
                }

                xOffset = currentX;
                yOffset = currentY;

                const rect = element.getBoundingClientRect();
                const maxX = window.innerWidth - rect.width;
                const maxY = window.innerHeight - rect.height;

                currentX = Math.max(0, Math.min(currentX, maxX));
                currentY = Math.max(0, Math.min(currentY, maxY));

                element.style.left = currentX + "px";
                element.style.top = currentY + "px";
                element.style.transform = 'none';
            }
        };

        element.addEventListener("mousedown", dragStart, false);
        document.addEventListener("mouseup", dragEnd, false);
        document.addEventListener("mousemove", drag, false);
        element.addEventListener("touchstart", dragStart, false);
        document.addEventListener("touchend", dragEnd, false);
        document.addEventListener("touchmove", drag, false);

        element.style.cursor = 'grab';
    },

    /**
     * Update the status indicator with current statistics
     */
    updateStatusIndicator() {
        const indicator = document.getElementById('yt-channels-status-indicator');
        if (!indicator) return;

        if (window.location.pathname === '/results' || 
            window.location.pathname === '/watch' || 
            Utils.isYouTubeShortsPage()) {
            indicator.style.display = 'none';
            return;
        }

        const whitelistCount = ExtensionState.whitelist.length;
        const statusContent = indicator.querySelector('.status-content');
        const hintContainer = indicator.querySelector('.hint-container');
        
        if (whitelistCount === 0) {
            if (statusContent) statusContent.style.display = 'none';
            if (hintContainer) hintContainer.style.display = 'block';
        } else {
            if (statusContent) {
                statusContent.style.display = 'flex';
                
                const whitelistCountElem = indicator.querySelector('#whitelisted-channels-count');
                if (whitelistCountElem) {
                    whitelistCountElem.textContent = `${whitelistCount} Channels`;
                }
                
                const hiddenVideosCountElem = indicator.querySelector('#hidden-videos-count');
                if (hiddenVideosCountElem) {
                    const isMainFeedPage = ExtensionConfig.ALLOWED_FILTER_PATHS.includes(window.location.pathname);
                    const hiddenCount = isMainFeedPage ? 
                        document.querySelectorAll('[data-yt-channels-hidden="true"]').length : 0;
                    hiddenVideosCountElem.textContent = `${hiddenCount}`;
                }

                const randomPercentageElem = indicator.querySelector('#random-videos-percentage');
                if (randomPercentageElem) {
                    randomPercentageElem.textContent = `${ExtensionState.nonWhitelistPercentage}%`;
                }
            }
            if (hintContainer) hintContainer.style.display = 'none';
        }
        
        const isRelevantPage = ['/', '/feed/subscriptions', '/feed/trending'].includes(window.location.pathname);
        indicator.style.display = isRelevantPage ? 'flex' : 'none';
    },

    /**
     * Initialize UI styles
     */
    initializeStyles() {
        const style = document.createElement('style');
        style.textContent = `
            .blacklist-icon, .whitelist-icon {
                cursor: pointer;
                margin-right: 4px;
                opacity: 0.7;
                transition: opacity 0.2s, transform 0.2s;
                font-size: 12px !important;
                vertical-align: middle;
                position: relative;
                top: -1px;
            }
            .blacklist-icon {
                color: #cc0000;
            }
            .blacklist-icon:hover, .whitelist-icon:hover {
                opacity: 1;
                transform: scale(1.1);
            }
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
    }
};

// ============================================================================
// OBSERVER MANAGEMENT
// ============================================================================

/**
 * Manages all MutationObservers and intervals
 */
const ObserverManager = {
    /**
     * Setup continuous video filtering with debouncing
     */
    setupContinuousFiltering() {
        if (!Utils.isFilteringAllowed()) {
            Utils.log('Filtering not allowed, skipping continuous filtering setup');
            return;
        }

        let lastVideoCount = 0;
        const debouncedFilter = Utils.debounce(() => {
            const videos = VideoManager.getVideoElements();
            if (videos.length !== lastVideoCount) {
                Utils.log(`Continuous filtering triggered. Total videos: ${videos.length}`);
                VideoManager.filterVideosByWhitelist();
                lastVideoCount = videos.length;
            }
        }, ExtensionConfig.TIMING.FILTER_DEBOUNCE);

        // Initial filtering
        VideoManager.filterVideosByWhitelist();

        // Set up interval-based filtering
        const filterInterval = setInterval(debouncedFilter, ExtensionConfig.TIMING.CONTINUOUS_FILTER_INTERVAL);
        ExtensionState.intervals.set('continuousFilter', filterInterval);

        // Scroll event listener
        const scrollHandler = Utils.debounce(debouncedFilter, ExtensionConfig.TIMING.FILTER_DEBOUNCE);
        window.addEventListener('scroll', scrollHandler);

        // Mutation observer for dynamic content
        const observer = new MutationObserver((mutations) => {
            const addedNodes = mutations.some(mutation => 
                Array.from(mutation.addedNodes).some(node => 
                    node.nodeType === Node.ELEMENT_NODE && 
                    (node.matches('ytd-rich-item-renderer') || node.querySelector('ytd-rich-item-renderer'))
                )
            );

            if (addedNodes) {
                Utils.log('Dynamic content detected, triggering filtering');
                debouncedFilter();
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });

        ExtensionState.observers.set('continuousFilter', observer);

        return {
            stop: () => {
                clearInterval(filterInterval);
                observer.disconnect();
                window.removeEventListener('scroll', scrollHandler);
            }
        };
    },

    /**
     * Setup content filtering intervals
     */
    setupContentFiltering() {
        // Sponsored videos
        if (ExtensionState.hideSponsored) {
            ContentFilter.hideSponsoredVideos();
            const sponsoredInterval = setInterval(
                ContentFilter.hideSponsoredVideos, 
                ExtensionConfig.TIMING.SPONSORED_CHECK_INTERVAL
            );
            ExtensionState.intervals.set('sponsored', sponsoredInterval);
        }

        // YouTube Shorts
        if (ExtensionState.hideShorts) {
            this.setupShortsRemoval();
        }

        // Playables
        if (ExtensionState.hidePlayables) {
            ContentFilter.hideYouTubePlayables();
            const playablesInterval = setInterval(
                ContentFilter.hideYouTubePlayables, 
                ExtensionConfig.TIMING.PLAYABLES_CHECK_INTERVAL
            );
            ExtensionState.intervals.set('playables', playablesInterval);
        }
    },

    /**
     * Setup YouTube Shorts removal with navigation awareness
     */
    setupShortsRemoval() {
        let shortsInterval = null;
        
        const manageShortsRemoval = () => {
            const isOnShortsPage = Utils.isYouTubeShortsPage();
            const isOnAllowedPage = Utils.isFilteringAllowed();
            
            if (isOnShortsPage || !isOnAllowedPage) {
                if (shortsInterval) {
                    clearInterval(shortsInterval);
                    shortsInterval = null;
                }
                return;
            }
            
            if (!shortsInterval && isOnAllowedPage) {
                ContentFilter.removeYouTubeShorts();
                shortsInterval = setInterval(
                    ContentFilter.removeYouTubeShorts, 
                    ExtensionConfig.TIMING.SHORTS_CHECK_INTERVAL
                );
            }
        };
        
        manageShortsRemoval();
        
        const navigationObserver = new MutationObserver(() => {
            const currentPath = window.location.pathname;
            if (currentPath !== ExtensionState.lastPath) {
                ExtensionState.lastPath = currentPath;
                setTimeout(manageShortsRemoval, 500);
            }
        });
        
        navigationObserver.observe(document.body, {
            childList: true,
            subtree: true
        });

        ExtensionState.observers.set('shortsNavigation', navigationObserver);
    },

    /**
     * Setup page navigation observer
     */
    setupNavigationObserver() {
        const observer = new MutationObserver(() => {
            const currentPath = window.location.pathname;
            if (currentPath !== ExtensionState.lastPath) {
                ExtensionState.lastPath = currentPath;
                UIManager.updateStatusIndicator();
                Utils.updateShortsPageAttribute();
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });

        ExtensionState.observers.set('navigation', observer);
    },

    /**
     * Cleanup all observers and intervals
     */
    cleanup() {
        ExtensionState.observers.forEach(observer => observer.disconnect());
        ExtensionState.intervals.forEach(interval => clearInterval(interval));
        ExtensionState.observers.clear();
        ExtensionState.intervals.clear();
    }
};

// ============================================================================
// INITIALIZATION AND EVENT HANDLERS
// ============================================================================

/**
 * Main extension initialization and coordination
 */
const ExtensionManager = {
    /**
     * Initialize the extension
     */
    async initialize() {
        try {
            Utils.log('Initializing YouTube Channels Extension');
            
            // Fetch settings first
            await StorageManager.fetchSettings();
            
            // Initialize UI styles
            UIManager.initializeStyles();
            
            // Setup observers and filtering
            this.setupEventHandlers();
            this.setupObservers();
            
            // Initialize UI components
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', () => {
                    UIManager.createStatusIndicator();
                    Utils.updateShortsPageAttribute();
                });
            } else {
                UIManager.createStatusIndicator();
                Utils.updateShortsPageAttribute();
            }
            
            Utils.log('Extension initialized successfully');
        } catch (error) {
            console.error('[yt-channels] Failed to initialize extension:', error);
        }
    },

    /**
     * Setup all observers
     */
    setupObservers() {
        ObserverManager.setupNavigationObserver();
        ObserverManager.setupContinuousFiltering();
        ObserverManager.setupContentFiltering();
    },

    /**
     * Setup event handlers
     */
    setupEventHandlers() {
        // Storage change listener
        chrome.storage.onChanged.addListener((changes, namespace) => {
            if (changes[ExtensionConfig.STORAGE_KEYS.WHITELIST] || 
                changes[ExtensionConfig.STORAGE_KEYS.BLACKLIST]) {
                StorageManager.fetchSettings().then(() => {
                    VideoManager.filterVideosByWhitelist();
                    UIManager.updateStatusIndicator();
                });
            }
        });

        // Runtime message listener
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            if (request.action === 'updateRandomPercentage') {
                ExtensionState.nonWhitelistPercentage = request.percentage;
                VideoManager.filterVideosByWhitelist();
                UIManager.updateStatusIndicator();
            }
        });

        // Page unload cleanup
        window.addEventListener('beforeunload', () => {
            ObserverManager.cleanup();
        });
    }
};

// ============================================================================
// EXTENSION STARTUP
// ============================================================================

// Initialize the extension when the script loads
ExtensionManager.initialize();

// Export for debugging (if needed)
if (typeof window !== 'undefined') {
    window.YTChannelsExtension = {
        ExtensionState,
        VideoManager,
        ContentFilter,
        UIManager,
        Utils
    };
}