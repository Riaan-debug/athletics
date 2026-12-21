import { redirect } from "next/navigation";

export function field(formData: FormData, key: string, max = 80): string {
  return String(formData.get(key) ?? "")
    .trim()
    .slice(0, max);
}

export function idField(formData: FormData, key: string): number | null {
  const value = Number(formData.get(key));
  if (!Number.isInteger(value) || value <= 0) return null;
  return value;
}

export function flash(path: string, kind: "notice" | "error", message: string): never {
  const url = new URL(path, "http://desk.local");
  url.searchParams.set(kind, message);
  redirect(`${url.pathname}${url.search}`);
}
