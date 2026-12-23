"use client";

import { useEffect, useRef } from "react";
import { loadLeaflet } from "@/lib/leaflet";

export function PinMap({ latitude, longitude, onPin }: { latitude: string; longitude: string; onPin: (lat: number, lng: number) => void }) {
  const node = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const onPinRef = useRef(onPin);
  const coordsRef = useRef({ latitude, longitude });
  onPinRef.current = onPin;
  coordsRef.current = { latitude, longitude };
  useEffect(() => {
    let cancelled = false;
    loadLeaflet().then((L) => {
      if (cancelled || !node.current || mapRef.current) return;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });
      const start = coordsRef.current;
      const lat = Number(start.latitude) || 3.139;
      const lng = Number(start.longitude) || 101.6869;
      const map = L.map(node.current, { zoomControl: true }).setView([lat, lng], start.latitude ? 16 : 11);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(map);
      const place = (nextLat: number, nextLng: number, notify: boolean) => {
        if (!markerRef.current) {
          markerRef.current = L.marker([nextLat, nextLng], { draggable: true }).addTo(map);
          markerRef.current.on("dragend", () => {
            const point = markerRef.current.getLatLng();
            onPinRef.current(point.lat, point.lng);
          });
        } else markerRef.current.setLatLng([nextLat, nextLng]);
        if (notify) onPinRef.current(nextLat, nextLng);
      };
      if (start.latitude && start.longitude) place(Number(start.latitude), Number(start.longitude), false);
      map.on("click", (event: any) => place(event.latlng.lat, event.latlng.lng, true));
      mapRef.current = map;
      window.setTimeout(() => map.invalidateSize(), 150);
    }).catch(() => undefined);
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);
  useEffect(() => {
    const lat = Number(latitude);
    const lng = Number(longitude);
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    if (marker) marker.setLatLng([lat, lng]);
    else if ((window as any).L) {
      markerRef.current = (window as any).L.marker([lat, lng], { draggable: true }).addTo(map);
      markerRef.current.on("dragend", () => {
        const point = markerRef.current.getLatLng();
        onPinRef.current(point.lat, point.lng);
      });
    }
    map.setView([lat, lng], Math.max(map.getZoom(), 15));
  }, [latitude, longitude]);
  return <div ref={node} style={{ height: 460, width: "100%" }} />;
}
