export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function isFoul(raw: string): boolean {
  return raw.trim().toLowerCase() === "x";
}

export function parseMark(raw: string): number | null {
  let text = raw.trim().toLowerCase();
  if (!text || text === "x" || text.includes("-")) return null;
  text = text.replace(/,/g, ".").replace(/[^\d:.]/g, "").replace(/\.+$/g, "");
  if (!text) return null;
  let value: number;
  if (text.includes(":")) {
    const [minutes, seconds] = text.split(":");
    const minuteValue = Number(minutes);
    const secondValue = Number(seconds);
    if (!Number.isFinite(minuteValue) || !Number.isFinite(secondValue)) return null;
    value = minuteValue * 60 + secondValue;
  } else {
    value = Number(text);
  }
  if (!Number.isFinite(value) || value <= 0 || value > 100000) return null;
  return round2(value);
}

export function splitMarkList(raw: string): string[] {
  const text = raw.trim();
  if (!text) return [];
  if (text.includes(";")) return text.split(";");
  if (/\s/.test(text)) return text.split(/\s+/);
  if (text.includes(".") && text.includes(",")) return text.split(",");
  return [text];
}

export function parseHeightList(raw: string): number[] {
  const heights: number[] = [];
  for (const part of splitMarkList(raw)) {
    const height = parseMark(part);
    if (height != null && !heights.includes(height)) heights.push(height);
  }
  heights.sort((a, b) => a - b);
  return heights;
}

export function formatHeightList(raw: string): string {
  return parseHeightList(raw)
    .map((height) => height.toFixed(2))
    .join(", ");
}

export function formatMark(value: number, style: "time" | "distance"): string {
  const rounded = round2(value);
  if (style === "distance") return rounded.toFixed(2);
  if (rounded >= 60) {
    const minutes = Math.floor(rounded / 60);
    const seconds = rounded - minutes * 60;
    return `${minutes}:${seconds.toFixed(2).padStart(5, "0")}`;
  }
  return rounded.toFixed(2);
}

export function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

export function yearOf(iso: string): string {
  return iso.slice(0, 4);
}

export function isStrictlyBetter(candidate: number, current: number, direction: "lower" | "higher"): boolean {
  const left = round2(candidate);
  const right = round2(current);
  return direction === "lower" ? left < right : left > right;
}

export function marksEqual(left: number, right: number): boolean {
  return round2(left) === round2(right);
}

export function withUnit(value: number, style: "time" | "distance"): string {
  const text = formatMark(value, style);
  return style === "distance" ? `${text} m` : text;
}

export function recordLine(
  record: { mark: number; athleteName: string; year: string },
  style: "time" | "distance",
): string {
  const year = record.year ? ` (${record.year})` : "";
  return `${withUnit(record.mark, style)} — ${record.athleteName}${year}`;
}
