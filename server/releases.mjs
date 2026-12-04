const DEFAULT_REPO = "DMzinev/kazanlak-365";
const DEFAULT_TTL_MS = 5 * 60 * 1000;
const NOT_FOUND_TTL_MS = 60 * 1000;
const USER_AGENT = "kazanlak-365-render-server";

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

export function detectOsFromUserAgent(uaRaw, explicitOs) {
  const exp = String(explicitOs || "").trim().toLowerCase();
  if (["windows", "android", "macos", "linux", "ios"].includes(exp)) {
    return exp;
  }
  const ua = String(uaRaw || "").toLowerCase();
  if (ua.includes("android")) return "android";
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (ua.includes("windows")) return "windows";
  if (ua.includes("mac os") || ua.includes("macintosh")) return "macos";
  if (ua.includes("linux") || ua.includes("x11")) return "linux";
  return "windows";
}

function parseVersionParts(ver) {
  const clean = String(ver || "").trim().replace(/^v/i, "");
  if (!clean) return null;
  const [core, pre] = clean.split("-", 2);
  const nums = core.split(".").map((n) => parseInt(n, 10));
  if (nums.some((n) => !Number.isFinite(n))) return null;
  while (nums.length < 3) nums.push(0);
  return { nums, pre: pre || "" };
}

export function isNewerVersion(candidateVer, currentVer) {
  const a = parseVersionParts(candidateVer);
  const b = parseVersionParts(currentVer);
  if (!a || !b) return false;
  for (let i = 0; i < Math.max(a.nums.length, b.nums.length); i++) {
    const x = a.nums[i] || 0;
    const y = b.nums[i] || 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  if (!a.pre && b.pre) return true;
  if (a.pre && !b.pre) return false;
  if (a.pre && b.pre && a.pre !== b.pre) {
    return a.pre.localeCompare(b.pre, undefined, { numeric: true }) > 0;
  }
  return false;
}

function parseSha256Sums(text) {
  const map = new Map();
  for (const line of String(text || "").split(/\r?\n/)) {
    const m = line.trim().match(/^([a-fA-F0-9]{64})\s+\*?(.+)$/);
    if (m) {
      map.set(m[2].trim(), m[1].toLowerCase());
    }
  }
  return map;
}

function formatAsset(asset, shaMap) {
  if (!asset) return null;
  const bytes = Number(asset.size || 0);
  return {
    name: String(asset.name || ""),
    sizeBytes: bytes,
    sizeMb: bytes > 0 ? Number((bytes / (1024 * 1024)).toFixed(2)) : 0,
    downloadUrl: String(asset.browser_download_url || ""),
    sha256: shaMap.get(asset.name) || null,
  };
}

function classifyReleaseAssets(rawAssets, shaMap) {
  const assets = (Array.isArray(rawAssets) ? rawAssets : []).filter(
    (a) => a && a.name && a.browser_download_url && !a.name.endsWith(".sig")
  );
  const pick = (fn) => formatAsset(assets.find(fn), shaMap);

  const winExe =
    pick((a) => /-setup\.exe$/i.test(a.name)) ||
    pick((a) => /\.exe$/i.test(a.name));
  const winMsi = pick((a) => /\.msi$/i.test(a.name));
  const androidApk = pick((a) => /\.apk$/i.test(a.name));
  const macDmg = pick((a) => /\.dmg$/i.test(a.name));
  const linuxAppImage = pick((a) => /\.AppImage$/i.test(a.name));
  const linuxDeb = pick((a) => /\.deb$/i.test(a.name));

  return {
    windows: { primary: winExe, msi: winMsi },
    android: { primary: androidApk },
    macos: { primary: macDmg },
    linux: { primary: linuxAppImage, deb: linuxDeb },
  };
}

async function fetchTextSafe(url, headers = {}, timeoutMs = 6000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.text();
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export function createReleaseService(opts = {}) {
  const repo = opts.repo || process.env.K365_GITHUB_REPO || DEFAULT_REPO;
  const apiUrl =
    opts.releasesApiUrl ||
    process.env.K365_RELEASES_API_URL ||
    `https://api.github.com/repos/${repo}/releases/latest`;
  const ttlMs = Math.max(
    1000,
    Number(opts.cacheTtlMs ?? process.env.K365_RELEASE_CACHE_TTL_MS ?? DEFAULT_TTL_MS)
  );
  const githubToken = opts.githubToken ?? process.env.GITHUB_TOKEN ?? "";
  const webBase = String(opts.releasesWebUrl || process.env.K365_RELEASES_WEB_URL || "https://github.com").replace(/\/+$/, "");
  let lastLogged = "";

  let cache = {
    fetchedAt: 0,
    ttlMs: 0,
    snapshot: null,
    latestJson: null,
  };
  let inflight = null;

  function buildHeaders(accept = "application/vnd.github+json") {
    const h = {
      Accept: accept,
      "User-Agent": USER_AGENT,
    };
    if (githubToken) h.Authorization = `Bearer ${githubToken}`;
    return h;
  }

  async function fetchFresh() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7000);
    try {
      let res = await fetch(apiUrl, {
        headers: buildHeaders(),
        signal: ctrl.signal,
      });

      let rel = null;
      let checkedPrereleases = false;
      if (res.status === 404 && /\/releases\/latest$/.test(apiUrl)) {
        checkedPrereleases = true;
        res = await fetch(apiUrl.replace(/\/latest$/, "?per_page=100"), {
          headers: buildHeaders(),
          signal: ctrl.signal,
        });
        if (res.ok) {
          const releases = await res.json();
          if (!Array.isArray(releases)) throw new Error("Invalid GitHub releases response");
          rel = releases.find((release) => release && release.prerelease && !release.draft) || null;
        }
      }
      clearTimeout(timer);

      if (res.status === 404 || (res.ok && checkedPrereleases && !rel)) {
        const snapshot = {
          available: false,
          status: "coming_soon",
          stale: false,
          repo,
          version: null,
          tagName: null,
          releaseUrl: `https://github.com/${repo}/releases`,
          publishedAt: null,
          platforms: {
            windows: { primary: null, msi: null },
            android: { primary: null },
            macos: { primary: null },
            linux: { primary: null, deb: null },
          },
          updaterAvailable: false,
        };
        cache = { fetchedAt: Date.now(), ttlMs: Math.min(ttlMs, NOT_FOUND_TTL_MS), snapshot, latestJson: null };
        return cache;
      }

      if (!res.ok) {
        throw new Error(`GitHub Releases API HTTP ${res.status}`);
      }

      if (!rel) rel = await res.json();
      const assets = Array.isArray(rel.assets) ? rel.assets : [];
      const sumsAsset = assets.find((a) => String(a.name || "") === "SHA256SUMS.txt");
      const latestJsonAsset = assets.find((a) => String(a.name || "") === "latest.json");

      const [sumsText, latestText] = await Promise.all([
        sumsAsset ? fetchTextSafe(sumsAsset.browser_download_url, buildHeaders("application/octet-stream")) : Promise.resolve(null),
        latestJsonAsset ? fetchTextSafe(latestJsonAsset.browser_download_url, buildHeaders("application/json")) : Promise.resolve(null),
      ]);

      const tagName = String(rel.tag_name || "");
      cache = buildState({
        tagName,
        releaseName: String(rel.name || tagName || ""),
        releaseUrl: String(rel.html_url || `https://github.com/${repo}/releases`),
        publishedAt: rel.published_at || null,
        assets,
        sumsText,
        latestText,
        source: "api",
      });
      return cache;
    } catch (err) {
      clearTimeout(timer);
      const reason = String(err?.message || err);
      // The unauthenticated REST API is rate-limited per IP (shared on Render), so fall back
      // to the public releases feed and release-download URLs, which are not API-limited.
      try {
        cache = await fetchFromReleasesFeed();
        logOnce(`[releases] GitHub API unavailable (${reason}); serving ${cache.snapshot.tagName} from releases feed`);
        return cache;
      } catch (feedErr) {
        logOnce(`[releases] GitHub API unavailable (${reason}); feed fallback failed (${feedErr?.message || feedErr})`);
      }
      const shortTtl = Math.min(ttlMs, NOT_FOUND_TTL_MS);
      if (cache.snapshot) {
        cache = {
          ...cache,
          fetchedAt: Date.now(),
          ttlMs: shortTtl,
          snapshot: { ...cache.snapshot, stale: true },
        };
        return cache;
      }
      const fallback = {
        available: false,
        status: "unavailable",
        stale: false,
        repo,
        version: null,
        tagName: null,
        releaseUrl: `https://github.com/${repo}/releases`,
        publishedAt: null,
        platforms: {
          windows: { primary: null, msi: null },
          android: { primary: null },
          macos: { primary: null },
          linux: { primary: null, deb: null },
        },
        updaterAvailable: false,
      };
      cache = { fetchedAt: Date.now(), ttlMs: shortTtl, snapshot: fallback, latestJson: null };
      return cache;
    }
  }

  function buildState({ tagName, releaseName, releaseUrl, publishedAt, assets, sumsText, latestText, source }) {
    const shaMap = parseSha256Sums(sumsText);
    let latestJson = null;
    if (latestText) {
      try {
        latestJson = JSON.parse(latestText);
      } catch {
        latestJson = null;
      }
    }
    const platforms = classifyReleaseAssets(assets, shaMap);
    const anyDownloadable = Boolean(
      platforms.windows.primary ||
        platforms.windows.msi ||
        platforms.android.primary ||
        platforms.macos.primary ||
        platforms.linux.primary ||
        platforms.linux.deb
    );
    const snapshot = {
      available: anyDownloadable,
      status: anyDownloadable ? "ready" : "coming_soon",
      stale: false,
      source,
      repo,
      version: tagName.replace(/^v/i, "") || null,
      tagName: tagName || null,
      releaseName,
      releaseUrl,
      publishedAt,
      platforms,
      updaterAvailable: Boolean(latestJson && latestJson.platforms),
    };
    return { fetchedAt: Date.now(), ttlMs, snapshot, latestJson };
  }

  async function fetchFromReleasesFeed() {
    const headers = { "User-Agent": USER_AGENT };
    const feed = await fetchTextSafe(`${webBase}/${repo}/releases.atom`, { ...headers, Accept: "application/atom+xml" });
    if (!feed) throw new Error("releases feed unavailable");
    const tags = [...new Set([...feed.matchAll(/\/releases\/tag\/([^"'<>\s]+)/g)].map((m) => decodeURIComponent(m[1])))];
    // The feed also lists plain git tags. Mirror the API precedence: newest stable release with
    // published assets, otherwise the newest prerelease that has them.
    let prerelease = null;
    for (const tagName of tags.slice(0, 6)) {
      const base = `${webBase}/${repo}/releases/download/${encodeURIComponent(tagName)}`;
      const sumsText = await fetchTextSafe(`${base}/SHA256SUMS.txt`, headers);
      if (!sumsText) continue;
      const found = { tagName, base, sumsText };
      if (!tagName.includes("-")) return buildFeedState(found, headers);
      prerelease = prerelease || found;
    }
    if (prerelease) return buildFeedState(prerelease, headers);
    throw new Error("no published release with SHA256SUMS.txt in feed");
  }

  async function buildFeedState({ tagName, base, sumsText }, headers) {
    const latestText = await fetchTextSafe(`${base}/latest.json`, headers);
    const assets = [...parseSha256Sums(sumsText).keys()].map((name) => ({
      name,
      size: 0,
      browser_download_url: `${base}/${encodeURIComponent(name)}`,
    }));
    return buildState({
      tagName,
      releaseName: `Казанлък 365 (${tagName})`,
      releaseUrl: `${webBase}/${repo}/releases/tag/${encodeURIComponent(tagName)}`,
      publishedAt: null,
      assets,
      sumsText,
      latestText,
      source: "feed",
    });
  }

  function logOnce(message) {
    if (message === lastLogged) return;
    lastLogged = message;
    console.warn(message);
  }


  async function ensureCache() {
    const now = Date.now();
    if (cache.snapshot && now - cache.fetchedAt < (cache.ttlMs || ttlMs)) {
      return cache;
    }
    if (!inflight) {
      inflight = fetchFresh().finally(() => {
        inflight = null;
      });
    }
    return inflight;
  }

  async function getLatestSnapshot() {
    const state = await ensureCache();
    return state.snapshot;
  }

  async function resolveDownloadUrl(osName, format = "") {
    const snap = await getLatestSnapshot();
    const fmt = String(format || "").toLowerCase();
    const p = snap.platforms || {};
    if (osName === "windows") {
      const asset = fmt === "msi" ? p.windows?.msi : p.windows?.primary || p.windows?.msi;
      return asset?.downloadUrl || null;
    }
    if (osName === "android") {
      return p.android?.primary?.downloadUrl || null;
    }
    if (osName === "macos") {
      return p.macos?.primary?.downloadUrl || null;
    }
    if (osName === "linux") {
      const asset = fmt === "deb" ? p.linux?.deb : p.linux?.primary || p.linux?.deb;
      return asset?.downloadUrl || null;
    }
    return null;
  }

  async function resolveTauriUpdate(targetRaw, archRaw, currentVersionRaw) {
    const state = await ensureCache();
    const lj = state.latestJson;
    if (!lj || !lj.version || !lj.platforms || typeof lj.platforms !== "object") {
      return { status: 204 };
    }
    const cleanLatest = String(lj.version).replace(/^v/i, "");
    if (!isNewerVersion(cleanLatest, currentVersionRaw)) {
      return { status: 204 };
    }

    const target = String(targetRaw || "").trim().toLowerCase();
    const arch = String(archRaw || "").trim().toLowerCase();
    const keys = [`${target}-${arch}`, target];
    if (target === "darwin") {
      keys.push("darwin-universal", "darwin-aarch64", "darwin-x86_64");
    }

    let entry = null;
    for (const k of keys) {
      if (lj.platforms[k] && lj.platforms[k].url && lj.platforms[k].signature) {
        entry = lj.platforms[k];
        break;
      }
    }
    if (!entry) return { status: 204 };

    return {
      status: 200,
      body: {
        version: lj.version,
        notes: lj.notes || "",
        pub_date: lj.pub_date || state.snapshot?.publishedAt || new Date().toISOString(),
        url: entry.url,
        signature: entry.signature,
      },
    };
  }

  return {
    getLatestSnapshot,
    resolveDownloadUrl,
    resolveTauriUpdate,
  };
}

export function renderDownloadPageHtml({ snapshot, lang = "bg", userAgent = "", focusOs = "", pending = false }) {
  const isEn = lang === "en";
  const detectedOs = detectOsFromUserAgent(userAgent, focusOs);
  const p = snapshot?.platforms || {};
  const verLabel = snapshot?.tagName ? esc(snapshot.tagName) : (isEn ? "Preparing build" : "Подготвя се версия");

  const TXT = isEn
    ? {
        docTitle: "Download App | Kazanlak 365",
        backWeb: "← Open Web App",
        badge: "€0 Direct Release Distribution",
        title: "Download Kazanlak 365",
        sub: "Install the native offline-ready app for Windows and Android (priority platforms), or macOS, Linux, and iPhone Safari PWA — preserving 100% of places, routes, and the QR Digital Passport.",
        detectedPrefix: "Recommended for your device:",
        pendingBanner:
          "First public installer build is not published on GitHub Releases yet. Meanwhile, the complete Kazanlak 365 Web App works live right now at /.",
        staleBanner: "Showing cached release info while GitHub Releases API reconnects.",
        versionLbl: "Version:",
        allReleases: "GitHub Releases ↗",
        recommendedTag: "Recommended",
        comingSoon: "Coming soon (awaiting first tag build)",
        copySha: "Copy SHA-256",
        copiedSha: "SHA-256 copied!",
        osNames: {
          windows: "Windows (Desktop)",
          android: "Android (Mobile — Priority)",
          macos: "macOS (Apple Silicon & Intel)",
          linux: "Linux Desktop",
          ios: "iPhone & iPad (Safari PWA)",
        },
        cards: {
          windows: {
            desc: "Fast native desktop app (~19 MB) with offline maps, precomputed routes, and native Save File dialogs for QR posters & JSON backups.",
            primaryBtn: "⬇ Download Windows (.exe)",
            altBtn: "MSI Installer (.msi)",
            tipTitle: "First-launch tip (unsigned €0 build):",
            tipText: "Windows SmartScreen may show a warning on first run — click \"More info\" → \"Run anyway\".",
          },
          android: {
            desc: "Direct APK install for exploring Kazanlak offline, tracking routes r1 & r2, and scanning on-site QR plaques with GPS verification.",
            primaryBtn: "⬇ Download Android (.apk)",
            tipTitle: "First-install tip (direct €0 APK):",
            tipText: "Open the downloaded .apk file and tap \"Settings\" → \"Allow from this source\" to install.",
          },
          macos: {
            desc: "Universal macOS bundle (.dmg) for both Apple Silicon (M1–M4) and Intel Macs with offline places, routes, and auto-updater support.",
            primaryBtn: "⬇ Download macOS (.dmg)",
            tipTitle: "First-launch tip (unsigned €0 build):",
            tipText: "Drag Kazanlak 365 to Applications, then Right-click (Control-click) the app icon → \"Open\" the first time.",
          },
          linux: {
            desc: "Portable AppImage and Debian/Ubuntu .deb package built natively via Tauri v2.",
            primaryBtn: "⬇ Download AppImage",
            altBtn: "Debian / Ubuntu (.deb)",
            tipTitle: "Install tip:",
            tipText: "For AppImage run chmod +x Kazanlak*.AppImage && ./Kazanlak*.AppImage; for .deb run sudo apt install ./Kazanlak*.deb.",
          },
          ios: {
            desc: "Zero-cost full-screen iPhone/iPad app running directly from Safari with Service Worker offline caching (no App Store account required).",
            primaryBtn: "📱 Open Live App in Safari",
            tipTitle: "3-step iPhone install:",
            tipText: "1) Open kazanlak-365.onrender.com in Safari  2) Tap Share (↑)  3) Choose \"Add to Home Screen\".",
          },
        },
        footer: "Kazanlak 365 — Same-domain Distribution Hub on Render + GitHub Releases",
      }
    : {
        docTitle: "Изтегли приложението | Казанлък 365",
        backWeb: "← Към уеб приложението",
        badge: "Безплатно директно разпространение (€0)",
        title: "Изтеглете Казанлък 365",
        sub: "Инсталирайте приложението за Windows и Android (приоритетни платформи), както и за macOS, Linux и iPhone Safari PWA — със 100% запазени обекти, маршрути и QR дигитален паспорт.",
        detectedPrefix: "Препоръчано за вашето устройство:",
        pendingBanner:
          "Първата инсталационна версия все още се подготвя в GitHub Releases. Междувременно пълното уеб приложение работи на живо тук на /.",
        staleBanner: "Показана е кеширана информация за версията.",
        versionLbl: "Версия:",
        allReleases: "GitHub Releases ↗",
        recommendedTag: "Препоръчано",
        comingSoon: "Очаквайте скоро (след първия tag билд)",
        copySha: "Копирай SHA-256",
        copiedSha: "SHA-256 е копиран!",
        osNames: {
          windows: "Windows (Настолно приложение)",
          android: "Android (Мобилно приложение — приоритет)",
          macos: "macOS (Apple Silicon и Intel)",
          linux: "Linux настолна версия",
          ios: "iPhone и iPad (Safari PWA)",
        },
        cards: {
          windows: {
            desc: "Бързо настолно приложение (~19 MB) с офлайн карти, маршрути и нативен диалог за запазване на QR табели и JSON бекъпи.",
            primaryBtn: "⬇ Изтегли за Windows (.exe)",
            altBtn: "MSI инсталатор (.msi)",
            tipTitle: "При първо стартиране (без платен сертификат):",
            tipText: "Windows SmartScreen може да покаже предупреждение — натиснете „More info“ / „Повече информация“ → „Run anyway“ / „Изпълни въпреки това“.",
          },
          android: {
            desc: "Директен .apk файл за офлайн разглеждане в Долината на розите, навигация по маршрути 1 и 2 и QR + GPS верификация.",
            primaryBtn: "⬇ Изтегли за Android (.apk)",
            tipTitle: "При първа инсталация (директен APK):",
            tipText: "Отворете изтегления .apk файл и изберете „Настройки“ → „Разреши от този източник“.",
          },
          macos: {
            desc: "Универсален macOS пакет (.dmg) за Apple Silicon (M1–M4) и Intel с пълна офлайн поддръжка и автоматични обновления.",
            primaryBtn: "⬇ Изтегли за macOS (.dmg)",
            tipTitle: "При първо отваряне (без Apple Developer профил):",
            tipText: "Плъзнете Казанлък 365 в Applications, след което натиснете десен клик (Control-click) върху иконата → „Open“ / „Отвори“.",
          },
          linux: {
            desc: "Преносим AppImage и пакет .deb за Debian/Ubuntu, компилирани нативно с Tauri v2.",
            primaryBtn: "⬇ Изтегли AppImage",
            altBtn: "Debian / Ubuntu (.deb)",
            tipTitle: "Инструкция за стартиране:",
            tipText: "За AppImage: chmod +x Kazanlak*.AppImage && ./Kazanlak*.AppImage; за .deb: sudo apt install ./Kazanlak*.deb.",
          },
          ios: {
            desc: "Безплатно приложение на цял екран за iPhone/iPad директно през Safari с офлайн кеширане (без нужда от App Store).",
            primaryBtn: "📱 Отвори живото приложение в Safari",
            tipTitle: "Инсталация в 3 стъпки на iPhone:",
            tipText: "1) Отворете kazanlak-365.onrender.com в Safari  2) Натиснете бутона Сподели (↑)  3) Изберете „Начален екран“ (Add to Home Screen).",
          },
        },
        footer: "Казанлък 365 — Портал за изтегляне на същия домейн (Render + GitHub Releases)",
      };

  const priorityOrder = ["windows", "android", "macos", "linux", "ios"];
  const ordered = [detectedOs, ...priorityOrder.filter((o) => o !== detectedOs)];

  function renderCard(osKey) {
    const isRec = osKey === detectedOs;
    const c = TXT.cards[osKey];
    const title = TXT.osNames[osKey];
    let primaryAsset = null;
    let altAsset = null;
    let primaryHref = "/";
    let altHref = "";
    let primaryReady = false;
    let altReady = false;

    if (osKey === "windows") {
      primaryAsset = p.windows?.primary;
      altAsset = p.windows?.msi;
      primaryHref = "/download/windows";
      altHref = "/download/windows?format=msi";
      primaryReady = Boolean(primaryAsset);
      altReady = Boolean(altAsset);
    } else if (osKey === "android") {
      primaryAsset = p.android?.primary;
      primaryHref = "/download/android";
      primaryReady = Boolean(primaryAsset);
    } else if (osKey === "macos") {
      primaryAsset = p.macos?.primary;
      primaryHref = "/download/macos";
      primaryReady = Boolean(primaryAsset);
    } else if (osKey === "linux") {
      primaryAsset = p.linux?.primary;
      altAsset = p.linux?.deb;
      primaryHref = "/download/linux";
      altHref = "/download/linux?format=deb";
      primaryReady = Boolean(primaryAsset);
      altReady = Boolean(altAsset);
    } else if (osKey === "ios") {
      primaryHref = "/";
      primaryReady = true;
    }

    const metaBits = [];
    if (primaryAsset && primaryAsset.sizeMb > 0) metaBits.push(`${primaryAsset.sizeMb} MB`);
    if (primaryAsset && primaryAsset.name) metaBits.push(primaryAsset.name);
    const sha = primaryAsset?.sha256 || altAsset?.sha256 || "";

    return `
      <article class="dl-card ${isRec ? "dl-card-rec" : ""}" id="card-${osKey}">
        <div class="dl-card-top">
          <h2 style="font-size:20px;">${esc(title)}</h2>
          ${isRec ? `<span class="pill pill-rose">${esc(TXT.recommendedTag)}</span>` : ""}
        </div>
        <p style="font-size:13.5px;color:var(--ink-muted);margin:0;">${esc(c.desc)}</p>
        ${metaBits.length ? `<div class="dl-meta">${esc(metaBits.join(" • "))}</div>` : (!primaryReady ? `<div class="dl-meta">${esc(TXT.comingSoon)}</div>` : "")}
        <div class="dl-actions">
          ${primaryReady
            ? `<a class="btn ${isRec ? "btn-primary" : "btn-royal"}" href="${esc(primaryHref)}">${esc(c.primaryBtn)}</a>`
            : `<button class="btn btn-secondary" type="button" disabled style="opacity:0.65;cursor:not-allowed;">${esc(c.primaryBtn)}</button>`}
          ${altHref && altReady ? `<a class="btn btn-secondary" href="${esc(altHref)}">${esc(c.altBtn)}</a>` : ""}
          ${sha ? `<button class="chip" type="button" onclick="copySha('${esc(sha)}', this)">${esc(TXT.copySha)}</button>` : ""}
        </div>
        <div class="dl-tip">
          <strong>${esc(c.tipTitle)}</strong> ${esc(c.tipText)}
        </div>
      </article>
    `;
  }

  return `<!doctype html>
<html lang="${isEn ? "en" : "bg"}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="theme-color" content="#B31B2C" />
  <link rel="icon" type="image/svg+xml" href="/icon.svg" />
  <link rel="apple-touch-icon" sizes="180x180" href="/images/apple-touch-icon.png" />
  <title>${esc(TXT.docTitle)}</title>
  <style>
    :root {
      --bg-limestone: #FAF7F2;
      --bg-surface: #FFFFFF;
      --bg-muted: #F3EDE3;
      --ink: #221E1C;
      --ink-muted: #625A53;
      --rose: #B31B2C;
      --rose-soft: #FCEAEC;
      --royal: #1B4B8A;
      --gold-soft: #FBF4E1;
      --pine: #2B6249;
      --pine-soft: #E6F2EC;
      --border: #E5DDD0;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; background: var(--bg-limestone); color: var(--ink);
      font-family: "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif;
      line-height: 1.55;
    }
    h1, h2 { font-family: "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif; margin: 0; line-height: 1.25; }
    a { color: inherit; text-decoration: none; }
    .container { max-width: 1120px; margin: 0 auto; padding: 0 20px; }
    header {
      background: rgba(250, 247, 242, 0.96); border-bottom: 1px solid var(--border);
      position: sticky; top: 0; z-index: 20; backdrop-filter: blur(8px);
    }
    .nav {
      display: flex; align-items: center; justify-content: space-between;
      gap: 12px; min-height: 66px; flex-wrap: wrap; padding: 8px 0;
    }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 18px; }
    .brand-mark {
      width: 38px; height: 38px; border-radius: 999px; background: #FFF;
      border: 1.5px solid var(--rose); display: flex; align-items: center; justify-content: center;
    }
    .lang-box { display: inline-flex; border: 1px solid var(--border); background: #FFF; border-radius: 999px; padding: 2px; }
    .lang-btn { border: none; background: transparent; cursor: pointer; padding: 5px 11px; border-radius: 999px; font-size: 12px; font-weight: 700; color: var(--ink-muted); }
    .lang-btn.active { background: var(--ink); color: #FFF; }
    .pill { display: inline-flex; align-items: center; padding: 4px 11px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .pill-rose { background: var(--rose-soft); color: var(--rose); }
    .pill-gold { background: var(--gold-soft); color: #7A5704; }
    .pill-pine { background: var(--pine-soft); color: var(--pine); }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      padding: 10px 18px; border-radius: 999px; font-size: 14px; font-weight: 600;
      border: 1px solid transparent; cursor: pointer;
    }
    .btn-primary { background: var(--rose); color: #FFF; }
    .btn-royal { background: var(--royal); color: #FFF; }
    .btn-secondary { background: var(--bg-limestone); border-color: var(--border); color: var(--ink); }
    .chip {
      border: 1px solid var(--border); background: var(--bg-surface); color: var(--ink);
      padding: 7px 13px; border-radius: 999px; font-size: 12.5px; font-weight: 600; cursor: pointer;
    }
    main { padding: 28px 0 64px; }
    .hero {
      background: var(--bg-surface); border: 1px solid var(--border); border-radius: 18px;
      padding: 28px; display: flex; flex-direction: column; gap: 14px;
    }
    .notice {
      margin-top: 16px; padding: 13px 16px; border-radius: 14px;
      background: var(--gold-soft); border: 1px solid #E4C36A; color: #7A5704;
      font-size: 13.5px; font-weight: 600;
    }
    .dl-grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 330px), 1fr));
      gap: 18px; margin-top: 22px;
    }
    .dl-card {
      background: var(--bg-surface); border: 1px solid var(--border); border-radius: 16px;
      padding: 22px; display: flex; flex-direction: column; gap: 12px;
      box-shadow: 0 2px 10px rgba(35,31,29,0.04);
    }
    .dl-card-rec { border: 2px solid var(--rose); box-shadow: 0 8px 24px rgba(179,27,44,0.1); }
    .dl-card-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
    .dl-meta { font-size: 12px; font-weight: 600; color: var(--ink-muted); font-family: monospace; word-break: break-all; }
    .dl-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .dl-tip {
      margin-top: auto; padding: 10px 12px; border-radius: 10px;
      background: var(--bg-limestone); border: 1px solid var(--border);
      font-size: 12.5px; color: var(--ink-muted);
    }
    footer {
      border-top: 1px solid var(--border); background: var(--bg-muted);
      padding: 20px 0; font-size: 13px; color: var(--ink-muted);
    }
    @media (max-width: 640px) {
      .container { padding: 0 14px; }
      .hero { padding: 20px; }
    }
  </style>
</head>
<body>
  <header>
    <div class="container nav">
      <a class="brand" href="/">
        <div class="brand-mark"><img src="/icon.svg" alt="" width="26" height="26" /></div>
        <span>Казанлък 365</span>
      </a>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
        <a class="btn btn-secondary" style="padding:7px 14px;font-size:13px;" href="/">${esc(TXT.backWeb)}</a>
        <div class="lang-box">
          <a class="lang-btn ${!isEn ? "active" : ""}" href="/download?lang=bg${focusOs ? "&os=" + esc(focusOs) : ""}" onclick="try{localStorage.setItem('kazanlak365_lang','bg')}catch{}">BG</a>
          <a class="lang-btn ${isEn ? "active" : ""}" href="/download?lang=en${focusOs ? "&os=" + esc(focusOs) : ""}" onclick="try{localStorage.setItem('kazanlak365_lang','en')}catch{}">EN</a>
        </div>
      </div>
    </div>
  </header>

  <main class="container">
    <section class="hero">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <span class="pill pill-rose">${esc(TXT.badge)}</span>
        <span class="pill pill-pine">${esc(TXT.versionLbl)} ${verLabel}</span>
        <span class="pill pill-gold">${esc(TXT.detectedPrefix)} ${esc(TXT.osNames[detectedOs])}</span>
      </div>
      <h1 style="font-size:32px;">${esc(TXT.title)}</h1>
      <p style="margin:0;color:var(--ink-muted);font-size:15px;max-width:78ch;">${esc(TXT.sub)}</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
        <a class="btn btn-secondary" href="${esc(snapshot?.releaseUrl || `https://github.com/${DEFAULT_REPO}/releases`)}" target="_blank" rel="noopener">${esc(TXT.allReleases)}</a>
      </div>
    </section>

    ${!snapshot?.available || pending ? `<div class="notice">${esc(TXT.pendingBanner)} <a href="/" style="text-decoration:underline;margin-left:6px;">${esc(TXT.backWeb)}</a></div>` : ""}
    ${snapshot?.stale ? `<div class="notice">${esc(TXT.staleBanner)}</div>` : ""}

    <section class="dl-grid">
      ${ordered.map(renderCard).join("")}
    </section>
  </main>

  <footer>
    <div class="container" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;">
      <span>${esc(TXT.footer)}</span>
      <a href="/" style="font-weight:600;color:var(--rose);">${esc(TXT.backWeb)}</a>
    </div>
  </footer>

  <script>
    function copySha(hash, btn) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(hash).catch(function(){});
      }
      if (btn) {
        var orig = btn.textContent;
        btn.textContent = ${JSON.stringify(TXT.copiedSha)};
        setTimeout(function() { btn.textContent = orig; }, 1800);
      }
    }
  </script>
</body>
</html>`;
}
