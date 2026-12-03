(function () {
  const MAX_DIAGS = 30;
  const diags = [];

  function isNative() {
    return Boolean(window.__TAURI_INTERNALS__ || window.__TAURI__);
  }

  function getPlatform() {
    if (isNative()) {
      const p = String(window.__K365_CONFIG__?.platform || navigator.userAgent || "").toLowerCase();
      if (p.includes("android")) return "android";
      if (p.includes("iphone") || p.includes("ipad") || p.includes("ios")) return "ios";
      if (p.includes("mac") || p.includes("darwin")) return "macos";
      if (p.includes("linux")) return "linux";
      return "windows";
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

  async function openExternalUrl(url) {
    const target = String(url || "");
    if (!target) return;
    try {
      if (isNative() && window.__TAURI__?.opener?.openUrl) {
        await window.__TAURI__.opener.openUrl(target);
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
      if (isNative() && window.__TAURI__?.dialog?.save && window.__TAURI__?.fs) {
        const dest = await window.__TAURI__.dialog.save({ defaultPath: name });
        if (!dest) return { saved: false, cancelled: true };
        if (dataUrl && typeof dataUrl === "string") {
          const base64 = dataUrl.split(",")[1] || "";
          const bin = atob(base64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          await window.__TAURI__.fs.writeFile(dest, bytes);
        } else {
          await window.__TAURI__.fs.writeTextFile(dest, String(content || ""));
        }
        return { saved: true, path: dest };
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
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function secureSet(key, value) {
    try {
      localStorage.setItem(key, String(value));
      return true;
    } catch (err) {
      if (err && err.name === "QuotaExceededError") {
        try {
          localStorage.removeItem("k365_cached_state_v1");
          localStorage.setItem(key, String(value));
          return true;
        } catch {
          return false;
        }
      }
      return false;
    }
  }

  function secureRemove(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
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
    hapticTick,
    recordDiagnostic,
    getDiagnostics,
  };
})();
