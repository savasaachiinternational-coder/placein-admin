"use client";

import { useEffect, useRef, useState } from "react";
import { Head } from "@/components/shared/head";
import { Badge, Field, Icons, Note } from "@/components/ui";
import { useAllRows } from "@/hooks/use-all-rows";
import { useQuery } from "@/hooks/use-query";
import { api, type Session, uploadFile } from "@/lib/api";
import { money, pretty } from "@/lib/format";
import { MAX_UPLOAD_MB, priceError, requiredText } from "@/lib/validation";
import type { Go } from "@/types/console";
import { type MediaKind, MediaZone, PendingTile, type PendingUpload } from "./media-zone";
import { PhotoCropper } from "./photo-cropper";
import { PinMap } from "./pin-map";

export function Wizard({ wizardStep, setWizardStep, notify, go, session, setDirty }: { wizardStep: number; setWizardStep: (n: number) => void; notify: (s: string) => void; go: Go; session: Session; setDirty?: (value: boolean) => void }) {
  const projects = useAllRows("/api/projects");
  const agencies = useAllRows(session.user.kind === "staff" ? "/api/agencies" : null);
  const countries = useQuery("/api/platform/countries");
  const [editId, setEditId] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [id, setId] = useState("");
  const [agencyId, setAgencyId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [areas, setAreas] = useState<any[]>([]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoSizes, setPhotoSizes] = useState<Record<string, { width: number; height: number }>>({});
  const [crop, setCrop] = useState<{ url: string; index: number } | null>(null);
  const [videos, setVideos] = useState<string[]>([]);
  const [layoutPlanUrl, setLayoutPlanUrl] = useState("");
  const [pending, setPending] = useState<PendingUpload[]>([]);
  const [dragPhoto, setDragPhoto] = useState<number | null>(null);
  const commitChain = useRef<Promise<void>>(Promise.resolve());
  const uploading = pending.some((item) => !item.failed);
  const [placeQuery, setPlaceQuery] = useState("");
  const [locating, setLocating] = useState(false);
  const [form, setForm] = useState({ title: "", listingType: "SALE", propertyType: "Residence", price: "", currency: "MYR", beds: "1", baths: "1", sizeSqft: "", landAreaSqFt: "", furnishing: "Fully Furnished", availability: "Ready to Move in", description: "", countryId: "", areaId: "", addressPrivate: "", latitude: "", longitude: "", locationPublic: "EXACT" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  function set(key: string, value: string) { setForm((current) => ({ ...current, [key]: value })); setErrors((current) => current[key] ? { ...current, [key]: "" } : current); }
  useEffect(() => { setEditId(new URLSearchParams(window.location.search).get("edit") || ""); }, []);
  // Leaving with unsaved edits asks first (sidebar links, Back, browser close). The baseline is taken once the form has loaded.
  const snapshot = JSON.stringify({ form, agencyId, projectId, photos, videos, layoutPlanUrl });
  const savedSnapshot = useRef<string | null>(null);
  const editing = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("edit");
  useEffect(() => {
    if (savedSnapshot.current === null && (editing ? loaded : Boolean(form.countryId))) savedSnapshot.current = snapshot;
    setDirty?.(savedSnapshot.current !== null && savedSnapshot.current !== snapshot);
  }, [snapshot, loaded]);
  useEffect(() => () => setDirty?.(false), []);
  function markSaved() { savedSnapshot.current = snapshot; setDirty?.(false); }
  useEffect(() => {
    if (!editId || loaded) return;
    api(`/api/properties/${editId}`).then((row) => {
      setId(row.id);
      setAgencyId(row.agency?.id || "");
      setProjectId(row.project?.id || "");
      setPhotos(row.imageUrls?.length ? row.imageUrls : (row.photos || []).map((photo: any) => photo.url));
      const sizes: Record<string, { width: number; height: number }> = {};
      (row.photos || []).forEach((photo: any) => { if (photo?.url) sizes[photo.url] = { width: Number(photo.width) || 0, height: Number(photo.height) || 0 }; });
      setPhotoSizes(sizes);
      setVideos(row.videoUrls || []);
      setLayoutPlanUrl(row.layoutPlanUrl || "");
      setForm({
        title: row.title || "", listingType: row.listingType || "SALE", propertyType: row.propertyType || "Residence",
        price: row.price != null ? String(row.price) : "", currency: row.currency || "MYR", beds: String(row.beds ?? 1), baths: String(row.baths ?? 1),
        sizeSqft: row.sizeSqft != null ? String(row.sizeSqft) : "", landAreaSqFt: row.landAreaSqFt != null ? String(row.landAreaSqFt) : "",
        furnishing: row.furnishing || "Fully Furnished", availability: row.availability || "Ready to Move in", description: row.description || "",
        countryId: row.countryId || "", areaId: row.areaId || "", addressPrivate: row.addressPrivate || "",
        latitude: row.latitude != null ? String(row.latitude) : "", longitude: row.longitude != null ? String(row.longitude) : "",
        locationPublic: row.locationPublic === "APPROXIMATE" ? "APPROXIMATE" : "EXACT",
      });
      setLoaded(true);
    }).catch((error) => notify(error instanceof Error ? error.message : "Could not open this listing"));
  }, [editId, loaded]);
  useEffect(() => {
    if (form.countryId || !Array.isArray(countries.data) || editId) return;
    const malaysia = countries.data.find((row: any) => row.code === "MY") || countries.data[0];
    if (malaysia) setForm((current) => ({ ...current, countryId: malaysia.id, currency: malaysia.currency || current.currency }));
  }, [countries.data, form.countryId, editId]);
  useEffect(() => {
    if (!form.countryId) { setAreas([]); return; }
    api(`/areas?countryId=${encodeURIComponent(form.countryId)}`).then((rows) => setAreas(Array.isArray(rows) ? rows : [])).catch(() => setAreas([]));
  }, [form.countryId]);
  function listingBody() {
    const country = (countries.data || []).find((row: any) => row.id === form.countryId);
    const area = areas.find((row) => row.id === form.areaId);
    return {
      ...form, projectId: projectId || null, agencyId: agencyId || undefined,
      price: Number(form.price || 0), beds: Number(form.beds || 0), baths: Number(form.baths || 0),
      sizeSqft: form.sizeSqft ? Number(form.sizeSqft) : undefined, landAreaSqFt: form.landAreaSqFt ? Number(form.landAreaSqFt) : undefined,
      latitude: form.latitude ? Number(form.latitude) : undefined, longitude: form.longitude ? Number(form.longitude) : undefined,
      countryName: country?.name, area: area?.name, city: area?.name || country?.name,
      imageUrls: photos, imageMeta: photos.map((url) => ({ url, width: photoSizes[url]?.width || 0, height: photoSizes[url]?.height || 0 })), videoUrls: videos, layoutPlanUrl,
    };
  }
  function areaError(value: string, label: string) {
    if (!value.trim()) return "";
    const amount = Number(value);
    return Number.isFinite(amount) && amount > 0 ? "" : `${label} must be a number greater than zero.`;
  }
  function checkDetails() {
    const next: Record<string, string> = {
      title: requiredText(form.title, "Property title", 3),
      price: priceError(form.price),
      currency: /^[A-Za-z]{3}$/.test(form.currency.trim()) ? "" : "Use a 3-letter currency code, for example MYR.",
      sizeSqft: areaError(form.sizeSqft, "Floor area"),
      landAreaSqFt: areaError(form.landAreaSqFt, "Land area"),
      agencyId: session.user.kind === "staff" && !agencyId && !id ? "Choose the agency that owns this listing." : "",
    };
    setErrors((current) => ({ ...current, ...next }));
    if (Object.values(next).some(Boolean)) { setWizardStep(1); throw new Error("Check the highlighted fields."); }
  }
  async function saveDetails() {
    checkDetails();
    const body = listingBody();
    const row = id ? await api(`/api/properties/${id}`, { method: "PATCH", body }) : await api("/api/properties", { method: "POST", body });
    setId(row.id);
    return row.id as string;
  }
  function patchPending(itemId: string, next: Partial<PendingUpload>) { setPending((list) => list.map((item) => (item.id === itemId ? { ...item, ...next } : item))); }
  function dropPending(item: PendingUpload) { if (item.preview) URL.revokeObjectURL(item.preview); setPending((list) => list.filter((row) => row.id !== item.id)); }
  async function uploadOne(item: PendingUpload) {
    patchPending(item.id, { failed: false, progress: 0 });
    // Uploads run in parallel, but results are committed in the order the files were picked.
    const upload = uploadFile(item.file, (ratio) => patchPending(item.id, { progress: ratio }));
    const turn = commitChain.current.then(() => upload);
    commitChain.current = turn.then(() => undefined, () => undefined);
    try {
      const { url } = await turn;
      if (item.kind === "photo") {
        const size = await new Promise<{ width: number; height: number }>((resolve) => {
          const image = new Image();
          image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
          image.onerror = () => resolve({ width: 0, height: 0 });
          image.src = url;
        });
        setPhotoSizes((current) => ({ ...current, [url]: size }));
        setPhotos((current) => [...current, url].slice(0, 15));
      }
      if (item.kind === "video") setVideos((current) => [...current, url].slice(0, 5));
      if (item.kind === "plan") setLayoutPlanUrl(url);
      dropPending(item);
    } catch (error) {
      patchPending(item.id, { failed: true });
      notify(error instanceof Error ? error.message : "Upload failed");
    }
  }
  function addFiles(kind: MediaKind, list?: FileList | null) {
    if (!list?.length) return;
    const accept = kind === "photo" ? /^image\// : kind === "video" ? /^video\// : /^(image\/|application\/pdf$)/;
    let files = [...list].filter((file) => accept.test(file.type));
    if (files.length < list.length) notify(kind === "photo" ? "Only image files can be added as photos." : kind === "video" ? "Only video files can be added here." : "The layout plan must be a PDF or an image.");
    const small = files.filter((file) => file.size <= MAX_UPLOAD_MB * 1024 * 1024);
    if (small.length < files.length) notify(`Files can be up to ${MAX_UPLOAD_MB} MB each.`);
    files = small;
    const queued = pending.filter((item) => item.kind === kind && !item.failed).length;
    if (kind === "photo" && photos.length + queued + files.length > 15) { notify("A listing can have up to 15 photos."); files = files.slice(0, Math.max(0, 15 - photos.length - queued)); }
    if (kind === "video" && videos.length + queued + files.length > 5) { notify("A listing can have up to 5 videos."); files = files.slice(0, Math.max(0, 5 - videos.length - queued)); }
    if (kind === "plan") { files = files.slice(0, 1); pending.filter((item) => item.kind === "plan").forEach(dropPending); }
    const items: PendingUpload[] = files.map((file) => ({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, kind, file, name: file.name, size: file.size, progress: 0, preview: file.type === "application/pdf" ? "" : URL.createObjectURL(file) }));
    setPending((list) => [...list, ...items]);
    items.forEach(uploadOne);
  }
  function movePhoto(from: number, to: number) {
    if (from === to) return;
    setPhotos((current) => { const next = [...current]; const [row] = next.splice(from, 1); next.splice(to, 0, row); return next; });
  }
  async function applyPin(lat: number, lng: number) {
    const point = { latitude: lat.toFixed(6), longitude: lng.toFixed(6) };
    setForm((current) => ({ ...current, ...point }));
    try {
      const data = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`).then((response) => response.json());
      const address = String(data.display_name || "");
      const areaName = data.address?.suburb || data.address?.neighbourhood || data.address?.city_district || data.address?.town || data.address?.city || "";
      const match = areas.find((row) => row.name.toLowerCase() === String(areaName).toLowerCase())
        || areas.find((row) => address.toLowerCase().includes(String(row.name).toLowerCase()));
      setForm((current) => ({ ...current, ...point, addressPrivate: address || current.addressPrivate, areaId: match?.id || current.areaId }));
      setErrors((current) => ({ ...current, addressPrivate: address ? "" : current.addressPrivate, areaId: match ? "" : current.areaId }));
      if (address) setPlaceQuery(address);
    } catch {
      setForm((current) => ({ ...current, ...point }));
    }
  }
  async function findPlace() {
    const country = (countries.data || []).find((row: any) => row.id === form.countryId);
    const query = placeQuery.trim() || form.addressPrivate.trim();
    if (!query) return notify("Type an address, then find it on the map.");
    setLocating(true);
    try {
      const params = new URLSearchParams({ q: country?.name ? `${query}, ${country.name}` : query, format: "json", limit: "1" });
      if (country?.code) params.set("countrycodes", String(country.code).toLowerCase());
      const rows = await fetch(`https://nominatim.openstreetmap.org/search?${params}`).then((response) => response.json());
      const hit = Array.isArray(rows) ? rows[0] : null;
      if (!hit?.lat) return notify("That address was not found. Click the map to drop the pin.");
      await applyPin(Number(hit.lat), Number(hit.lon));
    } catch {
      notify("Could not search that address. Click the map to drop the pin.");
    } finally {
      setLocating(false);
    }
  }
  function useMyLocation() {
    if (!navigator.geolocation) return notify("This browser cannot share your location. Click the map to drop the pin.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => { applyPin(position.coords.latitude, position.coords.longitude).finally(() => setLocating(false)); },
      () => { setLocating(false); notify("Allow location access, or click the map to drop the pin."); },
    );
  }
  async function next() {
    try {
      if (wizardStep === 1) checkDetails();
      if (wizardStep === 2) {
        const next = {
          countryId: form.countryId ? "" : "Choose a country.",
          areaId: form.areaId ? "" : "Choose an area.",
          addressPrivate: requiredText(form.addressPrivate, "Address", 3),
          pin: form.latitude && form.longitude ? "" : "Pin the property on the map.",
        };
        setErrors((current) => ({ ...current, ...next }));
        if (Object.values(next).some(Boolean)) throw new Error("Check the highlighted fields.");
      }
      if (wizardStep === 3 && uploading) throw new Error("Wait for the uploads to finish.");
      if (wizardStep === 3 && !photos.length) throw new Error("Upload at least one property photo.");
      const propertyId = id || await saveDetails();
      if (!id) setId(propertyId);
      if (wizardStep < 4) { await api(`/api/properties/${propertyId}`, { method: "PATCH", body: listingBody() }); markSaved(); setWizardStep(wizardStep + 1); }
      else { const row = await api(`/api/properties/${propertyId}/submit`, { method: "POST", body: {} }); markSaved(); notify(`${row.reference} is now ${pretty(row.publication)}.`); go("property", row.id); }
    } catch (error) { notify(error instanceof Error ? error.message : "Could not save the listing"); }
  }
  const labels = ["Details", "Location", "Photos & video", "Review"];
  const cover = photos[0] || "";
  return <><Head code={`${String(wizardStep + 2).padStart(2, "0")} / 22`} title={id ? "Edit property" : "Add property"} sub="Same fields as the PlaceIn app. Photos, videos and the layout plan upload to this backend and show on the listing." crumb={<button className="btn ghost sm" onClick={() => go("properties")}><Icons.ArrowLeft size={14} /> Back to properties</button>} />
    <div className="steps">{labels.map((label, index) => <div key={label} className={index + 1 === wizardStep ? "current" : index + 1 < wizardStep ? "done" : ""}><b>{index + 1 < wizardStep ? "✓" : index + 1}</b><span>{label}</span></div>)}</div>
    <div className="editor-layout">
      <section className="card panel">
        <h2>{labels[wizardStep - 1]}</h2>
        {wizardStep === 1 && <div className="form">
          {session.user.kind === "staff" && !id && <Field label="Agency" required error={errors.agencyId} className="full"><select value={agencyId} onChange={(event) => { setAgencyId(event.target.value); setErrors((current) => ({ ...current, agencyId: "" })); }}><option value="">Choose an agency</option>{(agencies.data?.data || []).map((row: any) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></Field>}
          <Field label="Property title" required error={errors.title} className="full"><input value={form.title} maxLength={120} onChange={(event) => set("title", event.target.value)} /></Field>
          <label>Listing type<select value={form.listingType} onChange={(event) => set("listingType", event.target.value)}><option value="SALE">For sale</option><option value="RENT">For rent</option></select></label>
          <label>Property type<select value={form.propertyType} onChange={(event) => set("propertyType", event.target.value)}>{["Residence", "Apartment", "Villa", "Investment"].map((item) => <option key={item}>{item}</option>)}</select></label>
          <Field label="Price" required error={errors.price || (form.price && priceError(form.price)) || ""}><input value={form.price} inputMode="decimal" maxLength={15} placeholder="Greater than zero" onChange={(event) => set("price", event.target.value)} /></Field>
          <Field label="Currency" required error={errors.currency}><input value={form.currency} maxLength={3} onChange={(event) => set("currency", event.target.value.toUpperCase())} /></Field>
          <label>Bedrooms<select value={form.beds} onChange={(event) => set("beds", event.target.value)}>{["1", "2", "3", "4", "5", "6"].map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Bathrooms<select value={form.baths} onChange={(event) => set("baths", event.target.value)}>{["1", "2", "3", "4", "5"].map((item) => <option key={item}>{item}</option>)}</select></label>
          <Field label="Floor area (sq ft)" error={errors.sizeSqft}><input value={form.sizeSqft} inputMode="decimal" maxLength={10} onChange={(event) => set("sizeSqft", event.target.value)} /></Field>
          <Field label="Land area (sq ft)" error={errors.landAreaSqFt}><input value={form.landAreaSqFt} inputMode="decimal" maxLength={10} onChange={(event) => set("landAreaSqFt", event.target.value)} /></Field>
          <label>Furnishing<select value={form.furnishing} onChange={(event) => set("furnishing", event.target.value)}>{["Fully Furnished", "Partially Furnished", "Unfurnished"].map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Availability<select value={form.availability} onChange={(event) => set("availability", event.target.value)}>{["Ready to Move in", "Under Construction", "Pre Launch"].map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="full">Description<textarea value={form.description} maxLength={5000} onChange={(event) => set("description", event.target.value)} /><small className="muted">{form.description.length}/5000</small></label>
        </div>}
        {wizardStep === 2 && <div className="form">
          <Field label="Country" required error={errors.countryId}><select value={form.countryId} onChange={(event) => { const row = (countries.data || []).find((item: any) => item.id === event.target.value); setForm((current) => ({ ...current, countryId: event.target.value, areaId: "", currency: row?.currency || current.currency })); setErrors((current) => ({ ...current, countryId: "" })); }}><option value="">Choose a country</option>{(countries.data || []).map((row: any) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></Field>
          <Field label="Area" required error={errors.areaId}><select value={form.areaId} onChange={(event) => set("areaId", event.target.value)}><option value="">Choose an area</option>{areas.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></Field>
          <label className="full">Search address<input value={placeQuery} maxLength={200} placeholder="Street, building, or postcode" onChange={(event) => setPlaceQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); findPlace(); } }} /></label>
          <div className="full inline-actions"><button type="button" className="btn gold" disabled={locating} onClick={findPlace}>{locating ? "Finding…" : "Find on map"}</button><button type="button" className="btn outline" disabled={locating} onClick={useMyLocation}>Use my location</button></div>
          <Field label="Address" required error={errors.addressPrivate} className="full"><input value={form.addressPrivate} maxLength={300} onChange={(event) => set("addressPrivate", event.target.value)} /></Field>
          <label className="full">Public location<select value={form.locationPublic} onChange={(event) => set("locationPublic", event.target.value)}><option value="EXACT">Show the exact pin</option><option value="APPROXIMATE">Show only the approximate area</option></select></label>
          <p className={`full ${errors.pin && !(form.latitude && form.longitude) ? "field-error" : "muted"}`}>{form.latitude && form.longitude ? `Pinned at ${form.latitude}, ${form.longitude}. ${form.locationPublic === "APPROXIMATE" ? "Buyers see the area, not this exact point." : "Buyers see this exact point."}` : "Click the map or drag the pin. That point is saved as the property location."}</p>
          <label className="full">Project<select value={projectId} onChange={(event) => setProjectId(event.target.value)}><option value="">No project</option>{(projects.data?.data || []).map((row: any) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
        </div>}
        {wizardStep === 3 && <div className="media-steps">
          <MediaZone icon="Image" title="Photos" hint="The first photo is the cover buyers see. Drag tiles to reorder." count={`${photos.length}/15`} accept="image/*" multiple label="Drag photos here or" small="JPG, PNG or WebP · up to 15 photos" compact={photos.length > 0 || pending.some((item) => item.kind === "photo")} full={photos.length >= 15} onFiles={(files) => addFiles("photo", files)}>
            {photos.map((url, index) => <div key={url} draggable className={`media-tile${index === 0 ? " cover" : ""}${dragPhoto === index ? " dragging" : ""}`} onDragStart={(event) => { setDragPhoto(index); event.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => setDragPhoto(null)} onDragOver={(event) => { if (dragPhoto !== null) event.preventDefault(); }} onDrop={(event) => { event.preventDefault(); if (dragPhoto !== null) movePhoto(dragPhoto, index); setDragPhoto(null); }}>
              <img alt={`Photo ${index + 1}`} src={url} draggable={false} />
              {index === 0 ? <span className="media-badge gold"><Icons.Star size={12} fill="currentColor" /> Cover</span> : <span className="media-badge">{index + 1}</span>}
              <span className="media-grip"><Icons.GripVertical size={14} /></span>
              <div className="media-actions">{index > 0 && <button type="button" onClick={() => movePhoto(index, 0)}><Icons.Star size={13} /> Make cover</button>}<button type="button" onClick={() => setCrop({ url, index })}><Icons.Crop size={13} /> Crop</button><button type="button" className="danger" aria-label="Remove photo" onClick={() => setPhotos((current) => current.filter((item) => item !== url))}><Icons.Trash2 size={14} /></button></div>
            </div>)}
            {pending.filter((item) => item.kind === "photo").map((item) => <PendingTile key={item.id} item={item} onRetry={() => uploadOne(item)} onRemove={() => dropPending(item)} />)}
          </MediaZone>
          <MediaZone icon="Video" title="Videos" hint="Walkthroughs and tours that play on the listing." count={`${videos.length}/5`} accept="video/*" multiple label="Drag videos here or" small="MP4, MOV or WebM · up to 5 videos" compact={videos.length > 0 || pending.some((item) => item.kind === "video")} full={videos.length >= 5} onFiles={(files) => addFiles("video", files)}>
            {videos.map((url, index) => <div key={url} className="media-tile video">
              <video src={url} muted playsInline preload="metadata" onMouseEnter={(event) => { event.currentTarget.play().catch(() => {}); }} onMouseLeave={(event) => { event.currentTarget.pause(); event.currentTarget.currentTime = 0; }} />
              <span className="media-play"><Icons.Play size={16} fill="currentColor" /></span>
              <span className="media-badge">Video {index + 1}</span>
              <div className="media-actions"><a href={url} target="_blank" rel="noreferrer"><Icons.ExternalLink size={13} /> Open</a><button type="button" className="danger" aria-label="Remove video" onClick={() => setVideos((current) => current.filter((item) => item !== url))}><Icons.Trash2 size={14} /></button></div>
            </div>)}
            {pending.filter((item) => item.kind === "video").map((item) => <PendingTile key={item.id} item={item} onRetry={() => uploadOne(item)} onRemove={() => dropPending(item)} />)}
          </MediaZone>
          <MediaZone icon="FileText" title="Layout plan" hint="Optional floor plan buyers can open from the listing." count={layoutPlanUrl ? "1/1" : "Optional"} accept="application/pdf,image/*" label="Drag a PDF or image here or" small="PDF, JPG or PNG · one file" compact={!!layoutPlanUrl || pending.some((item) => item.kind === "plan")} full={!!layoutPlanUrl} onFiles={(files) => addFiles("plan", files)}>
            {layoutPlanUrl && !pending.some((item) => item.kind === "plan") && <div className="media-file">
              {/\.pdf($|\?)/i.test(layoutPlanUrl) ? <span className="media-file-icon"><Icons.FileText size={22} /></span> : <img alt="Layout plan" src={layoutPlanUrl} />}
              <div><b>Layout plan</b><small>{decodeURIComponent(layoutPlanUrl.split("/").pop()?.split("?")[0] || "Uploaded file")}</small></div>
              <a className="btn outline sm" href={layoutPlanUrl} target="_blank" rel="noreferrer"><Icons.ExternalLink size={14} /> Open</a>
              <button type="button" className="btn ghost sm danger" onClick={() => setLayoutPlanUrl("")}><Icons.Trash2 size={14} /> Remove</button>
            </div>}
            {pending.filter((item) => item.kind === "plan").map((item) => <PendingTile key={item.id} item={item} wide onRetry={() => uploadOne(item)} onRemove={() => dropPending(item)} />)}
          </MediaZone>
          {crop && <PhotoCropper photo={crop} onCancel={() => setCrop(null)} onSave={async (url, size) => { setPhotoSizes((rows) => ({ ...rows, [url]: size || { width: 0, height: 0 } })); setPhotos((rows) => rows.map((item, index) => index === crop.index ? url : item)); setCrop(null); }} />}
        </div>}
        {wizardStep === 4 && <div className="ready">
          <p><Icons.CircleCheck /> {form.title || "Untitled property"}</p>
          <p><Icons.CircleCheck /> {form.listingType === "SALE" ? "For sale" : "For rent"} · {form.propertyType} · {form.furnishing}</p>
          <p><Icons.CircleCheck /> {form.currency} {Number(form.price || 0).toLocaleString()} · {form.beds} beds · {form.baths} baths</p>
          <p><Icons.CircleCheck /> {photos.length} photos · {videos.length} videos · {layoutPlanUrl ? "layout plan" : "no layout plan"}</p>
          <p>Submit publishes the listing, or sends it for approval when the agency requires it. The app reads this same listing.</p>
        </div>}
        <div className="flow-actions"><button className="btn outline" onClick={() => setWizardStep(Math.max(1, wizardStep - 1))}><Icons.ArrowLeft size={16} /> Back</button><span /><button className="btn outline" onClick={() => saveDetails().then(() => { markSaved(); notify("Draft saved."); }).catch((error) => notify(error.message))}>Save draft</button><button className="btn gold" disabled={wizardStep === 3 && uploading} onClick={next}>{wizardStep === 3 && uploading ? "Uploading…" : wizardStep === 4 ? "Submit for approval" : "Continue"} <Icons.ArrowRight size={16} /></button></div>
      </section>
      <aside className="card panel property-preview">
        {wizardStep === 2 ? <div className="map-card"><PinMap latitude={form.latitude} longitude={form.longitude} onPin={(lat, lng) => { applyPin(lat, lng); }} /></div> : <><h2>Listing preview</h2><div className="shot" style={{ backgroundImage: cover ? `url(${cover})` : undefined }} /><h3>{form.title || "Untitled property"}</h3><p>{form.propertyType} · {form.beds} beds · {form.baths} baths · {Number(form.sizeSqft || 0).toLocaleString()} sq ft</p><p><b>{money(Number(form.price || 0), form.currency)}</b></p><p>{form.furnishing} · {form.availability}</p><Badge status={photos.length ? "PASS" : "PENDING"}>{photos.length ? `${photos.length} photos` : "Photo required"}</Badge></>}
        {wizardStep === 2 && <Note>Click the map or drag the pin, the same way the app does. The pin is the latitude and longitude saved on the listing.</Note>}
      </aside>
    </div></>;
}
