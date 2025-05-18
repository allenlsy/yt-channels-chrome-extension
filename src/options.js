document.addEventListener('DOMContentLoaded', () => {
    // Password section elements
    const passwordSection = document.getElementById('password-section');
    const passwordSetup = document.getElementById('password-setup');
    const passwordPrompt = document.getElementById('password-prompt');
    const newPasswordInput = document.getElementById('new-password');
    const confirmPasswordInput = document.getElementById('confirm-password');
    const setPasswordBtn = document.getElementById('set-password-btn');
    const currentPasswordInput = document.getElementById('current-password');
    const unlockBtn = document.getElementById('unlock-btn');
    const authMessage = document.getElementById('auth-message');
    const settingsContainer = document.getElementById('settings-container');

    // Settings sections
    const whitelistSection = document.getElementById('whitelist-section');
    const blacklistSection = document.getElementById('blacklist-section');
    const advancedSettings = document.getElementById('advanced-settings');

    // Other elements
    const channelInput = document.getElementById('channel-input');
    const addChannelBtn = document.getElementById('add-channel-btn');
    const whitelistContainer = document.getElementById('whitelist-container');
    const hideShortsCb = document.getElementById('hide-shorts');
    const hideSponsoredCb = document.getElementById('hide-sponsored');
    const hidePlayablesCb = document.getElementById('hide-playables');
    const nonWhitelistPercentage = document.getElementById('non-whitelist-percentage');
    const percentageDisplay = document.getElementById('percentage-display');
    const statusMessage = document.getElementById('status-message');

    const exportWhitelistBtn = document.getElementById('export-whitelist-btn');
    const importWhitelistBtn = document.getElementById('import-whitelist-btn');
    const importWhitelistInput = document.getElementById('import-whitelist-input');

    const addBlacklistChannelBtn = document.getElementById('add-blacklist-channel-btn');
    const removeAllBlacklistChannelsBtn = document.getElementById('remove-all-blacklist-channels-btn');
    const blacklistContainer = document.getElementById('blacklist-container');
    const exportBlacklistBtn = document.getElementById('export-blacklist-btn');
    const importBlacklistBtn = document.getElementById('import-blacklist-btn');
    const importBlacklistInput = document.getElementById('import-blacklist-input');

    // Add channel counter element
    const channelCounter = document.createElement('div');
    channelCounter.id = 'channel-counter';
    channelCounter.style.marginBottom = '10px';
    channelCounter.style.fontWeight = 'bold';
    whitelistSection.insertBefore(channelCounter, whitelistSection.firstChild);

    // Utility function to show status message
    function showStatus(message, isError = false) {
        statusMessage.textContent = message;
        statusMessage.className = `status-message ${isError ? 'error' : 'success'}`;
        setTimeout(() => {
            statusMessage.textContent = '';
            statusMessage.className = 'status-message';
        }, 3000);
    }

    // Load settings
    function loadSettings() {
        console.log('Loading settings...');
        chrome.runtime.sendMessage({ action: 'getSettings' }, (response) => {
            console.log('Received settings:', response);
            
            hideShortsCb.checked = response.hideShorts;
            hideSponsoredCb.checked = response.hideSponsored;
            hidePlayablesCb.checked = response.hidePlayables;
            const percentage = response.randomPercentage || 0;
            nonWhitelistPercentage.value = percentage;
            percentageDisplay.textContent = `${percentage}%`;
            
            console.log('Updated checkbox states:', {
                hideShorts: hideShortsCb.checked,
                hideSponsored: hideSponsoredCb.checked,
                hidePlayables: hidePlayablesCb.checked
            });

            if (response.isAuthenticated) {
                showAdvancedSettings();
            }
        });

        // Load whitelist
        chrome.storage.local.get('yt-channels-whitelist', (data) => {
            const whitelist = data['yt-channels-whitelist'] || [];
            displayWhitelist(whitelist);
        });
    }

    // Handle password submission
    setPasswordBtn.addEventListener('click', () => {
        const newPassword = newPasswordInput.value;
        const confirmPassword = confirmPasswordInput.value;

        if (!newPassword || !confirmPassword) {
            showAuthMessage('Please enter and confirm password', 'error');
            return;
        }

        if (newPassword !== confirmPassword) {
            showAuthMessage('Passwords do not match', 'error');
            return;
        }

        chrome.runtime.sendMessage({ 
            action: 'setPassword',
            password: newPassword
        }, (response) => {
            if (response.success) {
                showAuthMessage('Password set successfully', 'success');
                setTimeout(() => {
                    showSettings();
                }, 1000); // Show settings after the success message
            } else {
                showAuthMessage('Error setting password', 'error');
            }
        });
    });

    // Unlock settings
    unlockBtn.addEventListener('click', () => {
        const password = currentPasswordInput.value;
        if (!password) {
            showAuthMessage('Please enter password', 'error');
            return;
        }

        chrome.runtime.sendMessage({ 
            action: 'validatePassword',
            password: password
        }, (response) => {
            if (response.isValid) {
                showAuthMessage('Settings unlocked', 'success');
                setTimeout(() => {
                    showSettings();
                }, 1000); // Show settings after the success message
            } else {
                showAuthMessage('Invalid password', 'error');
                currentPasswordInput.value = '';
            }
        });
    });

    function showSettings() {
        console.log('Showing settings...');
        // Hide password section
        passwordSection.style.display = 'none';
        
        // Show settings container and all sections
        settingsContainer.style.display = 'block';
        whitelistSection.style.display = 'block';
        blacklistSection.style.display = 'block';
        advancedSettings.style.display = 'block';

        // Load settings
        loadSettings();
    }

    function showAuthMessage(message, type) {
        authMessage.textContent = message;
        authMessage.className = `status-message ${type}`;
        authMessage.style.display = 'block';
        
        setTimeout(() => {
            authMessage.style.display = 'none';
        }, 3000);
    }

    // Show/hide advanced settings
    hideShortsCb.addEventListener('change', () => {
        chrome.runtime.sendMessage({
            action: 'setHideShorts',
            value: hideShortsCb.checked
        }, handleSettingResponse);
    });

    hideSponsoredCb.addEventListener('change', () => {
        chrome.runtime.sendMessage({
            action: 'setHideSponsored',
            value: hideSponsoredCb.checked
        }, handleSettingResponse);
    });

    hidePlayablesCb.addEventListener('change', () => {
        chrome.runtime.sendMessage({
            action: 'setHidePlayables',
            value: hidePlayablesCb.checked
        }, handleSettingResponse);
    });

    nonWhitelistPercentage.addEventListener('input', () => {
        // Update display immediately when sliding
        const value = parseInt(nonWhitelistPercentage.value) || 0;
        percentageDisplay.textContent = `${value}%`;
    });

    nonWhitelistPercentage.addEventListener('change', () => {
        const value = parseInt(nonWhitelistPercentage.value) || 0;
        nonWhitelistPercentage.value = Math.max(0, Math.min(100, value));
        
        chrome.runtime.sendMessage({
            action: 'setRandomPercentage',
            percentage: nonWhitelistPercentage.value
        }, handleSettingResponse);
    });

    function handleSettingResponse(response) {
        if (!response.success) {
            if (response.error === 'Authentication required to change advanced settings') {
                // Reset the UI
                loadSettings();
                // Show auth section
                advancedSettings.style.display = 'none';
                passwordSection.style.display = 'block';
                showAuthMessage('Authentication required to change settings', 'error');
            }
        }
    }

    // Whitelist management
    function displayWhitelist(whitelist) {
        whitelistContainer.innerHTML = '';
        whitelist.forEach(channel => {
            const channelItem = document.createElement('div');
            channelItem.className = 'channel-item';
            channelItem.innerHTML = `
                <span class="channel-name">${channel}</span>
                <button class="remove-btn" data-channel="${channel}">×</button>
            `;
            whitelistContainer.appendChild(channelItem);
        });

        // If no channels, show a message
        if (whitelist.length === 0) {
            const emptyMessage = document.createElement('div');
            emptyMessage.className = 'channel-item';
            emptyMessage.innerHTML = `
                <span class="channel-name" style="color: #666;">No channels in whitelist</span>
            `;
            whitelistContainer.appendChild(emptyMessage);
        }
    }

    addChannelBtn.addEventListener('click', () => {
        const channel = channelInput.value.trim();
        if (channel) {
            chrome.storage.local.get('yt-channels-whitelist', (data) => {
                const whitelist = data['yt-channels-whitelist'] || [];
                if (!whitelist.includes(channel)) {
                    whitelist.push(channel);
                    chrome.storage.local.set({ 'yt-channels-whitelist': whitelist }, () => {
                        displayWhitelist(whitelist);
                        channelInput.value = '';
                    });
                }
            });
        }
    });

    whitelistContainer.addEventListener('click', (e) => {
        if (e.target.classList.contains('remove-btn')) {
            const channel = e.target.dataset.channel;
            chrome.storage.local.get('yt-channels-whitelist', (data) => {
                const whitelist = data['yt-channels-whitelist'] || [];
                const index = whitelist.indexOf(channel);
                if (index > -1) {
                    whitelist.splice(index, 1);
                    chrome.storage.local.set({ 'yt-channels-whitelist': whitelist }, () => {
                        displayWhitelist(whitelist);
                    });
                }
            });
        }
    });

    // Export/Import functionality
    exportWhitelistBtn.addEventListener('click', () => {
        chrome.storage.local.get('yt-channels-whitelist', (data) => {
            const whitelist = data['yt-channels-whitelist'] || [];
            const exportData = {
                whitelist: whitelist,
                timestamp: new Date().toISOString()
            };
            
            const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `yt-channels-whitelist-${new Date().toISOString().split('T')[0]}.json`;
            a.click();
            URL.revokeObjectURL(url);
        });
    });

    importWhitelistBtn.addEventListener('click', () => {
        importWhitelistInput.click();
    });

    importWhitelistInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const importData = JSON.parse(e.target.result);
                    const whitelist = importData.whitelist || importData.channels || [];
                    
                    chrome.storage.local.get('yt-channels-whitelist', (data) => {
                        const currentWhitelist = data['yt-channels-whitelist'] || [];
                        const mergedWhitelist = [...new Set([...currentWhitelist, ...whitelist])];
                        
                        chrome.storage.local.set({ 'yt-channels-whitelist': mergedWhitelist }, () => {
                            displayWhitelist(mergedWhitelist);
                            showAuthMessage('Whitelist imported successfully', 'success');
                        });
                    });
                } catch (error) {
                    showAuthMessage('Error importing whitelist', 'error');
                }
            };
            reader.readAsText(file);
        }
    });

    // Load and display whitelist
    function loadWhitelist() {
        chrome.storage.local.get('yt-channels-whitelist', (data) => {
            const whitelist = data['yt-channels-whitelist'] || [];
            const sortedChannels = [...whitelist].sort((a, b) => a.localeCompare(b));
            whitelistContainer.innerHTML = '';

            // Update channel counter
            channelCounter.textContent = `Total Channels: ${whitelist.length}`;

            sortedChannels.forEach((channel, index) => {
                const li = document.createElement('li');
                li.innerHTML = `
                    ${channel}
                    <button class="remove-channel" data-channel="${channel}">Remove</button>
                `;
                whitelistContainer.appendChild(li);
            });

            // If no channels, show a message
            if (whitelist.length === 0) {
                const noChannelsMsg = document.createElement('li');
                noChannelsMsg.textContent = 'No channels in whitelist';
                noChannelsMsg.style.color = 'gray';
                whitelistContainer.appendChild(noChannelsMsg);
            }

            // Add event listeners to remove buttons
            document.querySelectorAll('.remove-channel').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const channelToRemove = e.target.dataset.channel;
                    chrome.storage.local.get('yt-channels-whitelist', (data) => {
                        const whitelist = data['yt-channels-whitelist'] || [];
                        const updatedWhitelist = whitelist.filter(ch => ch !== channelToRemove);

                        chrome.storage.local.set({ 'yt-channels-whitelist': updatedWhitelist }, () => {
                            showStatus('Channel removed successfully');
                            loadWhitelist();
                        });
                    });
                });
            });
        });
    }

    // Remove All Channels button
    const removeAllChannelsBtn = document.getElementById('remove-all-channels-btn');
    removeAllChannelsBtn.addEventListener('click', () => {
        // Confirm before removing all channels
        const confirmRemove = confirm('Are you sure you want to remove ALL channels from the whitelist? This cannot be undone.');
        
        if (confirmRemove) {
            chrome.storage.local.set({ 'yt-channels-whitelist': [] }, () => {
                showStatus('All channels removed from whitelist');
                loadWhitelist();
            });
        }
    });

    // Add channel to blacklist
    addBlacklistChannelBtn.addEventListener('click', () => {
        const channelName = blacklistChannelInput.value.trim();

        if (!channelName) {
            showStatus('Please enter a channel name', true);
            return;
        }

        chrome.storage.local.get('yt-channels-blacklist', (data) => {
            const blacklist = data['yt-channels-blacklist'] || [];
            const sortedChannels = [...blacklist].sort((a, b) => a.localeCompare(b));

            if (blacklist.includes(channelName)) {
                showStatus('Channel already in blacklist', true);
                return;
            }

            blacklist.push(channelName);
            chrome.storage.local.set({ 'yt-channels-blacklist': blacklist }, () => {
                showStatus('Channel added to blacklist successfully');
                blacklistChannelInput.value = '';
                loadBlacklist();
            });
        });
    });

    // Load and display blacklist
    function loadBlacklist() {
        chrome.storage.local.get('yt-channels-blacklist', (data) => {
            const blacklist = data['yt-channels-blacklist'] || [];
            const sortedChannels = [...blacklist].sort((a, b) => a.localeCompare(b));
            blacklistContainer.innerHTML = '';

            sortedChannels.forEach((channel) => {
                const li = document.createElement('li');
                li.innerHTML = `
                    ${channel}
                    <button class="remove-channel" data-channel="${channel}">Remove</button>
                `;
                blacklistContainer.appendChild(li);
            });

            // If no channels, show a message
            if (blacklist.length === 0) {
                const noChannelsMsg = document.createElement('li');
                noChannelsMsg.textContent = 'No channels in blacklist';
                noChannelsMsg.style.color = 'gray';
                blacklistContainer.appendChild(noChannelsMsg);
            }

            // Add event listeners to remove buttons
            document.querySelectorAll('#blacklist-container .remove-channel').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const channelToRemove = e.target.dataset.channel;
                    chrome.storage.local.get('yt-channels-blacklist', (data) => {
                        const blacklist = data['yt-channels-blacklist'] || [];
                        const updatedBlacklist = blacklist.filter(ch => ch !== channelToRemove);

                        chrome.storage.local.set({ 'yt-channels-blacklist': updatedBlacklist }, () => {
                            showStatus('Channel removed from blacklist successfully');
                            loadBlacklist();
                        });
                    });
                });
            });
        });
    }

    // Remove All Blacklisted Channels button
    removeAllBlacklistChannelsBtn.addEventListener('click', () => {
        const confirmRemove = confirm('Are you sure you want to remove ALL channels from the blacklist? This cannot be undone.');
        
        if (confirmRemove) {
            chrome.storage.local.set({ 'yt-channels-blacklist': [] }, () => {
                showStatus('All channels removed from blacklist');
                loadBlacklist();
            });
        }
    });

    // Export blacklist
    exportBlacklistBtn.addEventListener('click', () => {
        chrome.storage.local.get('yt-channels-blacklist', (data) => {
            const blacklist = data['yt-channels-blacklist'] || [];
            const exportData = {
                timestamp: new Date().toISOString(),
                blacklist: blacklist
            };

            const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `youtube-channels-blacklist-${new Date().toISOString().split('T')[0]}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            showStatus('Blacklist exported successfully');
        });
    });

    // Import blacklist
    importBlacklistBtn.addEventListener('click', () => {
        importBlacklistInput.click();
    });

    importBlacklistInput.addEventListener('change', (event) => {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const importData = JSON.parse(e.target.result);
                
                if (!importData.blacklist || !Array.isArray(importData.blacklist)) {
                    throw new Error('Invalid blacklist format');
                }

                chrome.storage.local.get('yt-channels-blacklist', (data) => {
                    const currentBlacklist = new Set(data['yt-channels-blacklist'] || []);
                    importData.blacklist.forEach(channel => currentBlacklist.add(channel));
                    
                    const newBlacklist = Array.from(currentBlacklist);
                    chrome.storage.local.set({ 'yt-channels-blacklist': newBlacklist }, () => {
                        showStatus(`Imported ${importData.blacklist.length} channels to blacklist successfully`);
                        loadBlacklist();
                    });
                });
            } catch (error) {
                showStatus('Error importing blacklist: ' + error.message, true);
            }
        };
        reader.onerror = () => {
            showStatus('Error reading file', true);
        };
        reader.readAsText(file);

        event.target.value = '';
    });

    // Check authentication status first
    chrome.runtime.sendMessage({ action: 'checkAuth' }, (response) => {
        console.log('Auth check response:', response);
        if (response.isAuthenticated) {
            showSettings();
        } else {
            // Check if password is set
            chrome.storage.local.get('yt-channels-password-hash', (data) => {
                if (!data['yt-channels-password-hash']) {
                    // No password set, show password setup
                    passwordSetup.style.display = 'block';
                    passwordPrompt.style.display = 'none';
                } else {
                    // Password exists, show password prompt
                    passwordSetup.style.display = 'none';
                    passwordPrompt.style.display = 'block';
                }
                passwordSection.style.display = 'block';
            });
        }
    });

    // Also load settings immediately to ensure they're loaded regardless of auth state
    loadSettings();
});
