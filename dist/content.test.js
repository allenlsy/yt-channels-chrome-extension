// Unit tests for yt-channels content script filtering logic
// Run with: npx jest src/content.test.js

const { normalizeChannelName, isChannelWhitelisted } = require('./filterUtils');

describe('normalizeChannelName', () => {
    it('trims whitespace and lowercases', () => {
        expect(normalizeChannelName('  Veritasium ')).toBe('veritasium');
        expect(normalizeChannelName('MKBHD')).toBe('mkbhd');
        expect(normalizeChannelName(' Kurzgesagt – In a Nutshell\n')).toBe('kurzgesagt – in a nutshell');
    });
});

describe('isChannelWhitelisted', () => {
    const whitelist = ['veritasium', 'mkbhd'];
    it('returns true for whitelisted channels', () => {
        expect(isChannelWhitelisted('Veritasium', whitelist)).toBe(true);
        expect(isChannelWhitelisted('  MKBHD ', whitelist)).toBe(true);
    });
    it('returns false for non-whitelisted channels', () => {
        expect(isChannelWhitelisted('NotAChannel', whitelist)).toBe(false);
    });
    it('is case-insensitive and trims whitespace', () => {
        expect(isChannelWhitelisted(' veritasium ', whitelist)).toBe(true);
        expect(isChannelWhitelisted('MKBHD', whitelist)).toBe(true);
    });
});
