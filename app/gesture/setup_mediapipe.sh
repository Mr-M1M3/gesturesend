#!/usr/bin/env bash
#
# setup_mediapipe.sh
# Ensures the MediaPipe gesture recognizer model and WASM files are in place.
#
set -euo pipefail

# ---------- Configuration ----------
MODEL_FILE="static/public/mediapipe/gesture_recognizer.task"
MODEL_URL="https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task"
WASM_SRC="node_modules/@mediapipe/tasks-vision/wasm"
WASM_DEST="static/public/mediapipe/wasm"

# ---------- Helpers ----------
if [ -t 1 ]; then
    C_RESET=$'\033[0m'; C_GREEN=$'\033[32m'; C_YELLOW=$'\033[33m'
    C_RED=$'\033[31m'; C_BLUE=$'\033[34m'; C_BOLD=$'\033[1m'
else
    C_RESET=""; C_GREEN=""; C_YELLOW=""; C_RED=""; C_BLUE=""; C_BOLD=""
fi

log()  { printf '%s[%s]%s %s\n' "$C_BLUE" "$(date '+%H:%M:%S')" "$C_RESET" "$*"; }
ok()   { printf '%s  ✓ %s%s\n' "$C_GREEN" "$*" "$C_RESET"; }
warn() { printf '%s  ! %s%s\n' "$C_YELLOW" "$*" "$C_RESET" >&2; }
fail() { printf '%s  ✗ %s%s\n' "$C_RED" "$*" "$C_RESET" >&2; }
die()  { fail "$*"; exit 1; }

step() { printf '\n%s━━ %s ━━%s\n' "$C_BOLD" "$*" "$C_RESET"; }

# ---------- Pre-flight checks ----------
step "Pre-flight checks"

command -v curl >/dev/null 2>&1 \
    || die "curl is not installed or not in PATH. Please install it and re-run."

if [ -f "$MODEL_FILE" ]; then
    SIZE=$(du -h "$MODEL_FILE" | cut -f1)
    [ "$SIZE" = "0B" ] && { warn "$MODEL_FILE exists but is empty — will re-download."; rm -f "$MODEL_FILE"; }
fi

# ---------- Step 1: Model file ----------
step "Gesture recognizer model"

if [ -f "$MODEL_FILE" ]; then
    SIZE=$(du -h "$MODEL_FILE" | cut -f1)
    ok "Found $MODEL_FILE ($SIZE) — skipping download."
else
    log "Not found. Downloading from:"
    log "  $MODEL_URL"
    mkdir -p "$(dirname "$MODEL_FILE")"

    # Download to a temp file first so a failed/interrupted download
    # never leaves a corrupt .task file behind.
    TMP_FILE="${MODEL_FILE}.part"
    trap 'rm -f "$TMP_FILE"' EXIT

    if curl -fSL --retry 3 --retry-delay 2 --connect-timeout 15 \
              --progress-bar "$MODEL_URL" -o "$TMP_FILE"; then
        mv "$TMP_FILE" "$MODEL_FILE"
        trap - EXIT
        SIZE=$(du -h "$MODEL_FILE" | cut -f1)
        ok "Downloaded $MODEL_FILE ($SIZE)."
    else
        rm -f "$TMP_FILE"
        die "Download failed (network error or HTTP error). Check your connection and the URL, then re-run."
    fi
fi

# ---------- Step 2: WASM files ----------
step "WASM runtime files"

if [ ! -d "$WASM_SRC" ]; then
    die "$WASM_SRC does not exist. Did you run 'npm install' (or equivalent)?"
fi

FILE_COUNT=$(find "$WASM_SRC" -type f | wc -l | tr -d ' ')
if [ "$FILE_COUNT" -eq 0 ]; then
    die "$WASM_SRC is empty — @mediapipe/tasks-vision may not be installed correctly."
fi

mkdir -p "$WASM_DEST"
# `cp -a` preserves permissions/timestamps; trailing `/.` copies contents.
cp -a "$WASM_SRC/." "$WASM_DEST/" \
    || die "Failed to copy WASM files to $WASM_DEST (permissions? disk space?)"

ok "Copied $FILE_COUNT file(s) from $WASM_SRC to $WASM_DEST."

# ---------- Summary ----------
step "Done"
ok "MediaPipe assets are ready."
log "  Model : $MODEL_FILE"
log "  WASM  : $WASM_DEST"