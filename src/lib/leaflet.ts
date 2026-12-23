export function loadLeaflet(): Promise<any> {
  const win = window as any;
  if (win.L) return Promise.resolve(win.L);
  if (!document.getElementById("leaflet-css")) {
    const link = document.createElement("link");
    link.id = "leaflet-css";
    link.rel = "stylesheet";
    link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(link);
  }
  return new Promise((resolve, reject) => {
    const ready = () => resolve(win.L);
    const existing = document.getElementById("leaflet-js");
    if (existing) {
      existing.addEventListener("load", ready, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.id = "leaflet-js";
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.onload = ready;
    script.onerror = () => reject(new Error("Map could not load"));
    document.body.appendChild(script);
  });
}
