"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { BRAND_CONFIG } from "@/config/brand";
import type { PlaceDTO } from "@/lib/types";

interface KazanlakMapProps {
  places: PlaceDTO[];
  collectedCodes?: string[];
  selectedPlaceId?: string | null;
  onSelectPlace?: (place: PlaceDTO) => void;
  routeCoords?: [number, number][];
  numberedStops?: boolean;
  center?: [number, number];
  zoom?: number;
  heightClassName?: string;
}

function getPinColor(kind: string): string {
  if (kind === "event") return "#B68328";
  if (kind === "producer") return "#2E5A44";
  return "#9E2A45";
}

function createPinIcon(
  color: string,
  isCollected: boolean,
  isSelected: boolean,
  stopNumber?: number
): L.DivIcon {
  const size = isSelected ? 38 : 32;
  const ring = isCollected ? "#B68328" : "#FAF7F2";
  const label =
    typeof stopNumber === "number"
      ? `<span style="font-size:12px;font-weight:700;color:#FAF7F2;">${stopNumber}</span>`
      : isCollected
      ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#FAF7F2" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`
      : `<span style="width:8px;height:8px;border-radius:9999px;background:#FAF7F2;display:block;"></span>`;

  return L.divIcon({
    className: "k365-pin-wrapper",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid ${ring};box-shadow:0 4px 12px rgba(31,27,24,0.28);display:flex;align-items:center;justify-content:center;transform:${
      isSelected ? "scale(1.12)" : "scale(1)"
    };">${label}</div>`,
  });
}

export default function KazanlakMap({
  places,
  collectedCodes = [],
  selectedPlaceId = null,
  onSelectPlace,
  routeCoords = [],
  numberedStops = false,
  center = BRAND_CONFIG.kazanlakCenter,
  zoom = 12,
  heightClassName = "h-[480px]",
}: KazanlakMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const bounds = L.latLngBounds(
      BRAND_CONFIG.kazanlakBounds[0],
      BRAND_CONFIG.kazanlakBounds[1]
    );

    const map = L.map(containerRef.current, {
      center,
      zoom,
      minZoom: 11,
      maxZoom: 17,
      maxBounds: bounds,
      maxBoundsViscosity: 1.0,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (routeCoords.length >= 2) {
      L.polyline(routeCoords, {
        color: "#9E2A45",
        weight: 4,
        opacity: 0.85,
        dashArray: "8 6",
      }).addTo(group);
    }

    const collectedSet = new Set(collectedCodes);

    places.forEach((place, idx) => {
      const isCollected = Boolean(place.stamp && collectedSet.has(place.stamp.code));
      const isSelected = place.id === selectedPlaceId;
      const icon = createPinIcon(
        getPinColor(place.kind),
        isCollected,
        isSelected,
        numberedStops ? idx + 1 : undefined
      );

      const marker = L.marker([place.lat, place.lng], { icon });
      marker.on("click", () => {
        if (onSelectPlace) {
          onSelectPlace(place);
        }
      });
      marker.bindTooltip(place.nameBg, { direction: "top", offset: [0, -14] });
      marker.addTo(group);
    });
  }, [places, collectedCodes, selectedPlaceId, onSelectPlace, routeCoords, numberedStops]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (routeCoords.length >= 2) {
      map.fitBounds(L.latLngBounds(routeCoords), { padding: [36, 36] });
    } else if (center) {
      map.setView(center, zoom);
    }
  }, [center, zoom, routeCoords]);

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden rounded-card border border-border bg-muted ${heightClassName}`}
    />
  );
}
