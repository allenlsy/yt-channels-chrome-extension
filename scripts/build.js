#!/usr/bin/env node
/**
 * Build script for yt-channels Chrome extension
 * Creates production-ready distribution files
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT_DIR = path.join(__dirname, '..');
const SRC_DIR = path.join(ROOT_DIR, 'src');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const ASSETS_DIR = path.join(ROOT_DIR, 'assets');
const PACKAGE_DIR = path.join(ROOT_DIR, 'packages');

/**
 * Build configuration
 */
const BUILD_CONFIG = {
    // Files to copy directly
    COPY_FILES: [
        'manifest.json',
        'src/background.js',
        'src/content.js',
        'src/options.js',
        'src/options.html',
        'src/options.css'
    ],
    
    // Directories to copy recursively
    COPY_DIRS: [
        { src: 'src/options', dest: 'options' },
        { src: 'assets', dest: 'assets' }
    ],
    
    // Files to exclude from production build
    EXCLUDE_PATTERNS: [
        '*.test.js',
        '*.spec.js',
        '**/.DS_Store',
        '**/Thumbs.db',
        '**/*.tmp',
        '**/*.swp'
    ]
};

/**
 * Utility functions
 */
class BuildUtils {
    /**
     * Check if file/directory exists
     */
    static exists(filePath) {
        return fs.existsSync(filePath);
    }
    
    /**
     * Create directory recursively
     */
    static ensureDir(dirPath) {
        if (!fs.existsSync(dirPath)) {
            fs.mkdirSync(dirPath, { recursive: true });
            console.log(`📁 Created directory: ${path.relative(ROOT_DIR, dirPath)}`);
        }
    }
    
    /**
     * Remove directory recursively
     */
    static removeDir(dirPath) {
        if (fs.existsSync(dirPath)) {
            fs.rmSync(dirPath, { recursive: true, force: true });
            console.log(`🗑️  Removed directory: ${path.relative(ROOT_DIR, dirPath)}`);
        }
    }
    
    /**
     * Copy file
     */
    static copyFile(src, dest) {
        const srcPath = path.resolve(ROOT_DIR, src);
        const destPath = path.resolve(DIST_DIR, dest || src);
        
        if (!fs.existsSync(srcPath)) {
            console.warn(`⚠️  Source file not found: ${src}`);
            return false;
        }
        
        BuildUtils.ensureDir(path.dirname(destPath));
        fs.copyFileSync(srcPath, destPath);
        console.log(`📄 Copied: ${src} → ${path.relative(ROOT_DIR, destPath)}`);
        return true;
    }
    
    /**
     * Copy directory recursively
     */
    static copyDir(src, dest) {
        const srcPath = path.resolve(ROOT_DIR, src);
        const destPath = path.resolve(DIST_DIR, dest);
        
        if (!fs.existsSync(srcPath)) {
            console.warn(`⚠️  Source directory not found: ${src}`);
            return false;
        }
        
        BuildUtils.ensureDir(destPath);
        
        const items = fs.readdirSync(srcPath);
        for (const item of items) {
            const srcItem = path.join(srcPath, item);
            const destItem = path.join(destPath, item);
            
            // Skip excluded patterns
            if (BuildUtils.shouldExclude(item)) {
                continue;
            }
            
            const stat = fs.statSync(srcItem);
            if (stat.isDirectory()) {
                BuildUtils.copyDir(path.relative(ROOT_DIR, srcItem), path.relative(DIST_DIR, destItem));
            } else {
                fs.copyFileSync(srcItem, destItem);
            }
        }
        
        console.log(`📁 Copied directory: ${src} → ${path.relative(ROOT_DIR, destPath)}`);
        return true;
    }
    
    /**
     * Check if file should be excluded
     */
    static shouldExclude(filename) {
        return BUILD_CONFIG.EXCLUDE_PATTERNS.some(pattern => {
            if (pattern.includes('*')) {
                const regex = new RegExp(pattern.replace(/\*/g, '.*'));
                return regex.test(filename);
            }
            return filename === pattern;
        });
    }
    
    /**
     * Get file size in human readable format
     */
    static getFileSize(filePath) {
        const stats = fs.statSync(filePath);
        const bytes = stats.size;
        
        if (bytes === 0) return '0 B';
        
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }
    
    /**
     * Get directory size recursively
     */
    static getDirSize(dirPath) {
        let totalSize = 0;
        
        function calculateSize(currentPath) {
            const items = fs.readdirSync(currentPath);
            
            for (const item of items) {
                const itemPath = path.join(currentPath, item);
                const stats = fs.statSync(itemPath);
                
                if (stats.isDirectory()) {
                    calculateSize(itemPath);
                } else {
                    totalSize += stats.size;
                }
            }
        }
        
        if (fs.existsSync(dirPath)) {
            calculateSize(dirPath);
        }
        
        return totalSize;
    }
}

/**
 * Build tasks
 */
class BuildTasks {
    /**
     * Clean dist directory
     */
    static clean() {
        console.log('🧹 Cleaning build directory...');
        BuildUtils.removeDir(DIST_DIR);
        BuildUtils.ensureDir(DIST_DIR);
    }
    
    /**
     * Copy files to dist
     */
    static copyFiles() {
        console.log('\n📋 Copying files...');
        
        // Copy individual files
        for (const file of BUILD_CONFIG.COPY_FILES) {
            BuildUtils.copyFile(file);
        }
        
        // Copy directories
        for (const { src, dest } of BUILD_CONFIG.COPY_DIRS) {
            BuildUtils.copyDir(src, dest);
        }
    }
    
    /**
     * Validate manifest.json
     */
    static validateManifest() {
        console.log('\n🔍 Validating manifest...');
        
        const manifestPath = path.join(DIST_DIR, 'manifest.json');
        if (!fs.existsSync(manifestPath)) {
            throw new Error('manifest.json not found in dist directory');
        }
        
        try {
            const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
            
            // Required fields
            const requiredFields = ['manifest_version', 'name', 'version'];
            for (const field of requiredFields) {
                if (!manifest[field]) {
                    throw new Error(`Missing required field in manifest: ${field}`);
                }
            }
            
            console.log(`✅ Manifest valid - ${manifest.name} v${manifest.version}`);
            return manifest;
        } catch (error) {
            throw new Error(`Invalid manifest.json: ${error.message}`);
        }
    }
    
    /**
     * Run validation script
     */
    static validate() {
        console.log('\n🔍 Running validation...');
        
        try {
            execSync('node scripts/validate-build.js', {
                cwd: ROOT_DIR,
                stdio: 'inherit'
            });
        } catch (error) {
            throw new Error(`Validation failed: ${error.message}`);
        }
    }
    
    /**
     * Create package
     */
    static package(manifest) {
        console.log('\n📦 Creating package...');
        
        BuildUtils.ensureDir(PACKAGE_DIR);
        
        const packageName = `${manifest.name.replace(/\s+/g, '-').toLowerCase()}-v${manifest.version}.zip`;
        const packagePath = path.join(PACKAGE_DIR, packageName);
        
        try {
            // Remove existing package
            if (fs.existsSync(packagePath)) {
                fs.unlinkSync(packagePath);
            }
            
            // Create zip package
            execSync(`cd "${DIST_DIR}" && zip -r "${packagePath}" .`, {
                stdio: 'pipe'
            });
            
            const packageSize = BuildUtils.getFileSize(packagePath);
            console.log(`✅ Package created: ${packageName} (${packageSize})`);
            
            return packagePath;
        } catch (error) {
            throw new Error(`Package creation failed: ${error.message}`);
        }
    }
    
    /**
     * Show build statistics
     */
    static showStats() {
        console.log('\n📊 Build Statistics:');
        
        const distSize = BuildUtils.getDirSize(DIST_DIR);
        const files = [];
        
        function collectFiles(dir, prefix = '') {
            const items = fs.readdirSync(dir);
            
            for (const item of items) {
                const itemPath = path.join(dir, item);
                const relativePath = path.join(prefix, item);
                const stats = fs.statSync(itemPath);
                
                if (stats.isDirectory()) {
                    collectFiles(itemPath, relativePath);
                } else {
                    files.push({
                        path: relativePath,
                        size: stats.size
                    });
                }
            }
        }
        
        collectFiles(DIST_DIR);
        
        console.log(`Total size: ${BuildUtils.getFileSize(distSize)}`);
        console.log(`Total files: ${files.length}`);
        
        // Show largest files
        const largestFiles = files
            .sort((a, b) => b.size - a.size)
            .slice(0, 5);
        
        if (largestFiles.length > 0) {
            console.log('\nLargest files:');
            for (const file of largestFiles) {
                console.log(`  ${file.path}: ${BuildUtils.getFileSize(file.size)}`);
            }
        }
    }
}

/**
 * Main build function
 */
function build(options = {}) {
    const startTime = Date.now();
    
    try {
        console.log('🚀 Starting build process...');
        
        // Clean
        if (!options.skipClean) {
            BuildTasks.clean();
        }
        
        // Copy files
        BuildTasks.copyFiles();
        
        // Validate
        const manifest = BuildTasks.validateManifest();
        
        if (!options.skipValidation) {
            BuildTasks.validate();
        }
        
        // Package
        let packagePath = null;
        if (options.package) {
            packagePath = BuildTasks.package(manifest);
        }
        
        // Stats
        if (!options.skipStats) {
            BuildTasks.showStats();
        }
        
        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        console.log(`\n✅ Build completed successfully in ${duration}s`);
        
        return {
            success: true,
            manifest,
            packagePath,
            duration: parseFloat(duration)
        };
        
    } catch (error) {
        console.error(`\n❌ Build failed: ${error.message}`);
        
        return {
            success: false,
            error: error.message,
            duration: ((Date.now() - startTime) / 1000).toFixed(2)
        };
    }
}

// CLI handling
if (require.main === module) {
    const args = process.argv.slice(2);
    const options = {
        package: args.includes('--package') || args.includes('-p'),
        skipClean: args.includes('--skip-clean'),
        skipValidation: args.includes('--skip-validation'),
        skipStats: args.includes('--skip-stats')
    };
    
    if (args.includes('--help') || args.includes('-h')) {
        console.log(`
yt-channels Build Script

Usage: node scripts/build.js [options]

Options:
  --package, -p         Create zip package
  --skip-clean          Skip cleaning dist directory
  --skip-validation     Skip validation step
  --skip-stats          Skip build statistics
  --help, -h            Show this help

Examples:
  node scripts/build.js                    # Basic build
  node scripts/build.js --package          # Build and package
  node scripts/build.js -p --skip-stats    # Package without stats
`);
        process.exit(0);
    }
    
    const result = build(options);
    process.exit(result.success ? 0 : 1);
}

module.exports = {
    build,
    BuildUtils,
    BuildTasks,
    BUILD_CONFIG
};