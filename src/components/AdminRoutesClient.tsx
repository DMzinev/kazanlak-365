"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { PlaceDTO, RouteDTO } from "@/lib/types";

export function AdminRoutesClient({
  initialRoutes,
  places,
}: {
  initialRoutes: RouteDTO[];
  places: PlaceDTO[];
}) {
  const [routes, setRoutes] = useState<RouteDTO[]>(initialRoutes);
  const [showForm, setShowForm] = useState(false);
  const [slug, setSlug] = useState("");
  const [nameBg, setNameBg] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [descBg, setDescBg] = useState("");
  const [descEn, setDescEn] = useState("");
  const [bestTimeBg, setBestTimeBg] = useState("");
  const [bestTimeEn, setBestTimeEn] = useState("");
  const [mode, setMode] = useState<"walking" | "cycling" | "driving">("walking");
  const [difficulty, setDifficulty] = useState<"easy" | "moderate" | "hard">("easy");
  const [distanceKm, setDistanceKm] = useState("4.5");
  const [durationMin, setDurationMin] = useState("90");
  const [selectedStopIds, setSelectedStopIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const reloadRoutes = async () => {
    const res = await fetch("/api/admin/routes");
    if (res.ok) {
      const data = await res.json();
      setRoutes(data.routes);
    }
  };

  const toggleStop = (placeId: string) => {
    setSelectedStopIds((prev) =>
      prev.includes(placeId)
        ? prev.filter((id) => id !== placeId)
        : [...prev, placeId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (selectedStopIds.length < 2) {
      setError("Please select at least 2 stops for the route.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/routes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: slug.trim(),
          nameBg: nameBg.trim(),
          nameEn: nameEn.trim(),
          descBg: descBg.trim(),
          descEn: descEn.trim(),
          bestTimeBg: bestTimeBg.trim(),
          bestTimeEn: bestTimeEn.trim(),
          mode,
          difficulty,
          distanceKm: Number(distanceKm),
          durationMin: Number(durationMin),
          stopPlaceIds: selectedStopIds,
          isPublished: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create route");
        return;
      }
      await reloadRoutes();
      setShowForm(false);
      setSlug("");
      setNameBg("");
      setNameEn("");
      setSelectedStopIds([]);
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Delete route "${title}"?`)) return;
    const res = await fetch(`/api/admin/routes/${id}`, { method: "DELETE" });
    if (res.ok) {
      await reloadRoutes();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink">
            Tourist Routes
          </h1>
          <p className="mt-1 text-xs text-ink-muted">
            Select ordered stops from Kazanlak places; route lines connect automatically.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-2 rounded-full bg-rose px-5 py-2.5 text-sm font-semibold text-surface hover:opacity-90"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{showForm ? "Close Form" : "Add Route"}</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-card border border-border bg-surface p-6"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="text-xs font-semibold text-ink">Slug</label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="rose-valley-bike"
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Name (BG)</label>
              <input
                type="text"
                required
                value={nameBg}
                onChange={(e) => setNameBg(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Name (EN)</label>
              <input
                type="text"
                required
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-ink">Description (BG)</label>
              <textarea
                rows={2}
                required
                value={descBg}
                onChange={(e) => setDescBg(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Description (EN)</label>
              <textarea
                rows={2}
                required
                value={descEn}
                onChange={(e) => setDescEn(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Best Time (BG)</label>
              <input
                type="text"
                required
                value={bestTimeBg}
                onChange={(e) => setBestTimeBg(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Best Time (EN)</label>
              <input
                type="text"
                required
                value={bestTimeEn}
                onChange={(e) => setBestTimeEn(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className="text-xs font-semibold text-ink">Mode</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as typeof mode)}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              >
                <option value="walking">Walking</option>
                <option value="cycling">Cycling</option>
                <option value="driving">Driving</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              >
                <option value="easy">Easy</option>
                <option value="moderate">Moderate</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Distance (km)</label>
              <input
                type="number"
                step="0.1"
                required
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Duration (min)</label>
              <input
                type="number"
                required
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-ink">
              Select Stops in Order ({selectedStopIds.length} selected):
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {places.map((p) => {
                const orderIndex = selectedStopIds.indexOf(p.id);
                const selected = orderIndex !== -1;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleStop(p.id)}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-medium ${
                      selected
                        ? "border-rose bg-rose-soft text-rose"
                        : "border-border bg-limestone text-ink"
                    }`}
                  >
                    <span className="truncate">{p.nameBg}</span>
                    {selected && (
                      <span className="ml-2 rounded-full bg-rose px-2 py-0.5 text-[11px] font-bold text-surface">
                        #{orderIndex + 1}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-soft px-4 py-2 text-xs font-semibold text-rose">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-rose px-6 py-2.5 text-sm font-semibold text-surface hover:opacity-90 disabled:opacity-60"
          >
            {saving ? "Creating..." : "Create Route"}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {routes.map((r) => (
          <div
            key={r.id}
            className="flex flex-col justify-between gap-4 rounded-card border border-border bg-surface p-5"
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-rose">
                  {r.mode}
                </span>
                <button
                  type="button"
                  onClick={() => handleDelete(r.id, r.nameBg)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-rose hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              </div>
              <h2 className="font-display text-xl font-semibold text-ink">
                {r.nameBg}
              </h2>
              <p className="text-xs text-ink-muted">{r.nameEn}</p>
            </div>
            <p className="text-xs text-ink-muted">
              {r.stops.length} stops / {r.distanceKm} km / {r.durationMin} min
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
