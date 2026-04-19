/**
 * Copies application .js sources into dist/ (excludes node_modules, dist, scripts).
 * Creates empty upload directories next to dist/server.js.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "dist");

const SKIP_DIRS = new Set(["node_modules", "dist", "scripts"]);

function shouldSkipDir(name) {
  return SKIP_DIRS.has(name);
}

function rmrf(dir) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function copyJsFiles(fromDir, toDir) {
  const entries = fs.readdirSync(fromDir, { withFileTypes: true });
  for (const ent of entries) {
    const src = path.join(fromDir, ent.name);
    if (ent.isDirectory()) {
      if (shouldSkipDir(ent.name)) continue;
      copyJsFiles(src, path.join(toDir, ent.name));
    } else if (ent.isFile() && ent.name.endsWith(".js")) {
      fs.mkdirSync(toDir, { recursive: true });
      fs.copyFileSync(src, path.join(toDir, ent.name));
    }
  }
}

function mkdirUploads() {
  const uploads = path.join(OUT, "uploads");
  const resumes = path.join(uploads, "resumes");
  fs.mkdirSync(resumes, { recursive: true });
}

rmrf(OUT);
fs.mkdirSync(OUT, { recursive: true });
copyJsFiles(ROOT, OUT);
mkdirUploads();

console.log("Build complete: output in", OUT);
