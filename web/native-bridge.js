(function () {
  const MAX_DIAGS = 30;
  const diags = [];
  const memStore = new Map();
  const STORE_KEYS = [
    "k365_passport_token",
    "k365_admin_token",
    "kazanlak365_lang",
    "kazanlak365_profile_badge",
    "k365_cached_state_v1",
  ];
  let cachedPlatform = null;
  let nativeInitialized = false;

  function isNative() {
    return Boolean(window.__TAURI_INTERNALS__ || window.__TAURI__);
  }

  function hasTauriCore() {
    return Boolean(window.__TAURI__ && window.__TAURI__.core && typeof window.__TAURI__.core.invoke === "function");
  }

  async function tauriInvoke(cmd, args = {}) {
    if (!hasTauriCore()) {
      throw new Error("Tauri core invoke unavailable");
    }
    return window.__TAURI__.core.invoke(cmd, args);
  }

  function normalizePlatformName(raw) {
    const p = String(raw || "").toLowerCase();
    if (p.includes("android")) return "android";
    if (p.includes("iphone") || p.includes("ipad") || p.includes("ios")) return "ios";
    if (p.includes("mac") || p.includes("darwin")) return "macos";
    if (p.includes("linux")) return "linux";
    if (p.includes("win")) return "windows";
    return "web";
  }

  function getPlatform() {
    if (cachedPlatform) return cachedPlatform;
    if (isNative()) {
      return normalizePlatformName(window.__K365_CONFIG__?.platform || navigator.userAgent);
    }
    const ua = String(navigator.userAgent || "").toLowerCase();
    if (ua.includes("android")) return "android";
    if (/iphone|ipad|ipod/.test(ua)) return "ios";
    if (ua.includes("mac")) return "macos";
    if (ua.includes("win")) return "windows";
    if (ua.includes("linux")) return "linux";
    return "web";
  }

  function getApiBaseUrl() {
    if (window.__K365_CONFIG__ && typeof window.__K365_CONFIG__.apiBaseUrl === "string") {
      return window.__K365_CONFIG__.apiBaseUrl.replace(/\/+$/, "");
    }
    if (isNative()) return "https://kazanlak-365.onrender.com";
    return "";
  }

  function getPublicWebOrigin() {
    if (window.__K365_CONFIG__ && typeof window.__K365_CONFIG__.publicWebOrigin === "string") {
      return window.__K365_CONFIG__.publicWebOrigin.replace(/\/+$/, "");
    }
    if (isNative()) return "https://kazanlak-365.onrender.com";
    return location.origin;
  }

  async function initNative() {
    if (nativeInitialized || !isNative()) return;
    nativeInitialized = true;

    try {
      const info = await tauriInvoke("k365_get_runtime_info");
      if (info && info.platform) {
        cachedPlatform = normalizePlatformName(info.platform);
      }
    } catch (err) {
      recordDiagnostic("initNativeRuntimeInfo", err);
    }

    // Hydrate persisted keys from native tauri-plugin-store into memory + localStorage
    await Promise.all(
      STORE_KEYS.map(async (key) => {
        try {
          const val = await tauriInvoke("k365_store_get", { key });
          if (typeof val === "string") {
            memStore.set(key, val);
            try { localStorage.setItem(key, val); } catch {}
          }
        } catch (err) {
          recordDiagnostic("storeHydrate:" + key, err);
        }
      })
    );

    // Listen before reading the launch URL so links opened during startup are not lost.
    try {
      if (window.__TAURI__?.event?.listen) {
        await window.__TAURI__.event.listen("k365-deep-link", (ev) => {
          const rawUrl = ev && ev.payload ? String(ev.payload) : "";
          if (rawUrl && typeof window.handleNativeDeepLink === "function") {
            window.handleNativeDeepLink(rawUrl);
          }
        });
      }
      const urls = await tauriInvoke("k365_get_current_deep_links");
      for (const url of urls || []) {
        if (typeof window.handleNativeDeepLink === "function") {
          window.handleNativeDeepLink(String(url));
        }
      }
    } catch (err) {
      recordDiagnostic("deepLinkInit", err);
    }

    // Intercept external links (target="_blank", tel:, mailto:, waze://) for OS handler
    document.addEventListener("click", (ev) => {
      const anchor = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
      if (!anchor) return;
      const href = anchor.getAttribute("href") || "";
      const isExternalScheme = /^(https?:\/\/|tel:|mailto:|waze:\/\/)/i.test(href);
      const targetBlank = anchor.getAttribute("target") === "_blank";
      if (isExternalScheme && (targetBlank || !href.startsWith("http"))) {
        ev.preventDefault();
        openExternalUrl(href);
      }
    });
  }

  async function openExternalUrl(url) {
    const target = String(url || "").trim();
    if (!target) return;
    try {
      if (isNative() && hasTauriCore()) {
        await tauriInvoke("k365_open_external", { url: target });
        return;
      }
    } catch (err) {
      recordDiagnostic("openExternalUrl", err);
    }
    window.open(target, "_blank", "noopener");
  }

  async function share({ title, url }) {
    const targetUrl = url || location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: title || "Казанлък 365", url: targetUrl });
        return { shared: true };
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(targetUrl);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
    return { shared: false, copied: true };
  }

  async function getCurrentPosition(options = {}) {
    const timeout = Number(options.timeout || 6200);
    const maximumAge = Number(options.maximumAge ?? 30000);
    const enableHighAccuracy = options.enableHighAccuracy !== false;

    try {
      if (isNative() && window.__TAURI__?.geolocation?.getCurrentPosition) {
        const pos = await window.__TAURI__.geolocation.getCurrentPosition({
          enableHighAccuracy,
          timeout,
          maximumAge,
        });
        if (pos && pos.coords) {
          return {
            ok: true,
            coords: {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
            },
          };
        }
      }
    } catch (err) {
      recordDiagnostic("nativeGeolocation", err);
    }

    if (!navigator.geolocation) {
      return { ok: false, code: "unsupported", message: "Geolocation unsupported" };
    }

    return new Promise((resolve) => {
      let done = false;
      const timer = setTimeout(() => {
        if (!done) {
          done = true;
          resolve({ ok: false, code: "timeout", message: "Location request timed out" });
        }
      }, timeout + 400);

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          resolve({
            ok: true,
            coords: {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
            },
          });
        },
        (err) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          const code =
            err && err.code === 1
              ? "denied"
              : err && err.code === 3
              ? "timeout"
              : "unavailable";
          resolve({ ok: false, code, message: (err && err.message) || "Geolocation error" });
        },
        { enableHighAccuracy, timeout, maximumAge }
      );
    });
  }

  async function saveFile({ filename, content, mimeType = "application/octet-stream", dataUrl }) {
    const name = String(filename || "download.bin");
    try {
      if (isNative() && hasTauriCore()) {
        const res = await tauriInvoke("k365_save_file", {
          filename: name,
          contentText: dataUrl ? null : String(content || ""),
          base64Data: dataUrl ? String(dataUrl) : null,
        });
        if (res && (res.saved || res.cancelled)) return res;
      }
    } catch (err) {
      recordDiagnostic("saveFile", err);
    }

    let href = dataUrl;
    let objUrl = null;
    if (!href) {
      const blob = new Blob([String(content || "")], { type: mimeType });
      objUrl = URL.createObjectURL(blob);
      href = objUrl;
    }
    const a = document.createElement("a");
    a.download = name;
    a.href = href;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (objUrl) setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
    return { saved: true };
  }

  function secureGet(key) {
    if (memStore.has(key)) return memStore.get(key);
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function secureSet(key, value) {
    const str = String(value);
    memStore.set(key, str);
    if (isNative() && hasTauriCore()) {
      tauriInvoke("k365_store_set", { key: String(key), value: str }).catch((err) =>
        recordDiagnostic("storeSet:" + key, err)
      );
    }
    try {
      localStorage.setItem(key, str);
      return true;
    } catch (err) {
      if (err && err.name === "QuotaExceededError") {
        try {
          localStorage.removeItem("k365_cached_state_v1");
          localStorage.setItem(key, str);
          return true;
        } catch {
          return false;
        }
      }
      return false;
    }
  }

  function secureRemove(key) {
    memStore.delete(key);
    if (isNative() && hasTauriCore()) {
      tauriInvoke("k365_store_remove", { key: String(key) }).catch((err) =>
        recordDiagnostic("storeRemove:" + key, err)
      );
    }
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }

  async function checkAppUpdate() {
    if (!isNative() || !hasTauriCore()) {
      return { available: false, checked: false, note: "Web mode" };
    }
    try {
      return await tauriInvoke("k365_check_update");
    } catch (err) {
      recordDiagnostic("checkAppUpdate", err);
      return { available: false, checked: false, note: String(err?.message || err) };
    }
  }

  async function installAppUpdate() {
    if (!isNative() || !hasTauriCore()) {
      return { ok: false, note: "Web mode" };
    }
    try {
      await tauriInvoke("k365_install_update");
      return { ok: true };
    } catch (err) {
      recordDiagnostic("installAppUpdate", err);
      return { ok: false, note: String(err?.message || err) };
    }
  }

  function hapticTick() {
    try {
      if (isNative() && window.__TAURI__?.haptics?.impactFeedback) {
        window.__TAURI__.haptics.impactFeedback("light");
      }
    } catch {
      // ignore
    }
  }

  function recordDiagnostic(source, err) {
    const id = "K365-" + Date.now().toString(36).toUpperCase().slice(-6);
    const msg = err && (err.stack || err.message || String(err));
    const entry = {
      id,
      at: new Date().toISOString(),
      source: String(source || "app"),
      platform: getPlatform(),
      message: String(msg || "Unknown error").slice(0, 600),
    };
    diags.unshift(entry);
    if (diags.length > MAX_DIAGS) diags.length = MAX_DIAGS;
    return entry;
  }

  function getDiagnostics() {
    return diags.slice();
  }

  window.K365Bridge = {
    isNative,
    initNative,
    getPlatform,
    getApiBaseUrl,
    getPublicWebOrigin,
    openExternalUrl,
    share,
    getCurrentPosition,
    saveFile,
    secureGet,
    secureSet,
    secureRemove,
    checkAppUpdate,
    installAppUpdate,
    hapticTick,
    recordDiagnostic,
    getDiagnostics,
  };
})();
