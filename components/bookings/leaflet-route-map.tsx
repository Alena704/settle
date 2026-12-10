"use client";

import { useEffect, useRef } from "react";
import L, { type Map as LeafletMap } from "leaflet";
import styles from "@/app/bookings/[id]/entrance/route/route.module.css";
import type { HotelRouteLandmark } from "./hotel-route-map";

type LatLng = [number, number];

function makeMarker(className: string) {
  return L.divIcon({
    className: styles.markerIcon,
    html: `<span class="${className}"></span>`,
    iconSize: [36, 44],
    iconAnchor: [18, 39],
  });
}

function formatHotelLabel(hotelName: string) {
  return /^отель/i.test(hotelName.trim()) ? hotelName.trim() : `Отель «${hotelName}»`;
}

function makeHotelMarker(hotelName: string, labelOffset = 0) {
  const label = formatHotelLabel(hotelName);
  const width = Math.min(240, Math.max(130, Math.round(label.length * 8)));
  return L.divIcon({
    className: styles.markerIcon,
    html: `<img class="${styles.hotelMarker}" src="/assets/bookings/hotel-marker.svg" alt="" aria-hidden="true"><span class="${styles.hotelLabel}" style="--hotel-label-offset:${labelOffset}px">${escapeHtml(label)}</span>`,
    iconSize: [width, 72],
    iconAnchor: [width / 2, 47],
  });
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;",
  })[character] ?? character);
}

function makeRouteLabel(duration: string, distance: string) {
  return L.divIcon({
    className: styles.routeLabel,
    html: `<span>${escapeHtml(duration)}</span><span>${escapeHtml(distance)}</span>`,
    iconSize: [70, 42],
    iconAnchor: [0, 21],
  });
}

const originIcon = L.divIcon({
  className: `${styles.markerIcon} ${styles.originMarker}`,
  html: "",
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});
const landmarkIcon = makeMarker(styles.landmarkMarker);

export default function LeafletRouteMap({
  destination,
  origin,
  route,
  landmarks,
  hotelName,
  routeDistance,
  routeDuration,
  recenterRequest,
}: {
  destination: LatLng;
  origin: LatLng | null;
  route: LatLng[] | null;
  landmarks: HotelRouteLandmark[];
  hotelName: string;
  routeDistance: string | null;
  routeDuration: string | null;
  recenterRequest: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const markers = useRef<L.LayerGroup | null>(null);
  const routeLayers = useRef<L.LayerGroup | null>(null);
  const routeBounds = useRef<L.LatLngBounds | null>(null);
  const lastRecenterRequest = useRef(0);

  useEffect(() => {
    if (!container.current || map.current) return;
    const element = container.current;
    const instance = L.map(element, {
      zoomControl: false,
      scrollWheelZoom: true,
      touchZoom: true,
      doubleClickZoom: true,
      dragging: true,
      attributionControl: false,
    }).setView(destination, 15);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 }).addTo(instance);
    map.current = instance;
    markers.current = L.layerGroup().addTo(instance);
    routeLayers.current = L.layerGroup().addTo(instance);
    let resizeFrame = 0;
    const resizeObserver = new ResizeObserver(() => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        instance.invalidateSize({ pan: false, debounceMoveend: true });
        if (routeBounds.current) {
          instance.fitBounds(routeBounds.current, {
            paddingTopLeft: [28, 82],
            paddingBottomRight: [28, 36],
            maxZoom: 17,
            animate: false,
          });
        }
      });
    });
    resizeObserver.observe(element);
    return () => {
      resizeObserver.disconnect();
      cancelAnimationFrame(resizeFrame);
      instance.remove();
      map.current = null;
      markers.current = null;
      routeLayers.current = null;
    };
    // The map is initialized once; later prop updates are handled by the next effects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const instance = map.current;
    const layerGroup = markers.current;
    if (!instance || !layerGroup) return;
    layerGroup.clearLayers();
    const hotelMarker = L.marker(destination, { icon: makeHotelMarker(hotelName), title: formatHotelLabel(hotelName) }).addTo(layerGroup);
    const positionHotelLabel = () => {
      const label = hotelMarker.getElement()?.querySelector<HTMLElement>(`.${styles.hotelLabel}`);
      if (!label) return;
      const point = instance.latLngToContainerPoint(destination);
      const halfWidth = label.getBoundingClientRect().width / 2;
      const minCenter = halfWidth + 8;
      const maxCenter = instance.getSize().x - halfWidth - 8;
      const center = Math.max(minCenter, Math.min(maxCenter, point.x));
      label.style.setProperty("--hotel-label-offset", `${center - point.x}px`);
    };
    positionHotelLabel();
    instance.on("moveend zoomend resize", positionHotelLabel);
    if (origin) L.marker(origin, { icon: originIcon, title: "Ваше местоположение" }).addTo(layerGroup);
    landmarks.forEach((landmark) => L.marker(landmark.coordinates, { icon: landmarkIcon, title: landmark.title }).addTo(layerGroup));
    return () => {
      instance.off("moveend zoomend resize", positionHotelLabel);
    };
  }, [destination, hotelName, landmarks, origin]);

  useEffect(() => {
    const instance = map.current;
    const layerGroup = routeLayers.current;
    if (!instance || !layerGroup) return;
    layerGroup.clearLayers();
    if (!route?.length || route.length < 2) {
      routeBounds.current = null;
      return;
    }

    L.polyline(route, { color: "#5268ff", weight: 5, opacity: 0.92, dashArray: "6 4", lineCap: "butt", lineJoin: "round" }).addTo(layerGroup);
    if (routeDistance && routeDuration) {
      const midpoint = route[Math.floor(route.length / 2)];
      L.marker(midpoint, { icon: makeRouteLabel(routeDuration, routeDistance), interactive: false, keyboard: false }).addTo(layerGroup);
    }
    const bounds = L.latLngBounds(route);
    routeBounds.current = bounds;
    let frame = 0;
    frame = requestAnimationFrame(() => {
      instance.invalidateSize({ pan: false, debounceMoveend: true });
      instance.fitBounds(bounds, {
        paddingTopLeft: [28, 82],
        paddingBottomRight: [28, 36],
        maxZoom: 17,
        animate: false,
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [route, routeDistance, routeDuration]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !origin || recenterRequest === 0 || lastRecenterRequest.current === recenterRequest) return;
    lastRecenterRequest.current = recenterRequest;
    instance.panTo(origin, { animate: true });
  }, [origin, recenterRequest]);

  return <div ref={container} className={styles.leafletMap} role="application" aria-label="Интерактивная карта маршрута" />;
}
