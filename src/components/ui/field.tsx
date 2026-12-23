"use client";

export function Field({ label, required, error, children, className = "" }: { label: string; required?: boolean; error?: string; children: React.ReactNode; className?: string }) {
  return <label className={`field ${className}${error ? " bad" : ""}`}><span className="field-label">{label}{required && <abbr className="req" title="Required">*</abbr>}</span>{children}{error && <small className="field-error">{error}</small>}</label>;
}
