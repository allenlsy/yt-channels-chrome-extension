document.addEventListener('DOMContentLoaded', () => {
    const passwordSetup = document.getElementById('password-setup');
    const passwordPrompt = document.getElementById('password-prompt');
    const whitelistSection = document.getElementById('whitelist-section');
    const statusMessage = document.getElementById('status-message');

    const newPasswordInput = document.getElementById('new-password');
    const confirmPasswordInput = document.getElementById('confirm-password');
    const setPasswordBtn = document.getElementById('set-password-btn');
    const currentPasswordInput = document.getElementById('current-password');
    const unlockBtn = document.getElementById('unlock-btn');

    const channelInput = document.getElementById('channel-input');
    const addChannelBtn = document.getElementById('add-channel-btn');
    const whitelistContainer = document.getElementById('whitelist-container');

    const hideShortsCb = document.getElementById('hide-shorts');
    const hideSponsoredCb = document.getElementById('hide-sponsored');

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

    // Password setup
    setPasswordBtn.addEventListener('click', () => {
        const newPassword = newPasswordInput.value;
        const confirmPassword = confirmPasswordInput.value;

        if (!newPassword || !confirmPassword) {
            showStatus('Please enter and confirm password', true);
            return;
        }

        if (newPassword !== confirmPassword) {
            showStatus('Passwords do not match', true);
            return;
        }

        // TODO: Implement secure password hashing
        chrome.storage.local.set({ 
            'yt-channels-password': newPassword 
        }, () => {
            showStatus('Password set successfully');
            passwordSetup.style.display = 'none';
            passwordPrompt.style.display = 'block';
        });
    });

    // Password unlock
    unlockBtn.addEventListener('click', () => {
        const enteredPassword = currentPasswordInput.value;

        chrome.storage.local.get('yt-channels-password', (data) => {
            const storedPassword = data['yt-channels-password'];

            if (enteredPassword === storedPassword) {
                passwordPrompt.style.display = 'none';
                whitelistSection.style.display = 'block';
                showStatus('Whitelist unlocked');
                loadWhitelist();
            } else {
                showStatus('Incorrect password', true);
            }
        });
    });

    // Add channel to whitelist
    addChannelBtn.addEventListener('click', () => {
        const channelName = channelInput.value.trim();

        if (!channelName) {
            showStatus('Please enter a channel name', true);
            return;
        }

        chrome.storage.local.get('yt-channels-whitelist', (data) => {
            const whitelist = data['yt-channels-whitelist'] || [];
            const sortedChannels = [...whitelist].sort((a, b) => a.localeCompare(b));

            if (whitelist.includes(channelName)) {
                showStatus('Channel already in whitelist', true);
                return;
            }

            whitelist.push(channelName);
            chrome.storage.local.set({ 'yt-channels-whitelist': whitelist }, () => {
                showStatus('Channel added successfully');
                channelInput.value = '';
                loadWhitelist();
            });
        });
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

    // Advanced settings
    hideShortsCb.addEventListener('change', (e) => {
        chrome.storage.local.set({ 'yt-channels-hide-shorts': e.target.checked });
    });

    hideSponsoredCb.addEventListener('change', (e) => {
        chrome.storage.local.set({ 'yt-channels-hide-sponsored': e.target.checked });
    });

    // Load advanced settings
    chrome.storage.local.get(['yt-channels-hide-shorts', 'yt-channels-hide-sponsored'], (data) => {
        hideShortsCb.checked = data['yt-channels-hide-shorts'] || false;
        hideSponsoredCb.checked = data['yt-channels-hide-sponsored'] !== false;
    });

    // Check if password is set on page load
    chrome.storage.local.get('yt-channels-password', (data) => {
        const storedPassword = data['yt-channels-password'];

        if (!storedPassword) {
            passwordSetup.style.display = 'block';
            passwordPrompt.style.display = 'none';
        } else {
            passwordSetup.style.display = 'none';
            passwordPrompt.style.display = 'block';
        }
    });
});
