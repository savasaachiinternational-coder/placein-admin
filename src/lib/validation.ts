export const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,24}$/;

const CALLING_CODES: Record<string, string> = {
  MY: "60", SG: "65", GB: "44", UK: "44", US: "1", AE: "971", ID: "62", TH: "66", AU: "61",
  BN: "673", PH: "63", VN: "84", IN: "91", CN: "86", JP: "81", KR: "82", HK: "852", NZ: "64",
};

export function emailError(value: string) {
  const email = value.trim();
  if (!email) return "Email is required.";
  const tld = email.split("@")[1]?.split(".").pop() || "";
  if (!EMAIL_PATTERN.test(email) || !/^[A-Za-z]{2,24}$/.test(tld)) return "Enter a valid email address.";
  return "";
}

export function phoneError(value: string, countryCode?: string) {
  if (!value.trim()) return "Phone is required.";
  const compact = value.replace(/[\s()-]/g, "");
  if (!/^\+[1-9]\d{7,14}$/.test(compact)) return "Use a country code, for example +60 12 345 6789.";
  const prefix = countryCode ? CALLING_CODES[countryCode.toUpperCase()] : "";
  if (prefix && !compact.startsWith(`+${prefix}`)) return `Numbers for this country start with +${prefix}.`;
  return "";
}

export function requiredText(value: string, label: string, min = 2) {
  if (value.trim().length < min) return `${label} is required.`;
  return "";
}

/** The API also refuses common passwords. */
export function newPasswordError(value: string) {
  return value.length < 10 ? "Password must be at least 10 characters." : "";
}

export function priceError(value: string) {
  if (!value.trim()) return "Price is required.";
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return "Price must be greater than zero.";
  return "";
}

/** The API and the nginx config allow the same size. */
export const MAX_UPLOAD_MB = 100;
