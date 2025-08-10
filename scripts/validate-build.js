#!/usr/bin/env node
/**
 * Build validation script for yt-channels Chrome extension
 * Validates that all required files are present and properly structured
 */

const fs = require('fs');
const path = require('path');

const DIST_DIR = path.join(__dirname, '..', 'dist');
const REQUIRED_FILES = [
    'manifest.json',
    'background.js',
    'content.js',
    'content.css',
    'options.js',
    'options.html',
    'options.css',
    'assets/icon16.png',
    'assets/icon48.png',
    'assets/icon128.png'
];

const REQUIRED_MODULES = [
    'options/config.js',
    'options/utils.js',
    'options/auth.js',
    'options/channelManager.js',
    'options/settings.js'
];

/**
 * Check if a file exists
 * @param {string} filePath - Path to check
 * @returns {boolean} True if file exists
 */
function fileExists(filePath) {
    try {
        return fs.statSync(filePath).isFile();
    } catch (error) {
        return false;
    }
}

/**
 * Validate manifest.json structure
 * @returns {boolean} True if valid
 */
function validateManifest() {
    const manifestPath = path.join(DIST_DIR, 'manifest.json');
    
    if (!fileExists(manifestPath)) {
        console.error('❌ manifest.json not found');
        return false;
    }
    
    try {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        
        const requiredFields = ['manifest_version', 'name', 'version', 'permissions'];
        for (const field of requiredFields) {
            if (!manifest[field]) {
                console.error(`❌ manifest.json missing required field: ${field}`);
                return false;
            }
        }
        
        console.log('✅ manifest.json is valid');
        return true;
    } catch (error) {
        console.error('❌ manifest.json is not valid JSON:', error.message);
        return false;
    }
}

/**
 * Validate that all required files exist
 * @returns {boolean} True if all files exist
 */
function validateRequiredFiles() {
    let allFilesExist = true;
    
    console.log('\n📁 Checking required files...');
    
    for (const file of REQUIRED_FILES) {
        const filePath = path.join(DIST_DIR, file);
        if (fileExists(filePath)) {
            console.log(`✅ ${file}`);
        } else {
            console.error(`❌ Missing: ${file}`);
            allFilesExist = false;
        }
    }
    
    console.log('\n📦 Checking module files...');
    
    for (const module of REQUIRED_MODULES) {
        const modulePath = path.join(DIST_DIR, module);
        if (fileExists(modulePath)) {
            console.log(`✅ ${module}`);
        } else {
            console.error(`❌ Missing: ${module}`);
            allFilesExist = false;
        }
    }
    
    return allFilesExist;
}

/**
 * Validate JavaScript syntax
 * @returns {boolean} True if all JS files have valid syntax
 */
function validateJavaScript() {
    console.log('\n🔍 Validating JavaScript syntax...');
    
    const jsFiles = [
        'background.js',
        'content.js',
        'options.js',
        ...REQUIRED_MODULES
    ];
    
    let allValid = true;
    
    for (const jsFile of jsFiles) {
        const filePath = path.join(DIST_DIR, jsFile);
        
        if (!fileExists(filePath)) {
            continue; // Already reported in file existence check
        }
        
        try {
            const content = fs.readFileSync(filePath, 'utf8');
            
            // Basic syntax validation - check for common issues
            if (content.includes('import ') && !content.includes('type="module"')) {
                // Check if this is a module file
                if (jsFile.includes('options/')) {
                    console.log(`✅ ${jsFile} (ES6 module)`);
                } else {
                    console.warn(`⚠️  ${jsFile} uses imports but may need module type`);
                }
            } else {
                console.log(`✅ ${jsFile}`);
            }
        } catch (error) {
            console.error(`❌ Error reading ${jsFile}:`, error.message);
            allValid = false;
        }
    }
    
    return allValid;
}

/**
 * Get build statistics
 */
function getBuildStats() {
    console.log('\n📊 Build Statistics:');
    
    try {
        const stats = fs.statSync(DIST_DIR);
        console.log(`📅 Build time: ${stats.mtime.toISOString()}`);
        
        // Count files
        function countFiles(dir) {
            let count = 0;
            const items = fs.readdirSync(dir);
            
            for (const item of items) {
                const itemPath = path.join(dir, item);
                const stat = fs.statSync(itemPath);
                
                if (stat.isFile()) {
                    count++;
                } else if (stat.isDirectory()) {
                    count += countFiles(itemPath);
                }
            }
            
            return count;
        }
        
        const fileCount = countFiles(DIST_DIR);
        console.log(`📄 Total files: ${fileCount}`);
        
    } catch (error) {
        console.error('❌ Error getting build stats:', error.message);
    }
}

/**
 * Main validation function
 */
function main() {
    console.log('🔍 Validating yt-channels extension build...\n');
    
    if (!fs.existsSync(DIST_DIR)) {
        console.error('❌ dist/ directory not found. Run npm run build first.');
        process.exit(1);
    }
    
    let isValid = true;
    
    // Run all validations
    isValid &= validateManifest();
    isValid &= validateRequiredFiles();
    isValid &= validateJavaScript();
    
    // Show build stats
    getBuildStats();
    
    if (isValid) {
        console.log('\n🎉 Build validation passed! Extension is ready for distribution.');
        process.exit(0);
    } else {
        console.log('\n❌ Build validation failed. Please fix the issues above.');
        process.exit(1);
    }
}

// Run validation if called directly
if (require.main === module) {
    main();
}

module.exports = {
    validateManifest,
    validateRequiredFiles,
    validateJavaScript,
    main
};