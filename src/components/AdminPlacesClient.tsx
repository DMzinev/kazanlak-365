"use client";

import { useState } from "react";
import { Plus, Trash2, Pencil } from "lucide-react";
import { KAZANLAK_BOUNDS } from "@/lib/kazanlak-bounds";
import type { PlaceDTO, SeasonKey } from "@/lib/types";

const SEASON_OPTIONS: SeasonKey[] = [
  "spring",
  "summer",
  "autumn",
  "winter",
  "year_round",
];

const IMAGE_PRESETS = [
  { label: "Thracian Tomb", value: "/images/cover-thracian.svg" },
  { label: "Roses / Valley", value: "/images/cover-roses.svg" },
  { label: "Museum / Culture", value: "/images/cover-museum.svg" },
  { label: "Monument", value: "/images/cover-monument.svg" },
  { label: "Nature / Park", value: "/images/cover-nature.svg" },
  { label: "Event / Festival", value: "/images/cover-event.svg" },
  { label: "Local Producer", value: "/images/cover-producer.svg" },
];

interface FormState {
  id: string | null;
  slug: string;
  kind: "landmark" | "event" | "producer";
  subtype: string;
  nameBg: string;
  nameEn: string;
  shortDescBg: string;
  shortDescEn: string;
  fullDescBg: string;
  fullDescEn: string;
  bestTimeBg: string;
  bestTimeEn: string;
  bestSeasons: SeasonKey[];
  eventDateRangeBg: string;
  eventDateRangeEn: string;
  lat: string;
  lng: string;
  addressBg: string;
  addressEn: string;
  workingHoursBg: string;
  workingHoursEn: string;
  contactUrl: string;
  phone: string;
  imageUrl: string;
  isPublished: boolean;
  stampTitleBg: string;
  stampTitleEn: string;
  collectionGroup: "thracian" | "roses" | "culture" | "nature" | "events" | "producers";
}

function emptyForm(): FormState {
  return {
    id: null,
    slug: "",
    kind: "landmark",
    subtype: "landmark",
    nameBg: "",
    nameEn: "",
    shortDescBg: "",
    shortDescEn: "",
    fullDescBg: "",
    fullDescEn: "",
    bestTimeBg: "",
    bestTimeEn: "",
    bestSeasons: ["year_round"],
    eventDateRangeBg: "",
    eventDateRangeEn: "",
    lat: "42.6194",
    lng: "25.3930",
    addressBg: "Казанлък",
    addressEn: "Kazanlak",
    workingHoursBg: "09:00 – 17:30",
    workingHoursEn: "09:00 – 17:30",
    contactUrl: "",
    phone: "",
    imageUrl: "/images/cover-museum.svg",
    isPublished: true,
    stampTitleBg: "",
    stampTitleEn: "",
    collectionGroup: "culture",
  };
}

export function AdminPlacesClient({ initialPlaces }: { initialPlaces: PlaceDTO[] }) {
  const [places, setPlaces] = useState<PlaceDTO[]>(initialPlaces);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reloadPlaces = async () => {
    const res = await fetch("/api/admin/places");
    if (res.ok) {
      const data = await res.json();
      setPlaces(data.places);
    }
  };

  const openCreate = () => {
    setForm(emptyForm());
    setError(null);
    setNotice(null);
    setShowForm(true);
  };

  const openEdit = (p: PlaceDTO) => {
    setForm({
      id: p.id,
      slug: p.slug,
      kind: (p.kind as FormState["kind"]) || "landmark",
      subtype: p.subtype,
      nameBg: p.nameBg,
      nameEn: p.nameEn,
      shortDescBg: p.shortDescBg,
      shortDescEn: p.shortDescEn,
      fullDescBg: p.fullDescBg,
      fullDescEn: p.fullDescEn,
      bestTimeBg: p.bestTimeBg,
      bestTimeEn: p.bestTimeEn,
      bestSeasons: p.bestSeasons.length ? p.bestSeasons : ["year_round"],
      eventDateRangeBg: p.eventDateRangeBg || "",
      eventDateRangeEn: p.eventDateRangeEn || "",
      lat: String(p.lat),
      lng: String(p.lng),
      addressBg: p.addressBg,
      addressEn: p.addressEn,
      workingHoursBg: p.workingHoursBg,
      workingHoursEn: p.workingHoursEn,
      contactUrl: p.contactUrl || "",
      phone: p.phone || "",
      imageUrl: p.imageUrl,
      isPublished: p.isPublished,
      stampTitleBg: p.stamp?.titleBg || p.nameBg,
      stampTitleEn: p.stamp?.titleEn || p.nameEn,
      collectionGroup:
        (p.stamp?.collectionGroup as FormState["collectionGroup"]) || "culture",
    });
    setError(null);
    setNotice(null);
    setShowForm(true);
  };

  const toggleSeason = (season: SeasonKey) => {
    setForm((prev) => {
      const exists = prev.bestSeasons.includes(season);
      const next = exists
        ? prev.bestSeasons.filter((s) => s !== season)
        : [...prev.bestSeasons, season];
      return { ...prev, bestSeasons: next.length ? next : ["year_round"] };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);

    const payload = {
      slug: form.slug.trim(),
      kind: form.kind,
      subtype: form.subtype.trim() || form.kind,
      nameBg: form.nameBg.trim(),
      nameEn: form.nameEn.trim(),
      shortDescBg: form.shortDescBg.trim(),
      shortDescEn: form.shortDescEn.trim(),
      fullDescBg: form.fullDescBg.trim(),
      fullDescEn: form.fullDescEn.trim(),
      bestTimeBg: form.bestTimeBg.trim(),
      bestTimeEn: form.bestTimeEn.trim(),
      bestSeasons: form.bestSeasons,
      eventDateRangeBg: form.eventDateRangeBg.trim() || null,
      eventDateRangeEn: form.eventDateRangeEn.trim() || null,
      lat: Number(form.lat),
      lng: Number(form.lng),
      addressBg: form.addressBg.trim(),
      addressEn: form.addressEn.trim(),
      workingHoursBg: form.workingHoursBg.trim(),
      workingHoursEn: form.workingHoursEn.trim(),
      contactUrl: form.contactUrl.trim() || null,
      phone: form.phone.trim() || null,
      imageUrl: form.imageUrl.trim() || "/images/cover-museum.svg",
      isPublished: form.isPublished,
      createStamp: true,
      stampTitleBg: form.stampTitleBg.trim() || form.nameBg.trim(),
      stampTitleEn: form.stampTitleEn.trim() || form.nameEn.trim(),
      collectionGroup: form.collectionGroup,
    };

    try {
      const url = form.id ? `/api/admin/places/${form.id}` : "/api/admin/places";
      const method = form.id ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save");
        return;
      }
      await reloadPlaces();
      setShowForm(false);
      setNotice(form.id ? "Place updated." : "Place created with QR stamp.");
    } catch {
      setError("Network error while saving");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Delete "${name}"?`)) return;
    const res = await fetch(`/api/admin/places/${id}`, { method: "DELETE" });
    if (res.ok) {
      await reloadPlaces();
      setNotice("Place deleted.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink">
            Places, Events & Producers
          </h1>
          <p className="mt-1 text-xs text-ink-muted">
            Coordinates are enforced within Kazanlak Municipality ({KAZANLAK_BOUNDS.south}..
            {KAZANLAK_BOUNDS.north} N, {KAZANLAK_BOUNDS.west}..{KAZANLAK_BOUNDS.east} E).
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-full bg-rose px-5 py-2.5 text-sm font-semibold text-surface hover:opacity-90"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Place / Event</span>
        </button>
      </div>

      {notice && (
        <p className="rounded-xl border border-pine bg-pine-soft px-4 py-3 text-sm font-medium text-pine">
          {notice}
        </p>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-card border border-border bg-surface p-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-ink">
              {form.id ? "Edit Item" : "New Kazanlak Item"}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-sm font-medium text-ink-muted hover:text-ink"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="text-xs font-semibold text-ink">Slug (URL)</label>
              <input
                type="text"
                required
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                placeholder="new-kazanlak-spot"
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Kind</label>
              <select
                value={form.kind}
                onChange={(e) =>
                  setForm({ ...form, kind: e.target.value as FormState["kind"] })
                }
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              >
                <option value="landmark">Landmark</option>
                <option value="event">Event</option>
                <option value="producer">Local Producer</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Image Cover</label>
              <select
                value={
                  IMAGE_PRESETS.some((i) => i.value === form.imageUrl)
                    ? form.imageUrl
                    : "custom"
                }
                onChange={(e) => {
                  if (e.target.value !== "custom") {
                    setForm({ ...form, imageUrl: e.target.value });
                  }
                }}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              >
                {IMAGE_PRESETS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
                <option value="custom">Custom URL below</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-ink">Name (BG)</label>
              <input
                type="text"
                required
                value={form.nameBg}
                onChange={(e) => setForm({ ...form, nameBg: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Name (EN)</label>
              <input
                type="text"
                required
                value={form.nameEn}
                onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Short Description (BG)</label>
              <input
                type="text"
                required
                value={form.shortDescBg}
                onChange={(e) => setForm({ ...form, shortDescBg: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Short Description (EN)</label>
              <input
                type="text"
                required
                value={form.shortDescEn}
                onChange={(e) => setForm({ ...form, shortDescEn: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Full Description (BG)</label>
              <textarea
                rows={3}
                required
                value={form.fullDescBg}
                onChange={(e) => setForm({ ...form, fullDescBg: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Full Description (EN)</label>
              <textarea
                rows={3}
                required
                value={form.fullDescEn}
                onChange={(e) => setForm({ ...form, fullDescEn: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Best Time to Visit (BG)</label>
              <input
                type="text"
                required
                value={form.bestTimeBg}
                onChange={(e) => setForm({ ...form, bestTimeBg: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Best Time to Visit (EN)</label>
              <input
                type="text"
                required
                value={form.bestTimeEn}
                onChange={(e) => setForm({ ...form, bestTimeEn: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-ink">Best Seasons:</span>
            {SEASON_OPTIONS.map((s) => (
              <label key={s} className="inline-flex items-center gap-1.5 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={form.bestSeasons.includes(s)}
                  onChange={() => toggleSeason(s)}
                />
                <span>{s}</span>
              </label>
            ))}
          </div>

          {form.kind === "event" && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-ink">Event Dates (BG)</label>
                <input
                  type="text"
                  value={form.eventDateRangeBg}
                  onChange={(e) =>
                    setForm({ ...form, eventDateRangeBg: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ink">Event Dates (EN)</label>
                <input
                  type="text"
                  value={form.eventDateRangeEn}
                  onChange={(e) =>
                    setForm({ ...form, eventDateRangeEn: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className="text-xs font-semibold text-ink">Latitude</label>
              <input
                type="number"
                step="0.0001"
                required
                value={form.lat}
                onChange={(e) => setForm({ ...form, lat: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Longitude</label>
              <input
                type="number"
                step="0.0001"
                required
                value={form.lng}
                onChange={(e) => setForm({ ...form, lng: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Address (BG)</label>
              <input
                type="text"
                required
                value={form.addressBg}
                onChange={(e) => setForm({ ...form, addressBg: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Address (EN)</label>
              <input
                type="text"
                required
                value={form.addressEn}
                onChange={(e) => setForm({ ...form, addressEn: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="text-xs font-semibold text-ink">Hours (BG)</label>
              <input
                type="text"
                required
                value={form.workingHoursBg}
                onChange={(e) => setForm({ ...form, workingHoursBg: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Hours (EN)</label>
              <input
                type="text"
                required
                value={form.workingHoursEn}
                onChange={(e) => setForm({ ...form, workingHoursEn: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Image URL</label>
              <input
                type="text"
                required
                value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="text-xs font-semibold text-ink">Stamp Title (BG)</label>
              <input
                type="text"
                value={form.stampTitleBg}
                onChange={(e) => setForm({ ...form, stampTitleBg: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Stamp Title (EN)</label>
              <input
                type="text"
                value={form.stampTitleEn}
                onChange={(e) => setForm({ ...form, stampTitleEn: e.target.value })}
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">Passport Group</label>
              <select
                value={form.collectionGroup}
                onChange={(e) =>
                  setForm({
                    ...form,
                    collectionGroup: e.target.value as FormState["collectionGroup"],
                  })
                }
                className="mt-1 w-full rounded-xl border border-border bg-limestone px-3 py-2 text-sm"
              >
                <option value="thracian">Thracian Heritage</option>
                <option value="roses">Valley of Roses</option>
                <option value="culture">Culture & Museums</option>
                <option value="nature">Nature & Monuments</option>
                <option value="events">Events</option>
                <option value="producers">Local Producers</option>
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm font-medium text-ink">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
            />
            <span>Published on public app</span>
          </label>

          {error && (
            <p className="rounded-xl bg-rose-soft px-4 py-2.5 text-xs font-semibold text-rose">
              {error}
            </p>
          )}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-rose px-6 py-2.5 text-sm font-semibold text-surface hover:opacity-90 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Place"}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-card border border-border bg-surface p-5">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-ink-muted">
              <th className="py-2 pr-4 font-semibold">Name (BG)</th>
              <th className="py-2 pr-4 font-semibold">Kind</th>
              <th className="py-2 pr-4 font-semibold">Best Time (EN)</th>
              <th className="py-2 pr-4 font-semibold">Stamp</th>
              <th className="py-2 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {places.map((p) => (
              <tr key={p.id} className="border-b border-border/60 last:border-none">
                <td className="py-3 pr-4 font-medium text-ink">{p.nameBg}</td>
                <td className="py-3 pr-4 text-xs font-semibold uppercase text-ink-muted">
                  {p.kind}
                </td>
                <td className="py-3 pr-4 text-xs text-ink-muted">{p.bestTimeEn}</td>
                <td className="py-3 pr-4 font-mono text-xs text-rose">
                  {p.stamp?.code ?? "-"}
                </td>
                <td className="py-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-medium text-ink hover:bg-muted"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id, p.nameBg)}
                      className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-medium text-rose hover:bg-rose-soft"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
