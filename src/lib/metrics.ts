import { money } from "./format";

export function medianOf(values: Array<number | null | undefined>) {
  const nums = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value)).sort((a, b) => a - b);
  if (!nums.length) return null;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 ? nums[mid] : Math.round((nums[mid - 1] + nums[mid]) / 2);
}

export function sameCurrency(rows: any[], amount: (row: any) => number) {
  const codes = [...new Set(rows.map((row) => row.currency).filter(Boolean))];
  if (codes.length !== 1) return null;
  return money(rows.reduce((sum, row) => sum + amount(row), 0), codes[0]);
}
