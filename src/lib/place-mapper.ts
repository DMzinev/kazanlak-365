import type { Place, Route, RouteStop, Stamp } from "@prisma/client";
import { parsePathCoords, parseSeasons, type PlaceDTO, type RouteDTO } from "./types";

type PlaceWithStamp = Place & { stamp: Stamp | null };
type RouteWithStops = Route & {
  stops: (RouteStop & { place: PlaceWithStamp })[];
};

export function toPlaceDTO(place: PlaceWithStamp): PlaceDTO {
  return {
    id: place.id,
    slug: place.slug,
    kind: place.kind,
    subtype: place.subtype,
    nameBg: place.nameBg,
    nameEn: place.nameEn,
    shortDescBg: place.shortDescBg,
    shortDescEn: place.shortDescEn,
    fullDescBg: place.fullDescBg,
    fullDescEn: place.fullDescEn,
    bestTimeBg: place.bestTimeBg,
    bestTimeEn: place.bestTimeEn,
    bestSeasons: parseSeasons(place.bestSeasonsJson),
    eventDateRangeBg: place.eventDateRangeBg,
    eventDateRangeEn: place.eventDateRangeEn,
    lat: place.lat,
    lng: place.lng,
    addressBg: place.addressBg,
    addressEn: place.addressEn,
    workingHoursBg: place.workingHoursBg,
    workingHoursEn: place.workingHoursEn,
    contactUrl: place.contactUrl,
    phone: place.phone,
    imageUrl: place.imageUrl,
    isPublished: place.isPublished,
    sortOrder: place.sortOrder,
    stamp: place.stamp
      ? {
          id: place.stamp.id,
          code: place.stamp.code,
          titleBg: place.stamp.titleBg,
          titleEn: place.stamp.titleEn,
          collectionGroup: place.stamp.collectionGroup,
          badgeColor: place.stamp.badgeColor,
          scanCount: place.stamp.scanCount,
          active: place.stamp.active,
        }
      : null,
  };
}

export function toRouteDTO(route: RouteWithStops): RouteDTO {
  return {
    id: route.id,
    slug: route.slug,
    nameBg: route.nameBg,
    nameEn: route.nameEn,
    descBg: route.descBg,
    descEn: route.descEn,
    bestTimeBg: route.bestTimeBg,
    bestTimeEn: route.bestTimeEn,
    mode: route.mode,
    difficulty: route.difficulty,
    distanceKm: route.distanceKm,
    durationMin: route.durationMin,
    pathCoords: parsePathCoords(route.pathGeoJson),
    isPublished: route.isPublished,
    stops: [...route.stops]
      .sort((a, b) => a.stopOrder - b.stopOrder)
      .map((s) => ({
        id: s.id,
        stopOrder: s.stopOrder,
        place: toPlaceDTO(s.place),
      })),
  };
}
