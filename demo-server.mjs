import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const ROOT = process.cwd();
const PUBLIC_DIR = path.resolve(ROOT, "public");
const DATA_FILE = path.join(ROOT, "demo-data.json");
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || "demo-session-secret";
const STAMP_SECRET = process.env.STAMP_HMAC_SECRET || "dev-stamp-secret-change-in-render";
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "admin@kazanlak365.bg").toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Kazanlak365!";
const DEFAULT_STRICT_GPS = String(process.env.STRICT_GPS_MODE || "true").toLowerCase() !== "false";

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), geolocation=(self), microphone=()",
};

const MIME_TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
};

const RATE_BUCKETS = new Map();

function getClientIp(req) {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return fwd || req.socket.remoteAddress || "local";
}

function checkRateLimit(ip, bucket, maxCount, windowMs) {
  const now = Date.now();
  if (RATE_BUCKETS.size > 2000) {
    for (const [k, v] of RATE_BUCKETS.entries()) {
      if (now > v.resetAt) RATE_BUCKETS.delete(k);
    }
  }
  const key = `${bucket}:${ip}`;
  const entry = RATE_BUCKETS.get(key);
  if (!entry || now > entry.resetAt) {
    RATE_BUCKETS.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxCount) return false;
  entry.count += 1;
  return true;
}

function timingSafeStringEqual(aStr, bStr) {
  const a = Buffer.from(String(aStr || ""), "utf8");
  const b = Buffer.from(String(bStr || ""), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const BOUNDS = { south: 42.5, west: 25.12, north: 42.82, east: 25.62 };

function isInsideKazanlak(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= BOUNDS.south &&
    lat <= BOUNDS.north &&
    lng >= BOUNDS.west &&
    lng <= BOUNDS.east
  );
}

function createStampToken(code, secret) {
  return crypto
    .createHmac("sha256", `${STAMP_SECRET}:${secret}`)
    .update(code)
    .digest("base64url")
    .slice(0, 22);
}

function verifyStampToken(code, secret, provided) {
  if (!provided || provided.length < 10) return false;
  const expected = createStampToken(code, secret);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(String(provided).trim(), "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function signSession(email) {
  const payload = Buffer.from(
    JSON.stringify({ email, exp: Date.now() + 7 * 86400 * 1000 }),
    "utf8"
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function parseSession(req) {
  const cookieHeader = req.headers.cookie || "";
  const match = cookieHeader.match(/k365_demo_admin=([^;]+)/);
  if (!match) return null;
  const [payload, sig] = match[1].split(".");
  if (!payload || !sig) return null;
  const expected = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return parsed.exp > Date.now() ? parsed : null;
  } catch {
    return null;
  }
}

function signPassportCookie(stamps) {
  const compact = (Array.isArray(stamps) ? stamps : []).slice(0, 40).map((s) => ({
    code: String(s.code || ""),
    slug: String(s.slug || ""),
    at: String(s.at || ""),
    gps: Boolean(s.gps),
  }));
  const payload = Buffer.from(JSON.stringify(compact), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", `${SESSION_SECRET}:passport`)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function parsePassportCookie(req) {
  const cookieHeader = req.headers.cookie || "";
  const match = cookieHeader.match(/k365_passport=([^;]+)/);
  if (!match) return [];
  const [payload, sig] = match[1].split(".");
  if (!payload || !sig) return [];
  const expected = crypto
    .createHmac("sha256", `${SESSION_SECRET}:passport`)
    .update(payload)
    .digest("base64url");
  if (!timingSafeStringEqual(sig, expected)) return [];
  try {
    const arr = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return Array.isArray(arr) ? arr.filter((x) => x && typeof x.code === "string") : [];
  } catch {
    return [];
  }
}

function buildPassportSetCookie(req, stamps, clear = false) {
  const isHttps = String(req.headers["x-forwarded-proto"] || "").includes("https");
  const sec = isHttps ? "; Secure" : "";
  if (clear) {
    return `k365_passport=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${sec}`;
  }
  return `k365_passport=${signPassportCookie(stamps)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=31536000${sec}`;
}

function distanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const USED_NONCES = new Map();

function signChallenge(slug, ip) {
  const nonce = crypto.randomBytes(12).toString("base64url");
  const exp = Date.now() + 90 * 1000;
  const payload = Buffer.from(JSON.stringify({ s: String(slug || ""), ip: String(ip || ""), n: nonce, exp }), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", `${SESSION_SECRET}:challenge`).update(payload).digest("base64url");
  return { challenge: `${payload}.${sig}`, exp };
}

function consumeChallenge(token, expectedSlug, ip) {
  const parts = String(token || "").split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", `${SESSION_SECRET}:challenge`).update(payload).digest("base64url");
  if (!timingSafeStringEqual(sig, expectedSig)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    const now = Date.now();
    if (!data || data.s !== expectedSlug || data.ip !== ip || !data.n || !Number.isFinite(data.exp) || now > data.exp) {
      return false;
    }
    if (USED_NONCES.size > 2000) {
      for (const [k, expAt] of USED_NONCES.entries()) {
        if (now > expAt) USED_NONCES.delete(k);
      }
    }
    if (USED_NONCES.has(data.n)) return false;
    USED_NONCES.set(data.n, data.exp);
    return true;
  } catch {
    return false;
  }
}

function maxAllowedMeters(slug) {
  return ["buzovgrad-megalith", "koprinka-dam", "shipka-freedom-monument", "tyulbeto-park"].includes(slug)
    ? 1200
    : 500;
}

const INITIAL_DATA = {
  places: [
    {
      id: "p1",
      slug: "kazanlak-thracian-tomb",
      kind: "landmark",
      nameBg: "Казанлъшка тракийска гробница (ЮНЕСКО)",
      nameEn: "Thracian Tomb of Kazanlak (UNESCO)",
      shortDescBg: "Шедьовър на тракийската архитектура и стенопис от IV в. пр.н.е., защитен от ЮНЕСКО.",
      shortDescEn: "UNESCO-listed Thracian brick beehive tomb from the 4th century BC with world-famous murals.",
      fullDescBg: "Открита през 1944 г. под могила в парк „Тюлбето“, Казанлъшката гробница е сред най-значимите паметници на елинистичното изкуство. Посетителите разглеждат точна гробница-копие до оригинала.",
      fullDescEn: "Discovered in 1944 beneath a mound in Tyulbeto Park, the Kazanlak Tomb showcases extraordinary Hellenistic murals depicting a Thracian ruler's funeral feast.",
      bestTimeBg: "Целогодишно; делнични сутрини (09:00–11:00) за по-спокойно посещение.",
      bestTimeEn: "Year-round; weekday mornings (09:00–11:00) for quieter visits.",
      bestSeasons: ["year_round", "spring", "autumn"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.6258,
      lng: 25.3989,
      addressBg: "Парк „Тюлбето“, 6100 Казанлък",
      addressEn: "Tyulbeto Park, 6100 Kazanlak",
      workingHoursBg: "Зима: 09:00 – 17:00 | Лято: 09:00 – 17:30",
      workingHoursEn: "Winter: 09:00 – 17:00 | Summer: 09:00 – 17:30",
      phone: "0431 63762 / 0431 62755",
      email: "museum.iskra.kz@abv.bg",
      bookingNoteBg: "Вход с билет на място (ИМ „Искра“). Препоръчително време: 30–45 мин.",
      bookingNoteEn: "On-site museum ticket (Iskra Museum). Recommended visit: 30–45 min.",
      thumbUrl: "/photos/kazanlak-thracian-tomb-thumb.jpg",
      imageUrl: "/photos/kazanlak-thracian-tomb.jpg",
      fallbackImage: "/images/cover-thracian.svg",
      stamp: { code: "KZ-TOMB", secret: "sec-tomb-1", titleBg: "Пазител на фреските", titleEn: "Guardian of Frescoes", group: "thracian", scanCount: 0 },
    },
    {
      id: "p2",
      slug: "golyama-kosmatka",
      kind: "landmark",
      nameBg: "Тракийска гробница на Севт III в могила „Голяма Косматка“",
      nameEn: "Thracian Tomb of Seuthes III (Golyama Kosmatka)",
      shortDescBg: "Монументален храм-гробница на тракийския владетел Севт III в Долината на тракийските царе.",
      shortDescEn: "Monumental royal tomb of Thracian King Seuthes III in the Valley of the Thracian Kings.",
      fullDescBg: "Построена през V–III в. пр.н.е., гробницата впечатлява с 13-метровия си дромос, монолитната гранитна камера и мястото, където е открита бронзовата глава на Севт III.",
      fullDescEn: "Built between the 5th and 3rd centuries BC, featuring a 13-meter ceremonial corridor and a carved monolithic granite chamber.",
      bestTimeBg: "Април – октомври, сутрешни часове при ясно време.",
      bestTimeEn: "April – October, morning hours in clear weather.",
      bestSeasons: ["spring", "summer", "autumn"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.7001,
      lng: 25.3334,
      addressBg: "На 1 км южно от гр. Шипка, община Казанлък",
      addressEn: "1 km south of Shipka town, Kazanlak Municipality",
      workingHoursBg: "Всеки ден: 09:00 – 17:00",
      workingHoursEn: "Daily: 09:00 – 17:00",
      phone: "0431 63762 / 0431 62755",
      email: "museum.iskra.kz@abv.bg",
      bookingNoteBg: "Част от обектите на ИМ „Искра“; билети на място или комбиниран билет.",
      bookingNoteEn: "Managed by Iskra Museum; single or combined ticket on site.",
      thumbUrl: "/photos/golyama-kosmatka-thumb.jpg",
      imageUrl: "/photos/golyama-kosmatka.jpg",
      fallbackImage: "/images/cover-thracian.svg",
      stamp: { code: "KZ-SEUTHES", secret: "sec-seuthes-2", titleBg: "Царски печат на Севт III", titleEn: "Royal Seal of Seuthes III", group: "thracian", scanCount: 0 },
    },
    {
      id: "p3",
      slug: "museum-of-roses",
      kind: "landmark",
      nameBg: "Музей на розата",
      nameEn: "Museum of Roses",
      shortDescBg: "Единственият по рода си музей, посветен на 350-годишната история на маслодайната роза.",
      shortDescEn: "Dedicated museum celebrating 350 years of Rosa Damascena cultivation and distillation.",
      fullDescBg: "Разположен в парк „Розариум“, музеят представя автентични гюлапани, старинни съдове конкуми за розово масло и сетивни зали.",
      fullDescEn: "Set inside Rosarium Park, the museum displays historic copper stills, traditional vessels for rose otto, and aromatic sensory rooms.",
      bestTimeBg: "Май – юни (сезон на розобера и демонстрации на розоварене).",
      bestTimeEn: "May – June (rose harvest season and live distillation demos).",
      bestSeasons: ["spring", "summer"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.6267,
      lng: 25.3919,
      addressBg: "ул. „Войнишка“ 1, парк „Розариум“, Казанлък",
      addressEn: "1 Voynishka St, Rosarium Park, Kazanlak",
      workingHoursBg: "Всеки ден: 09:00 – 17:30 (целогодишно)",
      workingHoursEn: "Daily: 09:00 – 17:30 (year-round)",
      phone: "0431 64057",
      email: "museum.iskra.kz@abv.bg",
      bookingNoteBg: "Целогодишен достъп; демонстрации на розоварене през май – юни.",
      bookingNoteEn: "Open year-round; live rose distillation demos in May – June.",
      thumbUrl: "/photos/museum-of-roses-thumb.jpg",
      imageUrl: "/photos/museum-of-roses.jpg",
      fallbackImage: "/images/cover-roses.svg",
      stamp: { code: "KZ-ROSE", secret: "sec-rose-3", titleBg: "Златна капка роза", titleEn: "Golden Rose Drop", group: "roses", scanCount: 0 },
    },
    {
      id: "p4",
      slug: "historical-museum-iskra",
      kind: "landmark",
      nameBg: "Исторически музей „Искра“",
      nameEn: "Historical Museum Iskra",
      shortDescBg: "Един от най-старите музеи в България с богата зала „Тракийско злато“.",
      shortDescEn: "One of Bulgaria's oldest regional museums housing the Thracian Gold Vault.",
      fullDescBg: "Основан през 1901 г., музеят съхранява над 70 000 експоната — включително оригиналната бронзова глава на Севт III и златния му венец.",
      fullDescEn: "Founded in 1901, the museum preserves over 70,000 artifacts, highlighted by the original bronze head of Seuthes III and royal golden wreaths.",
      bestTimeBg: "Целогодишно; чудесен избор в горещи летни следобеди или зимни дни.",
      bestTimeEn: "Year-round; ideal indoor stop in summer heat or winter.",
      bestSeasons: ["year_round", "winter", "summer"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.6213,
      lng: 25.3950,
      addressBg: "ул. „П. Р. Славейков“ 8, Казанлък",
      addressEn: "8 P. R. Slaveykov St, Kazanlak",
      workingHoursBg: "Всеки ден: 09:00 – 17:30",
      workingHoursEn: "Daily: 09:00 – 17:30",
      phone: "0431 63762 / 0431 62755",
      email: "museum.iskra.kz@abv.bg",
      bookingNoteBg: "Вход с билет на място. Ориентировъчно време за разглеждане: 45–60 мин.",
      bookingNoteEn: "On-site ticket. Recommended visit: 45–60 min.",
      thumbUrl: "/photos/historical-museum-iskra-thumb.jpg",
      imageUrl: "/photos/historical-museum-iskra.jpg",
      fallbackImage: "/images/cover-museum.svg",
      stamp: { code: "KZ-ISKRA", secret: "sec-iskra-4", titleBg: "Тракийско съкровище", titleEn: "Thracian Treasury", group: "culture", scanCount: 0 },
    },
    {
      id: "p5",
      slug: "shipka-memorial-church",
      kind: "landmark",
      nameBg: "Храм-паметник „Рождество Христово“ (Шипка)",
      nameEn: "Shipka Memorial Church",
      shortDescBg: "Емблематичен златокуполен храм в подножието на Балкана.",
      shortDescEn: "Iconic golden-domed church at the foot of the Balkan Mountains.",
      fullDescBg: "Завършен през 1902 г. над град Шипка, храмът впечатлява с пет позлатени купола, 12-тонна камбана и мемориална крипта.",
      fullDescEn: "Completed in 1902 above Shipka town, featuring five gilded domes, intricate mosaics, and a peaceful memorial crypt.",
      bestTimeBg: "Май – октомври за ясна планинска панорама и сутрешна светлина.",
      bestTimeEn: "May – October for crisp mountain views and morning light.",
      bestSeasons: ["spring", "summer", "autumn"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.7161,
      lng: 25.3289,
      addressBg: "гр. Шипка, община Казанлък",
      addressEn: "Shipka town, Kazanlak Municipality",
      workingHoursBg: "Лято: 08:00 – 18:00 | Зима: 09:00 – 16:00",
      workingHoursEn: "Summer: 08:00 – 18:00 | Winter: 09:00 – 16:00",
      bookingNoteBg: "Вход свободен. Изисква се подходящо облекло за действащ храм.",
      bookingNoteEn: "Free admission. Modest attire required for an active church.",
      thumbUrl: "/photos/shipka-memorial-church-thumb.jpg",
      imageUrl: "/photos/shipka-memorial-church.jpg",
      fallbackImage: "/images/cover-monument.svg",
      stamp: { code: "KZ-CHURCH", secret: "sec-church-5", titleBg: "Златните куполи на Шипка", titleEn: "Golden Domes of Shipka", group: "nature", scanCount: 0 },
    },
    {
      id: "p6",
      slug: "shipka-freedom-monument",
      kind: "landmark",
      nameBg: "Национален парк-музей „Шипка“ (Паметник на свободата)",
      nameEn: "National Park-Museum Shipka (Freedom Monument)",
      shortDescBg: "Каменната кула на връх Св. Никола (1326 м) в Национален парк-музей „Шипка – Бузлуджа“ с 360-градусова гледка.",
      shortDescEn: "Historic 31.5m stone tower atop Mt. St. Nikola in National Park-Museum Shipka–Buzludzha overlooking the Rose Valley.",
      fullDescBg: "Издигнат през 1934 г. на мястото на Шипченската епопея, с музейна експозиция и панорамна площадка към Балкана и Розовата долина.",
      fullDescEn: "Inaugurated in 1934 at the site of the 1877 battles, offering museum exhibits and an open-air observation deck across the Balkan Mountains.",
      bestTimeBg: "Май – октомври (без зимни мъгли); 3 март за честванията.",
      bestTimeEn: "May – October for clear visibility; March 3 for commemorations.",
      bestSeasons: ["spring", "summer", "autumn"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.7486,
      lng: 25.3219,
      addressBg: "вр. Шипка в Стара планина, Национален парк-музей „Шипка – Бузлуджа“",
      addressEn: "Shipka Peak, Balkan Mountains (National Park-Museum Shipka–Buzludzha)",
      workingHoursBg: "09:00 – 17:30 (сезонно до 19:00)",
      workingHoursEn: "09:00 – 17:30 (summer until 19:00)",
      thumbUrl: "/photos/shipka-freedom-monument-thumb.jpg",
      imageUrl: "/photos/shipka-freedom-monument.jpg",
      fallbackImage: "/images/cover-monument.svg",
      stamp: { code: "KZ-PEAK", secret: "sec-peak-6", titleBg: "Върхът на свободата", titleEn: "Summit of Freedom", group: "nature", scanCount: 0 },
    },
    {
      id: "p7",
      slug: "ethnographic-complex-kulata",
      kind: "landmark",
      nameBg: "Етнографски комплекс „Кулата“",
      nameEn: "Ethnographic Complex Kulata",
      shortDescBg: "Възрожденски къщи от XVIII–XIX в. с розоварене и дегустация на сладко и ликьор от рози при заявка.",
      shortDescEn: "Restored 18th–19th century Revival houses showcasing rose distillation and rose jam & liqueur tastings on request.",
      fullDescBg: "Живописен квартал в стария Казанлък (част от обектите на ИМ „Искра“) с действащ гюлапан, розоварене през май–юни, занаятчийски дворове и дегустация на сладко и ликьор от рози при предварителна заявка.",
      fullDescEn: "Set in old Kazanlak (part of Iskra Museum), letting visitors explore Revival homes, rose distillation in May–June, and tastings of rose jam and rose liqueur upon prior request.",
      bestTimeBg: "Май – септември (розоварене през май–юни; целогодишно при заявка).",
      bestTimeEn: "May – September (rose distillation in May–June; year-round on request).",
      bestSeasons: ["spring", "summer", "autumn", "year_round"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.6238,
      lng: 25.3965,
      addressBg: "ул. „Никола Петков“ 18, кв. „Кулата“ (до парк „Тюлбето“), Казанлък",
      addressEn: "18 Nikola Petkov St, Kulata Quarter (near Tyulbeto Park), Kazanlak",
      workingHoursBg: "Вторник – Неделя: 09:00 – 17:30",
      workingHoursEn: "Tue – Sun: 09:00 – 17:30",
      phone: "0431 65733 / 0431 64247",
      email: "museum.iskra.kz@abv.bg",
      bookingNoteBg: "Потвърден чрез ИМ „Искра“. Дегустация на сладко и ликьор от рози при предварителна заявка.",
      bookingNoteEn: "Confirmed via Iskra Museum. Rose jam & liqueur tasting by prior request.",
      thumbUrl: "/photos/ethnographic-complex-kulata-thumb.jpg",
      imageUrl: "/photos/ethnographic-complex-kulata.jpg",
      fallbackImage: "/images/cover-roses.svg",
      stamp: { code: "KZ-KULATA", secret: "sec-kulata-7", titleBg: "Майсторски двор Кулата", titleEn: "Kulata Craft Courtyard", group: "culture", scanCount: 0 },
    },
    {
      id: "p8",
      slug: "chudomir-museum",
      kind: "landmark",
      nameBg: "Литературно-художествен музей „Чудомир“",
      nameEn: "Chudomir Literary & Art Museum",
      shortDescBg: "Къщата на обичания писател, хуморист и художник Димитър Чорбаджийски – Чудомир.",
      shortDescEn: "Historic home and gallery of beloved Bulgarian satirist and painter Chudomir.",
      fullDescBg: "Автентичната къща и залата пазят над 15 000 ръкописа, акварелни портрети и вещи на Чудомир.",
      fullDescEn: "Preserved Revival house and gallery holding 15,000 manuscripts, watercolor portraits, and personal belongings.",
      bestTimeBg: "Целогодишно; в края на март по време на Чудомировите празници.",
      bestTimeEn: "Year-round; late March during Chudomir Cultural Days.",
      bestSeasons: ["year_round", "spring"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.6201,
      lng: 25.3982,
      addressBg: "ул. „Трапезица“ 6, Казанлък",
      addressEn: "6 Trapezitsa St, Kazanlak",
      workingHoursBg: "09:00 – 17:30",
      workingHoursEn: "09:00 – 17:30",
      thumbUrl: "/photos/chudomir-museum-thumb.jpg",
      imageUrl: "/photos/chudomir-museum.jpg",
      fallbackImage: "/images/cover-museum.svg",
      stamp: { code: "KZ-CHUDO", secret: "sec-chudo-8", titleBg: "Усмивката на Чудомир", titleEn: "Chudomir's Sketchbook", group: "culture", scanCount: 0 },
    },
    {
      id: "p9",
      slug: "koprinka-dam",
      kind: "landmark",
      nameBg: "Язовир „Копринка“ (Древният Севтополис)",
      nameEn: "Koprinka Dam (Ancient Seuthopolis)",
      shortDescBg: "Спокойни водни брегове, под които лежи потопената тракийска столица Севтополис.",
      shortDescEn: "Scenic reservoir waters concealing the sunken Thracian capital of Seuthopolis.",
      fullDescBg: "На 7 км западно от Казанлък — място за разходки край водата, риболов и панорама към Стара планина.",
      fullDescEn: "Seven kilometers west of town, blending lakeside trails with the story of submerged Hellenistic Seuthopolis.",
      bestTimeBg: "Май – септември, особено по залез слънце.",
      bestTimeEn: "May – September, especially during golden hour and sunset.",
      bestSeasons: ["spring", "summer", "autumn"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.6105,
      lng: 25.312,
      addressBg: "с. Копринка, община Казанлък",
      addressEn: "Koprinka area, Kazanlak Municipality",
      workingHoursBg: "Свободен достъп 24/7",
      workingHoursEn: "Open access 24/7",
      thumbUrl: "/photos/koprinka-dam-thumb.jpg",
      imageUrl: "/photos/koprinka-dam.jpg",
      fallbackImage: "/images/cover-nature.svg",
      stamp: { code: "KZ-KOPRINKA", secret: "sec-koprinka-9", titleBg: "Потопеният Севтополис", titleEn: "Sunken Seuthopolis", group: "nature", scanCount: 0 },
    },
    {
      id: "p10",
      slug: "tyulbeto-park",
      kind: "landmark",
      nameBg: "Парк „Тюлбето“",
      nameEn: "Tyulbeto Park",
      shortDescBg: "Боров парк на хълма над Казанлък с алеи, панорама и Тракийската гробница.",
      shortDescEn: "Hillside pine park overlooking Kazanlak with scenic trails and the UNESCO tomb.",
      fullDescBg: "Прохладна борова гора и панорамни площадки, свързващи центъра с Тракийската гробница.",
      fullDescEn: "Shaded pine paths and quiet viewpoints connecting central Kazanlak to the UNESCO Thracian Tomb.",
      bestTimeBg: "Април – октомври за следобедни разходки; прохладно убежище през лятото.",
      bestTimeEn: "April – October for afternoon walks; cool pine shade in summer.",
      bestSeasons: ["spring", "summer", "autumn"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.6266,
      lng: 25.4008,
      addressBg: "ул. „Ген. Радецки“, северен Казанлък",
      addressEn: "Gen. Radetski St, North Kazanlak",
      workingHoursBg: "Свободен достъп 24/7",
      workingHoursEn: "Open access 24/7",
      thumbUrl: "/photos/tyulbeto-park-thumb.jpg",
      imageUrl: "/photos/tyulbeto-park.jpg",
      fallbackImage: "/images/cover-nature.svg",
      stamp: { code: "KZ-TYULBE", secret: "sec-tyulbe-10", titleBg: "Борова пътека Тюлбето", titleEn: "Tyulbeto Pine Trail", group: "nature", scanCount: 0 },
    },
    {
      id: "p11",
      slug: "buzovgrad-megalith",
      kind: "landmark",
      nameBg: "Мегалитът край Бузовград („Вратата на богинята“)",
      nameEn: "Buzovgrad Megalith (Gate of the Goddess)",
      shortDescBg: "Древно тракийско скално светилище от II хил. пр.н.е. с панорамна гледка към Розовата долина.",
      shortDescEn: "Ancient Thracian rock sanctuary from the 2nd millennium BC overlooking the Rose Valley.",
      fullDescBg: "Разположен високо в Средна гора над с. Бузовград, мегалитът е ориентиран към слънчевите изгреви и залези и предлага незабравима гледка към Долината на розите. До обекта се стига по маркирана екопътека (2.4 км в посока).",
      fullDescEn: "Set high in Sredna Gora above Buzovgrad village, this ancient rock portal aligns with solar solstices and commands sweeping views over the Rose Valley via a 2.4 km marked eco-trail each way.",
      bestTimeBg: "Април – октомври при сухо време и ясна видимост (особено по залез).",
      bestTimeEn: "April – October in dry weather and clear visibility (especially at sunset).",
      bestSeasons: ["spring", "summer", "autumn", "year_round"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.5704,
      lng: 25.3767,
      addressBg: "с. Бузовград, община Казанлък (2.4 км пешеходна екопътека от селото)",
      addressEn: "Buzovgrad village, Kazanlak Municipality (2.4 km eco-trail from village)",
      workingHoursBg: "Свободен достъп 24/7",
      workingHoursEn: "Open access 24/7",
      bookingNoteBg: "Пешеходен преход 2.4 км в посока (4.8 км общо, ~65 мин общо ходене). Препоръчват се удобни обувки.",
      bookingNoteEn: "2.4 km trail each way (4.8 km round trip, ~65 min total walk). Comfortable shoes advised.",
      thumbUrl: "/photos/buzovgrad-megalith-thumb.jpg",
      imageUrl: "/photos/buzovgrad-megalith.jpg",
      fallbackImage: "/images/cover-nature.svg",
      stamp: { code: "KZ-MEGALITH", secret: "sec-megalith-11", titleBg: "Вратата на богинята", titleEn: "Gate of the Goddess", group: "thracian", scanCount: 0 },
    },
    {
      id: "p12",
      slug: "kazanlak-art-gallery",
      kind: "landmark",
      nameBg: "Художествена галерия – Казанлък",
      nameEn: "Kazanlak Art Gallery",
      shortDescBg: "Най-старата извънстолична художествена галерия в България с богата сбирка от български майстори.",
      shortDescEn: "Bulgaria's oldest regional art gallery, housing masterpieces of classic Bulgarian painting.",
      fullDescBg: "Основана през 1901 г., Художествената галерия в Казанлък съхранява хиляди живописни, графични и скулптурни творби на Дечко Узунов, Ненко Балкански, Иван Милев, Чудомир и др.",
      fullDescEn: "Founded in 1901, the gallery preserves thousands of paintings, graphics, and sculptures by Dechko Uzunov, Nenko Balkanski, Ivan Milev, Chudomir, and other icons.",
      bestTimeBg: "Целогодишно; отлична културна спирка в центъра на Казанлък.",
      bestTimeEn: "Year-round; a calm indoor cultural stop in central Kazanlak.",
      bestSeasons: ["year_round", "winter", "autumn"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.6203,
      lng: 25.3947,
      addressBg: "ул. „Св. св. Кирил и Методий“ 9, Казанлък",
      addressEn: "9 St. St. Cyril and Methodius St, Kazanlak",
      workingHoursBg: "Всеки ден: 09:00 – 17:30",
      workingHoursEn: "Daily: 09:00 – 17:30",
      bookingNoteBg: "Най-старата извънстолична художествена галерия в България (основана 1901 г.). Билети на място.",
      bookingNoteEn: "Bulgaria's oldest regional art gallery (est. 1901). Tickets on site.",
      thumbUrl: "/photos/kazanlak-art-gallery-thumb.jpg",
      imageUrl: "/photos/kazanlak-art-gallery.jpg",
      fallbackImage: "/images/cover-museum.svg",
      stamp: { code: "KZ-GALLERY", secret: "sec-gallery-12", titleBg: "Палитра на Долината", titleEn: "Valley Palette", group: "culture", scanCount: 0 },
    },
    {
      id: "p13",
      slug: "valley-thracian-kings-complex",
      kind: "landmark",
      nameBg: "Археокомплекс „Долината на тракийските царе“",
      nameEn: "Valley of the Thracian Kings Archeocomplex",
      shortDescBg: "Модерен посетителски комплекс в гр. Шипка с восъчни фигури, тронната зала и макет на Севтополис.",
      shortDescEn: "Modern visitor complex in Shipka with wax figures, the throne hall of Seuthopolis, and an ancient city model.",
      fullDescBg: "Стопанисван от Община Казанлък, археокомплексът представя бита и архитектурата на одриските владетели чрез восъчни фигури, възстановка на тронната зала на Севтополис и макет на древния град в близост до тракийските гробници.",
      fullDescEn: "Managed by Kazanlak Municipality, the complex recreates Odrysian royal heritage through life-size wax figures, the throne hall of Seuthopolis, and a detailed scale model of the ancient city.",
      bestTimeBg: "Целогодишно; удобно се съчетава с гробница „Голяма Косматка“ и гр. Шипка.",
      bestTimeEn: "Year-round; easy to pair with Golyama Kosmatka Tomb and Shipka town.",
      bestSeasons: ["spring", "summer", "autumn", "year_round"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.7106,
      lng: 25.3328,
      addressBg: "гр. Шипка, ул. „Стефан Орешков“ 2Е, община Казанлък",
      addressEn: "2E Stefan Oreshkov St, Shipka, Kazanlak Municipality",
      workingHoursBg: "Според сезонния график на Община Казанлък",
      workingHoursEn: "Per Kazanlak Municipality seasonal schedule",
      contactUrl: "https://kazanlak.urboapp.com/",
      bookingNoteBg: "Стопанисван от Община Казанлък. Онлайн билети и график чрез официалната платформа URBO.",
      bookingNoteEn: "Managed by Kazanlak Municipality. Online tickets & schedule via official URBO platform.",
      thumbUrl: "/photos/valley-thracian-kings-complex-thumb.jpg",
      imageUrl: "/photos/valley-thracian-kings-complex.jpg",
      fallbackImage: "/images/cover-thracian.svg",
      stamp: { code: "KZ-COMPLEX", secret: "sec-complex-13", titleBg: "Царска долина", titleEn: "Royal Valley Complex", group: "thracian", scanCount: 0 },
    },
    {
      id: "p14",
      slug: "lvova-cheshma",
      kind: "landmark",
      nameBg: "Лъвова чешма",
      nameEn: "Lions' Fountain (Tsar's Fountain)",
      shortDescBg: "Емблематичната чешма в центъра на Казанлък, дело на флорентинския скулптор Арнолдо Дзоки (1903 г.).",
      shortDescEn: "Iconic 1903 fountain on Seuthopolis Square designed by Florentine sculptor Arnoldo Zocchi.",
      fullDescBg: "Построена през 1903 г. по проект на Арнолдо Дзоки, Лъвовата (Царска) чешма бележи довеждането на планинска вода от Бузлуджа в Казанлък и е символ на централния площад „Севтополис“.",
      fullDescEn: "Erected in 1903 after Arnoldo Zocchi's design to commemorate bringing mountain spring water from Buzludzha, it stands at the heart of Seuthopolis Square.",
      bestTimeBg: "Целогодишно; приятна вечерна разходка из пешеходния център.",
      bestTimeEn: "Year-round; pleasant stop during a walk along the pedestrian center.",
      bestSeasons: ["year_round", "spring", "summer", "autumn", "winter"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.6188,
      lng: 25.3927,
      addressBg: "пл. „Севтополис“, център, гр. Казанлък",
      addressEn: "Seuthopolis Square, Central Kazanlak",
      workingHoursBg: "00:00 – 24:00 (свободен достъп)",
      workingHoursEn: "Open 24/7 (public square access)",
      bookingNoteBg: "Открит паметник със свободен достъп на централния площад.",
      bookingNoteEn: "Open-access public monument on the central square.",
      thumbUrl: "/photos/lvova-cheshma-thumb.jpg",
      imageUrl: "/photos/lvova-cheshma.jpg",
      fallbackImage: "/images/cover-monument.svg",
      stamp: { code: "KZ-LION", secret: "sec-lion-18", titleBg: "Тримата лъвове", titleEn: "Lions' Fountain", group: "culture", scanCount: 0 },
    },
    {
      id: "p15",
      slug: "dechko-uzunov-house",
      kind: "landmark",
      nameBg: "Родна къща-експозиция „Акад. Дечко Узунов“",
      nameEn: "Acad. Dechko Uzunov House-Museum",
      shortDescBg: "Къща-музей в кв. „Кулата“, посветена на живота и акварелно-живописното творчество на акад. Дечко Узунов.",
      shortDescEn: "Restored house-museum in Kulata quarter showcasing paintings, watercolors, and belongings of Acad. Dechko Uzunov.",
      fullDescBg: "Филиал на Художествена галерия – Казанлък, разположен в тихите възрожденски улички на кв. „Кулата“. Съхранява ценни живописни платна, рисунки и личен архив на художника.",
      fullDescEn: "A branch of the Kazanlak Art Gallery tucked into the quiet Revival streets of Kulata, preserving works, sketches, and memorabilia of the celebrated painter.",
      bestTimeBg: "Петък – вторник; почивни дни сряда и четвъртък.",
      bestTimeEn: "Friday – Tuesday; closed on Wednesday and Thursday.",
      bestSeasons: ["year_round", "spring", "autumn", "winter"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.6233,
      lng: 25.3987,
      addressBg: "гр. Казанлък, кв. „Кулата“, ул. „Княз Мирски“ 24",
      addressEn: "24 Knyaz Mirski St, Kulata Quarter, Kazanlak",
      workingHoursBg: "Петък – Вторник: 10:00 – 12:30 и 13:00 – 18:00 (почивни: сряда и четвъртък)",
      workingHoursEn: "Fri – Tue: 10:00 – 12:30 & 13:00 – 18:00 (closed Wed & Thu)",
      phone: "0431 62080",
      bookingNoteBg: "Безплатен вход всеки последен петък от месеца (филиал на ХГ – Казанлък).",
      bookingNoteEn: "Free entry on the last Friday of each month (Kazanlak Art Gallery branch).",
      thumbUrl: "/photos/dechko-uzunov-house-thumb.jpg",
      imageUrl: "/photos/dechko-uzunov-house.jpg",
      fallbackImage: "/images/cover-museum.svg",
      stamp: { code: "KZ-UZUNOV", secret: "sec-uzunov-19", titleBg: "Четката на Дечко", titleEn: "Dechko Uzunov", group: "culture", scanCount: 0 },
    },
    {
      id: "p16",
      slug: "nenko-balkanski-house",
      kind: "landmark",
      nameBg: "Родна къща-експозиция „Проф. Ненко Балкански“",
      nameEn: "Prof. Nenko Balkanski House-Museum",
      shortDescBg: "Реставрираната родна къща на художника проф. Ненко Балкански с постоянна експозиция и зала за изложби.",
      shortDescEn: "Birthplace of painter Prof. Nenko Balkanski featuring permanent artworks and temporary exhibition halls.",
      fullDescBg: "Филиал на Художествена галерия – Казанлък на ул. „Генерал Радецки“ 17. Експозицията представя интимни портрети, пейзажи и документи на видния български живописец и педагог.",
      fullDescEn: "Branch of Kazanlak Art Gallery at 17 Gen. Radetski St, presenting portraits, landscapes, and archival materials celebrating one of Bulgaria's master 20th-century painters.",
      bestTimeBg: "Сряда – неделя (почивни дни: понеделник и вторник).",
      bestTimeEn: "Wednesday – Sunday (closed on Monday and Tuesday).",
      bestSeasons: ["year_round", "spring", "autumn", "winter"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.6239,
      lng: 25.4005,
      addressBg: "гр. Казанлък, кв. „Кулата“, ул. „Генерал Радецки“ 17",
      addressEn: "17 Gen. Radetski St, Kulata Quarter, Kazanlak",
      workingHoursBg: "Сряда – Неделя: 10:00 – 13:00 и 13:30 – 18:00 (почивни: понеделник и вторник)",
      workingHoursEn: "Wed – Sun: 10:00 – 13:00 & 13:30 – 18:00 (closed Mon & Tue)",
      phone: "0431 62080",
      bookingNoteBg: "Вход с билет на място; безплатен вход всеки последен петък от месеца.",
      bookingNoteEn: "On-site ticket; free entry on the last Friday of each month.",
      thumbUrl: "/photos/nenko-balkanski-house-thumb.jpg",
      imageUrl: "/photos/nenko-balkanski-house.jpg",
      fallbackImage: "/images/cover-museum.svg",
      stamp: { code: "KZ-BALKANSKI", secret: "sec-balkanski-20", titleBg: "Палитрата на Балкански", titleEn: "Nenko Balkanski", group: "culture", scanCount: 0 },
    },
    {
      id: "p17",
      slug: "petko-staynov-house",
      kind: "landmark",
      nameBg: "Дом „Петко Стайнов“",
      nameEn: "Petko Staynov House",
      shortDescBg: "Музей и музикален салон в родната къща на акад. Петко Стайнов – основоположник на българския симфонизъм.",
      shortDescEn: "Museum and chamber music salon in the childhood home of renowned Bulgarian composer Acad. Petko Staynov.",
      fullDescBg: "Паметник на културата от национално значение на ул. „Акад. Петко Стайнов“ 13. Съхранява оригинални партитури, лични вещи, роял и дигитален звуков архив на композитора.",
      fullDescEn: "A national cultural monument at 13 Acad. Petko Staynov St preserving original scores, personal items, a grand piano, and a digital archive of the composer's works.",
      bestTimeBg: "Вторник – събота (с предварителна заявка и извън редовните часове).",
      bestTimeEn: "Tuesday – Saturday (prior arrangements possible outside standard hours).",
      bestSeasons: ["year_round", "autumn", "winter", "spring"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.6174,
      lng: 25.3913,
      addressBg: "гр. Казанлък, ул. „Акад. Петко Стайнов“ 13",
      addressEn: "13 Acad. Petko Staynov St, Kazanlak",
      workingHoursBg: "Вт: 09:00–12:00 | Ср, Чт, Сб: 09:00–12:00 и 13:00–18:00 | Пт: 13:00–18:00 (почивни: нед., пон.)",
      workingHoursEn: "Tue: 09:00–12:00 | Wed, Thu, Sat: 09:00–12:00 & 13:00–18:00 | Fri: 13:00–18:00 (closed Sun, Mon)",
      phone: "0431 63762",
      bookingNoteBg: "Стопанисва се в сътрудничество с ИМ „Искра“. Препоръчително обаждане за групови посещения.",
      bookingNoteEn: "Operated with Iskra Historical Museum; prior call recommended for group visits.",
      thumbUrl: "/photos/petko-staynov-house-thumb.jpg",
      imageUrl: "/photos/petko-staynov-house.jpg",
      fallbackImage: "/images/cover-museum.svg",
      stamp: { code: "KZ-STAYNOV", secret: "sec-staynov-21", titleBg: "Звукът на Тракия", titleEn: "Thracian Symphony", group: "culture", scanCount: 0 },
    },
    {
      id: "p18",
      slug: "shushmanets-tomb",
      kind: "landmark",
      nameBg: "Храм в могила „Шушманец“",
      nameEn: "Shushmanets Thracian Temple-Tomb",
      shortDescBg: "Монументален тракийски храм от IV в. пр.н.е. с йонийска и дорийска колона и слънчев свод край гр. Шипка.",
      shortDescEn: "Monumental 4th-century BC Thracian temple near Shipka with Doric & Ionic columns and sunburst dome.",
      fullDescBg: "Разположен на 1 км южно от гр. Шипка, храмът впечатлява със своето преддверие с йонийска колона, масивна дорийска колона в кръглата камера и радиални пиластри, символизиращи слънчевия диск.",
      fullDescEn: "Set 1 km south of Shipka town, the sanctuary features an Ionic column in the antechamber and a monumental central Doric column beneath a ribbed solar dome.",
      bestTimeBg: "Целогодишно; лесен автомобилен достъп по маршрута през некропола край Шипка.",
      bestTimeEn: "Year-round; easy car access along the Shipka necropolis road.",
      bestSeasons: ["year_round", "spring", "summer", "autumn"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.7069,
      lng: 25.3487,
      addressBg: "На 1 км южно от гр. Шипка, Долина на тракийските царе",
      addressEn: "1 km south of Shipka town, Valley of the Thracian Kings",
      workingHoursBg: "Всеки ден: 09:00 – 17:00",
      workingHoursEn: "Daily: 09:00 – 17:00",
      phone: "0431 63762 / 0431 62755",
      email: "museum.iskra.kz@abv.bg",
      bookingNoteBg: "Комбиниран или единичен билет на касата на обекта / ИМ „Искра“.",
      bookingNoteEn: "Single or combined Valley ticket available on site via Iskra Museum.",
      thumbUrl: "/photos/shushmanets-tomb-thumb.jpg",
      imageUrl: "/photos/shushmanets-tomb.jpg",
      fallbackImage: "/images/cover-thracian.svg",
      stamp: { code: "KZ-SHUSHMANETS", secret: "sec-shushmanets-22", titleBg: "Храмът на слънцето", titleEn: "Sun Temple", group: "thracian", scanCount: 0 },
    },
    {
      id: "p19",
      slug: "ostrusha-complex",
      kind: "landmark",
      nameBg: "Гробнично-култов комплекс „Оструша“",
      nameEn: "Ostrusha Burial & Cult Complex",
      shortDescBg: "Уникален саркофагообразен гранитен монолит с богато изписан касетиран таван и сцени от IV в. пр.н.е.",
      shortDescEn: "Unique monolithic granite burial chamber celebrated for its exquisitely painted coffered ceiling.",
      fullDescBg: "Разположен на 2 км южно от гр. Шипка, комплексът „Оструша“ включва шесткамерно светилище и 60-тонна централна камера с релефни кесони и фрески на божества и воини.",
      fullDescEn: "Located 2 km south of Shipka, Ostrusha features a six-chamber complex anchored by a 60-ton monolithic sanctuary with ornate coffered murals.",
      bestTimeBg: "Целогодишно; удобно се комбинира с „Голяма Косматка“ и комплекса край Шипка.",
      bestTimeEn: "Year-round; easily paired with Golyama Kosmatka and nearby tombs.",
      bestSeasons: ["year_round", "spring", "summer", "autumn"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.6898,
      lng: 25.3510,
      addressBg: "На 2 км южно от гр. Шипка (по пътя за яз. Копринка)",
      addressEn: "2 km south of Shipka (along the Shipka–Kazanlak road)",
      workingHoursBg: "Всеки ден: 09:00 – 17:00",
      workingHoursEn: "Daily: 09:00 – 17:00",
      phone: "0431 99050 / 0431 63741",
      email: "museum.iskra.kz@abv.bg",
      bookingNoteBg: "Посещение с билет на място или общ пакет за могилите на ИМ „Искра“.",
      bookingNoteEn: "Entry with on-site ticket or Iskra Museum Valley pass.",
      thumbUrl: "/photos/ostrusha-complex-thumb.jpg",
      imageUrl: "/photos/ostrusha-complex.jpg",
      fallbackImage: "/images/cover-thracian.svg",
      stamp: { code: "KZ-OSTRUSHA", secret: "sec-ostrusha-23", titleBg: "Златният таван", titleEn: "Ostrusha Murals", group: "thracian", scanCount: 0 },
    },
    {
      id: "p20",
      slug: "museum-of-photography",
      kind: "landmark",
      nameBg: "Музей на фотографията и съвременните визуални изкуства",
      nameEn: "Museum of Photography & Contemporary Visual Arts",
      shortDescBg: "Единственият специализиран музей на фотографията в България с ретро камери, архиви и съвременни изложби.",
      shortDescEn: "Bulgaria's only dedicated museum of photography housing vintage cameras, historical prints, and visual art shows.",
      fullDescBg: "Открит през 2015 г. в Казанлък, музеят представя ценни фотоапарати от края на XIX и XX век, стъклени плаки, творби на български майстори и целогодишна галерия за съвременно визуално изкуство.",
      fullDescEn: "Opened in 2015 in central Kazanlak, the museum showcases vintage 19th–20th century cameras, archival glass negatives, and rotating contemporary visual art exhibitions.",
      bestTimeBg: "Понеделник – събота (неделя е почивен ден).",
      bestTimeEn: "Monday – Saturday (closed on Sundays).",
      bestSeasons: ["year_round", "spring", "summer", "autumn", "winter"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.6214,
      lng: 25.3949,
      addressBg: "кв. „Казанлъшка роза“, ул. „Чудомир“, 6100 Казанлък",
      addressEn: "Chudomir St (Kazanlashka Roza Quarter), 6100 Kazanlak",
      workingHoursBg: "Пон – Съб: 09:00 – 18:00 (май–септ.) | 09:00 – 17:30 (окт.–апр.)",
      workingHoursEn: "Mon – Sat: 09:00 – 18:00 (May–Sep) | 09:00 – 17:30 (Oct–Apr)",
      phone: "0431 54062 / 0888 935560",
      email: "info@museumofphotography.eu",
      bookingNoteBg: "Начална точка на Маршрут 2 „Музеи, изкуство и Шипка“. Самостоятелен вход до комплекса на ул. „Чудомир“.",
      bookingNoteEn: "Starting stop of Route 2 'Museums, Art & Shipka'. Dedicated entrance off Chudomir St.",
      thumbUrl: "/photos/museum-of-photography-thumb.jpg",
      imageUrl: "/photos/museum-of-photography.jpg",
      fallbackImage: "/images/cover-museum.svg",
      stamp: { code: "KZ-PHOTO", secret: "sec-photo-24", titleBg: "Обектив Казанлък", titleEn: "Kazanlak Lens", group: "culture", scanCount: 0 },
    },
    {
      id: "p21",
      slug: "helvetia-tomb",
      kind: "landmark",
      nameBg: "Гробница в могила „Хелвеция“",
      nameEn: "Helvetia Thracian Tomb",
      shortDescBg: "Тракийска гробница-хероон от IV в. пр.н.е. с фино измазана камера, имитираща мраморен квадров градеж.",
      shortDescEn: "4th-century BC Thracian heroon tomb famed for its polished plaster walls mimicking ashlar stonework.",
      fullDescBg: "Разположена на 2 км източно от гр. Шипка в общия некропол край „Шушманец“ и „Грифони“. Отличава се с дълъг дромос, двукрили каменни врати и фини черни-бели фризове.",
      fullDescEn: "Located 2 km east of Shipka in the same necropolis as Shushmanets and Griffins, notable for its long corridor, stone doors, and fine geometric plasterwork.",
      bestTimeBg: "Целогодишно; удобно се посещава заедно със съседните могили „Шушманец“ и „Грифони“.",
      bestTimeEn: "Year-round; ideal to combine with neighboring Shushmanets and Griffins tombs.",
      bestSeasons: ["year_round", "spring", "summer", "autumn"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.7056,
      lng: 25.3464,
      addressBg: "На 2 км източно от гр. Шипка, община Казанлък",
      addressEn: "2 km east of Shipka town, Kazanlak Municipality",
      workingHoursBg: "Всеки ден: 09:00 – 17:00",
      workingHoursEn: "Daily: 09:00 – 17:00",
      phone: "0431 63762 / 0431 62755",
      email: "museum.iskra.kz@abv.bg",
      bookingNoteBg: "Комбиниран достъп с „Шушманец“ и „Грифони“ (обект на ИМ „Искра“).",
      bookingNoteEn: "Combined access available with Shushmanets and Griffins (Iskra Museum).",
      thumbUrl: "/photos/helvetia-tomb-thumb.jpg",
      imageUrl: "/photos/helvetia-tomb.jpg",
      fallbackImage: "/images/cover-thracian.svg",
      stamp: { code: "KZ-HELVETIA", secret: "sec-helvetia-25", titleBg: "Хероон Хелвеция", titleEn: "Helvetia Heroon", group: "thracian", scanCount: 0 },
    },
    {
      id: "p22",
      slug: "griffins-tomb",
      kind: "landmark",
      nameBg: "Гробница в могила „Грифони“",
      nameEn: "Griffins Thracian Tomb",
      shortDescBg: "Куполна гробница с релефни глави на грифони над входа и автентично погребално ложе край гр. Шипка.",
      shortDescEn: "Domed Thracian tomb named after the carved griffin heads above its entrance pediment.",
      fullDescBg: "Разположена между гр. Шипка и с. Шейново в непосредствена близост до „Хелвеция“ и „Шушманец“. Представлява впечатляваща кръгла куполна камера от дялан гранит и мраморен вход.",
      fullDescEn: "Located between Shipka and Sheynovo right beside Helvetia and Shushmanets, preserving a finely fitted granite beehive dome and carved ceremonial bed.",
      bestTimeBg: "Целогодишно; паркинг и пътека непосредствено до „Хелвеция“.",
      bestTimeEn: "Year-round; shares parking and footpath access with Helvetia Tomb.",
      bestSeasons: ["year_round", "spring", "summer", "autumn"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.7053,
      lng: 25.3446,
      addressBg: "Между гр. Шипка и с. Шейново, община Казанлък",
      addressEn: "Between Shipka and Sheynovo, Kazanlak Municipality",
      workingHoursBg: "Всеки ден: 09:00 – 17:00",
      workingHoursEn: "Daily: 09:00 – 17:00",
      phone: "0431 63762 / 0431 62755",
      email: "museum.iskra.kz@abv.bg",
      bookingNoteBg: "Комбиниран или единичен билет на място (обект на ИМ „Искра“).",
      bookingNoteEn: "Single or combined Valley ticket available on site (Iskra Museum).",
      thumbUrl: "/photos/griffins-tomb-thumb.jpg",
      imageUrl: "/photos/griffins-tomb.jpg",
      fallbackImage: "/images/cover-thracian.svg",
      stamp: { code: "KZ-GRIFFINS", secret: "sec-griffins-26", titleBg: "Пазител на грифоните", titleEn: "Griffins Tomb", group: "thracian", scanCount: 0 },
    },
    {
      id: "e1",
      slug: "rose-festival-kazanlak",
      kind: "event",
      nameBg: "Празник на розата – Казанлък",
      nameEn: "Kazanlak Rose Festival",
      shortDescBg: "Най-емблематичният празник на региона с ритуали по розобер, дефиле и Царица Роза.",
      shortDescEn: "Flagship festival featuring rose-picking rituals, grand parade, and Queen Rose.",
      fullDescBg: "Отбелязван от 1903 г., празникът превръща Казанлък и розовите градини в сцена на фолклор, уханни базари и дефилета.",
      fullDescEn: "Celebrated since 1903, filling Kazanlak's streets and nearby rose fields with morning harvest rituals and artisan markets.",
      bestTimeBg: "Последната седмица на май и първия уикенд на юни (розобер от 07:30).",
      bestTimeEn: "Late May – first weekend of June (morning rose-picking around 07:30).",
      bestSeasons: ["spring", "summer"],
      eventDateRangeBg: "Края на май – началото на юни",
      eventDateRangeEn: "Late May – Early June",
      roseFieldRules: true,
      bookingNoteBg: "Билетите за общинските ритуали по розобер се обявяват от Община Казанлък.",
      bookingNoteEn: "Tickets for municipal rose-picking rituals are announced via Kazanlak Municipality.",
      lat: 42.6194,
      lng: 25.393,
      addressBg: "Площад „Севтополис“ и розовите масиви",
      addressEn: "Seuthopolis Square & rose fields",
      workingHoursBg: "Празнична уикенд програма",
      workingHoursEn: "Full weekend program",
      thumbUrl: "/photos/rose-festival-kazanlak-thumb.jpg",
      imageUrl: "/photos/rose-festival-kazanlak.jpg",
      fallbackImage: "/images/cover-event.svg",
      stamp: { code: "KZ-FEST-ROSE", secret: "sec-frose-11", titleBg: "Царица Роза", titleEn: "Queen of Roses", group: "events", scanCount: 0 },
    },
    {
      id: "e2",
      slug: "thracian-kings-festival",
      kind: "event",
      nameBg: "Празници в Долината на тракийските царе",
      nameEn: "Valley of the Thracian Kings Festival",
      shortDescBg: "Къснолятна програма с концерти на открито, исторически възстановки и изложби.",
      shortDescEn: "Late-summer festival uniting open-air concerts, Thracian reenactments, and art.",
      fullDescBg: "Ежегодният фестивал отдава почит на тракийското наследство със спектакли край язовир „Копринка“ и музейни вечери.",
      fullDescEn: "Honors Kazanlak's royal Thracian heritage with open-air performances near Koprinka Dam and museum showcases.",
      bestTimeBg: "Края на август – началото на септември (вечерни сцени след 19:00).",
      bestTimeEn: "Late August – early September (evening open-air shows after 19:00).",
      bestSeasons: ["summer", "autumn"],
      eventDateRangeBg: "Края на август – началото на септември",
      eventDateRangeEn: "Late August – Early September",
      lat: 42.6186,
      lng: 25.3905,
      addressBg: "Площад „Севтополис“ и Парк „Тюлбето“",
      addressEn: "Seuthopolis Square & Tyulbeto Park",
      workingHoursBg: "Вечерни събития по програма",
      workingHoursEn: "Scheduled evening events",
      thumbUrl: "/photos/thracian-kings-festival-thumb.jpg",
      imageUrl: "/photos/thracian-kings-festival.jpg",
      fallbackImage: "/images/cover-event.svg",
      stamp: { code: "KZ-FEST-THRACE", secret: "sec-fthrace-12", titleBg: "Наследник на царете", titleEn: "Heir of the Kings", group: "events", scanCount: 0 },
    },
    {
      id: "e3",
      slug: "chudomir-days",
      kind: "event",
      nameBg: "Чудомирови празници",
      nameEn: "Chudomir Cultural Days",
      shortDescBg: "Национален фестивал на хумора, сатирата, театъра и изобразителното изкуство.",
      shortDescEn: "Annual spring festival of humor, satire, theater, and visual arts in Kazanlak.",
      fullDescBg: "Провеждани всяка пролет от 25 март до 1 април с театрални постановки, карикатури и литературни награди.",
      fullDescEn: "Held every spring from March 25 to April 1 with stage comedies, cartoon exhibitions, and literary awards.",
      bestTimeBg: "25 март – 1 април (пролетното откриване на културния сезон).",
      bestTimeEn: "March 25 – April 1 (spring cultural opening week).",
      bestSeasons: ["spring"],
      eventDateRangeBg: "25 март – 1 април",
      eventDateRangeEn: "March 25 – April 1",
      lat: 42.6208,
      lng: 25.3945,
      addressBg: "Музей „Чудомир“ и ДК „Арсенал“",
      addressEn: "Chudomir Museum & Arsenal Culture House",
      workingHoursBg: "Дневна и вечерна програма",
      workingHoursEn: "Day & evening program",
      thumbUrl: "/photos/chudomir-days-thumb.jpg",
      imageUrl: "/photos/chudomir-days.jpg",
      fallbackImage: "/images/cover-event.svg",
      stamp: { code: "KZ-FEST-CHUDO", secret: "sec-fchudo-13", titleBg: "Майстор на смеха", titleEn: "Master of Wit", group: "events", scanCount: 0 },
    },
    {
      id: "pr1",
      slug: "rose-distillery-lema",
      kind: "producer",
      nameBg: "Розоварна „Лема“",
      nameEn: "Lema Rose Distillery",
      shortDescBg: "Целогодишна розоварна в Казанлък с ~1 ха розови насаждения, модерна дестилерия, 100-годишен меден казан и магазин.",
      shortDescEn: "Year-round Kazanlak distillery featuring ~1 ha rose fields, modern equipment, a 100-year-old copper still, and shop.",
      fullDescBg: "Разположена на Южния околовръстен път в Казанлък, Розоварна „Лема“ посреща посетители целогодишно. Предлага разходка край собствените розови насаждения (~1 хектар), съпоставка между съвременна дестилация и 100-годишен меден казан, образователна схема за розовото масло и магазин за продукти.",
      fullDescEn: "Located on Kazanlak's South Ring Road, Lema Distillery welcomes guests year-round with walks by its ~1 ha rose fields, a contrast of modern distillation and a 100-year-old copper still, colorful process infographics, and an on-site boutique.",
      bestTimeBg: "Май – юни за активна дестилация; целогодишно 08:00 – 18:00 за обиколки и магазин.",
      bestTimeEn: "May – June for active distillation; open year-round 08:00 – 18:00 for tours and shop.",
      bestSeasons: ["year_round", "spring", "summer", "autumn", "winter"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      demoPhoto: true,
      roseFieldRules: true,
      lat: 42.6058,
      lng: 25.3945,
      addressBg: "Южен околовръстен път, Казанлък",
      addressEn: "South Ring Road, Kazanlak",
      workingHoursBg: "Целогодишно: 08:00 – 18:00",
      workingHoursEn: "Year-round: 08:00 – 18:00",
      phone: "0898 627140 / 0431 99160",
      email: "info@lemabg.com",
      bookingNoteBg: "Досегашният вход е ~5 € (цената за следващия сезон подлежи на уточнение). Включва беседа и цветна схема на процеса; препоръчителна предварителна заявка за групи.",
      bookingNoteEn: "Entry so far has been ~5 EUR (next season price TBD). Includes guided explanation and process chart; prior inquiry advised for groups.",
      thumbUrl: "/photos/rose-distillery-lema-thumb.jpg",
      imageUrl: "/photos/rose-distillery-lema.jpg",
      fallbackImage: "/images/cover-producer.svg",
      stamp: { code: "KZ-LEMA", secret: "sec-lema-14", titleBg: "Медният казан на Лема", titleEn: "Lema Copper Still", group: "producers", scanCount: 0 },
    },
    {
      id: "pr2",
      slug: "chitalishte-ovoshtnik",
      kind: "producer",
      nameBg: "НЧ „Просвета-1908“ – с. Овощник",
      nameEn: "Prosveta-1908 Community Center – Ovoshtnik",
      shortDescBg: "Автентичен ритуал по розобер в Овощник с кошници, венци от рози, гюлапана, баници, хоро и двуезичен превод (BG/EN).",
      shortDescEn: "Authentic Ovoshtnik rose-picking ritual with baskets, rose garlands, rose-water still, banitsa, horo dance, and EN translation.",
      fullDescBg: "Народно читалище „Просвета-1908“ организира традиционен майско-юнски розобер с кошници, конкурс за „най-работна мома“, плетене на гердани от рози, варене на розова вода в гюлапана, домашни баници и българско хоро, с осигурен превод на български и английски език. Празникът на селото е на 15 август.",
      fullDescEn: "Prosveta-1908 hosts traditional May–June rose picking with wicker baskets, 'most diligent maiden' contest, rose garland weaving, traditional rose-water distillation, homemade banitsa, and horo dancing with BG/EN translation. Village holiday: August 15.",
      bestTimeBg: "Май – юни (ритуален розобер) и 15 август (празник на селото); с предварителна заявка.",
      bestTimeEn: "May – June (ritual rose harvest) and August 15 (village festival); by prior request.",
      bestSeasons: ["spring", "summer"],
      eventDateRangeBg: "Май – юни | 15 август",
      eventDateRangeEn: "May – June | August 15",
      demoPhoto: true,
      roseFieldRules: true,
      lat: 42.5924,
      lng: 25.4426,
      addressBg: "с. Овощник, община Казанлък",
      addressEn: "Ovoshtnik village, Kazanlak Municipality",
      workingHoursBg: "Розобер: май – юни | Празник на селото: 15 август | По заявка",
      workingHoursEn: "Rose harvest: May – June | Village holiday: Aug 15 | By request",
      phone: "0884 543039",
      email: "chitalishteprosvetaovoshtnik@abv.bg",
      bookingNoteBg: "Билетите за организирания общински розобер се издават чрез Община Казанлък. Изпратете заявка или се обадете на читалището за график.",
      bookingNoteEn: "Tickets for the municipal rose-picking event are issued via Kazanlak Municipality. Send an inquiry or call the chitalishte for dates.",
      thumbUrl: "/photos/chitalishte-ovoshtnik-thumb.jpg",
      imageUrl: "/photos/chitalishte-ovoshtnik.jpg",
      fallbackImage: "/images/cover-producer.svg",
      stamp: { code: "KZ-OVOSHTNIK", secret: "sec-ovoshtnik-15", titleBg: "Розобер в Овощник", titleEn: "Ovoshtnik Rose Harvest", group: "producers", scanCount: 0 },
    },
    {
      id: "pr3",
      slug: "chitalishte-kanchevo",
      kind: "producer",
      nameBg: "НЧ „Хаджи Димитър-1927“ – с. Кънчево",
      nameEn: "Hadzhi Dimitar-1927 Community Center – Kanchevo",
      shortDescBg: "Ритуали по розобер („царица Кънчево“), питка с шарена сол, сладко и ликьор от рози + зимна декемврийска програма.",
      shortDescEn: "Rose-picking rituals ('Queen Kanchevo'), warm bread & salt, rose jam/liqueur tastings, plus a Dec 5–12 cultural week.",
      fullDescBg: "С домакин Иванка Димитрова читалището в с. Кънчево посреща гости с питка и шарена сол, майско-юнски розобер с награждаване за „най-пъргава розоберачка“ и „царица Кънчево“, сладко и ликьор от рози, варене на розова вода и хоро. Извън сезона предлага богата декемврийска програма (5–12 декември) и празник на селото на 12 декември.",
      fullDescEn: "Guided by Ivanka Dimitrova, Kanchevo welcomes guests with traditional bread and salt, May–June rose picking ('most agile picker' & 'Queen Kanchevo'), rose jam and liqueur tastings, rose-water distillation, and horo dancing, plus a week-long December program (Dec 5–12).",
      bestTimeBg: "Май – юни (розобер) и 5 – 12 декември (празнична зимна седмица).",
      bestTimeEn: "May – June (rose harvest) and December 5 – 12 (festive winter cultural week).",
      bestSeasons: ["spring", "summer", "winter", "year_round"],
      eventDateRangeBg: "Май – юни | 5 – 12 декември",
      eventDateRangeEn: "May – June | Dec 5 – 12",
      demoPhoto: true,
      roseFieldRules: true,
      lat: 42.5644,
      lng: 25.4482,
      addressBg: "с. Кънчево, община Казанлък",
      addressEn: "Kanchevo village, Kazanlak Municipality",
      workingHoursBg: "Розобер: май – юни | Зимна програма: 5 – 12 декември | По заявка",
      workingHoursEn: "Rose harvest: May – June | Winter program: Dec 5 – 12 | By request",
      phone: "0884 543043",
      email: "sdr_jeni_kan4evo@abv.bg",
      bookingNoteBg: "Входът и записването за ритуалите са директно към НЧ „Хаджи Димитър-1927“ (контакт: Иванка Димитрова).",
      bookingNoteEn: "Admission and bookings are handled directly by the chitalishte (contact: Ivanka Dimitrova).",
      thumbUrl: "/photos/chitalishte-kanchevo-thumb.jpg",
      imageUrl: "/photos/chitalishte-kanchevo.jpg",
      fallbackImage: "/images/cover-producer.svg",
      stamp: { code: "KZ-KANCHEVO", secret: "sec-kanchevo-16", titleBg: "Традиции от Кънчево", titleEn: "Kanchevo Traditions", group: "producers", scanCount: 0 },
    },
    {
      id: "pr4",
      slug: "chitalishte-shipka",
      kind: "producer",
      nameBg: "НЧ „Светлина-1861“ и Етнографски музей „Чирпанлиева къща“ – гр. Шипка",
      nameEn: "Svetlina-1861 & Chirpanlieva House Museum – Shipka",
      shortDescBg: "Активен културен център и автентична възрожденска къща-музей в сърцето на град Шипка.",
      shortDescEn: "Active cultural center and authentic Bulgarian Revival ethnographic house-museum in Shipka town.",
      fullDescBg: "Препоръчана алтернатива за град Шипка — НЧ „Светлина-1861“ стопанисва Етнографски музей „Чирпанлиева къща“ и посреща туристи целогодишно с възрожденски експозиции, местни занаяти и културни инициативи.",
      fullDescEn: "Recommended local partner in Shipka town — Svetlina-1861 curates the Chirpanlieva House Ethnographic Museum and welcomes visitors year-round with Revival heritage displays and local craft initiatives.",
      bestTimeBg: "Целогодишно; през зимата с предварително обаждане по телефон.",
      bestTimeEn: "Year-round; in winter please call ahead before visiting.",
      bestSeasons: ["year_round", "spring", "summer", "autumn", "winter"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      demoPhoto: true,
      lat: 42.7117,
      lng: 25.3316,
      addressBg: "ул. „Боян Чомаков“ 4, гр. Шипка, община Казанлък",
      addressEn: "4 Boyan Chomakov St, Shipka, Kazanlak Municipality",
      workingHoursBg: "Целогодишно (през зимата с предварително обаждане)",
      workingHoursEn: "Year-round (in winter by prior phone call)",
      phone: "0884 543040 / 0897 208038",
      email: "svetlina1861@abv.bg",
      bookingNoteBg: "Целогодишен достъп; през зимните месеци е необходимо предварително обаждане по телефон.",
      bookingNoteEn: "Open year-round; during winter months please call ahead.",
      thumbUrl: "/photos/chitalishte-shipka-thumb.jpg",
      imageUrl: "/photos/chitalishte-shipka.jpg",
      fallbackImage: "/images/cover-producer.svg",
      stamp: { code: "KZ-SHIPKA-CH", secret: "sec-shipkach-17", titleBg: "Чирпанлиева къща – Шипка", titleEn: "Chirpanlieva House Shipka", group: "producers", scanCount: 0 },
    },
    {
      id: "p30",
      slug: "ahinora-museum",
      kind: "landmark",
      nameBg: "Музей „Ахинора“ – Казанлък",
      nameEn: "Ahinora Museum – Kazanlak",
      shortDescBg: "Първият в света музей, посветен на една-единствена картина — емблематичната творба „Ахинора“ (1925 г.) от Иван Милев.",
      shortDescEn: "The world's first museum dedicated to a single painting — Ivan Milev's iconic 1925 Art Nouveau masterpiece Ahinora.",
      fullDescBg: "Филиал на Художествена галерия – Казанлък, разположен на пл. „Киацо“ (ул. „Отец Паисий Хилендарски“ 2). Представя шедьовъра „Ахинора“ (1925 г.) на Иван Милев в специално създадена музейна среда. Вход свободен всеки последен петък от месеца.",
      fullDescEn: "Branch of Kazanlak Art Gallery at Kiatso Square (2 Otets Paisiy Hilendarski St.). Presents Ivan Milev's 1925 masterpiece Ahinora in a curated gallery atmosphere. Free admission every last Friday of the month.",
      bestTimeBg: "Четвъртък – понеделник (вторник и сряда са почивни дни); свободен вход всеки последен петък от месеца.",
      bestTimeEn: "Thursday – Monday (closed Tue & Wed); free entry every last Friday of the month.",
      bestSeasons: ["year_round", "spring", "summer", "autumn", "winter"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      lat: 42.6196,
      lng: 25.3961,
      addressBg: "пл. „Киацо“, ул. „Отец Паисий Хилендарски“ 2, 6100 Казанлък",
      addressEn: "Kiatso Sq., 2 Otets Paisiy Hilendarski St., 6100 Kazanlak",
      workingHoursBg: "Четвъртък – Понеделник: 10:00 – 12:30 и 13:00 – 18:00 (почивни: вторник и сряда)",
      workingHoursEn: "Thu – Mon: 10:00 – 12:30 & 13:00 – 18:00 (closed Tue & Wed)",
      phone: "+359 885 420 664 / +359 884 100 875",
      contactUrl: "https://kazanlak.urboapp.com/",
      bookingNoteBg: "Филиал на Художествена галерия – Казанлък. Билети на място или онлайн през URBO.",
      bookingNoteEn: "Branch of Kazanlak Art Gallery. Tickets on site or online via URBO.",
      thumbUrl: "/photos/ahinora-museum-thumb.jpg",
      imageUrl: "/photos/ahinora-museum.jpg",
      fallbackImage: "/images/cover-museum.svg",
      badgeUrl: "/badges/ahinora-museum.png",
      stamp: { code: "KZ-AHINORA", secret: "sec-ahinora-2026", titleBg: "Музей „Ахинора“", titleEn: "Ahinora Museum", group: "culture", scanCount: 0 },
    },
    {
      id: "e4",
      slug: "christmas-blessing-bazaar",
      kind: "event",
      nameBg: "„Коледен благослов“ и базар „С ухание и вкус на Коледа“",
      nameEn: "Christmas Blessing & Scent and Taste of Christmas Bazaar",
      shortDescBg: "Традиционно коледарско надиграване и празничен кулинарен базар на читалищата на Бъдни вечер в центъра на Казанлък.",
      shortDescEn: "Traditional koledari folk dance gathering and festive community culinary bazaar on Christmas Eve in central Kazanlak.",
      fullDescBg: "Организирано от Община Казанлък на 24 декември на пл. „Севтополис“. „Коледен благослов“ събира стотици коледари и танцьори с автентични наричания за здраве, а базарът „С ухание и вкус на Коледа“ представя домашни традиционни гозби от читалищата в общината.",
      fullDescEn: "Organized by Kazanlak Municipality every December 24 at Sevtopolis Square. Combines traditional koledari carolers and dancers with regional community center homemade Christmas specialties.",
      bestTimeBg: "24 декември (Бъдни вечер) на площад „Севтополис“.",
      bestTimeEn: "December 24 (Christmas Eve) at Sevtopolis Square.",
      bestSeasons: ["winter"],
      eventDateRangeBg: "24 декември (Бъдни вечер)",
      eventDateRangeEn: "December 24 (Christmas Eve)",
      demoPhoto: true,
      lat: 42.6191,
      lng: 25.3924,
      addressBg: "Площад „Севтополис“, гр. Казанлък",
      addressEn: "Sevtopolis Square, Kazanlak",
      workingHoursBg: "24 декември — празнична програма и кулинарен базар",
      workingHoursEn: "Dec 24 — festive program & culinary bazaar",
      bookingNoteBg: "Свободен достъп на открито в централната пешеходна зона (пл. „Севтополис“).",
      bookingNoteEn: "Free open-air public holiday event at Sevtopolis Square.",
      thumbUrl: "/photos/christmas-blessing-bazaar-thumb.jpg",
      imageUrl: "/photos/christmas-blessing-bazaar.jpg",
      fallbackImage: "/images/cover-event.svg",
      badgeUrl: "/badges/christmas-blessing-bazaar.png",
      stamp: { code: "KZ-XMAS", secret: "sec-xmas-2026", titleBg: "Коледен благослов", titleEn: "Christmas Blessing", group: "events", scanCount: 0 },
    },
    {
      id: "e5",
      slug: "kazanlak-photographers-salon-9",
      kind: "event",
      nameBg: "Девети салон на казанлъшките фотографи",
      nameEn: "9th Salon of Kazanlak Photographers",
      shortDescBg: "Ежегодна декемврийска изложба и фотографски конкурс с творби на любители и професионални фотографи от Казанлък.",
      shortDescEn: "Annual December exhibition and photography contest showcasing works by amateur and professional Kazanlak photographers.",
      fullDescBg: "Организиран от Музея на фотографията и съвременните визуални изкуства с подкрепата на Община Казанлък. Представя актуални фотографски постижения на автори, свързани с Казанлък и Долината на розите.",
      fullDescEn: "Hosted at the Museum of Photography & Contemporary Visual Arts with Kazanlak Municipality support, highlighting contemporary artistic and documentary photography from the Rose Valley.",
      bestTimeBg: "Декември (понеделник – събота по време на зимната изложба).",
      bestTimeEn: "December (Monday – Saturday during the winter exhibition).",
      bestSeasons: ["winter"],
      eventDateRangeBg: "Декември",
      eventDateRangeEn: "December",
      demoPhoto: true,
      lat: 42.6216,
      lng: 25.3951,
      addressBg: "Музей на фотографията, кв. „Казанлъшка роза“, ул. „Чудомир“, Казанлък",
      addressEn: "Museum of Photography, Chudomir St., Kazanlak",
      workingHoursBg: "Пон – Съб: 09:00 – 17:30 (декемврийска експозиция)",
      workingHoursEn: "Mon – Sat: 09:00 – 17:30 (December exhibition)",
      phone: "0431 54062 / 0888 935560",
      email: "info@museumofphotography.eu",
      bookingNoteBg: "Ежегодна декемврийска експозиция в залите на Музея на фотографията.",
      bookingNoteEn: "Annual December exhibition held at the Museum of Photography.",
      thumbUrl: "/photos/kazanlak-photographers-salon-9-thumb.jpg",
      imageUrl: "/photos/kazanlak-photographers-salon-9.jpg",
      fallbackImage: "/images/cover-event.svg",
      badgeUrl: "/badges/kazanlak-photographers-salon-9.png",
      stamp: { code: "KZ-SALON9", secret: "sec-salon9-2026", titleBg: "IX Фотографски салон", titleEn: "9th Photographers' Salon", group: "events", scanCount: 0 },
    },
    {
      id: "pr5",
      slug: "roza-eterna-yasenovo",
      kind: "producer",
      nameBg: "„Роза Етерна“ – с. Ясеново",
      nameEn: "Roza Eterna Distillery – Yasenovo",
      shortDescBg: "Модерна розоварна и собствени розови и лавандулови насаждения в с. Ясеново за етерични масла и флорални води.",
      shortDescEn: "Modern Rose Valley distillery with Rosa Damascena, white Rosa Alba, and lavender fields in Yasenovo village.",
      fullDescBg: "„Роза Етерна“ произвежда висококачествени етерични масла от маслодайна роза (Rosa Damascena), бяла роза (Rosa Alba), лавандулово масло и натурални флорални води чрез парна дестилация в с. Ясеново, община Казанлък.",
      fullDescEn: "Roza Eterna crafts essential oils from Rosa Damascena, white Rosa Alba, lavender oil, and pure floral waters using steam distillation at Kese Dere area in Yasenovo, Kazanlak Municipality.",
      bestTimeBg: "Май – юни (активна парна дестилация); целогодишно с предварителна заявка.",
      bestTimeEn: "May – June (active steam distillation); year-round by prior request.",
      bestSeasons: ["spring", "summer", "year_round"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      demoPhoto: true,
      roseFieldRules: true,
      lat: 42.6884,
      lng: 25.2493,
      addressBg: "с. Ясеново, местност „Кесе дере“, община Казанлък",
      addressEn: "Yasenovo Village, Kese Dere Area, Kazanlak Municipality",
      workingHoursBg: "По предварителна заявка (активна дестилация: май – юни)",
      workingHoursEn: "By prior inquiry (active distillation: May – June)",
      contactUrl: "https://rosaeterna.com/",
      bookingNoteBg: "Посещения на дестилерията и представяне на етерични масла с предварителна заявка.",
      bookingNoteEn: "Distillery visits and essential oil tastings by advance inquiry.",
      thumbUrl: "/photos/roza-eterna-yasenovo-thumb.jpg",
      imageUrl: "/photos/roza-eterna-yasenovo.jpg",
      fallbackImage: "/images/cover-producer.svg",
      badgeUrl: "/badges/roza-eterna-yasenovo.png",
      stamp: { code: "KZ-ROZA-ET", secret: "sec-rozaeterna-2026", titleBg: "Роза Етерна – Ясеново", titleEn: "Roza Eterna – Yasenovo", group: "producers", scanCount: 0 },
    },
    {
      id: "pr6",
      slug: "medenata-dolina-yasenovo",
      kind: "producer",
      nameBg: "Пчелин „Медената долина“ – с. Ясеново",
      nameEn: "Medenata Dolina Apiary – Yasenovo",
      shortDescBg: "Семеен пчелин в с. Ясеново за натурален лавандулов и горски мед, крем мед, прополис и пчелни продукти.",
      shortDescEn: "Family-run apiary in Yasenovo crafting raw lavender and forest honey, whipped creamed honey, propolis, and bee cosmetics.",
      fullDescBg: "Семейна пчеларска ферма в подножието на Стара планина в с. Ясеново (ул. „Митко Палаузов“ 9), съчетаваща традиционно пчеларство с биологично отглеждане на лавандула — предлага натурален мед, крем мед с плодове, клеева тинктура и имуностимулатори.",
      fullDescEn: "Founded by Nacho and Nachko Ivanovi in Yasenovo village (9 Mitko Palauzov St.) at the foot of the Balkan Mountains, combining organic lavender cultivation with artisanal beekeeping and creamed honey tastings.",
      bestTimeBg: "Целогодишно по предварителна заявка (цъфтеж на лавандулата: юни – юли).",
      bestTimeEn: "Year-round by advance inquiry (lavender bloom in June – July).",
      bestSeasons: ["year_round", "spring", "summer", "autumn"],
      eventDateRangeBg: null,
      eventDateRangeEn: null,
      demoPhoto: true,
      lat: 42.6878,
      lng: 25.2478,
      addressBg: "с. Ясеново, ул. „Митко Палаузов“ 9, община Казанлък",
      addressEn: "9 Mitko Palauzov St., Yasenovo Village, Kazanlak Municipality",
      workingHoursBg: "Целогодишно по предварителна заявка",
      workingHoursEn: "Year-round by prior request",
      contactUrl: "https://medenadolina.com/",
      bookingNoteBg: "Дегустация на мед и пчелни продукти с предварителна заявка в с. Ясеново.",
      bookingNoteEn: "Honey tastings and direct farm purchases in Yasenovo by prior inquiry.",
      thumbUrl: "/photos/medenata-dolina-yasenovo-thumb.jpg",
      imageUrl: "/photos/medenata-dolina-yasenovo.jpg",
      fallbackImage: "/images/cover-producer.svg",
      badgeUrl: "/badges/medenata-dolina-yasenovo.png",
      stamp: { code: "KZ-MEDENA", secret: "sec-medena-2026", titleBg: "Пчелин „Медената долина“", titleEn: "Medenata Dolina Apiary", group: "producers", scanCount: 0 },
    },
  ],
  routes: [
    {
      id: "r1",
      slug: "po-sledite-na-istoriyata",
      nameBg: "По следите на историята",
      nameEn: "In the Footsteps of History",
      descBg: "Кръгов еднодневен маршрут с 5 спирки от Казанлък (36 км с автомобил + 4.8 км пешеходно до Мегалита и обратно): 3 ч. разглеждане, 2 ч. 25 мин. придвижване, 45 мин. почивка и обяд.",
      descEn: "Circular day route with 5 stops from Kazanlak (36 km by car + 4.8 km walking to Buzovgrad Megalith and back): 3h sightseeing, 2h 25m transit, 45m rest & lunch.",
      bestTimeBg: "Целогодишно; най-комфортно април – октомври за пешеходния преход към Мегалита.",
      bestTimeEn: "Year-round; most comfortable April – October for the hike to Buzovgrad Megalith.",
      mode: "combined",
      difficulty: "moderate",
      distanceKm: 40.8,
      durationMin: 375,
      stopSlugs: [
        "buzovgrad-megalith",
        "kazanlak-thracian-tomb",
        "kazanlak-art-gallery",
        "historical-museum-iskra",
        "golyama-kosmatka",
      ],
    },
    {
      id: "r2",
      slug: "muzei-izkustvo-i-shipka",
      nameBg: "Музеи, изкуство и Шипка",
      nameEn: "Museums, Art & Shipka",
      descBg: "Културно-исторически маршрут с 5 спирки без излишно връщане: Музей на фотографията и съвременните визуални изкуства, Литературно-художествен музей „Чудомир“, родната къща на проф. Ненко Балкански, Тракийска гробница на Севт III в могила „Голяма Косматка“ и Национален парк-музей „Шипка“ (~30.9 км с автомобил).",
      descEn: "A 5-stop cultural and historical route ordered to avoid backtracking: Museum of Photography & Contemporary Visual Arts, Chudomir Museum, Prof. Nenko Balkanski House, Thracian Tomb of Seuthes III (Golyama Kosmatka), and National Park-Museum Shipka (~30.9 km by car).",
      bestTimeBg: "Сряда – събота (съобразено с почивните дни на „Ненко Балкански“ и Музея на фотографията); най-комфортно май – октомври за вр. Шипка.",
      bestTimeEn: "Wednesday – Saturday (matching closing days of Nenko Balkanski House and Museum of Photography); best May – October for Shipka Peak.",
      mode: "driving",
      difficulty: "easy",
      distanceKm: 30.9,
      durationMin: 270,
      stopSlugs: [
        "museum-of-photography",
        "chudomir-museum",
        "nenko-balkanski-house",
        "golyama-kosmatka",
        "shipka-freedom-monument",
      ],
    },
  ],
  visitRequests: [],
  deletedSlugs: [],
  settings: {
    strictGpsMode: DEFAULT_STRICT_GPS,
    demoLocation: { enabled: false, lat: null, lng: null, radiusM: 300, label: "" },
  },
};

function loadStore() {
  if (fs.existsSync(DATA_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
      let changed = false;
      const initialBySlug = new Map(INITIAL_DATA.places.map((p) => [p.slug, p]));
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
      for (const ref of INITIAL_DATA.places) {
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
        parsed.routes = structuredClone(INITIAL_DATA.routes);
        changed = true;
      }
      if (!Array.isArray(parsed.visitRequests)) {
        parsed.visitRequests = [];
        changed = true;
      }
      if (!parsed.settings || typeof parsed.settings !== "object") {
        parsed.settings = structuredClone(INITIAL_DATA.settings);
        changed = true;
      }
      if (!parsed.settings.demoLocation || typeof parsed.settings.demoLocation !== "object") {
        parsed.settings.demoLocation = { enabled: false, lat: null, lng: null, radiusM: 300, label: "" };
        changed = true;
      }
      if (changed) saveStore(parsed);
      return parsed;
    } catch {
      // fallback to initial
    }
  }
  const clone = structuredClone(INITIAL_DATA);
  saveStore(clone);
  return clone;
}

function saveStore(store) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), "utf8");
  } catch {
    // ignore read-only container filesystem writes
  }
}

let STORE = loadStore();
const BUILTIN_SLUGS = new Set(INITIAL_DATA.places.map((x) => x.slug));

function sanitizePlace(p) {
  return {
    ...p,
    badgeUrl: p.badgeUrl || (BUILTIN_SLUGS.has(p.slug) ? `/badges/${p.slug}.png` : "/icon.svg"),
    stamp: p.stamp
      ? {
          code: p.stamp.code,
          titleBg: p.stamp.titleBg,
          titleEn: p.stamp.titleEn,
          group: p.stamp.group,
          scanCount: p.stamp.scanCount,
        }
      : null,
  };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    let done = false;
    req.on("data", (chunk) => {
      if (done) return;
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        done = true;
        const err = new Error("Body too large");
        err.statusCode = 413;
        req.destroy();
        reject(err);
      }
    });
    req.on("error", (err) => {
      if (!done) { done = true; reject(err); }
    });
    req.on("end", () => {
      if (done) return;
      done = true;
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        const err = new Error("Invalid JSON");
        err.statusCode = 400;
        reject(err);
      }
    });
  });
}

function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...SECURITY_HEADERS,
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}

const APP_HTML = `<!doctype html>
<html lang="bg">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#B31B2C" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <link rel="icon" type="image/svg+xml" href="/icon.svg" />
  <link rel="manifest" href="/manifest.json" />
  <title>Казанлък 365 | Туристически пътеводител</title>
  <link rel="preconnect" href="https://unpkg.com" crossorigin />
  <link rel="preconnect" href="https://a.tile.openstreetmap.org" crossorigin />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <!--INITIAL_STATE-->
  <style>
    :root {
      --bg-limestone: #FAF7F2;
      --bg-surface: #FFFFFF;
      --bg-muted: #F3EDE3;
      --ink: #221E1C;
      --ink-muted: #625A53;
      /* Official Kazanlak Municipality heraldic palette on light canvas */
      --rose: #B31B2C;
      --rose-soft: #FCEAEC;
      --royal: #1B4B8A;
      --royal-soft: #EAF1FB;
      --gold: #C69214;
      --gold-soft: #FBF4E1;
      --pine: #2B6249;
      --pine-soft: #E6F2EC;
      --border: #E5DDD0;
      --font-display: "Segoe UI Variable Display", "Segoe UI", system-ui, -apple-system, sans-serif;
      --font-sans: "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      overflow-x: clip;
      background: var(--bg-limestone);
      color: var(--ink);
      font-family: var(--font-sans);
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }
    h1, h2, h3 {
      font-family: var(--font-display);
      font-weight: 600;
      letter-spacing: -0.015em;
      line-height: 1.25;
      margin: 0;
      overflow-wrap: break-word;
    }
    a { color: inherit; text-decoration: none; }
    button, input, select, textarea { font-family: inherit; }
    a:focus-visible, button:focus-visible, input:focus-visible, select:focus-visible {
      outline: 2px solid var(--rose);
      outline-offset: 2px;
    }
    header {
      position: sticky;
      top: 0;
      z-index: 950;
      background: rgba(250, 247, 242, 0.96);
      border-bottom: 1px solid var(--border);
      backdrop-filter: blur(8px);
    }
    .container { max-width: 1120px; margin: 0 auto; padding: 0 20px; }
    .nav-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-height: 66px;
      flex-wrap: wrap;
      padding: 8px 0;
    }
    .brand { display: flex; align-items: center; gap: 11px; cursor: pointer; }
    .brand-mark {
      width: 42px; height: 42px; border-radius: 999px;
      background: var(--bg-surface);
      border: 1.5px solid var(--rose);
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 2px 8px rgba(179, 27, 44, 0.12);
      flex-shrink: 0; overflow: hidden;
      transition: border-color 180ms ease;
    }
    .nav-links { display: flex; gap: 6px; flex-wrap: wrap; }
    .nav-btn {
      border: none; background: transparent; cursor: pointer;
      padding: 8px 14px; border-radius: 999px; font-size: 14px; font-weight: 600;
      color: var(--ink);
    }
    .nav-btn:hover { background: var(--bg-muted); }
    .nav-btn.active { background: var(--rose); color: var(--bg-surface); }
    .lang-box {
      display: inline-flex; border: 1px solid var(--border);
      background: var(--bg-surface); border-radius: 999px; padding: 2px;
    }
    .lang-btn {
      border: none; background: transparent; cursor: pointer;
      padding: 5px 11px; border-radius: 999px; font-size: 12px; font-weight: 700;
      color: var(--ink-muted);
    }
    .lang-btn.active { background: var(--ink); color: var(--bg-surface); }
    main { padding: 28px 0 80px; }
    .card {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 2px 10px rgba(35, 31, 29, 0.04);
    }
    .hero {
      padding: 30px;
      display: flex;
      flex-wrap: wrap;
      gap: 24px;
      align-items: flex-end;
      justify-content: space-between;
    }
    .pill {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 5px 12px; border-radius: 999px; font-size: 12px; font-weight: 700;
    }
    .pill-rose { background: var(--rose-soft); color: var(--rose); }
    .pill-royal { background: var(--royal-soft); color: var(--royal); }
    .pill-gold { background: var(--gold-soft); color: var(--gold); }
    .pill-pine { background: var(--pine-soft); color: var(--pine); }
    .pill-muted { background: var(--bg-muted); color: var(--ink-muted); }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      padding: 10px 18px; border-radius: 999px; font-size: 14px; font-weight: 600;
      border: 1px solid transparent; cursor: pointer;
    }
    .btn-primary { background: var(--rose); color: var(--bg-surface); }
    .btn-secondary { background: var(--bg-limestone); border-color: var(--border); color: var(--ink); }
    .btn-gmaps { background: var(--royal); color: #FFF; border-color: var(--royal); }
    .btn:hover { opacity: 0.92; }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
      gap: 20px;
      margin-top: 20px;
    }
    .place-card {
      display: flex; flex-direction: column; cursor: pointer;
      transition: transform 150ms ease;
    }
    .place-card:hover { transform: translateY(-2px); }
    .cover-wrap {
      position: relative; width: 100%; height: 215px; overflow: hidden;
      background: var(--bg-muted); flex-shrink: 0;
    }
    .cover-wrap img { width: 100%; height: 100%; object-fit: cover; object-position: center 22%; display: block; }
    #map-preview-panel .cover-wrap { height: 185px; }
    .detail-hero-stage {
      position: relative; width: 100%; min-height: 300px; max-height: 480px;
      padding: 18px; display: flex; align-items: center; justify-content: center;
      overflow: hidden; background: var(--bg-muted);
    }
    .detail-hero-backdrop {
      position: absolute; inset: 0; width: 100%; height: 100%;
      object-fit: cover; filter: blur(22px) brightness(0.92);
      transform: scale(1.1); opacity: 0.38; pointer-events: none;
    }
    .detail-hero-photo {
      position: relative; z-index: 1; max-height: 444px; max-width: 100%;
      width: auto; height: auto; object-fit: contain;
      border-radius: 12px; box-shadow: 0 10px 28px rgba(34, 30, 28, 0.16); display: block;
    }
    .detail-body { padding: 28px; display: flex; flex-direction: column; gap: 18px; }
    .card-body { padding: 18px; display: flex; flex-direction: column; gap: 10px; flex: 1; }
    .best-time {
      margin-top: auto; padding-top: 10px; border-top: 1px solid var(--border);
      font-size: 12px; color: var(--ink-muted);
    }
    .filters-bar {
      display: flex; flex-wrap: wrap; gap: 10px; align-items: center;
      justify-content: space-between; margin-top: 24px;
    }
    .chip {
      border: 1px solid var(--border); background: var(--bg-surface); color: var(--ink);
      padding: 7px 14px; border-radius: 999px; font-size: 13px; font-weight: 600; cursor: pointer;
    }
    .chip.active { background: var(--ink); color: var(--bg-surface); border-color: var(--ink); }
    .chip.season.active { background: var(--rose); border-color: var(--rose); }
    .input {
      padding: 9px 14px; border-radius: 12px; border: 1px solid var(--border);
      background: var(--bg-surface); color: var(--ink); font-size: 14px;
    }
    .map-grid {
      display: grid; grid-template-columns: minmax(0, 1.65fr) minmax(320px, 1fr); gap: 20px; margin-top: 20px; align-items: start;
    }
    .map-canvas {
      background: #E9EFE7; border: 1px solid var(--border); border-radius: 16px;
      overflow: hidden; min-height: 520px; height: 520px; position: relative;
      isolation: isolate; z-index: 1;
    }
    .route-explorer-card { padding: 22px; margin-top: 16px; }
    #detail-leaflet-map { isolation: isolate; z-index: 1; }
    @media (max-width: 1100px) { .map-canvas { min-height: 430px; height: 430px; } }
    @media (max-width: 900px) {
      .map-grid { grid-template-columns: 1fr; }
      .map-canvas { min-height: 400px; height: 400px; }
    }
    .k365-pin-wrap { background: transparent; border: none; }
    .leaflet-popup-content-wrapper { border-radius: 14px; padding: 0; overflow: hidden; }
    .leaflet-popup-content { margin: 0; width: 220px !important; }
    .form-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .meta-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
    @media (max-width: 640px) { .form-grid-2, .meta-grid-2 { grid-template-columns: 1fr; } }
    .field-label { display: block; font-size: 12px; font-weight: 600; color: var(--ink-muted); margin-bottom: 4px; }
    .leg-pills { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 4px; }
    .leg-pill {
      border: 1px solid var(--border); background: var(--bg-limestone); color: var(--ink);
      padding: 5px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 600; cursor: pointer;
    }
    .leg-pill:hover { background: var(--bg-muted); }
    .leg-pill.active-r1 { background: var(--rose); color: #FFF; border-color: var(--rose); }
    .leg-pill.active-r2 { background: var(--royal); color: #FFF; border-color: var(--royal); }
    .turn-list {
      display: flex; flex-direction: column; gap: 6px; max-height: 290px; overflow-y: auto; padding-right: 4px;
    }
    .turn-item {
      display: flex; align-items: flex-start; gap: 9px; padding: 8px 10px;
      border: 1px solid var(--border); border-radius: 10px; background: var(--bg-limestone); font-size: 12.5px; line-height: 1.4;
    }
    .turn-icon {
      width: 22px; height: 22px; border-radius: 999px; background: var(--bg-surface); border: 1px solid var(--border);
      display: inline-flex; align-items: center; justify-content: center; font-weight: 700; font-size: 12px; flex-shrink: 0;
    }
    .route-tabs { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .route-tab {
      display: inline-flex; align-items: center; gap: 8px;
      border: 1px solid var(--border); background: var(--bg-surface); color: var(--ink);
      padding: 8px 15px; border-radius: 999px; font-size: 13px; font-weight: 600; cursor: pointer;
    }
    .route-tab:hover { background: var(--bg-muted); }
    .route-tab.active-dark { background: var(--ink); color: var(--bg-surface); border-color: var(--ink); }
    .route-tab.active-r1 { background: var(--rose); color: var(--bg-surface); border-color: var(--rose); }
    .route-tab.active-r2 { background: var(--royal); color: var(--bg-surface); border-color: var(--royal); }
    .route-dot { width: 9px; height: 9px; border-radius: 999px; display: inline-block; flex-shrink: 0; }
    .route-stop-row {
      display: flex; align-items: center; gap: 10px; padding: 9px 10px;
      border: 1px solid var(--border); border-radius: 12px; background: var(--bg-limestone);
      cursor: pointer; transition: border-color 140ms ease, background 140ms ease;
    }
    .route-stop-row:hover { background: var(--bg-surface); border-color: var(--ink-muted); }
    .route-stop-num {
      width: 24px; height: 24px; border-radius: 999px; color: #FFF;
      font-size: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .banner {
      padding: 14px 18px; border-radius: 14px; font-size: 14px; font-weight: 600;
      margin-bottom: 18px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
    }
    .route-slider-card {
      margin-top: 14px; padding: 14px 16px; border-radius: 14px;
      background: var(--bg-limestone); border: 1px solid var(--border);
      display: flex; flex-direction: column; gap: 10px;
    }
    .btn:focus-visible, .chip:focus-visible, .route-tab:focus-visible, .leg-pill:focus-visible, .input:focus-visible {
      outline: 2px solid var(--rose); outline-offset: 2px;
    }
    .route-range {
      -webkit-appearance: none; appearance: none; width: 100%; height: 8px;
      border-radius: 999px; background: var(--border); outline: none; cursor: pointer; touch-action: pan-y;
    }
    .route-range::-webkit-slider-thumb {
      -webkit-appearance: none; appearance: none; width: 24px; height: 24px;
      border-radius: 999px; background: var(--rose); border: 3px solid #FFF;
      box-shadow: 0 2px 8px rgba(0,0,0,0.28); cursor: grab;
    }
    .route-range::-moz-range-thumb {
      width: 24px; height: 24px; border-radius: 999px; background: var(--rose);
      border: 3px solid #FFF; box-shadow: 0 2px 8px rgba(0,0,0,0.28); cursor: grab;
    }
    .route-hud-row {
      display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
    }
    .progress-track {
      height: 12px; width: 100%; background: var(--border); border-radius: 999px; overflow: hidden;
    }
    .progress-fill { height: 100%; background: var(--rose); border-radius: 999px; }
    .badge-medallion {
      width: 84px; height: 84px; border-radius: 999px; position: relative; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center; background: #FDF6F0;
    }
    .badge-medallion img {
      width: 100%; height: 100%; border-radius: 999px; object-fit: cover; display: block;
      transition: filter 220ms ease, transform 220ms ease;
    }
    .badge-medallion.locked { border: 2px dashed var(--border); }
    .badge-medallion.locked img { filter: grayscale(1) opacity(0.45); }
    .badge-medallion.unlocked {
      border: 3px solid var(--gold);
      box-shadow: 0 6px 16px rgba(198,146,20,0.34);
    }
    .badge-corner {
      position: absolute; bottom: -2px; right: -2px; width: 24px; height: 24px;
      border-radius: 999px; border: 2px solid #FFF; font-size: 11px; font-weight: 700;
      display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 6px rgba(0,0,0,0.22);
    }
    .profile-avatar-ring {
      width: 72px; height: 72px; border-radius: 999px; border: 3px solid var(--gold);
      background: #FDF6F0; box-shadow: 0 6px 18px rgba(198,146,20,0.28);
      overflow: hidden; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
    }
    .admin-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr)); gap: 16px; }
    .qr-svg-box {
      background: #FFF; border: 1px solid var(--border); border-radius: 12px;
      padding: 12px; display: flex; align-items: center; justify-content: center;
    }
    .qr-svg-box svg { width: 176px; height: 176px; display: block; }
    .qr-plaque-head { font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--rose); }
    .qr-plaque-foot { font-size: 11.5px; color: var(--ink-muted); line-height: 1.35; }
    .scanner-box {
      margin-top: 16px; padding: 16px; border: 1.5px dashed var(--rose); border-radius: 14px;
      background: var(--bg-limestone); display: flex; flex-direction: column; gap: 10px;
    }
    .scanner-video {
      width: 100%; max-width: 420px; border-radius: 12px; background: #141210;
      aspect-ratio: 4 / 3; object-fit: cover; align-self: center; display: block;
    }
    .qr-preview {
      background: var(--bg-limestone); border: 1px dashed var(--border);
      border-radius: 12px; padding: 10px 12px; font-size: 11px;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--ink-muted);
    }
    footer {
      border-top: 1px solid var(--border); background: var(--bg-muted); padding: 22px 0;
      font-size: 13px; color: var(--ink-muted);
    }
    @media print {
      header, footer, .no-print { display: none !important; }
      body { background: #FFF !important; }
      main { padding: 0 !important; }
      .container { max-width: 100% !important; padding: 0 8px !important; }
      .admin-grid {
        display: grid !important; grid-template-columns: repeat(2, 1fr) !important;
        gap: 14px !important; margin-top: 0 !important;
      }
      .qr-plaque {
        break-inside: avoid; page-break-inside: avoid;
        border: 2px solid #221E1C !important; border-radius: 14px !important;
        padding: 16px !important; box-shadow: none !important;
      }
      .qr-svg-box { border: none !important; padding: 6px !important; }
      .qr-svg-box svg { width: 160px !important; height: 160px !important; }
      .qr-plaque { display: flex !important; }
      body.printing-one .admin-grid { grid-template-columns: 1fr !important; max-width: 440px; margin: 20px auto !important; }
      body.printing-one .qr-plaque:not(.print-selected) { display: none !important; }
    }
    .toast-host {
      position: fixed; bottom: 24px; left: 50%; z-index: 1200; pointer-events: none;
      transform: translate(-50%, 12px); opacity: 0; transition: opacity 180ms ease, transform 180ms ease;
      max-width: calc(100vw - 32px);
    }
    .toast-host.show { opacity: 1; transform: translate(-50%, 0); }
    .toast-pill {
      background: var(--ink); color: #FFF; padding: 10px 18px; border-radius: 999px;
      font-size: 13.5px; font-weight: 600; box-shadow: 0 8px 24px rgba(0,0,0,0.22); text-align: center;
    }
    .toast-pill.toast-ok { background: var(--pine); }
    .toast-pill.toast-err { background: var(--rose); }
    .modal-backdrop {
      position: fixed; inset: 0; background: rgba(20,18,16,0.52); backdrop-filter: blur(4px);
      z-index: 1100; display: flex; align-items: center; justify-content: center; padding: 16px;
    }
    .modal-card {
      background: var(--bg-surface); border: 1px solid var(--border); border-radius: 18px;
      width: min(100%, 580px); max-height: 90vh; overflow-y: auto; padding: 22px;
      box-shadow: 0 20px 50px rgba(0,0,0,0.28);
    }
    @media (max-width: 640px) {
      header { position: static; }
      .container { padding: 0 14px; }
      main { padding: 18px 0 56px; }
      .nav-links {
        order: 3; width: 100%; flex-wrap: nowrap; overflow-x: auto;
        -webkit-overflow-scrolling: touch; scrollbar-width: none; padding-bottom: 2px;
      }
      .nav-links::-webkit-scrollbar { display: none; }
      .nav-btn { white-space: nowrap; flex-shrink: 0; padding: 8px 12px; font-size: 13px; }
      .hero { padding: 20px; gap: 16px; }
      .route-explorer-card { padding: 14px; margin-top: 12px; }
      .routes-top-bar h1 { font-size: 24px !important; }
      .btn-gmaps-top { width: 100%; justify-content: center; padding: 10px 12px; font-size: 13px; white-space: nowrap; }
      .route-tabs {
        flex-wrap: nowrap; overflow-x: auto; -webkit-overflow-scrolling: touch;
        scrollbar-width: none; width: 100%; padding-bottom: 2px;
      }
      .route-tabs::-webkit-scrollbar { display: none; }
      .route-tab { white-space: nowrap; flex-shrink: 0; padding: 7px 12px; font-size: 12.5px; }
      .map-canvas { min-height: 340px; height: 340px; }
      .detail-hero-stage { min-height: 220px; max-height: 320px; padding: 12px; }
      .detail-hero-photo { max-height: 296px; }
      .detail-body { padding: 18px; gap: 14px; }
      .detail-body h1 { font-size: 26px !important; }
      .input, select, textarea { font-size: 16px; }
      .chip, .route-tab { min-height: 36px; }
      .route-range::-webkit-slider-thumb { width: 28px; height: 28px; }
      .route-range::-moz-range-thumb { width: 28px; height: 28px; }
    }
  </style>
</head>
<body>
  <header>
    <div class="container nav-inner">
      <div class="brand" onclick="navigate('/')">
        <div class="brand-mark" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
            <circle cx="16" cy="16" r="13.5" stroke="#C69214" stroke-width="1.2" stroke-dasharray="2.5 2"/>
            <path d="M16 7.5C19.2 10 21 12.8 21 15.6C21 18.7 18.8 20.8 16 20.8C13.2 20.8 11 18.7 11 15.6C11 12.8 12.8 10 16 7.5Z" fill="#B31B2C"/>
            <path d="M16 10.6C17.8 12.2 18.6 14 18 15.8C17.5 17.2 16.5 17.8 16 17.8C15.5 17.8 14.5 17.2 14 15.8C13.4 14 14.2 12.2 16 10.6Z" fill="#FCEAEC" opacity="0.55"/>
            <path d="M16 20.8V25.5" stroke="#2B6249" stroke-width="1.8" stroke-linecap="round"/>
            <path d="M16 23.2C18 22 19.8 22.3 20.5 23.8C19 24.7 17.4 24.4 16 23.2Z" fill="#2B6249"/>
            <path d="M16 23.2C14 22 12.2 22.3 11.5 23.8C13 24.7 14.6 24.4 16 23.2Z" fill="#2B6249"/>
          </svg>
        </div>
        <div>
          <div id="brand-name" style="font-family:var(--font-display);font-weight:700;font-size:18px;letter-spacing:-0.015em;">Казанлък 365</div>
          <div id="brand-sub" style="font-size:12px;color:var(--ink-muted);">Община Казанлък</div>
        </div>
      </div>

      <nav class="nav-links" id="nav-links"></nav>

      <div class="lang-box">
        <button class="lang-btn" id="btn-bg" onclick="setLang('bg')">BG</button>
        <button class="lang-btn" id="btn-en" onclick="setLang('en')">EN</button>
      </div>
    </div>
  </header>

  <main class="container" id="app"></main>

  <div id="k365-toast" class="toast-host" role="status" aria-live="polite"></div>
  <div id="k365-modal-root"></div>

  <footer>
    <div class="container" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;align-items:center;">
      <span id="footer-note">Казанлък 365 — Туристически пътеводител за Община Казанлък</span>
      <button class="chip" onclick="navigate('/admin')">Admin Portal</button>
    </div>
  </footer>

  <script>
    const LANG_KEY = "kazanlak365_lang";
    let state = { places: [], routes: [], passport: [], strictGpsMode: true, demoLocation: { enabled: false, label: "", radiusM: 300 }, adminAuthenticated: false, lang: localStorage.getItem(LANG_KEY) || "bg", kind: "all", season: "all", q: "", routesMapView: "r1", activeLegIdx: -1, routeProgress: 0, routePlaying: false, selectedPlaceId: null, passportFilter: "all", scannerOpen: false };

    const TEXT = {
      bg: {
        region: "Община Казанлък",
        title: "Казанлък 365",
        subtitle: "Забележителности, сезонни събития, 2 туристически маршрута и дигитален паспорт с QR печати.",
        nav: { discover: "Открий", map: "Карта", routes: "Маршрути", passport: "Паспорт", admin: "Админ" },
        ctaMap: "Разгледай картата", ctaPassport: "Моят паспорт", collected: "Събрани печати",
        all: "Всички", landmark: "Забележителности", event: "Събития", producer: "Партньори и производители",
        seasons: { all: "Всички сезони", spring: "Пролет", summer: "Лято", autumn: "Есен", winter: "Зима", year_round: "Целогодишно" },
        search: "Търси обект, събитие или партньор...",
        bestTime: "Най-добро време за посещение",
        hours: "Работно време", address: "Локация", back: "Назад",
        directions: "Отвори в Google Maps",
        detailsBtn: "Детайли", directionsBtn: "Навигация",
        stampUnlocked: "Печатът е потвърден и добавен във вашия Дигитален паспорт!",
        stampAlready: "Този печат вече е потвърден във вашия паспорт.",
        stampInvalid: "Невалиден или подправен QR токен. Печатът не може да бъде добавен.",
        stampTooFar: "Намирате се твърде далеч от обекта (~DIST м / макс. MAX м). За този печат трябва да сте физически на място.",
        stampGpsRequired: "Изисква се реална GPS локация от устройството, за да се потвърди, че сте на място.",
        stampAccuracyLow: "GPS сигналът е твърде неточен (активирайте „Точно местоположение“ на телефона си и опитайте пак).",
        stampImpossibleTravel: "Отчетено е невъзможно бързо придвижване между два различни обекта.",
        stampChallengeInvalid: "Сесията за проверка изтече или вече е използвана. Сканирайте QR кода отново.",
        stampLockedHint: "Дигитален печат: сканирайте физическия QR код на място.",
        routesTitle: "Туристически маршрути (2 маршрута по 5 спирки)",
        stops: "Спирки по маршрута",
        kmUnit: "км", minUnit: "мин", mUnit: "м",
        modes: { walking: "Пеша", cycling: "С колело", driving: "С кола", combined: "Кола + пеша" },
        demoPhotoCaption: "Демонстрационна снимка",
        contactInfo: "Контакти",
        phone: "Телефон",
        email: "Имейл",
        bookingInfo: "Достъп и организация",
        officialBookingLink: "Официална страница / билети (URBO)",
        roseRulesTitle: "Правила за опазване на розовите масиви",
        roseRulesList: [
          "Не чупете клонки и не тъпчете розовите храсти извън указаните пътеки.",
          "Не оставяйте отпадъци в масивите — пазете природата и реколтата чисти.",
          "Спазвайте указанията на домакините и уважавайте частната собственост."
        ],
        visitRequestTitle: "Заявка за посещение",
        visitRequestNote: "Тази форма изпраща директна заявка за посещение или група (приложението не продава билети и не обработва плащания).",
        visitorName: "Вашето име / Организация",
        visitorContact: "Телефон или имейл за връзка",
        preferredDate: "Предпочитана дата",
        groupSize: "Брой посетители",
        visitNote: "Бележка (желани дейности, превод на EN, дегустация...)",
        sendRequest: "Изпрати заявка за посещение",
        requestSent: "Заявката за посещение е записана успешно! За бързо потвърждение използвайте и посочените официални контакти на обекта.",
        passportTitle: "Дигитален паспорт",
        scanQrBtn: "Сканирай QR код на място",
        stopScanBtn: "Затвори камерата",
        scannerHint: "Насочете камерата към физическата QR табела на обекта — или сканирайте директно с камерата на телефона си.",
        scannerDenied: "Няма достъп до камера в този браузър. Можете да сканирате QR табелата директно с камерата на телефона си.",
        passportAntiCheatNote: "За да няма злоупотреби, печатите не могат да се отмятат ръчно — отключват се само след сканиране на подписания QR код и потвърждаване на GPS локацията на място.",
        qrVerifiedBadge: "✓ Потвърден QR",
        qrGpsVerifiedBadge: "✓ QR + GPS на място",
        lockedScanHint: "Сканирайте QR табелата на място",
        collectedStatus: "✓ Събран",
        lockedStatus: "Несъбран",
        viewPlace: "Виж обекта",
        rankLabel: "Текущ ранг",
        ranks: [
          { min: 0, title: "Пътешественик" },
          { min: 3, title: "Откривател на Долината" },
          { min: 8, title: "Приятел на Розата" },
          { min: 13, title: "Посланик на Казанлък 365" },
        ],
        filterAll: "Всички", filterCollected: "Събрани", filterRemaining: "Оставащи",
        resetPassport: "Нулирай паспорта",
        resetConfirm: "Сигурни ли сте, че искате да изчистите събраните печати от това устройство?",
        mapTitle: "Карта на обектите в Община Казанлък",
        mapSub: "Всички забележителности, събития и партньори — кликнете маркер за детайли",
        noOverlay: "Без маршрут",
        footerNote: "Казанлък 365 — Туристически пътеводител за Община Казанлък",
        adminPortal: "Админ портал",
        docTitle: "Казанлък 365 | Туристически пътеводител",
        readMore: "Прочети повече",
        locationOnMap: "Локация на картата (OpenStreetMap)",
        aboutTitle: "История и информация",
        allPlacesTab: "Всички обекти",
        route1Short: "Маршрут 1: История",
        route2Short: "Маршрут 2: Музеи и Шипка",
        bothRoutesTab: "И двата маршрута",
        driveFullRoute: "Навигирай целия маршрут в Google Maps",
        driveStageGmaps: "Навигирай етапа в Google Maps",
        openStopGmaps: "Google Maps",
        wazeBtn: "Waze",
        shareBtn: "Сподели",
        copiedLink: "Линкът е копиран!",
        uploadQrPhotoBtn: "📸 Снимай / качи QR снимка",
        sliderTitle: "Плъзнете показалеца по маршрута",
        playRouteBtn: "▶ Пусни",
        pauseRouteBtn: "⏸ Пауза",
        demoVenueBadge: "Демо режим за презентация",
        showOnRouteMap: "Покажи на картата",
        routeExplorerTitle: "Интерактивна карта на маршрутите",
        routeExplorerSub: "Изберете маршрут и етап (1→2, 2→3...), за да видите посоката и инструкциите за завои.",
        bothRoutesInfo: "Изберете маршрут от бутоните или кликнете маркер на картата, за да разгледате спирките и завоите.",
        clickStopHint: "Изберете етап за завои или кликнете спирка:",
        openStopPage: "Отвори",
        fullRouteLabel: "Цял маршрут",
        stageLabel: "Етап",
        walkBadge: "Пеша",
        driveBadge: "С кола",
        turnsTitle: "Инструкции по маршрута",
        loadingTurns: "Зареждане на уличните завои...",
        backToAllStops: "← Обратно към всички спирки",
        roundTripLabel: "кръгово общо",
        navThisLegBtn: "Навигирай етапа ↗",
        gpsRequiredPill: "📍 Изисква GPS на място",
        qrPhotoChecking: "Проверяване на QR снимката...",
        qrVerifying: "📍 Проверяване на QR кода и GPS локацията...",
        profileBadgeLabel: "Профилна значка",
        profileBadgeUpdated: "Профилната значка на Казанлък 365 е обновена!",
        setAsProfileBtn: "⭐ За профил",
        activeProfileBtn: "✓ Активна профилна",
        activeProfilePrefix: "Профилна значка: ",
        defaultProfileLabel: "Дигитален туристически паспорт (сканирайте обект за значка)",
        stampUnlockedProfileHint: "Значката е отключена и зададена като профилна снимка на Казанлък 365!",
        adm: {
          loginTitle: "Админ вход",
          loginSub: "Влезте с администраторския акаунт за добавяне/редакция/премахване на обекти, демо GPS настройки и печат на физически QR табели.",
          emailPh: "Имейл",
          passPh: "Парола",
          loginBtn: "Вход",
          loginInvalid: "Грешен имейл или парола.",
          portalTitle: "Админ портал и QR студио за печат",
          portalSub: "Добавяйте, редактирайте или премахвайте обекти на живо, настройвайте GPS защита и принтирайте физически или 3 примерни демо QR табели.",
          printExamplesBtn: "🖨 Принтирай 3-те примерни QR кода",
          printAllBtn: "🖨 Всички табели (A4)",
          logoutBtn: "Изход",
          strictGpsTitle: "Задължителна GPS верификация на място (Anti-fake защита)",
          strictGpsSub: "Предотвратява фалшифициране — проверява еднократен токен, точност на GPS, скорост на придвижване и разстояние (500–1200 м).",
          gpsActiveBadge: "Активен (реална GPS верификация на място)",
          gpsRelaxedBadge: "Само подписан QR токен (без GPS)",
          demoLocTitle: "Демо локация за презентация (напр. УНСС / зала в София)",
          demoLocSub: "Когато е включена, 3-те примерни QR табели се отключват само при реална GPS локация в посочения радиус около вас.",
          demoLocEnable: "Активирай демо локация",
          dlLatPh: "Ширина (lat)",
          dlLngPh: "Дължина (lng)",
          dlRadiusPh: "Радиус (м)",
          dlLabelPh: "Място (напр. УНСС София)",
          getMyGpsBtn: "📍 Вземи моята GPS локация",
          saveSettingsBtn: "Запази настройките",
          dlActiveMsg: "✓ Демо локацията е активна!",
          dlOffMsg: "✓ Демо локацията е изключена (реални координати).",
          saveErrMsg: "Грешка при запис.",
          gpsUnsupported: "GPS не се поддържа от този браузър.",
          gpsLoading: "Определяне на текущата локация...",
          gpsLoadedPrefix: "✓ Заредени координати (±",
          gpsLoadedSuffix: " м)",
          gpsDenied: "Моля разрешете достъп до локация.",
          visitReqsTitle: "Заявки за посещение",
          visitReqsEmpty: "Все още няма заявки.",
          guestsUnit: "души",
          addCardTitle: "Добавяне на нов обект на живо в Казанлък 365",
          restoreBtn: "↩ Възстанови изтритите",
          nameBgPh: "Име (BG) *",
          nameEnPh: "Name (EN) *",
          kindLandmark: "Забележителност",
          kindEvent: "Събитие",
          kindProducer: "Партньор",
          slugPh: "slug (по избор, напр. nov-obekt)",
          addrBgPh: "Адрес (BG)",
          descBgPh: "Кратко описание (BG)",
          hoursBgPh: "Работно време (напр. 09:00 – 17:30)",
          phonePh: "Телефон (по избор)",
          emailFieldPh: "Имейл (по избор)",
          imgPlaceholder: "URL на снимка (/photos/... или https://... по избор)",
          bestBgPh: "Най-добро време (BG)",
          bestEnPh: "Best time (EN)",
          addSubmitBtn: "+ Добави обекта на живо",
          myLocationBtn: "📍 Моята локация",
          filterPlaques: "🔍 Търси обект, код или slug...",
          scansUnit: "сканирания",
          plaqueHead: "КАЗАНЛЪК 365 • ДИГИТАЛЕН ПАСПОРТ",
          plaqueFoot: "Сканирайте QR табелата на място, за да потвърдите посещението и да отключите печата.",
          pngBtn: "PNG",
          printBtn: "Принт",
          testBtn: "Тест",
          copyBtn: "Копирай",
          copiedBtn: "✓ Копирано",
          editBtn: "Редактирай",
          deleteBtn: "Изтрий",
          confirmDeletePrefix: "Сигурни ли сте, че искате да премахнете",
          editModalTitle: "Редакция на обект",
          saveChangesBtn: "Запази промените",
          cancelBtn: "Отказ",
          savedOk: "Промените са запазени!",
          addedOk: "Обектът е добавен на живо!",
          deletedOk: "Обектът е премахнат.",
          restoredOk: "Изтритите обекти са възстановени.",
        },
      },
      en: {
        region: "Kazanlak Municipality",
        title: "Kazanlak 365",
        subtitle: "Landmarks, seasonal events, 2 curated routes, and a collectible QR digital passport.",
        nav: { discover: "Discover", map: "Map", routes: "Routes", passport: "Passport", admin: "Admin" },
        ctaMap: "Explore Map", ctaPassport: "My Passport", collected: "Stamps collected",
        all: "All", landmark: "Landmarks", event: "Events", producer: "Producers & Partners",
        seasons: { all: "All seasons", spring: "Spring", summer: "Summer", autumn: "Autumn", winter: "Winter", year_round: "Year-round" },
        search: "Search landmark, event, or partner...",
        bestTime: "Best Time to Visit",
        hours: "Opening Hours", address: "Location", back: "Back",
        directions: "Open in Google Maps",
        detailsBtn: "Details", directionsBtn: "Directions",
        stampUnlocked: "Stamp verified and unlocked in your Digital Passport!",
        stampAlready: "This stamp is already verified in your passport.",
        stampInvalid: "Invalid or forged QR token. Stamp could not be verified.",
        stampTooFar: "You are too far from the landmark (~DIST m / max MAX m). Physical on-site presence is required.",
        stampGpsRequired: "Real device GPS location is required to verify on-site presence.",
        stampAccuracyLow: "GPS accuracy is too coarse (enable Precise Location on your phone and retry).",
        stampImpossibleTravel: "Impossible travel speed detected between consecutive check-ins.",
        stampChallengeInvalid: "Verification challenge expired or already used. Please scan the QR code again.",
        stampLockedHint: "Digital stamp: scan the physical QR code on site.",
        routesTitle: "Tourist Routes (2 routes, 5 stops each)",
        stops: "Route Stops",
        kmUnit: "km", minUnit: "min", mUnit: "m",
        modes: { walking: "Walking", cycling: "Cycling", driving: "Driving", combined: "Car + Walk" },
        demoPhotoCaption: "Illustrative photo",
        contactInfo: "Contact Details",
        phone: "Phone",
        email: "Email",
        bookingInfo: "Access & Organization",
        officialBookingLink: "Official Website / Tickets (URBO)",
        roseRulesTitle: "Rose Field Etiquette & Protection",
        roseRulesList: [
          "Do not break branches or trample rose bushes outside marked rows.",
          "Leave no litter in the fields — keep the valley harvest clean.",
          "Follow host instructions and respect private agricultural property."
        ],
        visitRequestTitle: "Request a Visit",
        visitRequestNote: "This form submits an inquiry/visit request only (the app does not sell tickets or process payments).",
        visitorName: "Your Name / Organization",
        visitorContact: "Phone or Email",
        preferredDate: "Preferred Date",
        groupSize: "Group Size",
        visitNote: "Note (requested activity, English translation, tasting...)",
        sendRequest: "Send Visit Request",
        requestSent: "Your visit request has been saved! For quick confirmation, you can also reach the host via the official contact details above.",
        passportTitle: "Digital Passport",
        scanQrBtn: "Scan On-Site QR Code",
        stopScanBtn: "Close Camera",
        scannerHint: "Point your camera at the physical QR plaque on site — or scan directly with your phone's camera app.",
        scannerDenied: "Camera access is unavailable. You can scan the plaque directly with your phone's native camera app.",
        passportAntiCheatNote: "Anti-cheat protection: stamps cannot be checked off manually — they unlock only after scanning the signed physical QR code and verifying your on-site GPS location.",
        qrVerifiedBadge: "✓ Verified QR",
        qrGpsVerifiedBadge: "✓ QR + GPS on site",
        lockedScanHint: "Scan physical QR plaque on site",
        collectedStatus: "✓ Collected",
        lockedStatus: "Locked",
        viewPlace: "View place",
        rankLabel: "Current rank",
        ranks: [
          { min: 0, title: "Traveler" },
          { min: 3, title: "Valley Explorer" },
          { min: 8, title: "Friend of the Rose" },
          { min: 13, title: "Kazanlak 365 Ambassador" },
        ],
        filterAll: "All", filterCollected: "Collected", filterRemaining: "Remaining",
        resetPassport: "Reset Passport",
        resetConfirm: "Clear your collected stamps from this device?",
        mapTitle: "Kazanlak Places Map",
        mapSub: "All landmarks, events, and partners in Kazanlak Municipality — click any pin for details",
        noOverlay: "No route overlay",
        footerNote: "Kazanlak 365 — Regional Tourism Guide for Kazanlak Municipality",
        adminPortal: "Admin Portal",
        docTitle: "Kazanlak 365 | Regional Tourism Guide",
        readMore: "Read more",
        locationOnMap: "Location on Map (OpenStreetMap)",
        aboutTitle: "About & History",
        allPlacesTab: "All Places",
        route1Short: "Route 1: History",
        route2Short: "Route 2: Museums & Shipka",
        bothRoutesTab: "Both Routes",
        driveFullRoute: "Navigate Full Route in Google Maps",
        driveStageGmaps: "Navigate Stage in Google Maps",
        openStopGmaps: "Google Maps",
        wazeBtn: "Waze",
        shareBtn: "Share",
        copiedLink: "Link copied!",
        uploadQrPhotoBtn: "📸 Take / Upload QR Photo",
        sliderTitle: "Slide route pointer",
        playRouteBtn: "▶ Play",
        pauseRouteBtn: "⏸ Pause",
        demoVenueBadge: "Presentation Demo Venue",
        showOnRouteMap: "Show on Map",
        routeExplorerTitle: "Interactive Route Map",
        routeExplorerSub: "Pick a route and stage (1→2, 2→3...) to view travel direction and turn-by-turn directions.",
        bothRoutesInfo: "Choose Route 1 or Route 2 above, or click any numbered pin on the map for details.",
        clickStopHint: "Pick a stage for turns or click a stop:",
        openStopPage: "Open",
        fullRouteLabel: "Full Route",
        stageLabel: "Stage",
        walkBadge: "Walk",
        driveBadge: "Drive",
        turnsTitle: "Turn-by-Turn Directions",
        loadingTurns: "Loading street turns...",
        backToAllStops: "← Back to all stops",
        roundTripLabel: "full loop",
        navThisLegBtn: "Navigate leg ↗",
        gpsRequiredPill: "📍 On-site GPS required",
        qrPhotoChecking: "Scanning QR photo...",
        qrVerifying: "📍 Verifying QR code and GPS location...",
        profileBadgeLabel: "Profile badge",
        profileBadgeUpdated: "Kazanlak 365 profile picture updated!",
        setAsProfileBtn: "⭐ Set as avatar",
        activeProfileBtn: "✓ Active avatar",
        activeProfilePrefix: "Profile badge: ",
        defaultProfileLabel: "Digital Tourist Passport (scan a landmark to earn a badge)",
        stampUnlockedProfileHint: "Badge unlocked and set as your Kazanlak 365 profile picture!",
        adm: {
          loginTitle: "Admin Login",
          loginSub: "Sign in with the admin account to add/edit/remove places, configure presentation demo GPS, and print QR plaques.",
          emailPh: "Email",
          passPh: "Password",
          loginBtn: "Sign in",
          loginInvalid: "Invalid email or password.",
          portalTitle: "Admin Portal & QR Print Studio",
          portalSub: "Add, edit, or remove places live, configure strict GPS verification, and print physical or 3 demo QR plaques.",
          printExamplesBtn: "🖨 Print 3 Example QR Plaques",
          printAllBtn: "🖨 All Plaques (A4)",
          logoutBtn: "Log out",
          strictGpsTitle: "Mandatory On-Site GPS Verification (Anti-fake protection)",
          strictGpsSub: "Prevents spoofing by checking single-use challenge nonces, GPS accuracy, travel speed, and distance (500–1200 m).",
          gpsActiveBadge: "Active (real on-site GPS verification)",
          gpsRelaxedBadge: "Signed QR token only (no GPS)",
          demoLocTitle: "Presentation Demo Venue Override (e.g. UNSS / Sofia hall)",
          demoLocSub: "When enabled, the 3 example QR plaques unlock only when the phone's real GPS is within the configured radius around you.",
          demoLocEnable: "Enable demo venue location",
          dlLatPh: "Latitude (lat)",
          dlLngPh: "Longitude (lng)",
          dlRadiusPh: "Radius (m)",
          dlLabelPh: "Venue label (e.g. UNSS Sofia)",
          getMyGpsBtn: "📍 Use My GPS Location",
          saveSettingsBtn: "Save Settings",
          dlActiveMsg: "✓ Demo venue location is active!",
          dlOffMsg: "✓ Demo venue location disabled (real landmark coordinates).",
          saveErrMsg: "Failed to save settings.",
          gpsUnsupported: "Geolocation is not supported in this browser.",
          gpsLoading: "Detecting current location...",
          gpsLoadedPrefix: "✓ Coordinates loaded (±",
          gpsLoadedSuffix: " m)",
          gpsDenied: "Please allow location access.",
          visitReqsTitle: "Visit Requests",
          visitReqsEmpty: "No visit requests yet.",
          guestsUnit: "guests",
          addCardTitle: "Add New Live Place to Kazanlak 365",
          restoreBtn: "↩ Restore Built-in Places",
          nameBgPh: "Name (BG) *",
          nameEnPh: "Name (EN) *",
          kindLandmark: "Landmark",
          kindEvent: "Event",
          kindProducer: "Partner / Producer",
          slugPh: "slug (optional, e.g. new-spot)",
          addrBgPh: "Address (BG)",
          descBgPh: "Short description (BG)",
          hoursBgPh: "Opening hours (e.g. 09:00 – 17:30)",
          phonePh: "Phone (optional)",
          emailFieldPh: "Email (optional)",
          imgPlaceholder: "Image URL (/photos/... or https://... optional)",
          bestBgPh: "Best time (BG)",
          bestEnPh: "Best time (EN)",
          addSubmitBtn: "+ Add Place Live",
          myLocationBtn: "📍 My Location",
          filterPlaques: "🔍 Filter by name, code, or slug...",
          scansUnit: "scans",
          plaqueHead: "KAZANLAK 365 • DIGITAL PASSPORT",
          plaqueFoot: "Scan the physical QR plaque on site to verify your visit and unlock the stamp.",
          pngBtn: "PNG",
          printBtn: "Print",
          testBtn: "Test",
          copyBtn: "Copy",
          copiedBtn: "✓ Copied",
          editBtn: "Edit",
          deleteBtn: "Delete",
          confirmDeletePrefix: "Are you sure you want to remove",
          editModalTitle: "Edit Place",
          saveChangesBtn: "Save Changes",
          cancelBtn: "Cancel",
          savedOk: "Changes saved!",
          addedOk: "Place added live!",
          deletedOk: "Place removed.",
          restoredOk: "Built-in places restored.",
        },
      }
    };

    function getRankTitle(count) {
      const ranks = TEXT[state.lang].ranks;
      let current = ranks[0].title;
      for (const r of ranks) {
        if (count >= r.min) current = r.title;
      }
      return current;
    }

    function getPassport() {
      return Array.isArray(state.passport) ? state.passport : [];
    }
    const vendorCache = new Map();
    function loadVendorScript(src) {
      if (vendorCache.has(src)) return vendorCache.get(src);
      const p = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = src;
        s.async = true;
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });
      vendorCache.set(src, p);
      return p;
    }
    function setLang(l) {
      state.lang = l;
      localStorage.setItem(LANG_KEY, l);
      render();
    }
    function navigate(url) {
      history.pushState({}, "", url);
      window.scrollTo({ top: 0, behavior: "instant" });
      handleRoute();
    }
    window.addEventListener("popstate", () => handleRoute());

    async function loadState(forceFetch) {
      let data = !forceFetch && window.__INITIAL_STATE__ ? window.__INITIAL_STATE__ : null;
      if (!data) {
        const res = await fetch("/api/demo/state");
        data = await res.json();
      } else {
        window.__INITIAL_STATE__ = null;
      }
      state.places = data.places;
      state.routes = data.routes;
      state.passport = Array.isArray(data.passport) ? data.passport : [];
      state.strictGpsMode = Boolean(data.strictGpsMode);
      state.demoLocation = data.demoLocation || { enabled: false, label: "", radiusM: 300 };
      state.adminAuthenticated = data.adminAuthenticated;
      if (!state.selectedPlaceId && state.places[0]) state.selectedPlaceId = state.places[0].id;
    }

    function tObj(p, bgKey, enKey) { return state.lang === "bg" ? p[bgKey] : p[enKey]; }
    function esc(s) {
      return String(s || "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
    }
    function formatTelHref(rawNum) {
      const clean = String(rawNum || "").replace(/[^+0-9]/g, "");
      if (clean.startsWith("0") && clean.length >= 8) return "+359" + clean.slice(1);
      return clean;
    }
    let toastTimer = null;
    function showToast(msg, variant) {
      const host = document.getElementById("k365-toast");
      if (!host) return;
      if (toastTimer) clearTimeout(toastTimer);
      const cls = variant === "ok" ? "toast-pill toast-ok" : variant === "err" ? "toast-pill toast-err" : "toast-pill";
      host.innerHTML = '<div class="' + cls + '">' + esc(msg) + '</div>';
      host.classList.add("show");
      toastTimer = setTimeout(() => { host.classList.remove("show"); }, 2600);
    }
    async function shareLink(title, url, btnEl) {
      const targetUrl = url || location.href;
      if (navigator.share) {
        try { await navigator.share({ title: title || "Казанлък 365", url: targetUrl }); return; } catch {}
      }
      try { await navigator.clipboard.writeText(targetUrl); } catch {}
      showToast(TEXT[state.lang].copiedLink, "ok");
      if (btnEl) {
        const orig = btnEl.textContent;
        btnEl.textContent = TEXT[state.lang].copiedLink;
        setTimeout(() => { btnEl.textContent = orig; }, 1600);
      }
    }

    const PROFILE_BADGE_KEY = "kazanlak365_profile_badge";
    const DEFAULT_BRAND_SVG = '<svg width="26" height="26" viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" stroke="#C69214" stroke-width="1.2" stroke-dasharray="2.5 2"/><path d="M16 7.5C19.2 10 21 12.8 21 15.6C21 18.7 18.8 20.8 16 20.8C13.2 20.8 11 18.7 11 15.6C11 12.8 12.8 10 16 7.5Z" fill="#B31B2C"/><path d="M16 10.6C17.8 12.2 18.6 14 18 15.8C17.5 17.2 16.5 17.8 16 17.8C15.5 17.8 14.5 17.2 14 15.8C13.4 14 14.2 12.2 16 10.6Z" fill="#FCEAEC" opacity="0.55"/><path d="M16 20.8V25.5" stroke="#2B6249" stroke-width="1.8" stroke-linecap="round"/><path d="M16 23.2C18 22 19.8 22.3 20.5 23.8C19 24.7 17.4 24.4 16 23.2Z" fill="#2B6249"/><path d="M16 23.2C14 22 12.2 22.3 11.5 23.8C13 24.7 14.6 24.4 16 23.2Z" fill="#2B6249"/></svg>';
    function getBadgeUrl(place) {
      const u = (place && place.badgeUrl) ? place.badgeUrl : "/icon.svg";
      return u.startsWith("/badges/") ? u + "?v=2" : u;
    }
    function getActiveProfilePlace() {
      const passport = getPassport();
      if (!passport.length) return null;
      const unlockedSlugs = new Set(passport.map(s => s.slug));
      const pref = localStorage.getItem(PROFILE_BADGE_KEY);
      if (pref && unlockedSlugs.has(pref)) {
        const match = state.places.find(p => p.slug === pref);
        if (match) return match;
      }
      for (const s of passport) {
        const match = state.places.find(p => p.slug === s.slug);
        if (match) return match;
      }
      return null;
    }
    function setProfileBadge(slug, ev) {
      if (ev && ev.stopPropagation) ev.stopPropagation();
      const passport = getPassport();
      if (!passport.some(s => s.slug === slug)) return;
      localStorage.setItem(PROFILE_BADGE_KEY, slug);
      renderNav(normPath(location.pathname));
      render();
      showToast(TEXT[state.lang].profileBadgeUpdated, "ok");
    }

    function renderNav(pathname) {
      const t = TEXT[state.lang];
      document.title = t.docTitle;
      document.documentElement.lang = state.lang;
      document.getElementById("brand-name").textContent = t.title;
      document.getElementById("brand-sub").textContent = t.region;
      document.getElementById("footer-note").textContent = t.footerNote;
      const footerAdmin = document.querySelector("footer button");
      if (footerAdmin) footerAdmin.textContent = t.adminPortal;
      document.getElementById("btn-bg").className = "lang-btn" + (state.lang === "bg" ? " active" : "");
      document.getElementById("btn-en").className = "lang-btn" + (state.lang === "en" ? " active" : "");

      const brandMark = document.querySelector(".brand-mark");
      if (brandMark) {
        const activePlace = getActiveProfilePlace();
        if (activePlace) {
          brandMark.style.borderColor = "#C69214";
          brandMark.title = t.activeProfilePrefix + tObj(activePlace, "nameBg", "nameEn");
          brandMark.innerHTML = '<img src="' + esc(getBadgeUrl(activePlace)) + '" alt="' + esc(tObj(activePlace, "nameBg", "nameEn")) + '" style="width:100%;height:100%;object-fit:cover;border-radius:999px;display:block;" />';
        } else {
          brandMark.style.borderColor = "var(--rose)";
          brandMark.title = t.title;
          brandMark.innerHTML = DEFAULT_BRAND_SVG;
        }
      }

      const items = [
        { path: "/", label: t.nav.discover },
        { path: "/map", label: t.nav.map },
        { path: "/routes", label: t.nav.routes },
        { path: "/passport", label: t.nav.passport },
      ];
      document.getElementById("nav-links").innerHTML = items.map(it => {
        const active = it.path === "/" ? pathname === "/" : pathname.startsWith(it.path);
        return \`<button class="nav-btn \${active ? "active" : ""}" onclick="navigate('\${it.path}')">\${it.label}</button>\`;
      }).join("");
    }

    function getFilteredPlaces() {
      return state.places.filter(p => {
        if (state.kind !== "all" && p.kind !== state.kind) return false;
        if (state.season !== "all" && !p.bestSeasons.includes(state.season) && !p.bestSeasons.includes("year_round")) return false;
        if (state.q) {
          const hay = (p.nameBg + " " + p.nameEn + " " + p.shortDescBg + " " + p.shortDescEn).toLowerCase();
          if (!hay.includes(state.q.toLowerCase())) return false;
        }
        return true;
      });
    }

    function renderDiscoverCardsHtml() {
      const t = TEXT[state.lang];
      const collectedSet = new Set(getPassport().map(s => s.code));
      const filtered = getFilteredPlaces();
      return filtered.map((p, idx) => {
        const got = p.stamp && collectedSet.has(p.stamp.code);
        const badgeClass = p.kind === "event" ? "pill-gold" : p.kind === "producer" ? "pill-royal" : "pill-rose";
        const fb = p.fallbackImage || "/images/cover-museum.svg";
        const thumb = p.thumbUrl || p.imageUrl;
        const loadAttrs = idx < 6 ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
        return \`
          <article class="card place-card" onclick="navigate('/places/\${p.slug}')">
            <div class="cover-wrap">
              <img src="\${thumb}" alt="\${esc(tObj(p,'nameBg','nameEn'))}" \${loadAttrs} decoding="async" onerror="this.onerror=null;this.src='\${fb}';" />
              <span class="pill \${badgeClass}" style="position:absolute;top:12px;left:12px;">\${t[p.kind]}</span>
              \${got ? \`<span class="pill pill-pine" style="position:absolute;top:12px;right:12px;">✓</span>\` : ""}
            </div>
            <div class="card-body">
              \${p.demoPhoto ? \`<div style="font-size:11px;font-weight:600;color:var(--ink-muted);">\${t.demoPhotoCaption}</div>\` : ""}
              \${p.eventDateRangeBg ? \`<div style="font-size:12px;font-weight:700;color:var(--gold);">\${esc(tObj(p,'eventDateRangeBg','eventDateRangeEn'))}</div>\` : ""}
              <h2 style="font-size:20px;">\${esc(tObj(p,'nameBg','nameEn'))}</h2>
              <p style="font-size:14px;color:var(--ink-muted);margin:0;">\${esc(tObj(p,'shortDescBg','shortDescEn'))}</p>
              \${!p.eventDateRangeBg ? \`<div class="best-time">\${esc(tObj(p,'bestTimeBg','bestTimeEn'))}</div>\` : \`<div class="best-time">\${esc(tObj(p,'addressBg','addressEn'))}</div>\`}
            </div>
          </article>
        \`;
      }).join("");
    }

    function updateDiscoverGrid() {
      const grid = document.getElementById("discover-grid");
      if (grid) grid.innerHTML = renderDiscoverCardsHtml();
      else render();
    }

    function renderDiscover() {
      const t = TEXT[state.lang];
      const collectedSet = new Set(getPassport().map(s => s.code));

      return \`
        <section class="card hero">
          <div style="flex:1 1 340px;max-width:640px;">
            <span class="pill pill-rose">\${t.region}</span>
            <h1 style="font-size:clamp(28px,4vw,44px);margin-top:12px;">\${t.title}</h1>
            <p style="color:var(--ink-muted);margin:12px 0 18px;">\${t.subtitle}</p>
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <button class="btn btn-primary" onclick="navigate('/map')">\${t.ctaMap}</button>
              <button class="btn btn-secondary" onclick="navigate('/passport')">\${t.ctaPassport}</button>
            </div>
          </div>
          <div class="card" style="padding:16px 22px;background:var(--bg-limestone);cursor:pointer;flex:0 1 auto;" onclick="navigate('/passport')">
            <div style="font-size:12px;color:var(--ink-muted);">\${t.collected}</div>
            <div style="font-family:var(--font-display);font-size:28px;font-weight:700;">\${collectedSet.size} / \${state.places.length}</div>
          </div>
        </section>

        <div class="filters-bar">
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            \${["all","landmark","event","producer"].map(k => \`
              <button class="chip \${state.kind === k ? "active" : ""}" onclick="state.kind='\${k}';render();">\${t[k]}</button>
            \`).join("")}
          </div>
          <input class="input" style="min-width:220px;flex:1 1 260px;max-width:100%;" type="search" value="\${esc(state.q)}" placeholder="\${t.search}" oninput="state.q=this.value;updateDiscoverGrid();" />
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
          \${["all","spring","summer","autumn","winter","year_round"].map(s => \`
            <button class="chip season \${state.season === s ? "active" : ""}" onclick="state.season='\${s}';render();">\${t.seasons[s]}</button>
          \`).join("")}
        </div>

        <section id="discover-grid" class="grid">
          \${renderDiscoverCardsHtml()}
        </section>
      \`;
    }

    function projectCoord(lat, lng) {
      const x = ((lng - 25.12) / (25.62 - 25.12)) * 740 + 30;
      const y = ((42.82 - lat) / (42.82 - 42.50)) * 440 + 30;
      return [Math.round(x), Math.round(y)];
    }

    let leafletMap = null;
    let routesLeafletMap = null;
    let detailLeafletMap = null;
    let routesMarkerBySlug = new Map();
    const routeLegsCache = new Map();
    let activeRouteTrack = null;
    let routePastLayer = null;
    let routeFutureLayer = null;
    let routePatchHalo = null;
    let routePatchCore = null;
    let routePatchArrow = null;
    let routePointerMarker = null;
    let routePlayTimer = null;

    function stopRoutePlay() {
      if (routePlayTimer) {
        clearInterval(routePlayTimer);
        routePlayTimer = null;
      }
      state.routePlaying = false;
      const btn = document.getElementById("route-play-btn");
      if (btn) btn.textContent = TEXT[state.lang].playRouteBtn;
    }

    function destroyMaps() {
      stopRoutePlay();
      activeRouteTrack = null;
      routePastLayer = null;
      routeFutureLayer = null;
      routePatchHalo = null;
      routePatchCore = null;
      routePatchArrow = null;
      routePointerMarker = null;
      if (leafletMap) { try { leafletMap.stop(); leafletMap.remove(); } catch {} leafletMap = null; }
      if (routesLeafletMap) { try { routesLeafletMap.stop(); routesLeafletMap.remove(); } catch {} routesLeafletMap = null; }
      if (detailLeafletMap) { try { detailLeafletMap.stop(); detailLeafletMap.remove(); } catch {} detailLeafletMap = null; }
      routesMarkerBySlug = new Map();
    }

    function kindPinColor(kind) {
      if (kind === "event") return "#C69214";
      if (kind === "producer") return "#1B4B8A";
      return "#B31B2C";
    }

    function routeColor(routeId) {
      return routeId === "r2" ? "#1B4B8A" : "#B31B2C";
    }

    function buildRouteGoogleMapsUrl(stops) {
      if (!stops || stops.length === 0) return "https://www.google.com/maps";
      const dest = stops[stops.length - 1].lat + "," + stops[stops.length - 1].lng;
      const waypoints = stops.slice(0, -1).map(s => s.lat + "," + s.lng).join("|");
      return "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(dest) + (waypoints ? "&waypoints=" + encodeURIComponent(waypoints) : "") + "&travelmode=driving&dir_action=navigate";
    }

    function buildLegGoogleMapsUrl(leg) {
      if (!leg || !leg.from || !leg.to) return "https://www.google.com/maps";
      return "https://www.google.com/maps/dir/?api=1&origin=" + encodeURIComponent(leg.from.lat + "," + leg.from.lng) + "&destination=" + encodeURIComponent(leg.to.lat + "," + leg.to.lng) + "&travelmode=" + (leg.isWalk ? "walking" : "driving") + "&dir_action=navigate";
    }

    function createNumberedPinIcon(num, color, got) {
      const ring = got ? "#C69214" : "#FFFFFF";
      return L.divIcon({
        className: "k365-pin-wrap",
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        html: \`<div style="width:32px;height:32px;border-radius:999px;background:\${color};border:3px solid \${ring};box-shadow:0 3px 10px rgba(0,0,0,0.32);display:flex;align-items:center;justify-content:center;color:#FFF;font-weight:700;font-size:13px;">\${num}</div>\`,
      });
    }

    function renderCompactPopupHtml(p, badgeLabel, badgeColor) {
      const t = TEXT[state.lang];
      return \`
        <div style="font-family:var(--font-sans);padding:11px 12px;">
          \${badgeLabel ? \`<div style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;color:#FFF;background:\${badgeColor || '#B31B2C'};margin-bottom:5px;">\${esc(badgeLabel)}</div>\` : ""}
          <div style="font-weight:700;font-size:13.5px;color:#221E1C;line-height:1.3;">\${esc(tObj(p,'nameBg','nameEn'))}</div>
          <div style="font-size:11.5px;color:#625A53;margin:4px 0 8px;line-height:1.35;">\${esc(tObj(p,'addressBg','addressEn'))}</div>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-primary" style="flex:1;padding:6px 10px;font-size:12px;" onclick="navigate('/places/\${p.slug}')">\${t.readMore} →</button>
            <a class="btn btn-gmaps" style="padding:6px 9px;font-size:11.5px;" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=\${p.lat},\${p.lng}&dir_action=navigate">Maps ↗</a>
          </div>
        </div>
      \`;
    }

    function formatDist(meters) {
      const t = TEXT[state.lang];
      if (!Number.isFinite(meters) || meters <= 0) return "";
      if (meters >= 1000) return (meters / 1000).toFixed(1) + " " + t.kmUnit;
      return Math.round(meters / 10) * 10 + " " + t.mUnit;
    }

    function formatOsrmStep(step) {
      const man = step.maneuver || {};
      const typ = man.type || "turn";
      const mod = man.modifier || "straight";
      const street = step.name ? step.name.trim() : "";
      const exitNum = man.exit || 1;
      let icon = "↑";
      let bg = "Продължете направо";
      let en = "Continue straight";

      if (typ === "depart") {
        icon = "▶";
        bg = "Тръгнете";
        en = "Start driving";
      } else if (typ === "arrive") {
        icon = "⚑";
        bg = "Пристигане на спирката";
        en = "Arrive at stop";
      } else if (typ === "roundabout" || typ === "rotary") {
        icon = "↻";
        bg = "На кръговото излезте на " + exitNum + "-ия изход";
        en = "At the roundabout take exit " + exitNum;
      } else if (mod === "left") {
        icon = "↰";
        bg = typ === "fork" ? "Дръжте вляво" : "Завийте наляво";
        en = typ === "fork" ? "Keep left at fork" : "Turn left";
      } else if (mod === "slight left") {
        icon = "↖";
        bg = "Завийте леко наляво";
        en = "Keep slight left";
      } else if (mod === "sharp left") {
        icon = "↰";
        bg = "Остър завой наляво";
        en = "Sharp left turn";
      } else if (mod === "right") {
        icon = "↱";
        bg = typ === "fork" ? "Дръжте вдясно" : "Завийте надясно";
        en = typ === "fork" ? "Keep right at fork" : "Turn right";
      } else if (mod === "slight right") {
        icon = "↗";
        bg = "Завийте леко надясно";
        en = "Keep slight right";
      } else if (mod === "sharp right") {
        icon = "↱";
        bg = "Остър завой надясно";
        en = "Sharp right turn";
      } else if (mod === "uturn") {
        icon = "↶";
        bg = "Обратен завой";
        en = "Make a U-turn";
      }

      if (street && typ !== "arrive") {
        bg += " по „" + street + "“";
        en += " onto " + street;
      }
      return { icon, textBg: bg, textEn: en, distM: step.distance || 0 };
    }

    function extractLegCoordsAndSteps(osrmLeg, fallbackFrom, fallbackTo) {
      const coords = [];
      const steps = [];
      (osrmLeg.steps || []).forEach((st, i, arr) => {
        const raw = (st.geometry && st.geometry.coordinates) || [];
        raw.forEach(c => {
          const pt = [c[1], c[0]];
          const last = coords[coords.length - 1];
          if (!last || last[0] !== pt[0] || last[1] !== pt[1]) coords.push(pt);
        });
        if (st.distance >= 25 || (st.maneuver && st.maneuver.type === "arrive" && i === arr.length - 1)) {
          steps.push(formatOsrmStep(st));
        }
      });
      if (coords.length < 2) {
        coords.push([fallbackFrom.lat, fallbackFrom.lng], [fallbackTo.lat, fallbackTo.lng]);
      }
      return { coords, steps, distanceM: osrmLeg.distance || 0, durationSec: osrmLeg.duration || 0 };
    }

    async function fetchOsrmSegment(stopsArr) {
      const coordStr = stopsArr.map(p => p.lng + "," + p.lat).join(";");
      try {
        const res = await fetch("https://router.project-osrm.org/route/v1/driving/" + coordStr + "?overview=full&geometries=geojson&steps=true");
        if (!res.ok) return null;
        const data = await res.json();
        return data && data.routes && data.routes[0] ? data.routes[0] : null;
      } catch {
        return null;
      }
    }

    async function ensureRouteLegs(route) {
      if (routeLegsCache.has(route.id)) return routeLegsCache.get(route.id);
      const stops = route.stopSlugs.map(sl => state.places.find(p => p.slug === sl)).filter(Boolean);
      const legs = [];

      if (route.id === "r1" && stops.length === 5) {
        // Split Route 1 around pedestrian downtown (Art Gallery -> Iskra) to prevent downtown 1-way car loops
        const [partA, partB] = await Promise.all([
          fetchOsrmSegment([stops[0], stops[1], stops[2]]),
          fetchOsrmSegment([stops[3], stops[4]]),
        ]);
        const leg0Data = partA && partA.legs && partA.legs[0]
          ? extractLegCoordsAndSteps(partA.legs[0], stops[0], stops[1])
          : { coords: [[stops[0].lat, stops[0].lng], [stops[1].lat, stops[1].lng]], steps: [], distanceM: 0, durationSec: 0 };
        leg0Data.steps.unshift({
          icon: "🥾",
          textBg: "Слезте пеша от Мегалита до с. Бузовград (2.4 км), след което потеглете с кола към Казанлък.",
          textEn: "Walk 2.4 km down from Buzovgrad Megalith to your car, then drive toward Kazanlak.",
          distM: 2400,
        });
        legs.push({ idx: 0, from: stops[0], to: stops[1], isWalk: false, ...leg0Data });

        const leg1Data = partA && partA.legs && partA.legs[1]
          ? extractLegCoordsAndSteps(partA.legs[1], stops[1], stops[2])
          : { coords: [[stops[1].lat, stops[1].lng], [stops[2].lat, stops[2].lng]], steps: [], distanceM: 0, durationSec: 0 };
        legs.push({ idx: 1, from: stops[1], to: stops[2], isWalk: false, ...leg1Data });

        // Pedestrian leg 3 -> 4 (Kazanlak Art Gallery -> Iskra Museum)
        legs.push({
          idx: 2,
          from: stops[2],
          to: stops[3],
          isWalk: true,
          distanceM: 220,
          durationSec: 180,
          coords: [[stops[2].lat, stops[2].lng], [stops[3].lat, stops[3].lng]],
          steps: [{
            icon: "🚶",
            textBg: "Оставете автомобила паркиран в центъра и минете пеша (~220 м, 3 мин.) от Художествената галерия до Исторически музей „Искра“.",
            textEn: "Leave the car parked centrally and walk (~220 m, 3 min) along the pedestrian zone from the Art Gallery to Iskra Museum.",
            distM: 220,
          }],
        });

        const leg3Data = partB && partB.legs && partB.legs[0]
          ? extractLegCoordsAndSteps(partB.legs[0], stops[3], stops[4])
          : { coords: [[stops[3].lat, stops[3].lng], [stops[4].lat, stops[4].lng]], steps: [], distanceM: 0, durationSec: 0 };
        legs.push({ idx: 3, from: stops[3], to: stops[4], isWalk: false, ...leg3Data });
      } else {
        const osrmRoute = await fetchOsrmSegment(stops);
        for (let i = 0; i < stops.length - 1; i++) {
          const osrmLeg = osrmRoute && osrmRoute.legs && osrmRoute.legs[i];
          const data = osrmLeg
            ? extractLegCoordsAndSteps(osrmLeg, stops[i], stops[i + 1])
            : { coords: [[stops[i].lat, stops[i].lng], [stops[i + 1].lat, stops[i + 1].lng]], steps: [], distanceM: 0, durationSec: 0 };
          legs.push({ idx: i, from: stops[i], to: stops[i + 1], isWalk: false, ...data });
        }
      }

      routeLegsCache.set(route.id, legs);
      return legs;
    }

    function addDirectionArrow(mapInstance, latlngs, color, opacity) {
      if (!latlngs || latlngs.length < 2) return null;
      const midIdx = Math.max(0, Math.min(latlngs.length - 2, Math.floor((latlngs.length - 1) * 0.52)));
      const p1 = latlngs[midIdx];
      const p2 = latlngs[midIdx + 1];
      const dx = (p2[1] - p1[1]) * Math.cos((p1[0] * Math.PI) / 180);
      const dy = p2[0] - p1[0];
      if (Math.abs(dx) < 1e-7 && Math.abs(dy) < 1e-7) return null;
      const deg = (Math.atan2(-dy, dx) * 180) / Math.PI;
      const midLat = (p1[0] + p2[0]) / 2;
      const midLng = (p1[1] + p2[1]) / 2;
      const icon = L.divIcon({
        className: "k365-pin-wrap",
        iconSize: [22, 22],
        iconAnchor: [11, 11],
        html: \`<div style="width:22px;height:22px;border-radius:999px;background:#FFF;border:2px solid \${color};opacity:\${opacity};display:flex;align-items:center;justify-content:center;box-shadow:0 2px 5px rgba(0,0,0,0.22);transform:rotate(\${deg.toFixed(1)}deg);"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="\${color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"></polyline></svg></div>\`,
      });
      return L.marker([midLat, midLng], { icon, interactive: false }).addTo(mapInstance);
    }

    function focusRouteStop(slug) {
      const entry = routesMarkerBySlug.get(slug);
      if (!entry || !routesLeafletMap) return;
      routesLeafletMap.setView(entry.marker.getLatLng(), Math.max(routesLeafletMap.getZoom(), 14), { animate: false });
      entry.marker.openPopup();
    }

    function selectRouteLeg(idx) {
      stopRoutePlay();
      state.activeLegIdx = idx;
      if (idx >= 0 && activeRouteTrack && activeRouteTrack.legStartFracs[idx] != null) {
        state.routeProgress = activeRouteTrack.legStartFracs[idx];
      }
      render();
    }

    function haversineM(a, b) {
      const toRad = d => (d * Math.PI) / 180;
      const dLat = toRad(b[0] - a[0]);
      const dLng = toRad(b[1] - a[1]);
      const s = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
      return 6371000 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
    }

    function headingDeg(a, b) {
      const dx = (b[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180);
      const dy = b[0] - a[0];
      if (Math.abs(dx) < 1e-8 && Math.abs(dy) < 1e-8) return 0;
      return (Math.atan2(-dy, dx) * 180) / Math.PI;
    }

    function buildRouteTrack(route, legs) {
      const baseColor = routeColor(route.id);
      const pts = [];
      const legRanges = [];
      let cumM = 0;
      legs.forEach((leg, li) => {
        const coords = leg.coords && leg.coords.length >= 2 ? leg.coords : [[leg.from.lat, leg.from.lng], [leg.to.lat, leg.to.lng]];
        const startIdx = pts.length;
        const startM = cumM;
        const clr = leg.isWalk ? "#2B6249" : baseColor;
        for (let i = 0; i < coords.length; i++) {
          const cur = coords[i];
          if (i > 0) cumM += haversineM(coords[i - 1], cur);
          pts.push({ lat: cur[0], lng: cur[1], cumM, legIdx: li, color: clr, isWalk: Boolean(leg.isWalk) });
        }
        legRanges.push({ legIdx: li, leg, startIdx, endIdx: pts.length - 1, startM, endM: cumM, color: clr });
      });
      const totalM = Math.max(1, cumM);
      const legStartFracs = legRanges.map(r => r.startM / totalM);
      const stopFracs = legStartFracs.concat([1]);
      return { pts, legRanges, legStartFracs, stopFracs, totalM, baseColor, routeDistanceKm: Number(route.distanceKm) || 0 };
    }

    function updateRoutePointer(frac) {
      if (!activeRouteTrack || !routesLeafletMap) return;
      const clamped = Math.max(0, Math.min(1, Number(frac) || 0));
      state.routeProgress = clamped;
      const track = activeRouteTrack;
      const pts = track.pts;
      if (pts.length < 2) return;
      const targetM = clamped * track.totalM;

      let segIdx = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        if (pts[i].cumM <= targetM) segIdx = i;
        else break;
      }
      const pA = pts[segIdx];
      const pB = pts[segIdx + 1] || pA;
      const segSpan = Math.max(0.0001, pB.cumM - pA.cumM);
      const localT = Math.max(0, Math.min(1, (targetM - pA.cumM) / segSpan));
      const pLat = pA.lat + (pB.lat - pA.lat) * localT;
      const pLng = pA.lng + (pB.lng - pA.lng) * localT;
      const deg = headingDeg([pA.lat, pA.lng], [pB.lat, pB.lng]);

      const curRange = track.legRanges[pA.legIdx] || track.legRanges[track.legRanges.length - 1];
      const patchColor = curRange ? curRange.color : track.baseColor;

      const pastCoords = pts.slice(0, segIdx + 1).map(pt => [pt.lat, pt.lng]);
      pastCoords.push([pLat, pLng]);

      const patchEnd = curRange ? curRange.endIdx : pts.length - 1;
      const patchCoords = [[pLat, pLng]];
      for (let i = segIdx + 1; i <= patchEnd; i++) {
        patchCoords.push([pts[i].lat, pts[i].lng]);
      }

      const futureCoords = [];
      for (let i = patchEnd; i < pts.length; i++) {
        futureCoords.push([pts[i].lat, pts[i].lng]);
      }

      if (routePastLayer) routePastLayer.setLatLngs(pastCoords);
      if (routeFutureLayer) routeFutureLayer.setLatLngs(futureCoords);
      if (routePatchHalo) routePatchHalo.setLatLngs(patchCoords);
      if (routePatchCore) {
        routePatchCore.setStyle({ color: patchColor });
        routePatchCore.setLatLngs(patchCoords);
      }

      if (routePatchArrow) {
        try { routesLeafletMap.removeLayer(routePatchArrow); } catch {}
        routePatchArrow = null;
      }
      if (patchCoords.length >= 2) {
        routePatchArrow = addDirectionArrow(routesLeafletMap, patchCoords, patchColor, 1);
      }

      if (routePointerMarker) {
        routePointerMarker.setLatLng([pLat, pLng]);
        const el = routePointerMarker.getElement();
        const arrowEl = el ? el.querySelector(".ptr-rot") : null;
        if (arrowEl) {
          arrowEl.style.background = patchColor;
          arrowEl.style.transform = "rotate(" + deg.toFixed(1) + "deg)";
        }
      }

      if (routesLeafletMap && routesLeafletMap.getBounds && !routesLeafletMap.getBounds().pad(-0.12).contains([pLat, pLng])) {
        routesLeafletMap.panTo([pLat, pLng], { animate: false });
      }

      const t = TEXT[state.lang];
      const pct = Math.round(clamped * 100);
      const kmNow = (targetM / 1000).toFixed(1);
      const kmAll = (track.totalM / 1000).toFixed(1);
      const hudStage = document.getElementById("route-hud-stage");
      const hudFromTo = document.getElementById("route-hud-from-to");
      const hudDist = document.getElementById("route-hud-dist");
      const hudLegGmaps = document.getElementById("route-hud-leg-gmaps");
      if (hudStage && curRange) {
        hudStage.textContent = t.stageLabel + " " + (curRange.legIdx + 1) + "→" + (curRange.legIdx + 2) + " • " + (curRange.leg.isWalk ? t.walkBadge : t.driveBadge);
        hudStage.className = "pill " + (curRange.leg.isWalk ? "pill-pine" : track.baseColor === "#1B4B8A" ? "pill-royal" : "pill-rose");
      }
      if (hudFromTo && curRange) {
        hudFromTo.textContent = tObj(curRange.leg.from, "nameBg", "nameEn") + " → " + tObj(curRange.leg.to, "nameBg", "nameEn");
      }
      if (hudDist) {
        let distText = kmNow + " / " + kmAll + " " + t.kmUnit + " (" + pct + "%)";
        if (track.routeDistanceKm && Math.abs(track.routeDistanceKm - Number(kmAll)) > 3) {
          distText += " • " + t.roundTripLabel + ": " + track.routeDistanceKm + " " + t.kmUnit;
        }
        hudDist.textContent = distText;
      }
      if (hudLegGmaps && curRange) {
        hudLegGmaps.href = "https://www.google.com/maps/dir/?api=1&origin=" + curRange.leg.from.lat + "," + curRange.leg.from.lng + "&destination=" + curRange.leg.to.lat + "," + curRange.leg.to.lng + "&travelmode=" + (curRange.leg.isWalk ? "walking" : "driving") + "&dir_action=navigate";
      }
    }

    function onRouteSliderInput(val) {
      stopRoutePlay();
      updateRoutePointer(Number(val) / 1000);
    }

    function jumpRouteStop(dir) {
      stopRoutePlay();
      if (!activeRouteTrack) return;
      const fracs = activeRouteTrack.stopFracs;
      const cur = state.routeProgress || 0;
      let target = cur;
      if (dir > 0) {
        const next = fracs.find(f => f > cur + 0.015);
        target = next !== undefined ? next : 1;
      } else {
        const prev = fracs.slice().reverse().find(f => f < cur - 0.015);
        target = prev !== undefined ? prev : 0;
      }
      const slider = document.getElementById("route-progress-slider");
      if (slider) slider.value = String(Math.round(target * 1000));
      updateRoutePointer(target);
    }

    function toggleRoutePlay() {
      if (state.routePlaying) {
        stopRoutePlay();
        return;
      }
      if (!activeRouteTrack) return;
      if ((state.routeProgress || 0) >= 0.995) state.routeProgress = 0;
      state.routePlaying = true;
      const btn = document.getElementById("route-play-btn");
      if (btn) btn.textContent = TEXT[state.lang].pauseRouteBtn;
      routePlayTimer = setInterval(() => {
        if (!state.routePlaying || !activeRouteTrack) { stopRoutePlay(); return; }
        let next = (state.routeProgress || 0) + 0.008;
        if (next >= 1) {
          next = 1;
          updateRoutePointer(1);
          const slider = document.getElementById("route-progress-slider");
          if (slider) slider.value = "1000";
          stopRoutePlay();
          return;
        }
        const slider = document.getElementById("route-progress-slider");
        if (slider) slider.value = String(Math.round(next * 1000));
        updateRoutePointer(next);
      }, 65);
    }

    function renderMapPreviewHtml(selected) {
      if (!selected) return "";
      const t = TEXT[state.lang];
      const collectedSet = new Set(getPassport().map(s => s.code));
      const got = selected.stamp && collectedSet.has(selected.stamp.code);
      const fb = selected.fallbackImage || "/images/cover-museum.svg";
      return \`
        <div class="cover-wrap" style="border-radius:12px;">
          <img src="\${selected.thumbUrl || selected.imageUrl}" alt="\${esc(tObj(selected,'nameBg','nameEn'))}" decoding="async" onerror="this.onerror=null;this.src='\${fb}';" />
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <span class="pill \${selected.kind === 'event' ? 'pill-gold' : selected.kind === 'producer' ? 'pill-royal' : 'pill-rose'}">\${t[selected.kind]}</span>
          \${got ? \`<span class="pill pill-pine">\${t.collectedStatus}</span>\` : ""}
        </div>
        <h2 style="font-size:21px;">\${esc(tObj(selected,'nameBg','nameEn'))}</h2>
        <p style="font-size:14px;color:var(--ink-muted);margin:0;">\${esc(tObj(selected,'shortDescBg','shortDescEn'))}</p>
        <div style="background:var(--gold-soft);padding:10px 12px;border-radius:10px;font-size:12px;">
          <strong>\${t.bestTime}:</strong> \${esc(tObj(selected,'bestTimeBg','bestTimeEn'))}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;">
          <button class="btn btn-primary" style="flex:1 1 120px;" onclick="navigate('/places/\${selected.slug}')">\${t.readMore}</button>
          <a class="btn btn-gmaps" style="padding:10px 14px;" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=\${selected.lat},\${selected.lng}&dir_action=navigate">🧭 \${t.directionsBtn}</a>
          <a class="btn btn-secondary" style="padding:10px 12px;" target="_blank" rel="noopener" href="https://waze.com/ul?ll=\${selected.lat},\${selected.lng}&navigate=yes">\${t.wazeBtn} ↗</a>
        </div>
      \`;
    }

    function initMainLeafletMap() {
      const container = document.getElementById("kazanlak-leaflet-map");
      if (!container) return;
      const collectedSet = new Set(getPassport().map(s => s.code));
      const mapPlaces = state.places.filter(p => state.kind === "all" || p.kind === state.kind);

      if (!window.L) {
        container.innerHTML = renderFallbackSvgMap(mapPlaces, null, collectedSet);
        return;
      }

      const bounds = L.latLngBounds([42.40, 25.05], [42.92, 25.70]);
      leafletMap = L.map(container, {
        center: [42.65, 25.38],
        zoom: 12,
        minZoom: 11,
        maxZoom: 17,
        maxBounds: bounds,
        maxBoundsViscosity: 0.85,
        zoomAnimation: false,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 18,
      }).addTo(leafletMap);

      mapPlaces.forEach(p => {
        const color = kindPinColor(p.kind);
        const got = p.stamp && collectedSet.has(p.stamp.code);
        const isSel = state.selectedPlaceId === p.id;
        const size = isSel ? 32 : 26;
        const ring = got ? "#C69214" : "#FFFFFF";
        const inner = got
          ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#FFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>'
          : '<span style="width:7px;height:7px;border-radius:999px;background:#FFF;display:block;"></span>';

        const icon = L.divIcon({
          className: "k365-pin-wrap",
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
          html: \`<div style="width:\${size}px;height:\${size}px;border-radius:999px;background:\${color};border:3px solid \${ring};box-shadow:0 3px 10px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;">\${inner}</div>\`,
        });

        const marker = L.marker([p.lat, p.lng], { icon }).addTo(leafletMap);
        marker.bindPopup(renderCompactPopupHtml(p, "", ""), { maxWidth: 230, autoPanPaddingTopLeft: [24, 56], autoPanPaddingBottomRight: [24, 24] });
        marker.on("click", () => {
          state.selectedPlaceId = p.id;
          const panel = document.getElementById("map-preview-panel");
          if (panel) panel.innerHTML = renderMapPreviewHtml(p);
        });
      });

      if (mapPlaces.length >= 2) {
        leafletMap.fitBounds(L.latLngBounds(mapPlaces.map(p => [p.lat, p.lng])), { padding: [36, 36], animate: false });
      }
    }

    function renderFallbackSvgMap(mapPlaces, activeRoute, collectedSet) {
      let polyline = "";
      if (activeRoute) {
        const pts = activeRoute.stopSlugs
          .map(sl => state.places.find(p => p.slug === sl))
          .filter(Boolean)
          .map(p => projectCoord(p.lat, p.lng).join(","))
          .join(" ");
        if (pts) polyline = \`<polyline points="\${pts}" fill="none" stroke="#B31B2C" stroke-width="4" stroke-dasharray="8 6" />\`;
      }
      const [kopX, kopY] = projectCoord(42.6105, 25.312);
      const [kazX, kazY] = projectCoord(42.6194, 25.393);
      const [enX, enY] = projectCoord(42.6695, 25.408);
      const [shX, shY] = projectCoord(42.7486, 25.3219);
      return \`<svg viewBox="0 0 800 500" style="width:100%;height:100%;display:block;">
        <rect width="800" height="500" fill="#E9EFE7"/>
        <path d="M0 130 Q260 65 520 115 T800 95 L800 0 L0 0 Z" fill="#D4E0D2"/>
        <ellipse cx="\${kopX}" cy="\${kopY}" rx="42" ry="18" fill="#8CC0D8" opacity="0.7"/>
        <text x="\${kopX}" y="\${kopY + 30}" text-anchor="middle" font-size="11" fill="#5F564F">Копринка</text>
        <text x="\${kazX + 14}" y="\${kazY + 22}" font-size="12" fill="#221E1C" font-weight="700">Казанлък</text>
        <text x="\${enX + 14}" y="\${enY + 4}" font-size="11" fill="#5F564F">Енина</text>
        <text x="\${shX + 14}" y="\${shY + 4}" font-size="11" fill="#5F564F" font-weight="600">връх Шипка</text>
        \${polyline}
        \${mapPlaces.map(p => {
          const [cx, cy] = projectCoord(p.lat, p.lng);
          const color = kindPinColor(p.kind);
          const got = p.stamp && collectedSet.has(p.stamp.code);
          return \`<circle style="cursor:pointer;" onclick="state.selectedPlaceId='\${p.id}';const el=document.getElementById('map-preview-panel');if(el)el.innerHTML=renderMapPreviewHtml(state.places.find(x=>x.id==='\${p.id}'));" cx="\${cx}" cy="\${cy}" r="11" fill="\${color}" stroke="\${got ? '#C69214' : '#FFF'}" stroke-width="3"/>\`;
        }).join("")}
      </svg>\`;
    }

    function renderMap() {
      const t = TEXT[state.lang];
      const mapPlaces = state.places.filter(p => state.kind === "all" || p.kind === state.kind);
      const selected = mapPlaces.find(p => p.id === state.selectedPlaceId) || mapPlaces[0] || state.places[0];

      return \`
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:14px;align-items:flex-end;">
          <div>
            <h1 style="font-size:32px;">\${t.mapTitle}</h1>
            <p style="margin:4px 0 0;color:var(--ink-muted);font-size:14px;">\${t.mapSub}</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            \${["all","landmark","event","producer"].map(k => {
              const dotClr = k === "landmark" ? "#B31B2C" : k === "event" ? "#C69214" : k === "producer" ? "#1B4B8A" : "";
              return \`
                <button class="chip \${state.kind === k ? "active" : ""}" style="display:inline-flex;align-items:center;gap:7px;" onclick="state.kind='\${k}';render();">
                  \${dotClr ? \`<span class="route-dot" style="background:\${state.kind === k ? '#FFF' : dotClr};"></span>\` : ""}\${t[k]}
                </button>
              \`;
            }).join("")}
          </div>
        </div>

        <div class="map-grid">
          <div id="kazanlak-leaflet-map" class="map-canvas"></div>
          <aside id="map-preview-panel" class="card" style="padding:18px;display:flex;flex-direction:column;gap:12px;">
            \${renderMapPreviewHtml(selected)}
          </aside>
        </div>
      \`;
    }

    function renderTurnsPanelHtml(route) {
      const t = TEXT[state.lang];
      const legs = routeLegsCache.get(route.id);
      if (!legs) return \`<div style="font-size:13px;color:var(--ink-muted);padding:12px 0;">\${t.loadingTurns}</div>\`;
      const leg = legs[state.activeLegIdx];
      if (!leg) return "";
      const color = routeColor(route.id);
      const durMin = Math.max(1, Math.round(leg.durationSec / 60));
      return \`
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <span class="pill \${leg.isWalk ? 'pill-pine' : route.id === 'r2' ? 'pill-royal' : 'pill-rose'}">\${t.stageLabel} \${leg.idx + 1}→\${leg.idx + 2} • \${leg.isWalk ? t.walkBadge : t.driveBadge}</span>
          <span style="font-size:12px;font-weight:700;color:var(--ink-muted);">\${formatDist(leg.distanceM)} • ~\${durMin} \${t.minUnit}</span>
        </div>
        <div style="font-size:13px;font-weight:700;color:\${color};line-height:1.35;">
          \${esc(tObj(leg.from,'nameBg','nameEn'))} → \${esc(tObj(leg.to,'nameBg','nameEn'))}
        </div>
        <div class="turn-list">
          \${leg.steps.map(st => \`
            <div class="turn-item">
              <span class="turn-icon">\${st.icon}</span>
              <div style="flex:1;min-width:0;">\${esc(state.lang === 'bg' ? st.textBg : st.textEn)}</div>
              \${st.distM > 0 ? \`<span style="font-size:11px;font-weight:700;color:var(--ink-muted);flex-shrink:0;">\${formatDist(st.distM)}</span>\` : ""}
            </div>
          \`).join("")}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <a class="btn btn-gmaps" style="flex:1;font-size:12.5px;padding:8px 12px;" target="_blank" rel="noopener" href="\${buildLegGoogleMapsUrl(leg)}">🧭 \${t.driveStageGmaps} ↗</a>
          <button class="chip" style="font-size:12px;" onclick="selectRouteLeg(-1)">\${t.backToAllStops}</button>
        </div>
      \`;
    }

    async function initRoutesLeafletMap() {
      const container = document.getElementById("routes-leaflet-map");
      if (!container || !window.L) return;
      const mapRef = container;
      const collectedSet = new Set(getPassport().map(s => s.code));
      const activeRoutes =
        state.routesMapView === "both"
          ? state.routes
          : state.routes.filter(r => r.id === state.routesMapView);

      const bounds = L.latLngBounds([42.40, 25.05], [42.92, 25.70]);
      routesLeafletMap = L.map(container, {
        center: [42.65, 25.38],
        zoom: 12,
        minZoom: 11,
        maxZoom: 17,
        maxBounds: bounds,
        maxBoundsViscosity: 0.85,
        zoomAnimation: false,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 18,
      }).addTo(routesLeafletMap);

      routesMarkerBySlug = new Map();
      const allStopCoords = [];
      const slugUseCount = new Map();
      if (state.routesMapView === "both") {
        activeRoutes.forEach(rt => (rt.stopSlugs || []).forEach(sl => slugUseCount.set(sl, (slugUseCount.get(sl) || 0) + 1)));
      }
      activeRoutes.forEach(route => {
        const color = routeColor(route.id);
        const stops = route.stopSlugs.map(sl => state.places.find(p => p.slug === sl)).filter(Boolean);
        stops.forEach((p, idx) => {
          allStopCoords.push([p.lat, p.lng]);
          const got = p.stamp && collectedSet.has(p.stamp.code);
          const icon = createNumberedPinIcon(idx + 1, color, got);
          const routeNumLabel = (state.lang === "bg" ? "Маршрут " : "Route ") + (route.id === "r2" ? "2" : "1") + " • #" + (idx + 1);
          const isSharedBoth = state.routesMapView === "both" && (slugUseCount.get(p.slug) || 0) > 1;
          const pinLng = isSharedBoth ? p.lng + (route.id === "r2" ? 0.0018 : -0.0018) : p.lng;
          const marker = L.marker([p.lat, pinLng], { icon }).addTo(routesLeafletMap);
          marker.bindPopup(renderCompactPopupHtml(p, routeNumLabel, color), { maxWidth: 230, autoPanPaddingTopLeft: [24, 56], autoPanPaddingBottomRight: [24, 24] });
          routesMarkerBySlug.set(p.slug, { marker, routeId: route.id });
        });
      });

      const legLayers = [];
      // Render instant straight fallback lines first while OSRM legs load
      activeRoutes.forEach(route => {
        const color = routeColor(route.id);
        const stops = route.stopSlugs.map(sl => state.places.find(p => p.slug === sl)).filter(Boolean);
        for (let i = 0; i < stops.length - 1; i++) {
          const isFocused = state.routesMapView === "both" || state.activeLegIdx === -1 || state.activeLegIdx === i;
          const lyr = L.polyline([[stops[i].lat, stops[i].lng], [stops[i + 1].lat, stops[i + 1].lng]], {
            color, weight: isFocused ? 4 : 2.5, opacity: isFocused ? 0.72 : 0.2, dashArray: "6 6",
          }).addTo(routesLeafletMap);
          legLayers.push(lyr);
        }
      });
      if (allStopCoords.length >= 2) {
        routesLeafletMap.fitBounds(L.latLngBounds(allStopCoords), { padding: [52, 52], animate: false });
      }

      const legsByRoute = await Promise.all(activeRoutes.map(r => ensureRouteLegs(r)));
      if (!routesLeafletMap || routesLeafletMap._container !== mapRef || !document.body.contains(mapRef)) return;

      legLayers.forEach(l => routesLeafletMap.removeLayer(l));
      let focusCoords = null;

      if (state.routesMapView === "both") {
        activeRoutes.forEach((route, rIdx) => {
          const color = routeColor(route.id);
          const legs = legsByRoute[rIdx] || [];
          legs.forEach(leg => {
            L.polyline(leg.coords, { color: leg.isWalk ? "#2B6249" : color, weight: 4, opacity: 0.85, dashArray: leg.isWalk ? "5 7" : null }).addTo(routesLeafletMap);
            addDirectionArrow(routesLeafletMap, leg.coords, leg.isWalk ? "#2B6249" : color, 0.92);
          });
        });
      } else {
        const activeSingle = activeRoutes[0];
        const legs = legsByRoute[0] || [];
        if (activeSingle && legs.length) {
          activeRouteTrack = buildRouteTrack(activeSingle, legs);
          const clr = activeRouteTrack.baseColor;
          routePastLayer = L.polyline([], { color: clr, weight: 3.2, opacity: 0.3, dashArray: "4 7" }).addTo(routesLeafletMap);
          routeFutureLayer = L.polyline([], { color: clr, weight: 2.6, opacity: 0.16, dashArray: "6 6" }).addTo(routesLeafletMap);
          routePatchHalo = L.polyline([], { color: "#FFFFFF", weight: 10, opacity: 0.95, lineCap: "round" }).addTo(routesLeafletMap);
          routePatchCore = L.polyline([], { color: clr, weight: 5.8, opacity: 1, lineCap: "round" }).addTo(routesLeafletMap);

          const ptrIcon = L.divIcon({
            className: "k365-pin-wrap",
            iconSize: [34, 34],
            iconAnchor: [17, 17],
            html: '<div class="ptr-rot" style="width:34px;height:34px;border-radius:999px;background:' + clr + ';border:3px solid #FFFFFF;box-shadow:0 3px 12px rgba(0,0,0,0.42);display:flex;align-items:center;justify-content:center;"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 5 16 12 9 19"></polyline></svg></div>',
          });
          const p0 = activeRouteTrack.pts[0];
          routePointerMarker = L.marker([p0.lat, p0.lng], { icon: ptrIcon, zIndexOffset: 900 }).addTo(routesLeafletMap);

          const initFrac = state.activeLegIdx >= 0 && activeRouteTrack.legStartFracs[state.activeLegIdx] != null
            ? activeRouteTrack.legStartFracs[state.activeLegIdx]
            : (state.routeProgress || 0);
          const slider = document.getElementById("route-progress-slider");
          if (slider) slider.value = String(Math.round(initFrac * 1000));
          updateRoutePointer(initFrac);

          if (state.activeLegIdx !== -1 && legs[state.activeLegIdx]) {
            focusCoords = legs[state.activeLegIdx].coords;
          }
        }
      }

      if (focusCoords && focusCoords.length >= 2) {
        routesLeafletMap.fitBounds(L.latLngBounds(focusCoords), { padding: [54, 54], maxZoom: 15, animate: false });
      }

      if (state.routesMapView !== "both" && state.activeLegIdx !== -1) {
        const turnBox = document.getElementById("routes-turns-box");
        const activeSingle = activeRoutes[0];
        if (turnBox && activeSingle) turnBox.innerHTML = renderTurnsPanelHtml(activeSingle);
      }
    }

    function renderRoutes() {
      const t = TEXT[state.lang];
      const collectedSet = new Set(getPassport().map(s => s.code));
      const r1 = state.routes.find(r => r.id === "r1");
      const r2 = state.routes.find(r => r.id === "r2");
      const activeSingle = state.routesMapView === "both" ? null : state.routes.find(r => r.id === state.routesMapView) || r1;
      const activeStops = activeSingle ? activeSingle.stopSlugs.map(sl => state.places.find(p => p.slug === sl)).filter(Boolean) : [];
      const activeColor = activeSingle ? routeColor(activeSingle.id) : "#B31B2C";
      const isBlue = activeSingle && activeSingle.id === "r2";

      return \`
        <div class="routes-top-bar" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;align-items:center;">
          <h1 style="font-size:32px;">\${t.routesTitle}</h1>
          \${activeSingle ? \`
            <div style="display:flex;gap:8px;flex-wrap:wrap;flex:1 1 auto;justify-content:flex-end;">
              <a class="btn btn-gmaps btn-gmaps-top" target="_blank" rel="noopener" href="\${buildRouteGoogleMapsUrl(activeStops)}">🧭 \${t.driveFullRoute} ↗</a>
              <button class="btn btn-secondary" data-title="\${esc(tObj(activeSingle,'nameBg','nameEn'))}" onclick="shareLink(this.dataset.title, location.href, this)">📤 \${t.shareBtn}</button>
            </div>
          \` : ""}
        </div>

        <section class="card route-explorer-card">
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;align-items:center;">
            <div>
              <h2 style="font-size:21px;">\${t.routeExplorerTitle}</h2>
              <p style="margin:4px 0 0;color:var(--ink-muted);font-size:13px;">\${t.routeExplorerSub}</p>
            </div>
            <div class="route-tabs">
              <button class="route-tab \${state.routesMapView === 'r1' ? 'active-r1' : ''}" onclick="state.routesMapView='r1';state.activeLegIdx=-1;state.routeProgress=0;render();">
                <span class="route-dot" style="background:\${state.routesMapView === 'r1' ? '#FFF' : '#B31B2C'};"></span>\${t.route1Short}
              </button>
              <button class="route-tab \${state.routesMapView === 'r2' ? 'active-r2' : ''}" onclick="state.routesMapView='r2';state.activeLegIdx=-1;state.routeProgress=0;render();">
                <span class="route-dot" style="background:\${state.routesMapView === 'r2' ? '#FFF' : '#1B4B8A'};"></span>\${t.route2Short}
              </button>
              <button class="route-tab \${state.routesMapView === 'both' ? 'active-dark' : ''}" onclick="state.routesMapView='both';state.activeLegIdx=-1;state.routeProgress=0;render();">
                <span class="route-dot" style="background:#B31B2C;"></span><span class="route-dot" style="background:#1B4B8A;margin-left:-4px;"></span>\${t.bothRoutesTab}
              </button>
            </div>
          </div>

          <div class="map-grid" style="margin-top:16px;">
            <div>
              <div id="routes-leaflet-map" class="map-canvas"></div>
              \${activeSingle ? \`
                <div class="route-slider-card">
                  <div class="route-hud-row">
                    <span id="route-hud-stage" class="pill \${isBlue ? 'pill-royal' : 'pill-rose'}">\${t.stageLabel} 1→2</span>
                    <span id="route-hud-dist" style="font-size:12.5px;font-weight:700;color:var(--ink-muted);">0.0 / \${activeSingle.distanceKm} \${t.kmUnit} (0%)</span>
                  </div>
                  <div class="route-hud-row">
                    <div id="route-hud-from-to" style="font-size:13px;font-weight:600;color:var(--ink);flex:1;min-width:180px;">\${activeStops.length >= 2 ? esc(tObj(activeStops[0],'nameBg','nameEn')) + " → " + esc(tObj(activeStops[1],'nameBg','nameEn')) : ""}</div>
                    \${activeStops.length >= 2 ? \`<a id="route-hud-leg-gmaps" class="chip" style="padding:4px 10px;font-size:12px;text-decoration:none;flex-shrink:0;color:var(--royal);border-color:var(--royal);" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&origin=\${activeStops[0].lat},\${activeStops[0].lng}&destination=\${activeStops[1].lat},\${activeStops[1].lng}&travelmode=driving&dir_action=navigate">🧭 \${t.navThisLegBtn}</a>\` : ""}
                  </div>
                  <div style="display:flex;align-items:center;gap:8px;">
                    <button id="route-play-btn" class="chip" style="padding:6px 12px;font-size:12.5px;flex-shrink:0;" onclick="toggleRoutePlay()">\${t.playRouteBtn}</button>
                    <button class="chip" style="padding:6px 10px;font-size:12.5px;flex-shrink:0;" onclick="jumpRouteStop(-1)" title="Prev stop">⏮</button>
                    <input id="route-progress-slider" class="route-range" type="range" min="0" max="1000" value="\${Math.round((state.routeProgress || 0) * 1000)}" oninput="onRouteSliderInput(this.value)" aria-label="\${t.sliderTitle}" />
                    <button class="chip" style="padding:6px 10px;font-size:12.5px;flex-shrink:0;" onclick="jumpRouteStop(1)" title="Next stop">⏭</button>
                  </div>
                </div>
              \` : ""}
            </div>
            <aside class="card" style="padding:18px;display:flex;flex-direction:column;gap:12px;background:var(--bg-surface);">
              \${state.routesMapView === 'both' ? \`
                <div style="font-size:13.5px;color:var(--ink-muted);">\${t.bothRoutesInfo}</div>
                \${[r1, r2].filter(Boolean).map(rt => {
                  const clr = routeColor(rt.id);
                  const stp = rt.stopSlugs.map(sl => state.places.find(p => p.slug === sl)).filter(Boolean);
                  return \`
                    <div style="padding:14px;border-radius:12px;border:1px solid var(--border);border-left:4px solid \${clr};background:var(--bg-limestone);display:flex;flex-direction:column;gap:8px;">
                      <div style="font-weight:700;font-size:15px;">\${esc(tObj(rt,'nameBg','nameEn'))}</div>
                      <div style="font-size:12px;color:var(--ink-muted);">\${t.modes[rt.mode] || rt.mode} • \${rt.distanceKm} \${t.kmUnit} • \${rt.durationMin} \${t.minUnit}</div>
                      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                        <button class="chip" style="font-size:12px;padding:6px 12px;" onclick="state.routesMapView='\${rt.id}';state.activeLegIdx=-1;render();">\${t.showOnRouteMap}</button>
                        <a class="btn btn-gmaps" style="font-size:12px;padding:6px 12px;" target="_blank" rel="noopener" href="\${buildRouteGoogleMapsUrl(stp)}">🧭 \${t.openStopGmaps} ↗</a>
                      </div>
                    </div>
                  \`;
                }).join("")}
              \` : activeSingle ? \`
                <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                  <span class="pill \${isBlue ? 'pill-royal' : 'pill-rose'}">\${t.modes[activeSingle.mode] || activeSingle.mode}</span>
                  <span class="pill pill-muted">\${activeSingle.distanceKm} \${t.kmUnit}</span>
                  <span class="pill pill-muted">\${activeSingle.durationMin} \${t.minUnit}</span>
                </div>
                <h3 style="font-size:20px;">\${esc(tObj(activeSingle,'nameBg','nameEn'))}</h3>
                <a class="btn btn-gmaps" style="width:100%;" target="_blank" rel="noopener" href="\${buildRouteGoogleMapsUrl(activeStops)}">🧭 \${t.driveFullRoute} ↗</a>
                <div style="font-size:12px;color:var(--ink-muted);">\${t.clickStopHint}</div>
                <div class="leg-pills">
                  <button class="leg-pill \${state.activeLegIdx === -1 ? (isBlue ? 'active-r2' : 'active-r1') : ''}" onclick="selectRouteLeg(-1)">\${t.fullRouteLabel}</button>
                  \${Array.from({ length: Math.max(0, activeStops.length - 1) }, (_, li) => \`
                    <button class="leg-pill \${state.activeLegIdx === li ? (isBlue ? 'active-r2' : 'active-r1') : ''}" onclick="selectRouteLeg(\${li})">\${li + 1}→\${li + 2}</button>
                  \`).join("")}
                </div>
                \${state.activeLegIdx !== -1 ? \`
                  <div id="routes-turns-box" style="display:flex;flex-direction:column;gap:10px;">
                    \${renderTurnsPanelHtml(activeSingle)}
                  </div>
                \` : \`
                  <div style="display:flex;flex-direction:column;gap:8px;">
                    \${activeStops.map((p, idx) => \`
                      <div class="route-stop-row" onclick="focusRouteStop('\${p.slug}')">
                        <span class="route-stop-num" style="background:\${activeColor};">\${idx + 1}</span>
                        <div style="flex:1;min-width:0;font-size:13px;font-weight:600;line-height:1.3;">\${esc(tObj(p,'nameBg','nameEn'))}</div>
                        <button class="chip" style="padding:4px 10px;font-size:11px;flex-shrink:0;" onclick="event.stopPropagation();navigate('/places/\${p.slug}')">\${t.openStopPage}</button>
                      </div>
                    \`).join("")}
                  </div>
                \`}
              \` : ""}
            </aside>
          </div>
        </section>

        \${activeSingle ? \`
          <section class="card" style="padding:22px;margin-top:20px;display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
              <h2 style="font-size:20px;">\${esc(tObj(activeSingle,'nameBg','nameEn'))}</h2>
              <span class="pill pill-gold">\${activeStops.filter(p => p.stamp && collectedSet.has(p.stamp.code)).length} / \${activeStops.length}</span>
            </div>
            <p style="color:var(--ink-muted);font-size:14px;margin:0;">\${esc(tObj(activeSingle,'descBg','descEn'))}</p>
            <div style="background:var(--gold-soft);padding:10px 14px;border-radius:10px;font-size:13px;"><strong>\${t.bestTime}:</strong> \${esc(tObj(activeSingle,'bestTimeBg','bestTimeEn'))}</div>
          </section>
        \` : \`
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%, 300px),1fr));gap:16px;margin-top:20px;">
            \${state.routes.map(r => {
              const stp = r.stopSlugs.map(sl => state.places.find(p => p.slug === sl)).filter(Boolean);
              return \`
                <section class="card" style="padding:20px;display:flex;flex-direction:column;gap:10px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong style="font-size:18px;">\${esc(tObj(r,'nameBg','nameEn'))}</strong>
                    <span class="pill \${r.id === 'r2' ? 'pill-royal' : 'pill-rose'}">\${r.distanceKm} \${t.kmUnit} • \${r.durationMin} \${t.minUnit}</span>
                  </div>
                  <p style="color:var(--ink-muted);font-size:13.5px;margin:0;">\${esc(tObj(r,'descBg','descEn'))}</p>
                  <div style="background:var(--gold-soft);padding:8px 12px;border-radius:10px;font-size:12.5px;"><strong>\${t.bestTime}:</strong> \${esc(tObj(r,'bestTimeBg','bestTimeEn'))}</div>
                  <a class="btn btn-gmaps" style="align-self:flex-start;margin-top:auto;" target="_blank" rel="noopener" href="\${buildRouteGoogleMapsUrl(stp)}">🧭 \${t.driveFullRoute} ↗</a>
                </section>
              \`;
            }).join("")}
          </div>
        \`}
      \`;
    }

    function initDetailLeafletMap(place) {
      const container = document.getElementById("detail-leaflet-map");
      if (!container || !window.L || !place) return;
      detailLeafletMap = L.map(container, {
        center: [place.lat, place.lng],
        zoom: 14,
        minZoom: 11,
        maxZoom: 17,
      });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 18,
      }).addTo(detailLeafletMap);
      const color = kindPinColor(place.kind);
      const icon = L.divIcon({
        className: "k365-pin-wrap",
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        html: \`<div style="width:34px;height:34px;border-radius:999px;background:\${color};border:3px solid #FFF;box-shadow:0 3px 10px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;"><span style="width:8px;height:8px;border-radius:999px;background:#FFF;display:block;"></span></div>\`,
      });
      L.marker([place.lat, place.lng], { icon }).addTo(detailLeafletMap);
    }

    function renderPlaceDetail(slug, stampResult) {
      const t = TEXT[state.lang];
      const p = state.places.find(x => x.slug === slug);
      if (!p) return \`<div class="card" style="padding:30px;">Place not found. <button class="btn btn-secondary" onclick="navigate('/')">\${t.back}</button></div>\`;
      const passport = getPassport();
      const got = p.stamp && passport.find(s => s.code === p.stamp.code);
      const fb = p.fallbackImage || "/images/cover-museum.svg";
      const hideVisitRequest = ["buzovgrad-megalith", "koprinka-dam", "tyulbeto-park", "shipka-memorial-church", "lvova-cheshma"].includes(p.slug);

      let banner = "";
      if (stampResult === "unlocked") banner = \`<div class="banner" style="background:var(--pine-soft);color:var(--pine);border:1px solid var(--pine);"><span>✓ \${t.stampUnlocked}</span><button class="btn btn-primary" onclick="navigate('/passport')">\${t.ctaPassport}</button></div>\`;
      if (stampResult === "already") banner = \`<div class="banner" style="background:var(--pine-soft);color:var(--pine);border:1px solid var(--pine);"><span>✓ \${t.stampAlready}</span><button class="btn btn-primary" onclick="navigate('/passport')">\${t.ctaPassport}</button></div>\`;
      if (stampResult === "invalid") banner = \`<div class="banner" style="background:var(--rose-soft);color:var(--rose);border:1px solid var(--rose);"><span>\${t.stampInvalid}</span></div>\`;

      return \`
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;">
          <button class="btn btn-secondary" onclick="navigate('/')">← \${t.back}</button>
          <button class="btn btn-secondary" onclick="navigate('/map')">\${t.nav.map}</button>
          <button class="btn btn-secondary" onclick="navigate('/routes')">\${t.nav.routes}</button>
        </div>
        \${banner}
        <article class="card">
          <div class="detail-hero-stage">
            <img class="detail-hero-backdrop" src="\${p.imageUrl}" alt="" aria-hidden="true" decoding="async" onerror="this.onerror=null;this.src='\${fb}';" />
            <img class="detail-hero-photo" src="\${p.imageUrl}" alt="\${esc(tObj(p,'nameBg','nameEn'))}" decoding="async" fetchpriority="high" onerror="this.onerror=null;this.src='\${fb}';" />
            \${p.demoPhoto ? \`<span style="position:absolute;bottom:14px;left:16px;z-index:2;background:rgba(34,30,28,0.82);color:#FAF7F2;padding:5px 12px;border-radius:999px;font-size:12px;font-weight:600;">\${t.demoPhotoCaption}</span>\` : ""}
          </div>
          <div class="detail-body">
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <span class="pill \${p.kind === 'event' ? 'pill-gold' : p.kind === 'producer' ? 'pill-royal' : 'pill-rose'}">\${t[p.kind]}</span>
              <span class="pill pill-royal">\${t.region}</span>
              \${p.eventDateRangeBg ? \`<span class="pill pill-gold">\${esc(tObj(p,'eventDateRangeBg','eventDateRangeEn'))}</span>\` : ""}
            </div>
            <h1 style="font-size:34px;">\${esc(tObj(p,'nameBg','nameEn'))}</h1>
            <div style="background:var(--gold-soft);padding:16px 18px;border-radius:12px;border-left:4px solid var(--gold);">
              <div style="font-weight:700;font-size:14px;">\${t.bestTime}</div>
              <div style="font-size:14px;margin-top:4px;">\${esc(tObj(p,'bestTimeBg','bestTimeEn'))}</div>
            </div>
            <div>
              <h2 style="font-size:20px;margin-bottom:8px;">\${t.aboutTitle}</h2>
              <p style="font-size:16px;color:var(--ink-muted);margin:0;line-height:1.7;">\${esc(tObj(p,'fullDescBg','fullDescEn'))}</p>
            </div>
            \${p.roseFieldRules ? \`
              <div style="background:var(--pine-soft);padding:16px 18px;border-radius:12px;border-left:4px solid var(--pine);">
                <div style="font-weight:700;font-size:14px;color:var(--pine);">\${t.roseRulesTitle}</div>
                <ul style="margin:8px 0 0;padding-left:18px;font-size:14px;color:var(--ink);display:flex;flex-direction:column;gap:4px;">
                  \${t.roseRulesList.map(rule => \`<li>\${esc(rule)}</li>\`).join("")}
                </ul>
              </div>
            \` : ""}
            <div class="meta-grid-2" style="border-top:1px solid var(--border);padding-top:16px;">
              <div><strong>\${t.hours}:</strong><div style="color:var(--ink-muted);font-size:14px;">\${esc(tObj(p,'workingHoursBg','workingHoursEn'))}</div></div>
              <div><strong>\${t.address}:</strong><div style="color:var(--ink-muted);font-size:14px;">\${esc(tObj(p,'addressBg','addressEn'))}</div></div>
              \${(p.phone || p.email || p.contactUrl) ? \`
                <div>
                  <strong>\${t.contactInfo}:</strong>
                  <div style="color:var(--ink-muted);font-size:14px;display:flex;flex-direction:column;gap:3px;margin-top:2px;">
                    \${p.phone ? \`<span>\${t.phone}: \${String(p.phone).split("/").map(n => n.trim()).filter(Boolean).map(n => \`<a href="tel:\${esc(formatTelHref(n))}" style="color:var(--royal);font-weight:600;">\${esc(n)}</a>\`).join(" / ")}</span>\` : ""}
                    \${p.email ? \`<span>\${t.email}: <a href="mailto:\${esc(p.email)}?subject=Kazanlak%20365" style="color:var(--royal);font-weight:600;">\${esc(p.email)}</a></span>\` : ""}
                    \${p.contactUrl ? \`<a target="_blank" rel="noopener" href="\${esc(p.contactUrl)}" style="color:var(--rose);font-weight:600;">\${t.officialBookingLink} ↗</a>\` : ""}
                  </div>
                </div>
              \` : ""}
              \${p.bookingNoteBg ? \`
                <div><strong>\${t.bookingInfo}:</strong><div style="color:var(--ink-muted);font-size:14px;">\${esc(tObj(p,'bookingNoteBg','bookingNoteEn'))}</div></div>
              \` : ""}
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;border-top:1px solid var(--border);padding-top:16px;">
              <a class="btn btn-gmaps" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=\${p.lat},\${p.lng}&dir_action=navigate">🧭 \${t.directions} ↗</a>
              <a class="btn btn-secondary" target="_blank" rel="noopener" href="https://waze.com/ul?ll=\${p.lat},\${p.lng}&navigate=yes">\${t.wazeBtn} ↗</a>
              <button class="btn btn-secondary" data-title="\${esc(tObj(p,'nameBg','nameEn'))}" data-slug="\${esc(p.slug)}" onclick="shareLink(this.dataset.title, location.origin + '/places/' + this.dataset.slug, this)">📤 \${t.shareBtn}</button>
              \${p.stamp ? \`
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <div class="badge-medallion \${got ? 'unlocked' : 'locked'}" style="width:44px;height:44px;">
                    <img src="\${esc(getBadgeUrl(p))}" alt="" />
                  </div>
                  <span class="pill \${got ? "pill-pine" : "pill-muted"}">\${got ? "✓ " + tObj(p.stamp,'titleBg','titleEn') : t.stampLockedHint}</span>
                </div>
              \` : ""}
            </div>
          </div>
        </article>
        \${!hideVisitRequest ? \`
          <section class="card" style="margin-top:20px;padding:24px;">
            <h2 style="font-size:20px;margin-bottom:6px;">\${t.visitRequestTitle}</h2>
            <p style="font-size:13px;color:var(--ink-muted);margin:0 0 14px;">\${t.visitRequestNote}</p>
            <form onsubmit="submitVisitRequest(event, '\${p.slug}')" class="form-grid-2">
              <div>
                <label class="field-label" for="vr-name">\${t.visitorName}</label>
                <input class="input" style="width:100%;" id="vr-name" placeholder="\${t.visitorName}" required />
              </div>
              <div>
                <label class="field-label" for="vr-contact">\${t.visitorContact}</label>
                <input class="input" style="width:100%;" id="vr-contact" placeholder="\${t.visitorContact}" required />
              </div>
              <div>
                <label class="field-label" for="vr-date">\${t.preferredDate}</label>
                <input class="input" style="width:100%;" id="vr-date" type="date" required />
              </div>
              <div>
                <label class="field-label" for="vr-size">\${t.groupSize}</label>
                <input class="input" style="width:100%;" id="vr-size" type="number" min="1" max="120" value="4" required />
              </div>
              <div style="grid-column:1/-1;">
                <label class="field-label" for="vr-note">\${t.visitNote}</label>
                <textarea class="input" id="vr-note" rows="2" style="width:100%;resize:vertical;" placeholder="\${t.visitNote}"></textarea>
              </div>
              <div style="grid-column:1/-1;display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
                <button class="btn btn-primary" type="submit">\${t.sendRequest}</button>
                <div id="vr-feedback" style="font-size:13px;font-weight:600;"></div>
              </div>
            </form>
          </section>
        \` : ""}
        <section class="card" style="margin-top:20px;padding:20px;">
          <h2 style="font-size:20px;margin-bottom:12px;">\${t.locationOnMap}</h2>
          <div id="detail-leaflet-map" style="height:280px;width:100%;border-radius:12px;border:1px solid var(--border);overflow:hidden;"></div>
        </section>
      \`;
    }

    let qrStream = null;
    let qrRaf = 0;

    function stopQrScanner() {
      if (qrRaf) { cancelAnimationFrame(qrRaf); qrRaf = 0; }
      if (qrStream) {
        qrStream.getTracks().forEach(tr => tr.stop());
        qrStream = null;
      }
      state.scannerOpen = false;
    }

    function parseScannedQr(raw) {
      try {
        const u = String(raw || "").startsWith("http") ? new URL(raw) : new URL(String(raw || ""), location.origin);
        if (u.origin !== location.origin) return null;
        if (u.pathname === "/passport" && u.searchParams.get("checkin") && u.searchParams.get("t")) {
          return u.pathname + u.search;
        }
        if (u.pathname.startsWith("/places/") && u.searchParams.get("stamp")) {
          return u.pathname + u.search;
        }
        return null;
      } catch {
        return null;
      }
    }

    async function toggleQrScanner() {
      if (state.scannerOpen) {
        stopQrScanner();
        render();
        return;
      }
      state.scannerOpen = true;
      render();
      const statusEl = document.getElementById("qr-scan-status");
      const video = document.getElementById("qr-scan-video");
      const t = TEXT[state.lang];
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !video) {
        if (statusEl) statusEl.textContent = t.scannerDenied;
        return;
      }
      try {
        qrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        video.srcObject = qrStream;
        await video.play();
        let detector = null;
        if (window.BarcodeDetector) {
          try { detector = new window.BarcodeDetector({ formats: ["qr_code"] }); } catch {}
        }
        if (!detector) {
          await loadVendorScript("/vendor/jsQR.min.js");
        }
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        const tick = async () => {
          if (!state.scannerOpen || !qrStream) return;
          if (video.readyState >= 2 && video.videoWidth > 0) {
            let decoded = null;
            if (detector) {
              try {
                const hits = await detector.detect(video);
                if (hits && hits[0] && hits[0].rawValue) decoded = hits[0].rawValue;
              } catch {}
            } else if (window.jsQR) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const hit = window.jsQR(imgData.data, imgData.width, imgData.height, { inversionAttempts: "dontInvert" });
              if (hit && hit.data) decoded = hit.data;
            }
            if (decoded) {
              const targetPath = parseScannedQr(decoded);
              if (targetPath) {
                stopQrScanner();
                navigate(targetPath);
                return;
              }
            }
          }
          qrRaf = requestAnimationFrame(tick);
        };
        qrRaf = requestAnimationFrame(tick);
      } catch {
        if (statusEl) statusEl.textContent = t.scannerDenied;
      }
    }

    async function decodeQrFromFile(input) {
      const file = input && input.files && input.files[0];
      if (!file) return;
      const statusEl = document.getElementById("qr-scan-status");
      const t = TEXT[state.lang];
      showToast(t.qrPhotoChecking);
      try {
        await loadVendorScript("/vendor/jsQR.min.js");
        const img = new Image();
        const objUrl = URL.createObjectURL(file);
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = objUrl;
        });
        const maxDim = 1000;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(objUrl);
        const imgData = ctx.getImageData(0, 0, w, h);
        const hit = window.jsQR ? window.jsQR(imgData.data, w, h, { inversionAttempts: "attemptBoth" }) : null;
        if (hit && hit.data) {
          const targetPath = parseScannedQr(hit.data);
          if (targetPath) {
            stopQrScanner();
            navigate(targetPath);
            return;
          }
        }
        if (statusEl) statusEl.textContent = t.stampInvalid;
        showToast(t.stampInvalid, "err");
      } catch {
        if (statusEl) statusEl.textContent = t.scannerDenied;
        showToast(t.scannerDenied, "err");
      }
      if (input) input.value = "";
    }

    async function resetPassport() {
      const t = TEXT[state.lang];
      if (!confirm(t.resetConfirm)) return;
      const res = await fetch("/api/passport/reset", { method: "POST" });
      if (res.ok) {
        state.passport = [];
        lastStampBanner = null;
        localStorage.removeItem(PROFILE_BADGE_KEY);
        renderNav(normPath(location.pathname));
        render();
      }
    }

    function renderPassport() {
      const t = TEXT[state.lang];
      const passport = getPassport();
      const collectedMap = new Map(passport.map(s => [s.code, s]));
      const stampable = state.places.filter(p => p.stamp);
      const count = stampable.filter(p => collectedMap.has(p.stamp.code)).length;
      const pct = stampable.length ? Math.round((count / stampable.length) * 100) : 0;
      const rankTitle = getRankTitle(count);
      const activeProfile = getActiveProfilePlace();
      const visible = stampable.filter(p => {
        const got = collectedMap.has(p.stamp.code);
        if (state.passportFilter === "collected") return got;
        if (state.passportFilter === "remaining") return !got;
        return true;
      });

      let checkBanner = "";
      if (lastStampBanner) {
        const b = lastStampBanner;
        if (b.status === "unlocked" || b.status === "already") {
          const msg = b.status === "unlocked" ? t.stampUnlocked : t.stampAlready;
          checkBanner = \`
            <div class="banner" style="background:var(--pine-soft);color:var(--pine);border:1px solid var(--pine);">
              <div style="display:flex;align-items:center;gap:14px;">
                \${b.badgeUrl ? \`<div class="badge-medallion unlocked" style="width:62px;height:62px;"><img src="\${esc(b.badgeUrl)}" alt="\${esc(b.placeName)}" /></div>\` : ""}
                <div>
                  <div>✓ \${esc(msg)}</div>
                  <div style="font-size:12.5px;margin-top:3px;"><strong>\${esc(b.placeName)}</strong> \${b.gpsVerified ? " • " + t.qrGpsVerifiedBadge : ""}</div>
                  \${b.status === "unlocked" ? \`<div style="font-size:12px;margin-top:2px;color:var(--ink-muted);">\${esc(t.stampUnlockedProfileHint)}</div>\` : ""}
                </div>
              </div>
              <button class="btn btn-secondary" style="font-size:12px;padding:6px 12px;" onclick="lastStampBanner=null;render();">OK</button>
            </div>
          \`;
        } else {
          let errMsg = t.stampInvalid;
          if (b.status === "too_far") {
            errMsg = t.stampTooFar.replace("DIST", String(b.distanceM ?? "?")).replace("MAX", String(b.maxMeters ?? 500));
          } else if (b.status === "gps_required") errMsg = t.stampGpsRequired;
          else if (b.status === "accuracy_too_low") errMsg = t.stampAccuracyLow;
          else if (b.status === "impossible_travel") errMsg = t.stampImpossibleTravel;
          else if (b.status === "challenge_invalid") errMsg = t.stampChallengeInvalid;
          checkBanner = \`
            <div class="banner" style="background:var(--rose-soft);color:var(--rose);border:1px solid var(--rose);">
              <div>✕ \${esc(errMsg)}</div>
              <button class="btn btn-secondary" style="font-size:12px;padding:6px 12px;" onclick="lastStampBanner=null;render();">OK</button>
            </div>
          \`;
        }
      }

      return \`
        \${checkBanner}
        <section class="card" style="padding:26px;">
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:16px;align-items:center;">
            <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;">
              <div class="profile-avatar-ring" title="\${esc(activeProfile ? tObj(activeProfile,'nameBg','nameEn') : t.passportTitle)}">
                \${activeProfile ? \`<img src="\${esc(getBadgeUrl(activeProfile))}" alt="\${esc(tObj(activeProfile,'nameBg','nameEn'))}" style="width:100%;height:100%;object-fit:cover;display:block;" />\` : \`<img src="/images/passport-emblem.png" alt="\${esc(t.passportTitle)}" style="width:100%;height:100%;object-fit:cover;display:block;" />\`}
              </div>
              <div>
                <h1 style="font-size:30px;">\${t.passportTitle}</h1>
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px;">
                  <span class="pill pill-gold">\${t.rankLabel}: \${rankTitle}</span>
                  <span style="color:var(--ink-muted);font-size:14px;font-weight:600;">\${count} / \${stampable.length} (\${pct}%)</span>
                  \${state.demoLocation && state.demoLocation.enabled ? \`<span class="pill pill-royal">\${t.demoVenueBadge}\${state.demoLocation.label ? ": " + esc(state.demoLocation.label) : ""}</span>\` : (state.strictGpsMode ? \`<span class="pill pill-pine">\${t.gpsRequiredPill}</span>\` : "")}
                </div>
                <div style="font-size:12.5px;color:var(--ink-muted);margin-top:6px;">
                  <strong>\${esc(t.profileBadgeLabel)}:</strong> \${esc(activeProfile ? tObj(activeProfile,'nameBg','nameEn') : t.defaultProfileLabel)}
                </div>
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <button class="btn btn-primary" onclick="toggleQrScanner()">📷 \${state.scannerOpen ? t.stopScanBtn : t.scanQrBtn}</button>
              <label class="btn btn-secondary" style="font-size:13px;cursor:pointer;">
                \${t.uploadQrPhotoBtn}
                <input type="file" accept="image/*" capture="environment" style="display:none;" onchange="decodeQrFromFile(this)" />
              </label>
              \${count > 0 ? \`<button class="btn btn-secondary" style="font-size:13px;" onclick="resetPassport()">\${t.resetPassport}</button>\` : ""}
            </div>
          </div>
          <div class="progress-track" style="margin-top:16px;"><div class="progress-fill" style="width:\${pct}%;"></div></div>
          <p style="font-size:12.5px;color:var(--ink-muted);margin:12px 0 0;">🔒 \${t.passportAntiCheatNote}</p>

          \${state.scannerOpen ? \`
            <div class="scanner-box">
              <video id="qr-scan-video" class="scanner-video" playsinline muted autoplay></video>
              <div id="qr-scan-status" style="font-size:13px;color:var(--ink-muted);text-align:center;">\${t.scannerHint}</div>
            </div>
          \` : ""}
        </section>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:18px;">
          \${["all","collected","remaining"].map(f => {
            const lbl = f === "all" ? t.filterAll : f === "collected" ? t.filterCollected : t.filterRemaining;
            return \`<button class="chip \${state.passportFilter === f ? "active" : ""}" onclick="state.passportFilter='\${f}';render();">\${lbl}</button>\`;
          }).join("")}
        </div>

        <section class="grid">
          \${visible.map(p => {
            const rec = collectedMap.get(p.stamp.code);
            const isAvatar = activeProfile && activeProfile.slug === p.slug;
            return \`
              <div class="card" style="padding:20px;cursor:pointer;display:flex;flex-direction:column;border-style:\${rec?'solid':'dashed'};border-color:\${rec?'#B68328':'var(--border)'};opacity:\${rec?'1':'0.9'};" onclick="navigate('/places/\${p.slug}')">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                  <div class="badge-medallion \${rec ? 'unlocked' : 'locked'}">
                    <img src="\${esc(getBadgeUrl(p))}" alt="\${esc(tObj(p.stamp,'titleBg','titleEn'))}" loading="lazy" />
                    <span class="badge-corner" style="background:\${rec?'var(--pine)':'var(--bg-muted)'};color:\${rec?'#FFF':'var(--ink-muted)'};">\${rec ? '✓' : '🔒'}</span>
                  </div>
                  <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;">
                    <span class="pill \${rec?'pill-pine':'pill-muted'}">\${rec ? (rec.gps ? t.qrGpsVerifiedBadge : t.qrVerifiedBadge) : t.lockedStatus}</span>
                    \${rec ? \`<button class="chip \${isAvatar ? 'active' : ''}" style="font-size:11px;padding:4px 10px;" onclick="setProfileBadge('\${esc(p.slug)}', event)">\${esc(isAvatar ? t.activeProfileBtn : t.setAsProfileBtn)}</button>\` : ""}
                  </div>
                </div>
                <h3 style="margin-top:14px;font-size:18px;">\${esc(tObj(p.stamp,'titleBg','titleEn'))}</h3>
                <p style="font-size:13px;color:var(--ink-muted);margin:6px 0 0;">\${esc(tObj(p,'nameBg','nameEn'))}</p>
                <div style="margin-top:auto;padding-top:12px;display:flex;justify-content:space-between;font-size:12px;color:var(--ink-muted);">
                  <span style="font-weight:600;color:var(--rose);">\${t.viewPlace} →</span>
                  <span>\${rec ? (rec.at ? rec.at.slice(0, 10) : p.stamp.code) : t.lockedScanHint}</span>
                </div>
              </div>
            \`;
          }).join("")}
        </section>
      \`;
    }

    function makeQrSvg(fullUrl) {
      if (!window.qrcode) return '<div style="font-size:12px;color:var(--ink-muted);">QR loading...</div>';
      const qr = window.qrcode(0, "Q");
      qr.addData(fullUrl);
      qr.make();
      const n = qr.getModuleCount();
      const pad = 2;
      const total = n + pad * 2;
      let rects = "";
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (qr.isDark(r, c)) {
            rects += '<rect x="' + (c + pad) + '" y="' + (r + pad) + '" width="1" height="1"/>';
          }
        }
      }
      return '<svg viewBox="0 0 ' + total + ' ' + total + '" shape-rendering="crispEdges"><rect width="' + total + '" height="' + total + '" fill="#FFFFFF"/><g fill="#221E1C">' + rects + '</g></svg>';
    }

    async function downloadPlaquePng(slug, nameBg, addressBg, code, scanPath) {
      await loadVendorScript("/vendor/qrcode.min.js");
      const fullUrl = location.origin + scanPath;
      const qr = window.qrcode(0, "Q");
      qr.addData(fullUrl);
      qr.make();
      const n = qr.getModuleCount();
      const canvas = document.createElement("canvas");
      canvas.width = 900;
      canvas.height = 1120;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#FAF7F2";
      ctx.fillRect(0, 0, 900, 1120);
      ctx.strokeStyle = "#B31B2C";
      ctx.lineWidth = 10;
      ctx.strokeRect(24, 24, 852, 1072);

      ctx.fillStyle = "#B31B2C";
      ctx.font = "bold 26px Segoe UI, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("КАЗАНЛЪК 365 • ДИГИТАЛЕН ПАСПОРТ", 450, 82);

      const titleStr = String(nameBg || "");
      const isLongTitle = titleStr.length > 36;
      const lineStep = isLongTitle ? 34 : 40;
      ctx.fillStyle = "#221E1C";
      ctx.font = (isLongTitle ? "bold 27px" : "bold 33px") + " Segoe UI, Arial, sans-serif";
      const words = titleStr.split(/\\s+/);
      let line = "", y = 136, linesCount = 0;
      for (const w of words) {
        const test = line ? line + " " + w : w;
        if (ctx.measureText(test).width > 770 && linesCount < 2) {
          ctx.fillText(line, 450, y);
          line = w;
          y += lineStep;
          linesCount += 1;
        } else {
          line = test;
        }
      }
      if (line) { ctx.fillText(line, 450, y); y += lineStep; }

      const addrY = Math.max(216, y + 4);
      ctx.fillStyle = "#625A53";
      ctx.font = "21px Segoe UI, Arial, sans-serif";
      ctx.fillText(String(addressBg || "").slice(0, 66), 450, addrY);

      const qrTop = Math.max(264, addrY + 26);
      const qrBox = 560;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(170, qrTop, qrBox, qrBox);
      ctx.strokeStyle = "#E5DDD0";
      ctx.lineWidth = 3;
      ctx.strokeRect(170, qrTop, qrBox, qrBox);

      const boxSize = 500;
      const cell = boxSize / n;
      const ox = 200, oy = qrTop + 30;
      ctx.fillStyle = "#221E1C";
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (qr.isDark(r, c)) {
            ctx.fillRect(Math.floor(ox + c * cell), Math.floor(oy + r * cell), Math.ceil(cell), Math.ceil(cell));
          }
        }
      }

      const codeY = qrTop + qrBox + 52;
      ctx.fillStyle = "#221E1C";
      ctx.font = "bold 25px Segoe UI, Arial, sans-serif";
      ctx.fillText("Код на печат: " + code, 450, codeY);
      ctx.fillStyle = "#625A53";
      ctx.font = "21px Segoe UI, Arial, sans-serif";
      ctx.fillText("Сканирайте QR кода с камерата си на място,", 450, codeY + 46);
      ctx.fillText("за да отключите печата в своя паспорт.", 450, codeY + 76);

      const a = document.createElement("a");
      a.download = slug + "-qr-plaque.png";
      a.href = canvas.toDataURL("image/png");
      a.click();
    }

    function printSinglePlaque(slug) {
      const el = document.getElementById("plaque-" + slug);
      if (!el) return;
      document.body.classList.add("printing-one");
      el.classList.add("print-selected");
      const cleanup = () => {
        document.body.classList.remove("printing-one");
        el.classList.remove("print-selected");
      };
      window.addEventListener("afterprint", cleanup, { once: true });
      window.print();
      setTimeout(cleanup, 1500);
    }

    async function toggleStrictGps(checked) {
      const a = TEXT[state.lang].adm;
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ strictGpsMode: Boolean(checked) }),
      });
      if (res.ok) {
        state.strictGpsMode = Boolean(checked);
        const badge = document.getElementById("gps-mode-status");
        if (badge) badge.textContent = state.strictGpsMode ? a.gpsActiveBadge : a.gpsRelaxedBadge;
        showToast(state.strictGpsMode ? a.gpsActiveBadge : a.gpsRelaxedBadge, "ok");
      }
    }

    async function saveDemoLocation(e) {
      if (e) e.preventDefault();
      const a = TEXT[state.lang].adm;
      const enabled = document.getElementById("dl-enabled")?.checked;
      const lat = document.getElementById("dl-lat")?.value;
      const lng = document.getElementById("dl-lng")?.value;
      const radiusM = Number(document.getElementById("dl-radius")?.value || 300);
      const label = document.getElementById("dl-label")?.value || "";
      const fb = document.getElementById("dl-feedback");
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoLocation: { enabled, lat, lng, radiusM, label } }),
      });
      if (res.ok) {
        const d = await res.json();
        state.demoLocation = d.settings?.demoLocation || state.demoLocation;
        const msg = state.demoLocation.enabled ? a.dlActiveMsg : a.dlOffMsg;
        if (fb) fb.textContent = msg;
        showToast(msg, "ok");
      } else {
        if (fb) fb.textContent = a.saveErrMsg;
        showToast(a.saveErrMsg, "err");
      }
    }

    function fillGpsInputs(latId, lngId, fbId) {
      const a = TEXT[state.lang].adm;
      const fb = fbId ? document.getElementById(fbId) : null;
      if (!navigator.geolocation) {
        if (fb) fb.textContent = a.gpsUnsupported;
        showToast(a.gpsUnsupported, "err");
        return;
      }
      if (fb) fb.textContent = a.gpsLoading;
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const latEl = document.getElementById(latId);
          const lngEl = document.getElementById(lngId);
          if (latEl) latEl.value = pos.coords.latitude.toFixed(6);
          if (lngEl) lngEl.value = pos.coords.longitude.toFixed(6);
          const okMsg = a.gpsLoadedPrefix + Math.round(pos.coords.accuracy || 0) + a.gpsLoadedSuffix;
          if (fb) fb.textContent = okMsg;
          showToast(okMsg, "ok");
        },
        () => {
          if (fb) fb.textContent = a.gpsDenied;
          showToast(a.gpsDenied, "err");
        },
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 0 }
      );
    }

    function printExamplePlaques() {
      const demoSlugs = ["kazanlak-thracian-tomb", "museum-of-photography", "shipka-freedom-monument"];
      const cards = demoSlugs.map(s => document.getElementById("plaque-" + s)).filter(Boolean);
      if (!cards.length) { window.print(); return; }
      document.body.classList.add("printing-one");
      cards.forEach(c => c.classList.add("print-selected"));
      const cleanup = () => {
        document.body.classList.remove("printing-one");
        cards.forEach(c => c.classList.remove("print-selected"));
      };
      window.addEventListener("afterprint", cleanup, { once: true });
      window.print();
      setTimeout(cleanup, 1500);
    }

    async function restoreBuiltInPlaces() {
      const a = TEXT[state.lang].adm;
      const res = await fetch("/api/admin/places/restore", { method: "POST" });
      if (res.ok) {
        await loadState(true);
        showToast(a.restoredOk, "ok");
        render();
      }
    }

    let cachedQrItems = [];
    let cachedDeletedCount = 0;
    let adminFilterText = "";

    function filterAdminPlaques(val) {
      adminFilterText = String(val || "").trim().toLowerCase();
      document.querySelectorAll(".qr-plaque").forEach(el => {
        const hay = String(el.getAttribute("data-search") || "").toLowerCase();
        el.style.display = !adminFilterText || hay.includes(adminFilterText) ? "flex" : "none";
      });
    }

    function onModalEscape(e) {
      if (e.key === "Escape") closeEditPlaceModal();
    }

    function closeEditPlaceModal() {
      window.removeEventListener("keydown", onModalEscape);
      const mr = document.getElementById("k365-modal-root");
      if (mr) mr.innerHTML = "";
    }

    function openEditPlaceModal(placeId) {
      const a = TEXT[state.lang].adm;
      const mr = document.getElementById("k365-modal-root");
      const p = state.places.find(x => x.id === placeId);
      if (!mr || !p) return;
      const previewSrc = p.imageUrl || p.thumbUrl || p.fallbackImage || "/images/cover-museum.svg";
      mr.innerHTML = \`
        <div class="modal-backdrop" onclick="if(event.target===this)closeEditPlaceModal()">
          <div class="modal-card" role="dialog" aria-modal="true" aria-label="\${esc(a.editModalTitle)}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;">
              <h2 style="font-size:21px;margin:0;">\${esc(a.editModalTitle)}</h2>
              <button class="chip" type="button" onclick="closeEditPlaceModal()" aria-label="Close">✕</button>
            </div>
            <div style="display:flex;gap:12px;align-items:center;margin-bottom:14px;padding:10px;border:1px solid var(--border);border-radius:12px;background:var(--bg-limestone);">
              <img id="ep-preview" src="\${esc(previewSrc)}" alt="" style="width:78px;height:58px;object-fit:cover;border-radius:8px;background:var(--bg-muted);flex-shrink:0;" onerror="this.src='/images/cover-museum.svg';" />
              <div style="min-width:0;font-size:12.5px;color:var(--ink-muted);">
                <div style="font-weight:700;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">\${esc(tObj(p,'nameBg','nameEn'))}</div>
                <div>slug: \${esc(p.slug)}</div>
              </div>
            </div>
            <form onsubmit="saveEditPlace(event, '\${esc(p.id)}')" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;">
              <input class="input" id="ep-nameBg" placeholder="\${esc(a.nameBgPh)}" value="\${esc(p.nameBg)}" required />
              <input class="input" id="ep-nameEn" placeholder="\${esc(a.nameEnPh)}" value="\${esc(p.nameEn)}" required />
              <select class="input" id="ep-kind">
                <option value="landmark" \${p.kind === 'landmark' ? 'selected' : ''}>\${esc(a.kindLandmark)}</option>
                <option value="event" \${p.kind === 'event' ? 'selected' : ''}>\${esc(a.kindEvent)}</option>
                <option value="producer" \${p.kind === 'producer' ? 'selected' : ''}>\${esc(a.kindProducer)}</option>
              </select>
              <input class="input" id="ep-addrBg" placeholder="\${esc(a.addrBgPh)}" value="\${esc(p.addressBg)}" />
              <input class="input" id="ep-descBg" placeholder="\${esc(a.descBgPh)}" value="\${esc(p.shortDescBg)}" />
              <input class="input" id="ep-hoursBg" placeholder="\${esc(a.hoursBgPh)}" value="\${esc(p.workingHoursBg)}" />
              <input class="input" id="ep-phone" placeholder="\${esc(a.phonePh)}" value="\${esc(p.phone || '')}" />
              <input class="input" id="ep-email" placeholder="\${esc(a.emailFieldPh)}" value="\${esc(p.email || '')}" />
              <input class="input" id="ep-bestBg" placeholder="\${esc(a.bestBgPh)}" value="\${esc(p.bestTimeBg)}" />
              <input class="input" id="ep-bestEn" placeholder="\${esc(a.bestEnPh)}" value="\${esc(p.bestTimeEn)}" />
              <input class="input" id="ep-imageUrl" style="grid-column:1/-1;" placeholder="\${esc(a.imgPlaceholder)}" value="\${esc(p.imageUrl || '')}" oninput="const pr=document.getElementById('ep-preview');if(pr && this.value)pr.src=this.value;" />
              <input class="input" id="ep-lat" type="number" step="0.000001" value="\${p.lat}" required />
              <input class="input" id="ep-lng" type="number" step="0.000001" value="\${p.lng}" required />
              <div id="ep-err" style="grid-column:1/-1;color:var(--rose);font-size:13px;"></div>
              <div style="grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;align-items:center;margin-top:4px;">
                <button class="btn btn-secondary" type="button" onclick="fillGpsInputs('ep-lat','ep-lng','ep-err')">\${esc(a.myLocationBtn)}</button>
                <div style="display:flex;gap:8px;">
                  <button class="btn btn-secondary" type="button" onclick="closeEditPlaceModal()">\${esc(a.cancelBtn)}</button>
                  <button class="btn btn-primary" type="submit">\${esc(a.saveChangesBtn)}</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      \`;
      window.addEventListener("keydown", onModalEscape);
    }

    async function saveEditPlace(e, placeId) {
      e.preventDefault();
      const a = TEXT[state.lang].adm;
      const errEl = document.getElementById("ep-err");
      const res = await fetch("/api/admin/places/" + encodeURIComponent(placeId), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nameBg: document.getElementById("ep-nameBg").value,
          nameEn: document.getElementById("ep-nameEn").value,
          kind: document.getElementById("ep-kind").value,
          addressBg: document.getElementById("ep-addrBg").value,
          shortDescBg: document.getElementById("ep-descBg").value,
          workingHoursBg: document.getElementById("ep-hoursBg").value,
          phone: document.getElementById("ep-phone").value,
          email: document.getElementById("ep-email").value,
          bestTimeBg: document.getElementById("ep-bestBg").value,
          bestTimeEn: document.getElementById("ep-bestEn").value,
          imageUrl: document.getElementById("ep-imageUrl").value,
          lat: Number(document.getElementById("ep-lat").value),
          lng: Number(document.getElementById("ep-lng").value),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (errEl) errEl.textContent = data.error || a.saveErrMsg;
        showToast(data.error || a.saveErrMsg, "err");
        return;
      }
      await loadState(true);
      closeEditPlaceModal();
      showToast(a.savedOk, "ok");
      render();
    }

    async function renderAdmin() {
      const a = TEXT[state.lang].adm;
      if (!state.adminAuthenticated) {
        return \`
          <section class="card" style="max-width:420px;margin:40px auto;padding:28px;">
            <h1 style="font-size:26px;">\${esc(a.loginTitle)}</h1>
            <p style="font-size:13px;color:var(--ink-muted);">\${esc(a.loginSub)}</p>
            <form id="login-form" style="display:flex;flex-direction:column;gap:12px;margin-top:16px;" onsubmit="submitLogin(event)">
              <input class="input" type="email" id="adm-email" placeholder="\${esc(a.emailPh)}" required />
              <input class="input" type="password" id="adm-pass" placeholder="\${esc(a.passPh)}" required />
              <div id="adm-err" style="color:var(--rose);font-size:13px;"></div>
              <button class="btn btn-primary" type="submit">\${esc(a.loginBtn)}</button>
            </form>
          </section>
        \`;
      }

      const [qrRes, reqRes] = await Promise.all([
        fetch("/api/admin/qr"),
        fetch("/api/admin/visit-requests"),
        loadVendorScript("/vendor/qrcode.min.js").catch(() => null),
      ]);
      const qrData = await qrRes.json();
      const reqData = await reqRes.json();
      cachedQrItems = Array.isArray(qrData.items) ? qrData.items : [];
      cachedDeletedCount = Number(qrData.deletedCount || 0);
      if (qrData.settings) {
        state.strictGpsMode = Boolean(qrData.settings.strictGpsMode);
        if (qrData.settings.demoLocation) state.demoLocation = qrData.settings.demoLocation;
      }
      const dl = state.demoLocation || {};
      const visitReqs = Array.isArray(reqData.items) ? reqData.items : [];

      return \`
        <div class="no-print" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;align-items:center;">
          <div>
            <h1 style="font-size:30px;">\${esc(a.portalTitle)}</h1>
            <p style="margin:4px 0 0;color:var(--ink-muted);font-size:14px;">\${esc(a.portalSub)}</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-primary" onclick="printExamplePlaques()">\${esc(a.printExamplesBtn)}</button>
            <button class="btn btn-secondary" onclick="window.print()">\${esc(a.printAllBtn)}</button>
            <button class="btn btn-secondary" onclick="logoutAdmin()">\${esc(a.logoutBtn)}</button>
          </div>
        </div>

        <section id="adm-settings-card" class="card no-print" style="padding:18px 22px;margin-top:18px;display:flex;flex-direction:column;gap:16px;">
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;align-items:center;">
            <div>
              <strong>\${esc(a.strictGpsTitle)}</strong>
              <div style="font-size:13px;color:var(--ink-muted);margin-top:2px;">\${esc(a.strictGpsSub)}</div>
            </div>
            <label style="display:flex;align-items:center;gap:10px;cursor:pointer;font-size:13.5px;font-weight:600;">
              <input type="checkbox" \${state.strictGpsMode ? "checked" : ""} onchange="toggleStrictGps(this.checked)" style="width:18px;height:18px;" />
              <span id="gps-mode-status">\${esc(state.strictGpsMode ? a.gpsActiveBadge : a.gpsRelaxedBadge)}</span>
            </label>
          </div>

          <form onsubmit="saveDemoLocation(event)" style="border-top:1px solid var(--border);padding-top:14px;display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;align-items:center;">
              <div>
                <strong>\${esc(a.demoLocTitle)}</strong>
                <div style="font-size:12.5px;color:var(--ink-muted);">\${esc(a.demoLocSub)}</div>
              </div>
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:600;">
                <input type="checkbox" id="dl-enabled" \${dl.enabled ? "checked" : ""} style="width:18px;height:18px;" />
                <span>\${esc(a.demoLocEnable)}</span>
              </label>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;">
              <input class="input" id="dl-lat" type="number" step="0.000001" placeholder="\${esc(a.dlLatPh)}" value="\${dl.lat ?? ''}" />
              <input class="input" id="dl-lng" type="number" step="0.000001" placeholder="\${esc(a.dlLngPh)}" value="\${dl.lng ?? ''}" />
              <input class="input" id="dl-radius" type="number" min="50" max="2000" placeholder="\${esc(a.dlRadiusPh)}" value="\${dl.radiusM || 300}" />
              <input class="input" id="dl-label" placeholder="\${esc(a.dlLabelPh)}" value="\${esc(dl.label || '')}" />
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <button class="btn btn-secondary" type="button" onclick="fillGpsInputs('dl-lat','dl-lng','dl-feedback')">\${esc(a.getMyGpsBtn)}</button>
              <button class="btn btn-primary" type="submit">\${esc(a.saveSettingsBtn)}</button>
              <span id="dl-feedback" style="font-size:12.5px;font-weight:600;color:var(--pine);"></span>
            </div>
          </form>
        </section>

        <section id="adm-reqs-card" class="card no-print" style="padding:22px;margin-top:20px;">
          <h2 style="font-size:20px;margin-bottom:12px;">\${esc(a.visitReqsTitle)} (\${visitReqs.length})</h2>
          \${visitReqs.length === 0 ? \`<p style="font-size:13px;color:var(--ink-muted);margin:0;">\${esc(a.visitReqsEmpty)}</p>\` : \`
            <div style="display:flex;flex-direction:column;gap:8px;">
              \${visitReqs.map(vr => \`
                <div style="padding:10px 12px;border:1px solid var(--border);border-radius:10px;font-size:13px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
                  <div><strong>\${esc(vr.placeName)}</strong> — \${esc(vr.visitorName)} (\${esc(vr.contact)})</div>
                  <div style="color:var(--ink-muted);">\${esc(vr.preferredDate)} • \${esc(vr.groupSize)} \${esc(a.guestsUnit)} \${vr.note ? '• ' + esc(vr.note) : ''}</div>
                </div>
              \`).join("")}
            </div>
          \`}
        </section>

        <section id="adm-add-card" class="card no-print" style="padding:22px;margin-top:20px;">
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px;">
            <h2 style="font-size:20px;">\${esc(a.addCardTitle)}</h2>
            \${cachedDeletedCount > 0 ? \`<button class="btn btn-secondary" type="button" style="font-size:12.5px;" onclick="restoreBuiltInPlaces()">\${esc(a.restoreBtn)} (\${cachedDeletedCount})</button>\` : ""}
          </div>
          <form onsubmit="createPlace(event)" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%, 240px),1fr));gap:10px;">
            <input class="input" id="np-nameBg" placeholder="\${esc(a.nameBgPh)}" required />
            <input class="input" id="np-nameEn" placeholder="\${esc(a.nameEnPh)}" required />
            <select class="input" id="np-kind"><option value="landmark">\${esc(a.kindLandmark)}</option><option value="event">\${esc(a.kindEvent)}</option><option value="producer">\${esc(a.kindProducer)}</option></select>
            <input class="input" id="np-slug" placeholder="\${esc(a.slugPh)}" />
            <input class="input" id="np-addrBg" placeholder="\${esc(a.addrBgPh)}" />
            <input class="input" id="np-descBg" placeholder="\${esc(a.descBgPh)}" />
            <input class="input" id="np-hoursBg" placeholder="\${esc(a.hoursBgPh)}" />
            <input class="input" id="np-phone" placeholder="\${esc(a.phonePh)}" />
            <input class="input" id="np-bestBg" placeholder="\${esc(a.bestBgPh)}" />
            <input class="input" id="np-bestEn" placeholder="\${esc(a.bestEnPh)}" />
            <input class="input" id="np-imageUrl" placeholder="\${esc(a.imgPlaceholder)}" />
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <input class="input" id="np-lat" type="number" step="0.0001" value="42.6210" style="width:100%;min-width:0;" required />
              <input class="input" id="np-lng" type="number" step="0.0001" value="25.3940" style="width:100%;min-width:0;" required />
            </div>
            <div style="grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <button class="btn btn-primary" type="submit">\${esc(a.addSubmitBtn)}</button>
              <button class="btn btn-secondary" type="button" onclick="fillGpsInputs('np-lat','np-lng','np-err')">\${esc(a.myLocationBtn)}</button>
            </div>
          </form>
          <div id="np-err" style="color:var(--rose);font-size:13px;margin-top:8px;"></div>
        </section>

        <div class="no-print" style="margin-top:20px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;align-items:center;">
          <input id="adm-qr-filter" class="input" style="width:min(100%, 380px);" placeholder="\${esc(a.filterPlaques)}" value="\${esc(adminFilterText)}" oninput="filterAdminPlaques(this.value)" />
        </div>

        <section class="admin-grid" style="margin-top:14px;">
          \${cachedQrItems.map((item, idx) => {
            const hay = (item.nameBg + " " + item.nameEn + " " + item.slug + " " + item.code).toLowerCase();
            const hidden = adminFilterText && !hay.includes(adminFilterText);
            return \`
              <div id="plaque-\${esc(item.slug)}" class="card qr-plaque" data-search="\${esc(hay)}" style="padding:18px;display:\${hidden ? 'none' : 'flex'};flex-direction:column;gap:10px;text-align:center;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <div style="display:flex;align-items:center;gap:6px;">
                    <img src="\${esc(getBadgeUrl(item))}" alt="" style="width:28px;height:28px;border-radius:999px;object-fit:cover;border:1.5px solid var(--border);background:#FDF6F0;" />
                    <span class="pill pill-rose">\${esc(item.code)}</span>
                  </div>
                  <span class="no-print" style="font-size:12px;color:var(--ink-muted);">\${item.scanCount} \${esc(a.scansUnit)}</span>
                </div>
                <div class="qr-plaque-head">\${esc(a.plaqueHead)}</div>
                <strong style="font-size:15px;line-height:1.3;">\${esc(state.lang === 'bg' ? item.nameBg : (item.nameEn || item.nameBg))}</strong>
                <div class="qr-svg-box">\${makeQrSvg(location.origin + item.scanPath)}</div>
                <div class="qr-plaque-foot">\${esc(a.plaqueFoot)}</div>
                <div class="qr-preview no-print">\${esc(item.scanPath)}</div>
                <div class="no-print" style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">
                  <button class="btn btn-primary" style="padding:7px 11px;font-size:12px;" onclick="downloadPlaquePng(cachedQrItems[\${idx}].slug, cachedQrItems[\${idx}].nameBg, cachedQrItems[\${idx}].addressBg, cachedQrItems[\${idx}].code, cachedQrItems[\${idx}].scanPath)">\${esc(a.pngBtn)}</button>
                  <button class="btn btn-secondary" style="padding:7px 11px;font-size:12px;" onclick="printSinglePlaque('\${esc(item.slug)}')">\${esc(a.printBtn)}</button>
                  <button class="btn btn-secondary" style="padding:7px 11px;font-size:12px;" onclick="navigate('\${item.scanPath}&adm=1')">\${esc(a.testBtn)}</button>
                  <button class="btn btn-secondary" style="padding:7px 10px;font-size:12px;" onclick="navigator.clipboard.writeText(location.origin + '\${item.scanPath}');showToast(TEXT[state.lang].adm.copiedBtn,'ok');">\${esc(a.copyBtn)}</button>
                  <button class="btn btn-secondary" style="padding:7px 10px;font-size:12px;color:var(--royal);" onclick="openEditPlaceModal('\${esc(item.placeId)}')">\${esc(a.editBtn)}</button>
                  <button class="btn btn-secondary" style="padding:7px 10px;font-size:12px;color:var(--rose);" onclick="deletePlace('\${esc(item.placeId)}', cachedQrItems[\${idx}].nameBg)">\${esc(a.deleteBtn)}</button>
                </div>
              </div>
            \`;
          }).join("")}
        </section>
      \`;
    }

    async function submitVisitRequest(e, placeSlug) {
      e.preventDefault();
      const t = TEXT[state.lang];
      const fb = document.getElementById("vr-feedback");
      const res = await fetch("/api/visit-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          placeSlug,
          visitorName: document.getElementById("vr-name").value.trim(),
          contact: document.getElementById("vr-contact").value.trim(),
          preferredDate: document.getElementById("vr-date").value,
          groupSize: Number(document.getElementById("vr-size").value || 1),
          note: document.getElementById("vr-note").value.trim(),
        })
      });
      const data = await res.json();
      if (!res.ok) {
        if (fb) { fb.style.color = "var(--rose)"; fb.textContent = data.error || "Error"; }
        return;
      }
      if (fb) { fb.style.color = "var(--pine)"; fb.textContent = "✓ " + t.requestSent; }
      e.target.reset();
    }

    async function deletePlace(id, label) {
      const a = TEXT[state.lang].adm;
      if (label && !confirm(a.confirmDeletePrefix + " „" + label + "“?")) return;
      const res = await fetch("/api/admin/places/" + encodeURIComponent(id), { method: "DELETE" });
      if (res.ok) {
        await loadState(true);
        showToast(a.deletedOk, "ok");
        render();
      }
    }

    async function submitLogin(e) {
      e.preventDefault();
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: document.getElementById("adm-email").value, password: document.getElementById("adm-pass").value })
      });
      if (!res.ok) {
        document.getElementById("adm-err").textContent = TEXT[state.lang].adm.loginInvalid;
        return;
      }
      await loadState(true);
      render();
    }

    async function logoutAdmin() {
      await fetch("/api/admin/logout", { method: "POST" });
      await loadState(true);
      render();
    }

    async function createPlace(e) {
      e.preventDefault();
      const a = TEXT[state.lang].adm;
      const res = await fetch("/api/admin/places", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: document.getElementById("np-slug").value,
          kind: document.getElementById("np-kind").value,
          nameBg: document.getElementById("np-nameBg").value,
          nameEn: document.getElementById("np-nameEn").value,
          addressBg: document.getElementById("np-addrBg")?.value || "",
          shortDescBg: document.getElementById("np-descBg")?.value || "",
          workingHoursBg: document.getElementById("np-hoursBg")?.value || "",
          phone: document.getElementById("np-phone")?.value || "",
          imageUrl: document.getElementById("np-imageUrl")?.value || "",
          bestTimeBg: document.getElementById("np-bestBg").value,
          bestTimeEn: document.getElementById("np-bestEn").value,
          lat: Number(document.getElementById("np-lat").value),
          lng: Number(document.getElementById("np-lng").value),
        })
      });
      const data = await res.json();
      if (!res.ok) {
        document.getElementById("np-err").textContent = data.error || "Error";
        showToast(data.error || "Error", "err");
        return;
      }
      await loadState(true);
      showToast(a.addedOk, "ok");
      render();
    }

    async function tryGetCoords() {
      if (!navigator.geolocation) return null;
      return new Promise((resolve) => {
        let done = false;
        const timer = setTimeout(() => { if (!done) { done = true; resolve(null); } }, 6500);
        navigator.geolocation.getCurrentPosition(
          (pos) => { if (!done) { done = true; clearTimeout(timer); resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }); } },
          () => { if (!done) { done = true; clearTimeout(timer); resolve(null); } },
          { enableHighAccuracy: true, timeout: 6200, maximumAge: 30000 }
        );
      });
    }

    let lastStampBanner = null;
    function normPath(p) {
      let s = String(p || "/");
      while (s.length > 1 && s.endsWith("/")) s = s.slice(0, -1);
      return s;
    }
    async function handleRoute() {
      stopQrScanner();
      const url = new URL(location.href);
      const pathname = normPath(url.pathname);
      const checkinSlug = url.searchParams.get("checkin");
      const checkinToken = url.searchParams.get("t");
      const legacyStampToken = pathname.startsWith("/places/") ? url.searchParams.get("stamp") : null;
      const targetSlug = checkinSlug || (legacyStampToken ? pathname.replace("/places/", "") : null);
      const targetToken = checkinToken || legacyStampToken;

      if (targetSlug && targetToken) {
        renderNav("/passport");
        const rootEl = document.getElementById("app");
        if (rootEl) {
          rootEl.innerHTML = \`<section class="card" style="padding:28px;max-width:520px;margin:28px auto;text-align:center;"><div style="font-size:16px;font-weight:700;">\${esc(TEXT[state.lang].qrVerifying)}</div></section>\`;
        }
        let challenge = "";
        try {
          const chRes = await fetch("/api/stamps/challenge", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ slug: targetSlug })
          });
          if (chRes.ok) {
            const chData = await chRes.json();
            challenge = chData.challenge || "";
          }
        } catch {}
        const coords = state.strictGpsMode ? await tryGetCoords() : null;
        const isAdminTestClick = Boolean(state.adminAuthenticated && url.searchParams.get("adm") === "1");
        const payload = { slug: targetSlug, token: targetToken, challenge, adminTest: isAdminTestClick };
        if (coords) {
          payload.lat = coords.lat;
          payload.lng = coords.lng;
          if (coords.accuracy != null) payload.accuracy = coords.accuracy;
        }
        const res = await fetch("/api/stamps/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        const placeObj = state.places.find(x => x.slug === targetSlug);
        const placeName = placeObj ? tObj(placeObj, "nameBg", "nameEn") : targetSlug;
        if (res.ok && data.valid) {
          if (Array.isArray(data.passport)) state.passport = data.passport;
          if (!data.already) {
            localStorage.setItem(PROFILE_BADGE_KEY, targetSlug);
          }
          lastStampBanner = {
            status: data.already ? "already" : "unlocked",
            slug: targetSlug,
            placeName,
            badgeUrl: getBadgeUrl(placeObj),
            gpsVerified: Boolean(data.gpsVerified),
            distanceM: data.distanceM,
          };
          await loadState(true);
        } else {
          lastStampBanner = {
            status: ["too_far", "gps_required", "accuracy_too_low", "impossible_travel", "challenge_invalid"].includes(data.reason) ? data.reason : "invalid",
            placeName,
            distanceM: data.distanceM,
            maxMeters: data.maxMeters,
          };
        }
        history.replaceState({}, "", "/passport");
      } else {
        lastStampBanner = null;
      }
      await render();
    }

    async function render() {
      destroyMaps();
      const pathname = normPath(location.pathname);
      renderNav(pathname);
      const root = document.getElementById("app");
      if (pathname === "/map") {
        root.innerHTML = renderMap();
        requestAnimationFrame(() => initMainLeafletMap());
      } else if (pathname === "/routes") {
        root.innerHTML = renderRoutes();
        requestAnimationFrame(() => initRoutesLeafletMap());
      } else if (pathname === "/passport") {
        root.innerHTML = renderPassport();
      } else if (pathname.startsWith("/places/")) {
        const slug = pathname.replace("/places/", "");
        root.innerHTML = renderPlaceDetail(slug, null);
        const placeObj = state.places.find(x => x.slug === slug);
        requestAnimationFrame(() => initDetailLeafletMap(placeObj));
      } else if (pathname.startsWith("/admin")) {
        root.innerHTML = await renderAdmin();
      } else {
        root.innerHTML = renderDiscover();
      }
    }

    loadState().then(() => handleRoute());
  </script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = reqUrl.pathname;

    if (pathname === "/icon.svg" && (req.method === "GET" || req.method === "HEAD")) {
      const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none"><rect width="32" height="32" rx="8" fill="#FAF7F2"/><circle cx="16" cy="16" r="13.5" stroke="#C69214" stroke-width="1.2" stroke-dasharray="2.5 2"/><path d="M16 7.5C19.2 10 21 12.8 21 15.6C21 18.7 18.8 20.8 16 20.8C13.2 20.8 11 18.7 11 15.6C11 12.8 12.8 10 16 7.5Z" fill="#B31B2C"/><path d="M16 10.6C17.8 12.2 18.6 14 18 15.8C17.5 17.2 16.5 17.8 16 17.8C15.5 17.8 14.5 17.2 14 15.8C13.4 14 14.2 12.2 16 10.6Z" fill="#FCEAEC" opacity="0.55"/><path d="M16 20.8V25.5" stroke="#2B6249" stroke-width="1.8" stroke-linecap="round"/><path d="M16 23.2C18 22 19.8 22.3 20.5 23.8C19 24.7 17.4 24.4 16 23.2Z" fill="#2B6249"/><path d="M16 23.2C14 22 12.2 22.3 11.5 23.8C13 24.7 14.6 24.4 16 23.2Z" fill="#2B6249"/></svg>`;
      res.writeHead(200, {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=604800",
        ...SECURITY_HEADERS,
      });
      res.end(req.method === "HEAD" ? undefined : iconSvg);
      return;
    }

    if (pathname === "/manifest.json" && (req.method === "GET" || req.method === "HEAD")) {
      const manifest = JSON.stringify({
        name: "Казанлък 365",
        short_name: "Казанлък 365",
        start_url: "/",
        display: "standalone",
        background_color: "#FAF7F2",
        theme_color: "#B31B2C",
        icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
      });
      res.writeHead(200, {
        "Content-Type": "application/manifest+json; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
        ...SECURITY_HEADERS,
      });
      res.end(req.method === "HEAD" ? undefined : manifest);
      return;
    }

    if (pathname.startsWith("/images/") || pathname.startsWith("/photos/") || pathname.startsWith("/vendor/") || pathname.startsWith("/badges/")) {
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405, SECURITY_HEADERS);
        res.end("Method not allowed");
        return;
      }
      const safeRel = pathname.replace(/^\/+/, "");
      const filePath = path.resolve(PUBLIC_DIR, safeRel);
      if (!filePath.startsWith(PUBLIC_DIR + path.sep)) {
        res.writeHead(403, SECURITY_HEADERS);
        res.end("Forbidden");
        return;
      }
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        const mime = MIME_TYPES[ext] || "application/octet-stream";
        res.writeHead(200, {
          "Content-Type": mime,
          "Cache-Control": "public, max-age=604800, immutable",
          ...SECURITY_HEADERS,
        });
        if (req.method === "HEAD") { res.end(); return; }
        fs.createReadStream(filePath).pipe(res);
        return;
      }
      res.writeHead(404, SECURITY_HEADERS);
      res.end("Not found");
      return;
    }

    const store = STORE;

    if (pathname === "/api/health" && (req.method === "GET" || req.method === "HEAD")) {
      const payload = {
        ok: true,
        mode: "standalone-demo",
        region: "Kazanlak Municipality",
        counts: {
          landmarks: store.places.filter((p) => p.kind === "landmark").length,
          events: store.places.filter((p) => p.kind === "event").length,
          producers: store.places.filter((p) => p.kind === "producer").length,
          routes: store.routes.length,
        },
      };
      if (req.method === "HEAD") {
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...SECURITY_HEADERS });
        res.end();
        return;
      }
      return sendJson(res, 200, payload);
    }

    if (pathname === "/api/demo/state" && req.method === "GET") {
      const dl = store.settings?.demoLocation || {};
      return sendJson(res, 200, {
        places: store.places.map(sanitizePlace),
        routes: store.routes,
        adminAuthenticated: Boolean(parseSession(req)),
        passport: parsePassportCookie(req),
        strictGpsMode: Boolean(store.settings?.strictGpsMode),
        demoLocation: { enabled: Boolean(dl.enabled), label: String(dl.label || ""), radiusM: Number(dl.radiusM || 300) },
      });
    }

    if (pathname === "/api/passport/reset" && req.method === "POST") {
      return sendJson(
        res,
        200,
        { ok: true, passport: [] },
        { "Set-Cookie": buildPassportSetCookie(req, [], true) }
      );
    }

    if (pathname === "/api/stamps/challenge" && req.method === "POST") {
      if (!checkRateLimit(getClientIp(req), "chg", 60, 10 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many challenge requests" });
      }
      const body = await readJsonBody(req);
      const place = store.places.find((p) => p.slug === body.slug);
      if (!place || !place.stamp) return sendJson(res, 404, { error: "Stamp not found" });
      return sendJson(res, 200, signChallenge(place.slug, getClientIp(req)));
    }

    if (pathname === "/api/stamps/verify" && req.method === "POST") {
      const clientIp = getClientIp(req);
      if (!checkRateLimit(clientIp, "stamp", 30, 10 * 60 * 1000)) {
        return sendJson(res, 429, { valid: false, reason: "rate_limited", error: "Too many verification attempts" });
      }
      const body = await readJsonBody(req);
      const place = store.places.find((p) => p.slug === body.slug);
      if (!place || !place.stamp) {
        return sendJson(res, 404, { valid: false, reason: "not_found", error: "Stamp not found" });
      }
      if (!verifyStampToken(place.stamp.code, place.stamp.secret, body.token)) {
        return sendJson(res, 400, { valid: false, reason: "invalid_token", error: "Invalid QR token" });
      }

      const strictMode = Boolean(store.settings?.strictGpsMode);
      const isAdminTest = Boolean(body.adminTest && parseSession(req));
      if (strictMode && !isAdminTest && !consumeChallenge(body.challenge, place.slug, clientIp)) {
        return sendJson(res, 403, {
          valid: false,
          reason: "challenge_invalid",
          error: "Verification challenge missing, expired, or already used",
        });
      }

      const dl = store.settings?.demoLocation || {};
      const demoLocActive = Boolean(dl.enabled && Number.isFinite(Number(dl.lat)) && Number.isFinite(Number(dl.lng)));
      const targetLat = demoLocActive ? Number(dl.lat) : place.lat;
      const targetLng = demoLocActive ? Number(dl.lng) : place.lng;
      const limitM = demoLocActive ? Math.max(50, Math.min(2000, Number(dl.radiusM) || 300)) : maxAllowedMeters(place.slug);

      const latNum = Number(body.lat);
      const lngNum = Number(body.lng);
      const accNum = body.accuracy != null ? Number(body.accuracy) : null;
      const hasCoords =
        body.lat != null &&
        body.lng != null &&
        Number.isFinite(latNum) &&
        Number.isFinite(lngNum) &&
        !(latNum === 0 && lngNum === 0) &&
        Math.abs(latNum) <= 90 &&
        Math.abs(lngNum) <= 180;

      if (hasCoords && accNum !== null && (!Number.isFinite(accNum) || accNum > 500)) {
        if (strictMode && !isAdminTest) {
          return sendJson(res, 403, {
            valid: false,
            reason: "accuracy_too_low",
            accuracy: Math.round(accNum),
            error: "GPS signal accuracy too weak (enable precise location)",
          });
        }
      }

      const distanceM = hasCoords ? Math.round(distanceMeters(latNum, lngNum, targetLat, targetLng)) : null;
      const gpsVerified = distanceM !== null && distanceM <= limitM;

      if (strictMode && !gpsVerified && !isAdminTest) {
        return sendJson(res, 403, {
          valid: false,
          reason: distanceM !== null ? "too_far" : "gps_required",
          distanceM,
          maxMeters: limitM,
          demoLocationActive: demoLocActive,
          demoLabel: demoLocActive ? String(dl.label || "") : "",
          error: distanceM !== null ? "Visitor is outside allowed site radius" : "On-site GPS verification required",
        });
      }

      const current = parsePassportCookie(req);
      if (strictMode && !isAdminTest && !demoLocActive && current.length > 0 && hasCoords) {
        const last = current[0];
        const prevPlace = store.places.find((p) => p.slug === last.slug);
        const prevMs = Date.parse(last.at || "");
        if (prevPlace && prevPlace.slug !== place.slug && Number.isFinite(prevMs)) {
          const dtSec = Math.max(1, (Date.now() - prevMs) / 1000);
          const distBetween = distanceMeters(prevPlace.lat, prevPlace.lng, place.lat, place.lng);
          const speedMps = distBetween / dtSec;
          if (distBetween > 800 && speedMps > 50) {
            return sendJson(res, 403, {
              valid: false,
              reason: "impossible_travel",
              error: "Impossible travel speed between consecutive check-ins",
            });
          }
        }
      }

      const existingIdx = current.findIndex((s) => s.code === place.stamp.code);
      let nextStamps = current.slice();
      if (existingIdx === -1) {
        nextStamps = [
          {
            code: place.stamp.code,
            slug: place.slug,
            at: new Date().toISOString(),
            gps: gpsVerified,
          },
          ...nextStamps,
        ].slice(0, 40);
        place.stamp.scanCount += 1;
        saveStore(store);
      } else if (gpsVerified && !nextStamps[existingIdx].gps) {
        nextStamps[existingIdx] = { ...nextStamps[existingIdx], gps: true };
      }

      return sendJson(
        res,
        200,
        {
          valid: true,
          already: existingIdx !== -1,
          gpsVerified,
          distanceM,
          demoLocationActive: demoLocActive,
          passport: nextStamps,
          stamp: {
            code: place.stamp.code,
            placeSlug: place.slug,
            titleBg: place.stamp.titleBg,
            titleEn: place.stamp.titleEn,
            group: place.stamp.group,
          },
        },
        { "Set-Cookie": buildPassportSetCookie(req, nextStamps) }
      );
    }

    if (pathname === "/api/visit-requests" && req.method === "POST") {
      if (!checkRateLimit(getClientIp(req), "vr", 15, 10 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many requests. Please try again later." });
      }
      const b = await readJsonBody(req);
      const place = store.places.find((p) => p.slug === b.placeSlug);
      if (!place) return sendJson(res, 404, { error: "Place not found" });
      const visitorName = String(b.visitorName || "").trim();
      const contact = String(b.contact || "").trim();
      const preferredDate = String(b.preferredDate || "").trim();
      if (!visitorName || !contact || !preferredDate) {
        return sendJson(res, 400, { error: "Name, contact, and preferred date are required" });
      }
      const entry = {
        id: `vr_${Date.now()}`,
        placeSlug: place.slug,
        placeName: place.nameBg,
        visitorName: visitorName.slice(0, 120),
        contact: contact.slice(0, 120),
        preferredDate: preferredDate.slice(0, 30),
        groupSize: Math.max(1, Math.min(200, Number(b.groupSize) || 1)),
        note: String(b.note || "").trim().slice(0, 400),
        createdAt: new Date().toISOString(),
      };
      store.visitRequests = [entry, ...(store.visitRequests || [])].slice(0, 500);
      saveStore(store);
      return sendJson(res, 201, { ok: true, request: entry });
    }

    if (pathname === "/api/admin/visit-requests" && req.method === "GET") {
      if (!parseSession(req)) return sendJson(res, 401, { error: "Unauthorized" });
      return sendJson(res, 200, { items: store.visitRequests || [] });
    }

    if (pathname === "/api/admin/login" && req.method === "POST") {
      if (!checkRateLimit(getClientIp(req), "login", 10, 15 * 60 * 1000)) {
        return sendJson(res, 429, { error: "Too many login attempts. Please try again later." });
      }
      const body = await readJsonBody(req);
      if (
        String(body.email || "").toLowerCase() === ADMIN_EMAIL &&
        timingSafeStringEqual(body.password, ADMIN_PASSWORD)
      ) {
        const isHttps = String(req.headers["x-forwarded-proto"] || "").includes("https");
        const cookie = `k365_demo_admin=${signSession(ADMIN_EMAIL)}; HttpOnly; Path=/; SameSite=Lax${isHttps ? "; Secure" : ""}`;
        return sendJson(res, 200, { ok: true }, { "Set-Cookie": cookie });
      }
      return sendJson(res, 401, { error: "Invalid credentials" });
    }

    if (pathname === "/api/admin/logout" && req.method === "POST") {
      const isHttps = String(req.headers["x-forwarded-proto"] || "").includes("https");
      return sendJson(
        res,
        200,
        { ok: true },
        { "Set-Cookie": `k365_demo_admin=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${isHttps ? "; Secure" : ""}` }
      );
    }

    if (pathname === "/api/admin/settings" && req.method === "POST") {
      if (!parseSession(req)) return sendJson(res, 401, { error: "Unauthorized" });
      const b = await readJsonBody(req);
      const nextSettings = { ...(store.settings || {}) };
      if (b.strictGpsMode !== undefined) {
        nextSettings.strictGpsMode = Boolean(b.strictGpsMode);
      }
      if (b.demoLocation && typeof b.demoLocation === "object") {
        const dl = b.demoLocation;
        const lat = dl.lat !== "" && dl.lat != null ? Number(dl.lat) : null;
        const lng = dl.lng !== "" && dl.lng != null ? Number(dl.lng) : null;
        const enabled = Boolean(dl.enabled && Number.isFinite(lat) && Number.isFinite(lng));
        nextSettings.demoLocation = {
          enabled,
          lat: Number.isFinite(lat) ? lat : null,
          lng: Number.isFinite(lng) ? lng : null,
          radiusM: Math.max(50, Math.min(2000, Number(dl.radiusM) || 300)),
          label: String(dl.label || "").trim().slice(0, 80),
        };
      }
      store.settings = nextSettings;
      saveStore(store);
      return sendJson(res, 200, { ok: true, settings: store.settings });
    }

    if (pathname === "/api/admin/places/restore" && req.method === "POST") {
      if (!parseSession(req)) return sendJson(res, 401, { error: "Unauthorized" });
      const currentSlugs = new Set(store.places.map((p) => p.slug));
      for (const ref of INITIAL_DATA.places) {
        if (!currentSlugs.has(ref.slug)) {
          store.places.push(structuredClone(ref));
        }
      }
      store.deletedSlugs = [];
      saveStore(store);
      return sendJson(res, 200, { ok: true, count: store.places.length });
    }

    if (pathname === "/api/admin/qr" && req.method === "GET") {
      if (!parseSession(req)) return sendJson(res, 401, { error: "Unauthorized" });
      const items = store.places
        .filter((p) => p.stamp)
        .map((p) => {
          const token = createStampToken(p.stamp.code, p.stamp.secret);
          return {
            placeId: p.id,
            slug: p.slug,
            nameBg: p.nameBg,
            nameEn: p.nameEn,
            addressBg: p.addressBg,
            badgeUrl: sanitizePlace(p).badgeUrl,
            code: p.stamp.code,
            titleBg: p.stamp.titleBg,
            scanCount: p.stamp.scanCount,
            scanPath: `/passport?checkin=${encodeURIComponent(p.slug)}&t=${encodeURIComponent(token)}`,
          };
        });
      return sendJson(res, 200, {
        items,
        deletedCount: (store.deletedSlugs || []).length,
        settings: store.settings || { strictGpsMode: DEFAULT_STRICT_GPS, demoLocation: { enabled: false, lat: null, lng: null, radiusM: 300, label: "" } },
      });
    }

    if (pathname === "/api/admin/places" && req.method === "POST") {
      if (!parseSession(req)) return sendJson(res, 401, { error: "Unauthorized" });
      const b = await readJsonBody(req);
      const lat = Number(b.lat);
      const lng = Number(b.lng);
      if (!isInsideKazanlak(lat, lng)) {
        return sendJson(res, 400, {
          error: `Coordinates must be inside Kazanlak Municipality (${BOUNDS.south}..${BOUNDS.north} N, ${BOUNDS.west}..${BOUNDS.east} E).`,
        });
      }
      const nameBg = String(b.nameBg || "").trim().slice(0, 140);
      const nameEn = String(b.nameEn || "").trim().slice(0, 140);
      if (!nameBg || !nameEn) {
        return sendJson(res, 400, { error: "Name (BG & EN) is required" });
      }
      const rawSlug = String(b.slug || nameEn || nameBg)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "");
      const slug = rawSlug || `place-${Date.now().toString(36)}`;
      if (store.places.some((p) => p.slug === slug)) {
        return sendJson(res, 400, { error: "Unique slug is required" });
      }
      const kind = ["landmark", "event", "producer"].includes(b.kind) ? b.kind : "landmark";
      const bestTimeBg = String(b.bestTimeBg || "").trim().slice(0, 200) || "Целогодишно";
      const bestTimeEn = String(b.bestTimeEn || "").trim().slice(0, 200) || "Year-round";
      const addressBg = String(b.addressBg || "").trim().slice(0, 180) || "Община Казанлък";
      const addressEn = String(b.addressEn || "").trim().slice(0, 180) || "Kazanlak Municipality";
      const shortDescBg = String(b.shortDescBg || "").trim().slice(0, 260) || nameBg;
      const shortDescEn = String(b.shortDescEn || "").trim().slice(0, 260) || nameEn;
      const workingHoursBg = String(b.workingHoursBg || "").trim().slice(0, 120) || "09:00 – 17:30";
      const workingHoursEn = String(b.workingHoursEn || "").trim().slice(0, 120) || "09:00 – 17:30";
      const phone = String(b.phone || "").trim().slice(0, 60) || undefined;
      const customImg = String(b.imageUrl || "").trim();
      const safeImg = customImg && (customImg.startsWith("/photos/") || customImg.startsWith("/images/") || customImg.startsWith("https://")) ? customImg : "";
      const fallbackSvg =
        kind === "producer"
          ? "/images/cover-producer.svg"
          : kind === "event"
          ? "/images/cover-event.svg"
          : "/images/cover-museum.svg";
      const code = `KZ-${slug.slice(0, 6).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;
      const newPlace = {
        id: `p_${Date.now()}`,
        slug,
        kind,
        nameBg,
        nameEn,
        shortDescBg,
        shortDescEn,
        fullDescBg: shortDescBg,
        fullDescEn: shortDescEn,
        bestTimeBg,
        bestTimeEn,
        bestSeasons: ["year_round"],
        eventDateRangeBg: null,
        eventDateRangeEn: null,
        lat,
        lng,
        addressBg,
        addressEn,
        workingHoursBg,
        workingHoursEn,
        ...(phone ? { phone } : {}),
        thumbUrl: safeImg || fallbackSvg,
        imageUrl: safeImg || fallbackSvg,
        fallbackImage: fallbackSvg,
        stamp: {
          code,
          secret: crypto.randomBytes(12).toString("hex"),
          titleBg: nameBg,
          titleEn: nameEn,
          group: kind === "producer" ? "producers" : kind === "event" ? "events" : "culture",
          scanCount: 0,
        },
      };
      store.deletedSlugs = (store.deletedSlugs || []).filter((s) => s !== slug);
      store.places.push(newPlace);
      saveStore(store);
      return sendJson(res, 201, { place: sanitizePlace(newPlace) });
    }

    if (pathname.startsWith("/api/admin/places/") && req.method === "PUT") {
      if (!parseSession(req)) return sendJson(res, 401, { error: "Unauthorized" });
      let id;
      try {
        id = decodeURIComponent(pathname.replace("/api/admin/places/", ""));
      } catch {
        return sendJson(res, 400, { error: "Invalid place ID encoding" });
      }
      const target = store.places.find((p) => p.id === id);
      if (!target) {
        return sendJson(res, 404, { error: "Place not found" });
      }
      const b = await readJsonBody(req);
      if (b.lat !== undefined || b.lng !== undefined) {
        const nextLat = b.lat !== undefined ? Number(b.lat) : target.lat;
        const nextLng = b.lng !== undefined ? Number(b.lng) : target.lng;
        if (!isInsideKazanlak(nextLat, nextLng)) {
          return sendJson(res, 400, {
            error: `Coordinates must be inside Kazanlak Municipality (${BOUNDS.south}..${BOUNDS.north} N, ${BOUNDS.west}..${BOUNDS.east} E).`,
          });
        }
        target.lat = nextLat;
        target.lng = nextLng;
      }
      if (b.kind !== undefined && ["landmark", "event", "producer"].includes(b.kind)) {
        target.kind = b.kind;
        if (target.stamp) {
          target.stamp.group = b.kind === "producer" ? "producers" : b.kind === "event" ? "events" : "culture";
        }
      }
      const strLimits = [
        ["nameBg", 140],
        ["nameEn", 140],
        ["addressBg", 180],
        ["addressEn", 180],
        ["shortDescBg", 260],
        ["shortDescEn", 260],
        ["fullDescBg", 1200],
        ["fullDescEn", 1200],
        ["workingHoursBg", 120],
        ["workingHoursEn", 120],
        ["bestTimeBg", 200],
        ["bestTimeEn", 200],
      ];
      for (const [key, limit] of strLimits) {
        if (b[key] !== undefined) {
          const val = String(b[key] || "").trim().slice(0, limit);
          if (val || !["nameBg", "nameEn"].includes(key)) {
            target[key] = val;
          }
        }
      }
      if (b.phone !== undefined) {
        const ph = String(b.phone || "").trim().slice(0, 60);
        if (ph) target.phone = ph;
        else delete target.phone;
      }
      if (b.email !== undefined) {
        const em = String(b.email || "").trim().slice(0, 120);
        if (em) target.email = em;
        else delete target.email;
      }
      if (b.imageUrl !== undefined) {
        const img = String(b.imageUrl || "").trim();
        if (img && (img.startsWith("/photos/") || img.startsWith("/images/") || img.startsWith("https://"))) {
          target.imageUrl = img;
          target.thumbUrl = img;
        }
      }
      if (target.stamp) {
        target.stamp.titleBg = target.nameBg;
        target.stamp.titleEn = target.nameEn;
      }
      saveStore(store);
      return sendJson(res, 200, { ok: true, place: sanitizePlace(target) });
    }

    if (pathname.startsWith("/api/admin/places/") && req.method === "DELETE") {
      if (!parseSession(req)) return sendJson(res, 401, { error: "Unauthorized" });
      let id;
      try {
        id = decodeURIComponent(pathname.replace("/api/admin/places/", ""));
      } catch {
        return sendJson(res, 400, { error: "Invalid place ID encoding" });
      }
      const target = store.places.find((p) => p.id === id);
      if (!target) {
        return sendJson(res, 404, { error: "Place not found" });
      }
      store.places = store.places.filter((p) => p.id !== id);
      if (INITIAL_DATA.places.some((p) => p.slug === target.slug)) {
        const set = new Set(store.deletedSlugs || []);
        set.add(target.slug);
        store.deletedSlugs = Array.from(set);
      }
      saveStore(store);
      return sendJson(res, 200, { ok: true, deletedSlug: target.slug });
    }

    if (pathname.startsWith("/api/")) {
      return sendJson(res, 404, { error: "Not found" });
    }

    const dl = store.settings?.demoLocation || {};
    const initialState = {
      places: store.places.map(sanitizePlace),
      routes: store.routes,
      adminAuthenticated: Boolean(parseSession(req)),
      passport: parsePassportCookie(req),
      strictGpsMode: Boolean(store.settings?.strictGpsMode),
      demoLocation: { enabled: Boolean(dl.enabled), label: String(dl.label || ""), radiusM: Number(dl.radiusM || 300) },
    };
    const safeJson = JSON.stringify(initialState).replace(/</g, "\\u003c");
    const html = APP_HTML.replace("<!--INITIAL_STATE-->", `<script>window.__INITIAL_STATE__=${safeJson};</script>`);
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      ...SECURITY_HEADERS,
    });
    res.end(req.method === "HEAD" ? undefined : html);
  } catch (err) {
    const status = err && Number.isInteger(err.statusCode) ? err.statusCode : 500;
    if (status === 500) console.error(err);
    sendJson(res, status, { error: status === 500 ? "Internal server error" : err.message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Kazanlak 365 server running at http://${HOST}:${PORT}`);
});
