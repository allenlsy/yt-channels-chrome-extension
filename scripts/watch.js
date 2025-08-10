#!/usr/bin/env node
/**
 * Development watch script for yt-channels Chrome extension
 * Monitors source files and automatically rebuilds on changes
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const SRC_DIR = path.join(__dirname, '..', 'src');
const ROOT_DIR = path.join(__dirname, '..');
const WATCH_FILES = [
    'manifest.json',
    'src/**/*.js',
    'src/**/*.css',
    'src/**/*.html',
    'assets/**/*'
];

let isBuilding = false;
let buildTimeout = null;

/**
 * Execute build command
 */
function build() {
    if (isBuilding) {
        console.log('⏳ Build already in progress, skipping...');
        return;
    }
    
    isBuilding = true;
    console.log('\n🔨 Building extension...');
    
    try {
        execSync('npm run build:dev', { 
            cwd: ROOT_DIR, 
            stdio: 'inherit' 
        });
        console.log('✅ Build completed successfully\n');
    } catch (error) {
        console.error('❌ Build failed:', error.message);
    } finally {
        isBuilding = false;
    }
}

/**
 * Debounced build function
 * @param {number} delay - Delay in milliseconds
 */
function debouncedBuild(delay = 1000) {
    if (buildTimeout) {
        clearTimeout(buildTimeout);
    }
    
    buildTimeout = setTimeout(() => {
        build();
        buildTimeout = null;
    }, delay);
}

/**
 * Watch a directory for changes
 * @param {string} dir - Directory to watch
 * @param {Function} callback - Callback function
 */
function watchDirectory(dir, callback) {
    if (!fs.existsSync(dir)) {
        console.warn(`⚠️  Directory ${dir} does not exist, skipping watch`);
        return;
    }
    
    console.log(`👀 Watching ${dir}`);
    
    fs.watch(dir, { recursive: true }, (eventType, filename) => {
        if (filename) {
            const filePath = path.join(dir, filename);
            
            // Skip temporary files and directories
            if (filename.includes('.tmp') || 
                filename.includes('.swp') || 
                filename.includes('node_modules') ||
                filename.includes('.git') ||
                filename.includes('dist')) {
                return;
            }
            
            // Only watch specific file types
            const ext = path.extname(filename);
            if (!['.js', '.css', '.html', '.json', '.png'].includes(ext)) {
                return;
            }
            
            console.log(`📝 ${eventType}: ${filename}`);
            callback(filePath);
        }
    });
}

/**
 * Watch specific files
 * @param {string} file - File to watch
 * @param {Function} callback - Callback function
 */
function watchFile(file, callback) {
    const filePath = path.join(ROOT_DIR, file);
    
    if (!fs.existsSync(filePath)) {
        console.warn(`⚠️  File ${file} does not exist, skipping watch`);
        return;
    }
    
    console.log(`👀 Watching ${file}`);
    
    fs.watchFile(filePath, (curr, prev) => {
        if (curr.mtime !== prev.mtime) {
            console.log(`📝 modified: ${file}`);
            callback(filePath);
        }
    });
}

/**
 * Display help information
 */
function showHelp() {
    console.log(`
🛠️  yt-channels Development Watch Mode

This script monitors your source files and automatically rebuilds the extension when changes are detected.

Watched locations:
- src/ (all .js, .css, .html files)
- manifest.json
- assets/ (all files)

Commands while running:
- Press 'r' + Enter to force rebuild
- Press 'h' + Enter to show this help
- Press 'q' + Enter or Ctrl+C to quit

`);
}

/**
 * Setup keyboard input handling
 */
function setupKeyboardInput() {
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding('utf8');
    
    let inputBuffer = '';
    
    process.stdin.on('data', (key) => {
        // Handle Ctrl+C
        if (key === '\u0003') {
            console.log('\n👋 Stopping watch mode...');
            process.exit(0);
        }
        
        // Handle Enter
        if (key === '\r' || key === '\n') {
            const command = inputBuffer.trim().toLowerCase();
            inputBuffer = '';
            
            switch (command) {
                case 'r':
                case 'rebuild':
                    console.log('🔄 Force rebuilding...');
                    debouncedBuild(100);
                    break;
                case 'h':
                case 'help':
                    showHelp();
                    break;
                case 'q':
                case 'quit':
                case 'exit':
                    console.log('\n👋 Stopping watch mode...');
                    process.exit(0);
                    break;
                default:
                    if (command) {
                        console.log(`❓ Unknown command: ${command}. Press 'h' for help.`);
                    }
            }
        } else {
            inputBuffer += key;
        }
    });
}

/**
 * Main watch function
 */
function main() {
    console.log('🚀 Starting yt-channels development watch mode...');
    
    // Initial build
    build();
    
    // Setup file watchers
    watchDirectory(SRC_DIR, () => debouncedBuild());
    watchFile('manifest.json', () => debouncedBuild());
    
    const assetsDir = path.join(ROOT_DIR, 'assets');
    if (fs.existsSync(assetsDir)) {
        watchDirectory(assetsDir, () => debouncedBuild());
    }
    
    // Setup keyboard input
    setupKeyboardInput();
    
    showHelp();
    
    console.log('✅ Watch mode active. Make changes to your files to trigger rebuilds.');
    console.log('💡 Tip: The extension will be rebuilt in the dist/ folder.\n');
}

// Handle process termination
process.on('SIGINT', () => {
    console.log('\n👋 Stopping watch mode...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n👋 Stopping watch mode...');
    process.exit(0);
});

// Run if called directly
if (require.main === module) {
    main();
}

module.exports = {
    build,
    debouncedBuild,
    watchDirectory,
    watchFile,
    main
};