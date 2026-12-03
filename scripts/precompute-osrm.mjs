import fs from "node:fs";
import path from "node:path";
import { INITIAL_DATA } from "../server/seed-data.mjs";

const ROOT = process.cwd();
const OUT_FILE = path.join(ROOT, "web", "precomputed-routes.json");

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
    raw.forEach((c) => {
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
  const coordStr = stopsArr.map((p) => `${p.lng},${p.lat}`).join(";");
  const url = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson&steps=true`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
  const data = await res.json();
  if (!data?.routes?.[0]) throw new Error("OSRM returned no routes");
  return data.routes[0];
}

async function main() {
  const placesBySlug = new Map(INITIAL_DATA.places.map((p) => [p.slug, p]));
  const resultRoutes = {};

  for (const route of INITIAL_DATA.routes) {
    const stops = route.stopSlugs.map((sl) => placesBySlug.get(sl)).filter(Boolean);
    const legs = [];
    if (route.id === "r1" && stops.length === 5) {
      const [partA, partB] = await Promise.all([
        fetchOsrmSegment([stops[0], stops[1], stops[2]]),
        fetchOsrmSegment([stops[3], stops[4]]),
      ]);
      const leg0 = extractLegCoordsAndSteps(partA.legs[0], stops[0], stops[1]);
      leg0.steps.unshift({
        icon: "🥾",
        textBg: "Слезте пеша от Мегалита до с. Бузовград (2.4 км), след което потеглете с кола към Казанлък.",
        textEn: "Walk 2.4 km down from Buzovgrad Megalith to your car, then drive toward Kazanlak.",
        distM: 2400,
      });
      legs.push({ idx: 0, fromSlug: stops[0].slug, toSlug: stops[1].slug, isWalk: false, ...leg0 });

      const leg1 = extractLegCoordsAndSteps(partA.legs[1], stops[1], stops[2]);
      legs.push({ idx: 1, fromSlug: stops[1].slug, toSlug: stops[2].slug, isWalk: false, ...leg1 });

      legs.push({
        idx: 2,
        fromSlug: stops[2].slug,
        toSlug: stops[3].slug,
        isWalk: true,
        distanceM: 220,
        durationSec: 180,
        coords: [[stops[2].lat, stops[2].lng], [stops[3].lat, stops[3].lng]],
        steps: [
          {
            icon: "🚶",
            textBg: "Оставете автомобила паркиран в центъра и минете пеша (~220 м, 3 мин.) от Художествената галерия до Исторически музей „Искра“.",
            textEn: "Leave the car parked centrally and walk (~220 m, 3 min) along the pedestrian zone from the Art Gallery to Iskra Museum.",
            distM: 220,
          },
        ],
      });

      const leg3 = extractLegCoordsAndSteps(partB.legs[0], stops[3], stops[4]);
      legs.push({ idx: 3, fromSlug: stops[3].slug, toSlug: stops[4].slug, isWalk: false, ...leg3 });
    } else {
      const osrmRoute = await fetchOsrmSegment(stops);
      for (let i = 0; i < stops.length - 1; i++) {
        const data = extractLegCoordsAndSteps(osrmRoute.legs[i], stops[i], stops[i + 1]);
        legs.push({ idx: i, fromSlug: stops[i].slug, toSlug: stops[i + 1].slug, isWalk: false, ...data });
      }
    }
    resultRoutes[route.id] = legs;
    console.log(
      `Precomputed ${route.id}: ${legs.length} legs, coords=${legs.map((l) => l.coords.length).join(",")}`
    );
  }

  const out = {
    generatedAt: new Date().toISOString(),
    routes: resultRoutes,
  };
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(out), "utf8");
  console.log(`Wrote ${OUT_FILE} (${fs.statSync(OUT_FILE).size} bytes)`);
}

main().catch((err) => {
  console.error("Failed to precompute OSRM routes:", err);
  process.exit(1);
});
