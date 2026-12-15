import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function build() {
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  // 1. Copy manifest.json
  copyRecursive(
    path.join(rootDir, "manifest.json"),
    path.join(distDir, "manifest.json")
  );

  // 2. Copy extension source directories
  for (const dir of ["background", "content", "engine", "offscreen", "popup"]) {
    copyRecursive(
      path.join(rootDir, "src", dir),
      path.join(distDir, dir)
    );
  }

  // 3. Copy icons
  copyRecursive(
    path.join(rootDir, "icons"),
    path.join(distDir, "icons")
  );

  // 4. Copy Kuromoji browser bundle
  const kuromojiBundle = path.join(
    rootDir,
    "node_modules",
    "kuromoji",
    "build",
    "kuromoji.js"
  );
  if (!fs.existsSync(kuromojiBundle)) {
    throw new Error("kuromoji.js not found. Please run `npm install` first.");
  }
  copyRecursive(kuromojiBundle, path.join(distDir, "vendor", "kuromoji.js"));

  // 5. Copy Kuromoji IPADIC dictionary files
  const kuromojiDict = path.join(rootDir, "node_modules", "kuromoji", "dict");
  if (!fs.existsSync(kuromojiDict)) {
    throw new Error("kuromoji dict directory not found. Please run `npm install` first.");
  }
  copyRecursive(kuromojiDict, path.join(distDir, "dict"));

  console.log(`Build complete -> ${distDir}`);
}

build();
