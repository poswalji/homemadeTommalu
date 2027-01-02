import type { Address } from '@/services/api/auth.api';
export const labels = ['Home', 'Work', 'Other'] as const;
export const areas = ['Nims', 'Achrol', 'Talamod'];
export function savedPlaces(rows: Address[] = []) {
  const seen = new Set<string>();
  return [...rows]
    .sort((a, b) => Number(!!b.isDefault) - Number(!!a.isDefault))
    .flatMap((a) => {
      if (!a?.street?.trim()) return [];
      const parts = a.street
        .trim()
        .split(/\s*,\s*/)
        .filter(Boolean);
      const suffix =
        parts.length > 1
          ? areas.find((x) => x.toLowerCase() === parts.at(-1)?.toLowerCase())
          : undefined;
      if (suffix) parts.pop();
      const street = parts.join(', ');
      const area =
        areas.find(
          (x) =>
            x.toLowerCase() === (a.area || suffix || a.city)?.toLowerCase(),
        ) || '';
      const key = [street, area || a.city, a.pincode]
        .join('|')
        .replace(/\s+/g, ' ')
        .toLowerCase();
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ ...a, street, area, label: a.label || 'Home' }];
    });
}
