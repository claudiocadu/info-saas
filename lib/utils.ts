import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function absoluteUrl(path: string): string {
  return `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}${path}`;
}

/** Máscara (XX) XXXXX-XXXX (celular) ou (XX) XXXX-XXXX (fixo) conforme o 1º dígito após o DDD. */
export function formatBrazilPhoneInput(input: string): string {
  const d = input.replace(/\D/g, "").slice(0, 11);
  if (!d.length) return "";
  if (d.length <= 2) return `(${d}`;
  const dd = d.slice(0, 2);
  const rest = d.slice(2);
  if (!rest.length) return `(${dd})`;
  const mobile = rest[0] === "9";
  if (mobile) {
    const p1 = rest.slice(0, 5);
    const p2 = rest.slice(5, 9);
    if (!p2.length) return `(${dd}) ${p1}`;
    return `(${dd}) ${p1}-${p2}`;
  }
  const p1 = rest.slice(0, 4);
  const p2 = rest.slice(4, 8);
  if (!p2.length) return `(${dd}) ${p1}`;
  return `(${dd}) ${p1}-${p2}`;
}

/** Apenas dígitos (até 11), para persistência. */
export function digitsFromBrazilPhoneInput(input: string): string {
  return input.replace(/\D/g, "").slice(0, 11);
}
