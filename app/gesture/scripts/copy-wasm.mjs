import { cpSync, existsSync, mkdirSync } from "node:fs";

const src = "node_modules/@mediapipe/tasks-vision/wasm";
const dst = "public/mediapipe/wasm";

if (!existsSync(src)) {
  console.warn("[copy-wasm] MediaPipe wasm folder not found; run npm install first.");
  process.exit(0);
}
mkdirSync(dst, { recursive: true });
cpSync(src, dst, { recursive: true });
console.log("[copy-wasm] copied MediaPipe wasm ->", dst);
