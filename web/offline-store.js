(function () {
  const PASSPORT_TOKEN_KEY = "k365_passport_token";
  const ADMIN_TOKEN_KEY = "k365_admin_token";
  const CACHE_KEY = "k365_cached_state_v1";

  let connStatus = "online"; // "online" | "waking" | "offline"
  let onlineFadeTimer = null;
  let precomputedRoutesPromise = null;
  let warmPromise = null;
  let lastWarmAt = 0;

  function getBridge() {
    return window.K365Bridge;
  }

  function getPassportToken() {
    return getBridge().secureGet(PASSPORT_TOKEN_KEY) || "";
  }

  function setPassportToken(token) {
    if (token) getBridge().secureSet(PASSPORT_TOKEN_KEY, token);
    else getBridge().secureRemove(PASSPORT_TOKEN_KEY);
  }

  function getAdminToken() {
    return getBridge().secureGet(ADMIN_TOKEN_KEY) || "";
  }

  function setAdminToken(token) {
    if (token) getBridge().secureSet(ADMIN_TOKEN_KEY, token);
    else getBridge().secureRemove(ADMIN_TOKEN_KEY);
  }

  function readCachedState() {
    try {
      const raw = getBridge().secureGet(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.places) && Array.isArray(parsed.routes)) {
        return parsed;
      }
    } catch {
      getBridge().secureRemove(CACHE_KEY);
    }
    return null;
  }

  function writeCachedState(data) {
    if (!data || !Array.isArray(data.places) || !Array.isArray(data.routes)) return;
    const snapshot = {
      places: data.places,
      routes: data.routes,
      strictGpsMode: Boolean(data.strictGpsMode),
      demoLocation: data.demoLocation || { enabled: false, label: "", radiusM: 300 },
      cachedAt: new Date().toISOString(),
    };
    getBridge().secureSet(CACHE_KEY, JSON.stringify(snapshot));
  }

  function clearDisposableCache() {
    getBridge().secureRemove(CACHE_KEY);
  }

  function renderConnBanner() {
    const el = document.getElementById("k365-conn-banner");
    if (!el) return;
    const lang = (window.state && window.state.lang) || getBridge().secureGet("kazanlak365_lang") || "bg";
    if (connStatus === "online") {
      el.hidden = true;
      el.innerHTML = "";
      return;
    }
    el.hidden = false;
    if (connStatus === "waking") {
      const txt =
        lang === "bg"
          ? "⏳ Сървърът се събужда (до 30 сек)… Работите с локалните данни."
          : "⏳ Server is waking up (up to 30s)… Browsing with cached data.";
      el.innerHTML = '<div class="conn-pill waking"><span>' + txt + "</span></div>";
    } else if (connStatus === "offline") {
      const txt =
        lang === "bg"
          ? "📴 Офлайн режим — разглеждането, картите и маршрутите работят локално."
          : "📴 Offline mode — guide places, badges, and routes work locally.";
      const retryLabel = lang === "bg" ? "Опитай отново" : "Retry";
      el.innerHTML =
        '<div class="conn-pill offline"><span>' +
        txt +
        '</span><button class="chip" style="padding:4px 10px;font-size:12px;" onclick="window.K365Store.retrySync()">' +
        retryLabel +
        "</button></div>";
    }
  }

  function setConnectionStatus(next) {
    if (connStatus === next) return;
    connStatus = next;
    if (onlineFadeTimer) {
      clearTimeout(onlineFadeTimer);
      onlineFadeTimer = null;
    }
    renderConnBanner();
  }

  function getConnectionStatus() {
    return connStatus;
  }

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  async function apiFetch(apiPath, options = {}) {
    const bridge = getBridge();
    const base = bridge.getApiBaseUrl();
    const url = /^https?:\/\//i.test(apiPath) ? apiPath : base + apiPath;
    const method = String(options.method || "GET").toUpperCase();
    const timeoutMs = Number(options.timeoutMs || 12000);
    const shouldRetry = method === "GET" || Boolean(options.retryOnWake);
    const backoffs = shouldRetry ? [1500, 3500, 7000] : [];
    const maxAttempts = 1 + backoffs.length;

    const headers = Object.assign({}, options.headers || {});
    const pTok = getPassportToken();
    if (pTok && !headers["X-K365-Passport"]) headers["X-K365-Passport"] = pTok;
    const aTok = getAdminToken();
    if (aTok && !headers["Authorization"]) headers["Authorization"] = "Bearer " + aTok;

    const fetchOpts = {
      method,
      headers,
      body: options.body,
      credentials: bridge.isNative() ? "include" : "same-origin",
    };

    let lastErr = null;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(url, { ...fetchOpts, signal: ctrl.signal });
        clearTimeout(timer);

        const hdrPassport = res.headers.get("X-K365-Passport");
        if (hdrPassport !== null && hdrPassport !== undefined) {
          setPassportToken(hdrPassport);
        }

        if (shouldRetry && [502, 503, 504].includes(res.status) && attempt < backoffs.length) {
          setConnectionStatus("waking");
          await sleep(backoffs[attempt]);
          continue;
        }

        setConnectionStatus("online");
        return res;
      } catch (err) {
        clearTimeout(timer);
        lastErr = err;
        if (shouldRetry && attempt < backoffs.length && navigator.onLine !== false) {
          setConnectionStatus("waking");
          await sleep(backoffs[attempt]);
          continue;
        }
        setConnectionStatus("offline");
        throw err;
      }
    }
    setConnectionStatus("offline");
    throw lastErr || new Error("Network unavailable");
  }

  function warmServer() {
    const now = Date.now();
    if (warmPromise && now - lastWarmAt < 25000) return warmPromise;
    lastWarmAt = now;
    const bridge = getBridge();
    const base = bridge.getApiBaseUrl();
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(), 8000);
    warmPromise = fetch(base + "/api/health", { method: "GET", signal: ctrl.signal })
      .then((r) => {
        if (r && r.ok) setConnectionStatus("online");
        return r;
      })
      .catch(() => null);
    return warmPromise;
  }

  function retrySync() {
    if (typeof window.loadState === "function") {
      setConnectionStatus("waking");
      window
        .loadState(true)
        .then(() => {
          if (typeof window.render === "function") window.render();
        })
        .catch(() => {
          setConnectionStatus("offline");
        });
    }
  }

  async function getPrecomputedRoutes() {
    if (!precomputedRoutesPromise) {
      precomputedRoutesPromise = fetch("/web/precomputed-routes.json")
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
    }
    return precomputedRoutesPromise;
  }

  window.addEventListener("online", () => {
    retrySync();
  });
  window.addEventListener("offline", () => {
    setConnectionStatus("offline");
  });

  window.K365Store = {
    apiFetch,
    warmServer,
    retrySync,
    readCachedState,
    writeCachedState,
    clearDisposableCache,
    getPassportToken,
    setPassportToken,
    getAdminToken,
    setAdminToken,
    getConnectionStatus,
    setConnectionStatus,
    renderConnBanner,
    getPrecomputedRoutes,
  };
})();
