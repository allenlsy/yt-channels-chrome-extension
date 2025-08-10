#!/bin/bash

# Simple build script for yt-channels Chrome extension
# This script works without Node.js dependencies

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Project directories
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC_DIR="$ROOT_DIR/src"
DIST_DIR="$ROOT_DIR/dist"
ASSETS_DIR="$ROOT_DIR/assets"
PACKAGES_DIR="$ROOT_DIR/packages"

# Print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if file exists
file_exists() {
    [ -f "$1" ]
}

# Check if directory exists
dir_exists() {
    [ -d "$1" ]
}

# Create directory if it doesn't exist
ensure_dir() {
    if [ ! -d "$1" ]; then
        mkdir -p "$1"
        print_status "Created directory: $1"
    fi
}

# Remove directory if it exists
remove_dir() {
    if [ -d "$1" ]; then
        rm -rf "$1"
        print_status "Removed directory: $1"
    fi
}

# Copy file with status
copy_file() {
    local src="$1"
    local dest="$2"
    
    if [ ! -f "$src" ]; then
        print_warning "Source file not found: $src"
        return 1
    fi
    
    ensure_dir "$(dirname "$dest")"
    cp "$src" "$dest"
    print_status "Copied: $src → $dest"
}

# Copy directory recursively
copy_dir() {
    local src="$1"
    local dest="$2"
    
    if [ ! -d "$src" ]; then
        print_warning "Source directory not found: $src"
        return 1
    fi
    
    ensure_dir "$dest"
    cp -r "$src"/* "$dest"/
    print_status "Copied directory: $src → $dest"
}

# Validate manifest.json
validate_manifest() {
    local manifest_file="$DIST_DIR/manifest.json"
    
    if [ ! -f "$manifest_file" ]; then
        print_error "manifest.json not found in dist directory"
        return 1
    fi
    
    # Basic JSON validation (check if it's valid JSON)
    if command -v python3 >/dev/null 2>&1; then
        if python3 -m json.tool "$manifest_file" >/dev/null 2>&1; then
            print_success "Manifest JSON is valid"
        else
            print_error "Invalid JSON in manifest.json"
            return 1
        fi
    elif command -v python >/dev/null 2>&1; then
        if python -m json.tool "$manifest_file" >/dev/null 2>&1; then
            print_success "Manifest JSON is valid"
        else
            print_error "Invalid JSON in manifest.json"
            return 1
        fi
    else
        print_warning "Python not found, skipping JSON validation"
    fi
    
    # Extract name and version for display
    if command -v grep >/dev/null 2>&1 && command -v sed >/dev/null 2>&1; then
        local name=$(grep '"name"' "$manifest_file" | sed 's/.*"name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/')
        local version=$(grep '"version"' "$manifest_file" | sed 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/')
        print_success "Extension: $name v$version"
    fi
}

# Get file size in human readable format
get_file_size() {
    local file="$1"
    if command -v stat >/dev/null 2>&1; then
        if [[ "$OSTYPE" == "darwin"* ]]; then
            # macOS
            stat -f%z "$file" 2>/dev/null
        else
            # Linux
            stat -c%s "$file" 2>/dev/null
        fi
    else
        echo "0"
    fi
}

# Create package
create_package() {
    print_status "Creating package..."
    
    ensure_dir "$PACKAGES_DIR"
    
    # Extract extension name and version from manifest
    local manifest_file="$DIST_DIR/manifest.json"
    local name="yt-channels"
    local version="1.0.0"
    
    if [ -f "$manifest_file" ]; then
        if command -v grep >/dev/null 2>&1 && command -v sed >/dev/null 2>&1; then
            local extracted_name=$(grep '"name"' "$manifest_file" | sed 's/.*"name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/' | tr ' ' '-' | tr '[:upper:]' '[:lower:]')
            local extracted_version=$(grep '"version"' "$manifest_file" | sed 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/')
            
            if [ -n "$extracted_name" ]; then
                name="$extracted_name"
            fi
            if [ -n "$extracted_version" ]; then
                version="$extracted_version"
            fi
        fi
    fi
    
    local package_name="${name}-v${version}.zip"
    local package_path="$PACKAGES_DIR/$package_name"
    
    # Remove existing package
    if [ -f "$package_path" ]; then
        rm "$package_path"
    fi
    
    # Create zip package
    if command -v zip >/dev/null 2>&1; then
        cd "$DIST_DIR"
        zip -r "$package_path" . >/dev/null 2>&1
        cd "$ROOT_DIR"
        
        local size=$(get_file_size "$package_path")
        print_success "Package created: $package_name ($size bytes)"
        echo "Package location: $package_path"
    else
        print_warning "zip command not found, skipping package creation"
        print_status "You can manually create a zip file from the dist/ directory"
    fi
}

# Show build statistics
show_stats() {
    print_status "Build Statistics:"
    
    if [ -d "$DIST_DIR" ]; then
        local file_count=$(find "$DIST_DIR" -type f | wc -l | tr -d ' ')
        print_status "Total files: $file_count"
        
        if command -v du >/dev/null 2>&1; then
            local total_size=$(du -sh "$DIST_DIR" 2>/dev/null | cut -f1)
            print_status "Total size: $total_size"
        fi
        
        # Show largest files
        if command -v find >/dev/null 2>&1 && command -v sort >/dev/null 2>&1; then
            print_status "Largest files:"
            find "$DIST_DIR" -type f -exec ls -la {} \; 2>/dev/null | \
                sort -k5 -nr | head -5 | \
                awk '{print "  " $9 ": " $5 " bytes"}' | \
                sed "s|$DIST_DIR/||g"
        fi
    else
        print_warning "Dist directory not found"
    fi
}

# Clean build directory
clean() {
    print_status "Cleaning build directory..."
    remove_dir "$DIST_DIR"
    ensure_dir "$DIST_DIR"
}

# Copy files to dist
copy_files() {
    print_status "Copying files..."
    
    # Copy individual files
    copy_file "$ROOT_DIR/manifest.json" "$DIST_DIR/manifest.json"
    copy_file "$SRC_DIR/background.js" "$DIST_DIR/background.js"
    copy_file "$SRC_DIR/content.js" "$DIST_DIR/content.js"
    copy_file "$SRC_DIR/options.js" "$DIST_DIR/options.js"
    copy_file "$SRC_DIR/options.html" "$DIST_DIR/options.html"
    copy_file "$SRC_DIR/options.css" "$DIST_DIR/options.css"
    
    # Copy options directory
    if [ -d "$SRC_DIR/options" ]; then
        ensure_dir "$DIST_DIR/options"
        copy_dir "$SRC_DIR/options" "$DIST_DIR/options"
    fi
    
    # Copy assets directory
    if [ -d "$ASSETS_DIR" ]; then
        ensure_dir "$DIST_DIR/assets"
        copy_dir "$ASSETS_DIR" "$DIST_DIR/assets"
    fi
}

# Main build function
build() {
    local start_time=$(date +%s)
    
    print_status "Starting build process..."
    
    # Check if source directory exists
    if [ ! -d "$SRC_DIR" ]; then
        print_error "Source directory not found: $SRC_DIR"
        exit 1
    fi
    
    # Clean (unless --skip-clean is specified)
    if [[ ! " $* " =~ " --skip-clean " ]]; then
        clean
    fi
    
    # Copy files
    copy_files
    
    # Validate
    validate_manifest
    
    # Package (if --package is specified)
    if [[ " $* " =~ " --package " ]] || [[ " $* " =~ " -p " ]]; then
        create_package
    fi
    
    # Stats (unless --skip-stats is specified)
    if [[ ! " $* " =~ " --skip-stats " ]]; then
        show_stats
    fi
    
    local end_time=$(date +%s)
    local duration=$((end_time - start_time))
    
    print_success "Build completed successfully in ${duration}s"
}

# Show help
show_help() {
    echo "yt-channels Build Script"
    echo ""
    echo "Usage: $0 [options]"
    echo ""
    echo "Options:"
    echo "  --package, -p         Create zip package"
    echo "  --skip-clean          Skip cleaning dist directory"
    echo "  --skip-stats          Skip build statistics"
    echo "  --help, -h            Show this help"
    echo ""
    echo "Examples:"
    echo "  $0                    # Basic build"
    echo "  $0 --package          # Build and package"
    echo "  $0 -p --skip-stats    # Package without stats"
    echo ""
}

# Main script logic
if [[ " $* " =~ " --help " ]] || [[ " $* " =~ " -h " ]]; then
    show_help
    exit 0
fi

# Run build
build "$@"