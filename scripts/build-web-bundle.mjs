import fs from "node:fs";
import path from "node:path";
import { INITIAL_DATA, sanitizePlace } from "../server/seed-data.mjs";

const ROOT = process.cwd();
const APP_VERSION = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, "src-tauri", "tauri.conf.json"), "utf8")).version; } catch { return "2.0.1"; }
})();
const WEB_DIR = path.join(ROOT, "web");
const PUBLIC_DIR = path.join(ROOT, "public");
const DIST_DIR = path.join(ROOT, "dist-app");
const BOOTSTRAP_FILE = path.join(WEB_DIR, "bootstrap-state.js");

function writeBootstrapState() {
  const bootstrap = {
    serverVersion: APP_VERSION,
    places: INITIAL_DATA.places.map(sanitizePlace),
    routes: INITIAL_DATA.routes,
    adminAuthenticated: false,
    strictGpsMode: Boolean(INITIAL_DATA.settings?.strictGpsMode),
    demoLocation: { enabled: false, label: "", radiusM: 300 },
  };
  const safeJson = JSON.stringify(bootstrap).replace(/</g, "\\u003c");
  const js = `window.__K365_BOOTSTRAP_STATE__=${safeJson};\n`;
  fs.writeFileSync(BOOTSTRAP_FILE, js, "utf8");
  console.log(`Generated ${BOOTSTRAP_FILE} (${Buffer.byteLength(js, "utf8")} bytes)`);
}

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const sPath = path.join(src, entry.name);
    const dPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(sPath, dPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(sPath, dPath);
    }
  }
}

function buildDistBundle() {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  // Index HTML for static native bundle (remove SSR marker)
  const indexRaw = fs.readFileSync(path.join(WEB_DIR, "index.html"), "utf8");
  const indexStatic = indexRaw.replace("<!--INITIAL_STATE-->", "");
  fs.writeFileSync(path.join(DIST_DIR, "index.html"), indexStatic, "utf8");

  // Copy shared web assets (under /web/)
  copyDirRecursive(WEB_DIR, path.join(DIST_DIR, "web"));

  // Copy public static directories (under root /images, /photos, /badges, /vendor)
  for (const sub of ["images", "photos", "badges", "vendor"]) {
    copyDirRecursive(path.join(PUBLIC_DIR, sub), path.join(DIST_DIR, sub));
  }

  // Write icon.svg and manifest.json identically at dist-app root
  const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none"><rect width="32" height="32" rx="8" fill="#FAF7F2"/><circle cx="16" cy="16" r="13.5" stroke="#C69214" stroke-width="1.2" stroke-dasharray="2.5 2"/><path d="M16 7.5C19.2 10 21 12.8 21 15.6C21 18.7 18.8 20.8 16 20.8C13.2 20.8 11 18.7 11 15.6C11 12.8 12.8 10 16 7.5Z" fill="#B31B2C"/><path d="M16 10.6C17.8 12.2 18.6 14 18 15.8C17.5 17.2 16.5 17.8 16 17.8C15.5 17.8 14.5 17.2 14 15.8C13.4 14 14.2 12.2 16 10.6Z" fill="#FCEAEC" opacity="0.55"/><path d="M16 20.8V25.5" stroke="#2B6249" stroke-width="1.8" stroke-linecap="round"/><path d="M16 23.2C18 22 19.8 22.3 20.5 23.8C19 24.7 17.4 24.4 16 23.2Z" fill="#2B6249"/><path d="M16 23.2C14 22 12.2 22.3 11.5 23.8C13 24.7 14.6 24.4 16 23.2Z" fill="#2B6249"/></svg>`;
  fs.writeFileSync(path.join(DIST_DIR, "icon.svg"), iconSvg, "utf8");

  const manifest = JSON.stringify({
    name: "Казанлък 365",
    short_name: "Казанлък 365",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF7F2",
    theme_color: "#B31B2C",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/images/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/images/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/images/apple-touch-icon.png", sizes: "180x180", type: "image/png", purpose: "any" },
    ],
  }, null, 2);
  fs.writeFileSync(path.join(DIST_DIR, "manifest.json"), manifest, "utf8");

  console.log(`Built clean Tauri static frontend bundle in ${DIST_DIR}`);
}

writeBootstrapState();
buildDistBundle();
