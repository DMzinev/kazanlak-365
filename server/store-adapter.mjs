import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export const SCHEMA_VERSION = 1;
const VALID_KINDS = new Set(["landmark", "event", "producer"]);

function isPlainObject(v) {
  return Boolean(v) && typeof v === "object" && !Array.isArray(v);
}

export function validateStore(obj, { allowLegacy = false } = {}) {
  const errors = [];
  if (!isPlainObject(obj)) {
    return { ok: false, errors: ["Store root must be a JSON object"] };
  }

  if (!allowLegacy) {
    if (obj.schema_version !== SCHEMA_VERSION) {
      errors.push(`schema_version must equal ${SCHEMA_VERSION}`);
    }
  } else if (obj.schema_version !== undefined && obj.schema_version !== SCHEMA_VERSION) {
    errors.push(`Unsupported schema_version: ${obj.schema_version}`);
  }

  if (!Array.isArray(obj.places)) {
    errors.push("places must be an array");
  } else {
    const seenSlugs = new Set();
    obj.places.forEach((p, idx) => {
      if (!isPlainObject(p)) {
        errors.push(`places[${idx}] must be an object`);
        return;
      }
      if (typeof p.id !== "string" || !p.id.trim()) errors.push(`places[${idx}].id must be a non-empty string`);
      if (typeof p.slug !== "string" || !p.slug.trim()) {
        errors.push(`places[${idx}].slug must be a non-empty string`);
      } else if (seenSlugs.has(p.slug)) {
        errors.push(`Duplicate slug in places: ${p.slug}`);
      } else {
        seenSlugs.add(p.slug);
      }
      if (!VALID_KINDS.has(p.kind)) errors.push(`places[${idx}].kind must be landmark, event, or producer`);
      if (typeof p.nameBg !== "string" || !p.nameBg.trim()) errors.push(`places[${idx}].nameBg must be a non-empty string`);
      if (typeof p.nameEn !== "string" || !p.nameEn.trim()) errors.push(`places[${idx}].nameEn must be a non-empty string`);
      if (typeof p.lat !== "number" || !Number.isFinite(p.lat) || Math.abs(p.lat) > 90) {
        errors.push(`places[${idx}].lat must be a finite latitude`);
      }
      if (typeof p.lng !== "number" || !Number.isFinite(p.lng) || Math.abs(p.lng) > 180) {
        errors.push(`places[${idx}].lng must be a finite longitude`);
      }
      if (p.stamp !== null && p.stamp !== undefined) {
        if (!isPlainObject(p.stamp)) {
          errors.push(`places[${idx}].stamp must be an object or null`);
        } else {
          if (typeof p.stamp.code !== "string" || !p.stamp.code.trim()) {
            errors.push(`places[${idx}].stamp.code must be a non-empty string`);
          }
          if (typeof p.stamp.secret !== "string" || !p.stamp.secret.trim()) {
            errors.push(`places[${idx}].stamp.secret must be a non-empty string`);
          }
          if (typeof p.stamp.scanCount !== "number" || !Number.isFinite(p.stamp.scanCount) || p.stamp.scanCount < 0) {
            errors.push(`places[${idx}].stamp.scanCount must be >= 0`);
          }
        }
      }
    });
  }

  if (!Array.isArray(obj.routes)) {
    errors.push("routes must be an array");
  } else {
    obj.routes.forEach((r, idx) => {
      if (!isPlainObject(r)) {
        errors.push(`routes[${idx}] must be an object`);
        return;
      }
      if (typeof r.id !== "string" || !r.id.trim()) errors.push(`routes[${idx}].id must be a non-empty string`);
      if (typeof r.slug !== "string" || !r.slug.trim()) errors.push(`routes[${idx}].slug must be a non-empty string`);
      if (!Array.isArray(r.stopSlugs)) errors.push(`routes[${idx}].stopSlugs must be an array`);
    });
  }

  if (obj.visitRequests !== undefined && !Array.isArray(obj.visitRequests)) {
    errors.push("visitRequests must be an array");
  }
  if (obj.deletedSlugs !== undefined && !Array.isArray(obj.deletedSlugs)) {
    errors.push("deletedSlugs must be an array");
  }
  if (obj.settings !== undefined) {
    if (!isPlainObject(obj.settings)) {
      errors.push("settings must be an object");
    } else {
      if (obj.settings.strictGpsMode !== undefined && typeof obj.settings.strictGpsMode !== "boolean") {
        errors.push("settings.strictGpsMode must be a boolean");
      }
      if (obj.settings.demoLocation !== undefined) {
        if (!isPlainObject(obj.settings.demoLocation)) {
          errors.push("settings.demoLocation must be an object");
        } else if (
          obj.settings.demoLocation.radiusM !== undefined &&
          (typeof obj.settings.demoLocation.radiusM !== "number" || !Number.isFinite(obj.settings.demoLocation.radiusM))
        ) {
          errors.push("settings.demoLocation.radiusM must be numeric");
        }
      }
    }
  }

  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}

export function normalizeStoreShape(storeData, defaultSettings) {
  return {
    schema_version: SCHEMA_VERSION,
    updatedAt: typeof storeData.updatedAt === "string" && storeData.updatedAt ? storeData.updatedAt : new Date().toISOString(),
    places: Array.isArray(storeData.places) ? storeData.places : [],
    routes: Array.isArray(storeData.routes) ? storeData.routes : [],
    visitRequests: Array.isArray(storeData.visitRequests) ? storeData.visitRequests : [],
    deletedSlugs: Array.isArray(storeData.deletedSlugs) ? storeData.deletedSlugs : [],
    settings: isPlainObject(storeData.settings)
      ? {
          strictGpsMode:
            typeof storeData.settings.strictGpsMode === "boolean"
              ? storeData.settings.strictGpsMode
              : Boolean(defaultSettings?.strictGpsMode),
          demoLocation: isPlainObject(storeData.settings.demoLocation)
            ? {
                enabled: Boolean(storeData.settings.demoLocation.enabled),
                lat: storeData.settings.demoLocation.lat ?? null,
                lng: storeData.settings.demoLocation.lng ?? null,
                radiusM: Number(storeData.settings.demoLocation.radiusM || 300),
                label: String(storeData.settings.demoLocation.label || ""),
              }
            : { enabled: false, lat: null, lng: null, radiusM: 300, label: "" },
        }
      : structuredClone(defaultSettings || { strictGpsMode: true, demoLocation: { enabled: false, lat: null, lng: null, radiusM: 300, label: "" } }),
  };
}

export function computeStoreIntegrity(storeData) {
  const canonical = {
    schema_version: storeData.schema_version,
    places: storeData.places,
    routes: storeData.routes,
    visitRequests: storeData.visitRequests || [],
    deletedSlugs: storeData.deletedSlugs || [],
    settings: storeData.settings || {},
  };
  return crypto.createHash("sha256").update(JSON.stringify(canonical), "utf8").digest("hex");
}

function writeFileAtomic(targetPath, text) {
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const rand = Math.random().toString(36).slice(2, 6);
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.${rand}.tmp`;
  let fd = null;
  try {
    fd = fs.openSync(tmpPath, "w");
    fs.writeSync(fd, text, 0, "utf8");
    try {
      fs.fsyncSync(fd);
    } catch {
      // ignore fsync unsupported on some virtual filesystems
    }
    fs.closeSync(fd);
    fd = null;

    let renamed = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        fs.renameSync(tmpPath, targetPath);
        renamed = true;
        break;
      } catch (err) {
        if (err && (err.code === "EPERM" || err.code === "EBUSY") && attempt < 2) {
          continue;
        }
        if (err && (err.code === "EPERM" || err.code === "EBUSY")) {
          fs.copyFileSync(tmpPath, targetPath);
          renamed = true;
          break;
        }
        throw err;
      }
    }
    if (!renamed) {
      fs.copyFileSync(tmpPath, targetPath);
    }
  } finally {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch {}
    }
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {}
  }
}

function formatStampForFilename(date) {
  const iso = date.toISOString(); // YYYY-MM-DDTHH:mm:ss.sssZ
  return iso.slice(0, 10).replace(/-/g, "") + "-" + iso.slice(11, 19).replace(/:/g, "") + "-" + iso.slice(20, 23);
}

export function createStoreAdapter({ dataFile, backupDir, maxBackups = 10, initialData }) {
  let currentStore = null;
  let warnLogged = false;
  let backupSeq = 0;

  function warnFsOnce(err) {
    if (warnLogged) return;
    warnLogged = true;
    console.warn(`[store-adapter] Storage warning: ${err?.message || err}`);
  }

  function applySeedMigrations(parsed) {
    let changed = false;
    if (parsed.schema_version !== SCHEMA_VERSION) {
      parsed.schema_version = SCHEMA_VERSION;
      changed = true;
    }
    const initialBySlug = new Map(initialData.places.map((p) => [p.slug, p]));
    const existingSlugs = new Set();
    parsed.places = (parsed.places || []).map((p) => {
      existingSlugs.add(p.slug);
      const ref = initialBySlug.get(p.slug);
      if (!ref) return p;
      let updated = p;
      if (
        !p.imageUrl ||
        p.imageUrl.startsWith("/images/cover-") ||
        p.imageUrl.startsWith("https://commons.wikimedia.org/") ||
        !p.thumbUrl
      ) {
        changed = true;
        updated = {
          ...updated,
          thumbUrl: ref.thumbUrl || updated.thumbUrl,
          imageUrl: ref.imageUrl,
          fallbackImage: ref.fallbackImage,
        };
      }
      if (
        (p.slug === "shipka-freedom-monument" && p.nameBg !== ref.nameBg) ||
        (p.slug === "museum-of-roses" && p.bookingNoteBg !== ref.bookingNoteBg) ||
        (["golyama-kosmatka", "chudomir-museum", "historical-museum-iskra", "buzovgrad-megalith"].includes(p.slug) &&
          (p.lat !== ref.lat || p.lng !== ref.lng || p.nameBg !== ref.nameBg))
      ) {
        changed = true;
        updated = {
          ...updated,
          nameBg: ref.nameBg,
          nameEn: ref.nameEn,
          lat: ref.lat,
          lng: ref.lng,
          addressBg: ref.addressBg,
          addressEn: ref.addressEn,
          bookingNoteBg: ref.bookingNoteBg,
          bookingNoteEn: ref.bookingNoteEn,
        };
      }
      return updated;
    });

    if (!Array.isArray(parsed.deletedSlugs)) {
      parsed.deletedSlugs = [];
      changed = true;
    }
    const deletedSet = new Set(parsed.deletedSlugs);
    for (const ref of initialData.places) {
      if (!existingSlugs.has(ref.slug) && !deletedSet.has(ref.slug)) {
        parsed.places.push(structuredClone(ref));
        changed = true;
      }
    }
    if (
      !Array.isArray(parsed.routes) ||
      parsed.routes.some((r) => r.slug === "ot-rozata-do-proizvoditelya") ||
      parsed.routes.some((r) => r.id === "r2" && r.distanceKm !== 30.9)
    ) {
      parsed.routes = structuredClone(initialData.routes);
      changed = true;
    }
    if (!Array.isArray(parsed.visitRequests)) {
      parsed.visitRequests = [];
      changed = true;
    }
    if (!parsed.settings || typeof parsed.settings !== "object") {
      parsed.settings = structuredClone(initialData.settings);
      changed = true;
    }
    if (!parsed.settings.demoLocation || typeof parsed.settings.demoLocation !== "object") {
      parsed.settings.demoLocation = { enabled: false, lat: null, lng: null, radiusM: 300, label: "" };
      changed = true;
    }
    return { store: parsed, changed };
  }

  function listBackups() {
    try {
      if (!fs.existsSync(backupDir)) return [];
      const entries = fs
        .readdirSync(backupDir, { withFileTypes: true })
        .filter((d) => d.isFile() && d.name.endsWith(".json"))
        .map((d) => {
          const fullPath = path.join(backupDir, d.name);
          const st = fs.statSync(fullPath);
          return {
            filename: d.name,
            sizeBytes: st.size,
            modifiedAt: st.mtime.toISOString(),
            mtimeMs: st.mtimeMs,
          };
        })
        .sort((a, b) => b.filename.localeCompare(a.filename) || b.mtimeMs - a.mtimeMs);
      return entries.map(({ filename, sizeBytes, modifiedAt }) => ({ filename, sizeBytes, modifiedAt }));
    } catch {
      return [];
    }
  }

  function createBackupSnapshot(store, reason = "auto") {
    try {
      fs.mkdirSync(backupDir, { recursive: true });
      const normalized = normalizeStoreShape(store, initialData.settings);
      const payload = {
        app: "kazanlak-365",
        schema_version: SCHEMA_VERSION,
        backedUpAt: new Date().toISOString(),
        reason: String(reason || "auto").replace(/[^a-z0-9_-]+/gi, "-").slice(0, 24) || "auto",
        integrity: computeStoreIntegrity(normalized),
        data: normalized,
      };
      const stamp = formatStampForFilename(new Date());
      backupSeq = (backupSeq + 1) % 1000;
      const seqStr = String(backupSeq).padStart(3, "0");
      const filename = `demo-data-${stamp}-${seqStr}-${payload.reason}.json`;
      writeFileAtomic(path.join(backupDir, filename), JSON.stringify(payload, null, 2));

      const all = listBackups();
      if (all.length > maxBackups) {
        for (const old of all.slice(maxBackups)) {
          try {
            fs.unlinkSync(path.join(backupDir, old.filename));
          } catch {}
        }
      }
      return filename;
    } catch (err) {
      warnFsOnce(err);
      return null;
    }
  }

  function recoverFromLatestBackup() {
    const backups = listBackups();
    for (const b of backups) {
      try {
        const raw = JSON.parse(fs.readFileSync(path.join(backupDir, b.filename), "utf8"));
        const candidate = raw && isPlainObject(raw.data) ? raw.data : raw;
        const normalized = normalizeStoreShape(candidate, initialData.settings);
        if (raw && typeof raw.integrity === "string") {
          const actual = computeStoreIntegrity(normalized);
          if (actual !== raw.integrity) continue;
        }
        const check = validateStore(normalized, { allowLegacy: false });
        if (!check.ok) continue;
        const { store: migrated } = applySeedMigrations(normalized);
        migrated.updatedAt = migrated.updatedAt || new Date().toISOString();
        try {
          writeFileAtomic(dataFile, JSON.stringify(migrated, null, 2));
        } catch (err) {
          warnFsOnce(err);
        }
        console.log(`[store-adapter] Recovered primary store from backup: ${b.filename}`);
        return migrated;
      } catch {
        // try next older backup
      }
    }
    return null;
  }

  function load() {
    if (fs.existsSync(dataFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(dataFile, "utf8"));
        const check = validateStore(parsed, { allowLegacy: true });
        if (check.ok) {
          const { store, changed } = applySeedMigrations(parsed);
          if (!store.updatedAt) {
            store.updatedAt = new Date().toISOString();
          }
          currentStore = store;
          if (changed) {
            save(store, { backup: false, reason: "migrate" });
          }
          return store;
        }
        console.warn(`[store-adapter] Invalid primary store schema (${check.errors.join("; ")}); attempting backup recovery.`);
      } catch (err) {
        console.warn(`[store-adapter] Primary store unreadable (${err?.message || err}); attempting backup recovery.`);
      }
    }

    const recovered = recoverFromLatestBackup();
    if (recovered) {
      currentStore = recovered;
      return recovered;
    }

    const fresh = normalizeStoreShape(structuredClone(initialData), initialData.settings);
    fresh.updatedAt = new Date().toISOString();
    currentStore = fresh;
    save(fresh, { backup: false, reason: "init" });
    return fresh;
  }

  function save(store, { backup = true, reason = "mutation" } = {}) {
    store.schema_version = SCHEMA_VERSION;
    store.updatedAt = new Date().toISOString();
    const check = validateStore(store, { allowLegacy: false });
    if (!check.ok) {
      throw new Error(`Refusing to persist invalid store: ${check.errors.join("; ")}`);
    }
    currentStore = store;
    try {
      writeFileAtomic(dataFile, JSON.stringify(store, null, 2));
    } catch (err) {
      warnFsOnce(err);
    }
    if (backup) {
      createBackupSnapshot(store, reason);
    }
    return store;
  }

  function buildExportPayload(store) {
    const normalized = normalizeStoreShape(store || currentStore || initialData, initialData.settings);
    return {
      app: "kazanlak-365",
      schema_version: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      integrity: computeStoreIntegrity(normalized),
      data: normalized,
    };
  }

  function restoreFromPayload(rawObj) {
    if (!isPlainObject(rawObj)) {
      return { ok: false, errors: ["Uploaded JSON must be an object"] };
    }
    const isEnvelope = isPlainObject(rawObj.data);
    const rawCandidate = isEnvelope ? rawObj.data : rawObj;
    const normalized = normalizeStoreShape(rawCandidate, initialData.settings);

    if (isEnvelope && typeof rawObj.integrity === "string" && rawObj.integrity.trim()) {
      const expected = computeStoreIntegrity(normalized);
      if (expected !== rawObj.integrity.trim()) {
        return {
          ok: false,
          errors: ["Integrity checksum mismatch — backup file may be corrupted or modified."],
        };
      }
    }

    // Strict validation against rawCandidate structural fields before normalization fallback masks missing keys
    if (!Array.isArray(rawCandidate.places) || !Array.isArray(rawCandidate.routes)) {
      return { ok: false, errors: ["Backup JSON must include places and routes arrays."] };
    }
    const check = validateStore({ ...normalized, places: rawCandidate.places, routes: rawCandidate.routes }, { allowLegacy: true });
    if (!check.ok) {
      return { ok: false, errors: check.errors };
    }

    let preRestoreBackup = null;
    if (currentStore) {
      preRestoreBackup = createBackupSnapshot(currentStore, "pre-restore");
    }

    normalized.schema_version = SCHEMA_VERSION;
    normalized.updatedAt = new Date().toISOString();
    try {
      writeFileAtomic(dataFile, JSON.stringify(normalized, null, 2));
    } catch (err) {
      warnFsOnce(err);
    }
    currentStore = normalized;
    return { ok: true, store: normalized, preRestoreBackup };
  }

  return {
    SCHEMA_VERSION,
    load,
    save,
    listBackups,
    createBackupSnapshot,
    buildExportPayload,
    restoreFromPayload,
  };
}
