
#!/usr/bin/env bash

set -Eeuo pipefail

# Always run from the directory containing this script
cd "$(dirname "$(readlink -f "$0")")"

PROJECT_NAME="wysp"
OUTPUT="${PROJECT_NAME}.zip"

echo "======================================"
echo "       WYSP Project Packaging"
echo "======================================"

# Check ZIP availability
if ! command -v zip >/dev/null 2>&1; then
    echo "Error: zip is not installed."
    echo "Install it with: sudo apt install zip"
    exit 1
fi

# Remove previous archive
rm -f "$OUTPUT"

echo "Collecting project files..."

# Collect files while excluding unnecessary directories and secrets.
find . \
    -type d \( \
        -name node_modules -o \
        -name .git -o \
        -name dist -o \
        -name build -o \
        -name coverage -o \
        -name .turbo -o \
        -name .vite -o \
        -name .next -o \
        -name .cache \
    \) -prune -o \
    -type f \
    ! -name "$OUTPUT" \
    ! -name '.env' \
    ! -name '.env.*' \
    ! -name '*.log' \
    ! -name '*.tmp' \
    -print0 |
    zip -q -9 -X -@ "$OUTPUT" < <(
        find . \
            -type d \( \
                -name node_modules -o \
                -name .git -o \
                -name dist -o \
                -name build -o \
                -name coverage -o \
                -name .turbo -o \
                -name .vite -o \
                -name .next -o \
                -name .cache \
            \) -prune -o \
            -type f \
            ! -name "$OUTPUT" \
            ! -name '.env' \
            ! -name '.env.*' \
            ! -name '*.log' \
            ! -name '*.tmp' \
            -print
    )

# Add example environment files explicitly.
find . \
    -type d \( \
        -name node_modules -o \
        -name .git -o \
        -name dist -o \
        -name build -o \
        -name coverage -o \
        -name .turbo -o \
        -name .vite -o \
        -name .next -o \
        -name .cache \
    \) -prune -o \
    -type f -name '.env.example' -print |
    zip -q -9 -X -u "$OUTPUT" -@

echo
echo "======================================"
echo "          Packaging Complete"
echo "======================================"

echo "Archive: $OUTPUT"
echo "Size: $(du -h "$OUTPUT" | cut -f1)"
echo "Files: $(zipinfo -1 "$OUTPUT" | wc -l)"

echo
echo "Included environment examples:"
zipinfo -1 "$OUTPUT" | grep -E '(^|/)\.env\.example$' || true

echo
echo "Checking archive integrity..."

if unzip -tq "$OUTPUT" >/dev/null; then
    echo "Success: ZIP archive is valid."
else
    echo "Error: ZIP integrity check failed."
    exit 1
fi

echo
echo "Ready: ${OUTPUT}"
