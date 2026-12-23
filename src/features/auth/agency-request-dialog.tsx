"use client";

import { useEffect, useState } from "react";
import { Field, Icons } from "@/components/ui";
import { bytesLabel } from "@/features/reels/video-file";
import { api } from "@/lib/api";
import { emailError, phoneError, requiredText } from "@/lib/validation";

export function AgencyRequestDialog({ onClose }: { onClose: () => void }) {
  const blank = { contactName: "", email: "", password: "", phone: "", name: "", countryCode: "", city: "", address: "", website: "", companyNumber: "", description: "" };
  const [form, setForm] = useState(blank);
  const [files, setFiles] = useState<File[]>([]);
  const [countries, setCountries] = useState<{ code: string; name: string }[]>([]);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);
  useEffect(() => {
    api("/countries").then((rows) => setCountries(Array.isArray(rows) ? rows : [])).catch(() => setCountries([]));
  }, []);
  function set(key: string, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => current[key] ? { ...current, [key]: "" } : current);
  }
  async function accountToken() {
    const email = form.email.trim().toLowerCase();
    try {
      const signedIn = await api("/auth/login", { method: "POST", token: "", body: { email, password: form.password } });
      return signedIn.accessToken as string;
    } catch (loginError) {
      const text = loginError instanceof Error ? loginError.message : "";
      if (text && !/invalid credentials|incorrect/i.test(text)) throw loginError;
    }
    try {
      const created = await api("/auth/register", { method: "POST", token: "", body: { email, password: form.password, fullName: form.contactName.trim(), phone: form.phone.trim() } });
      return created.accessToken as string;
    } catch (registerError) {
      const text = registerError instanceof Error ? registerError.message : "";
      if (/already exists/i.test(text)) throw new Error("That email already has an account. Enter its password.");
      throw registerError;
    }
  }
  async function uploadDocument(file: File, token: string) {
    const kind = file.type.startsWith("image/") ? "photo" : file.type === "application/pdf" ? "pdf" : "document";
    const presign = await api("/uploads/presign", { method: "POST", token, body: { kind, fileName: file.name, fileType: file.type, sizeBytes: file.size } });
    const uploaded = await fetch(presign.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
    if (!uploaded.ok) throw new Error("The company document could not be uploaded.");
    return String(presign.fileUrl);
  }
  async function send(event: React.FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {
      contactName: requiredText(form.contactName, "Your name"),
      email: emailError(form.email),
      // An existing account may still have a shorter password; the API checks new ones.
      password: form.password ? "" : "Password is required.",
      phone: phoneError(form.phone, form.countryCode),
      name: requiredText(form.name, "Agency name"),
      countryCode: form.countryCode ? "" : "Country is required.",
      city: requiredText(form.city, "City"),
      address: requiredText(form.address, "Address"),
      website: form.website.trim() && !/^https?:\/\//i.test(form.website.trim()) ? "Website must start with http:// or https://." : "",
      files: files.length ? "" : "Add at least one company document.",
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) { setError("Check the highlighted fields."); return; }
    setBusy(true);
    setError("");
    try {
      const token = await accountToken();
      const documentUrls = [];
      for (const file of files.slice(0, 5)) documentUrls.push(await uploadDocument(file, token));
      // The password only creates the sign-in above; the request API rejects unknown fields.
      const { password: _password, ...details } = form;
      await api("/users/me/agency-request", { method: "POST", token, body: { ...details, name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), city: form.city.trim(), address: form.address.trim(), website: form.website.trim() || undefined, companyNumber: form.companyNumber.trim() || undefined, description: form.description.trim() || undefined, contactName: form.contactName.trim(), documentUrls } });
      setDone(true);
    } catch (sendError) { setError(sendError instanceof Error ? sendError.message : "Could not send the request."); }
    finally { setBusy(false); }
  }
  function addFiles(list: FileList | null) {
    // Copy now: the input is cleared right after, which empties the live FileList.
    const picked = Array.from(list || []);
    setFiles((current) => [...current, ...picked].slice(0, 5));
    setErrors((current) => ({ ...current, files: "" }));
  }
  if (done) return <div className="modal-scrim" onMouseDown={onClose}><div className="modal request-modal request-done" role="dialog" aria-labelledby="agency-request-done" onMouseDown={(event) => event.stopPropagation()}>
    <span className="request-done-ico"><Icons.CircleCheck size={30} /></span>
    <h2 id="agency-request-done">Request sent</h2>
    <p>Head office will review {form.name.trim() || "your agency"}. Sign in with <b>{form.email.trim()}</b> once it is approved.</p>
    <button className="btn gold" type="button" onClick={onClose}>Back to sign in</button>
  </div></div>;
  const input = (key: keyof typeof blank, label: string, placeholder: string, extra: { required?: boolean; type?: string; className?: string; autoComplete?: string } = {}) =>
    <Field label={label} required={extra.required} error={errors[key]} className={extra.className}><input type={extra.type || "text"} value={form[key]} placeholder={placeholder} autoComplete={extra.autoComplete} onChange={(event) => set(key, event.target.value)} /></Field>;
  return <div className="modal-scrim" onMouseDown={() => { if (!busy) onClose(); }}><form className="modal request-modal" role="dialog" aria-modal="true" aria-labelledby="agency-request-title" noValidate onMouseDown={(event) => event.stopPropagation()} onSubmit={send}>
    <header className="request-head">
      <span className="request-ico"><Icons.Building2 size={22} /></span>
      <div><h2 id="agency-request-title">Request an agency</h2><p>This creates your sign-in. Head office reviews the company, then you sign in with this email.</p></div>
      <button type="button" className="request-close" aria-label="Close" disabled={busy} onClick={onClose}><Icons.CircleX size={20} /></button>
    </header>
    <div className="request-body">
      {error && <div className="request-alert" role="alert"><Icons.TriangleAlert size={16} /><span>{error}</span></div>}
      <section className="request-section">
        <h3><span>1</span>Your account</h3>
        <div className="request-grid">
          {input("contactName", "Your name", "Amina Yusuf", { required: true, autoComplete: "name" })}
          {input("email", "Email", "hello@harbour.com", { required: true, type: "email", autoComplete: "email" })}
          {input("password", "Password", "At least 10 characters", { required: true, type: "password", autoComplete: "new-password" })}
          {input("phone", "Phone", "+60 12 345 6789", { required: true, type: "tel", autoComplete: "tel" })}
        </div>
      </section>
      <section className="request-section">
        <h3><span>2</span>Agency details</h3>
        <div className="request-grid">
          {input("name", "Agency name", "Harbour & Co", { required: true, autoComplete: "organization" })}
          <Field label="Country" required error={errors.countryCode}><select value={form.countryCode} onChange={(event) => set("countryCode", event.target.value)}><option value="">Choose a country</option>{countries.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}</select></Field>
          {input("city", "City", "Penang", { required: true })}
          {input("address", "Address", "1 Beach Street", { required: true, autoComplete: "street-address" })}
          {input("website", "Website", "https://harbour.com", { type: "url" })}
          {input("companyNumber", "Company number", "Optional")}
          <Field label="About the company" className="full"><textarea value={form.description} placeholder="What the agency does, areas covered, team size" onChange={(event) => set("description", event.target.value)} /></Field>
        </div>
      </section>
      <section className="request-section">
        <h3><span>3</span>Verification</h3>
        <Field label="Company documents" required error={errors.files} className="full">
          <span className={`request-drop${errors.files ? " bad" : ""}`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); addFiles(event.dataTransfer.files); }}>
            <Icons.CloudUpload size={26} />
            <b>Drop files here or <u>browse</u></b>
            <small>Business registration or licence · PDF, image or Word · up to 5 files</small>
            <input type="file" accept="application/pdf,image/*,.doc,.docx" multiple onChange={(event) => { addFiles(event.target.files); event.target.value = ""; }} />
          </span>
        </Field>
        {files.length > 0 && <ul className="request-files">{files.map((file, index) => <li key={`${file.name}-${index}`}><Icons.FileText size={16} /><span>{file.name}<small>{bytesLabel(file.size)}</small></span><button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles((current) => current.filter((_, at) => at !== index))}><Icons.Trash2 size={15} /></button></li>)}</ul>}
      </section>
    </div>
    <footer className="request-foot">
      <small><Icons.Shield size={14} /> Reviewed by PlaceIn head office</small>
      <div className="inline-actions"><button className="btn outline" type="button" disabled={busy} onClick={onClose}>Cancel</button><button className="btn gold" type="submit" disabled={busy}>{busy ? <><Icons.LoaderCircle size={16} className="spin" /> Sending…</> : <>Send request <Icons.ArrowRight size={16} /></>}</button></div>
    </footer>
  </form></div>;
}
