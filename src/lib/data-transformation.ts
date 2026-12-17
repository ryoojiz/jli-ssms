export const TRANSFORM_OPERATIONS = [
  "trim",
  "normalize-space",
  "uppercase",
  "lowercase",
  "replace",
  "default",
  "parse-number",
  "normalize-date",
] as const;

export type TransformOperation = (typeof TRANSFORM_OPERATIONS)[number];
export type TransformRule = {
  sheet: string;
  column: string;
  operation: TransformOperation;
  find?: string | undefined;
  replacement?: string | undefined;
  value?: string | undefined;
};
export type TransformSheet<T extends Record<string, unknown> = Record<string, unknown>> = {
  name: string;
  rows: T[];
};

function normalizeDate(value: string) {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  const localized = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(value);
  const parts = iso
    ? [Number(iso[1]), Number(iso[2]), Number(iso[3])]
    : localized
      ? [Number(localized[3]), Number(localized[2]), Number(localized[1])]
      : null;
  if (!parts)
    throw new Error(`Tanggal "${value}" tidak dikenali. Gunakan YYYY-MM-DD atau DD/MM/YYYY.`);
  const [year, month, day] = parts;
  const date = new Date(Date.UTC(year!, month! - 1, day!));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month! - 1 ||
    date.getUTCDate() !== day
  )
    throw new Error(`Tanggal "${value}" tidak valid.`);
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function transformValue(value: unknown, rule: TransformRule) {
  if (rule.operation === "default") {
    return value === null || value === undefined || (typeof value === "string" && !value.trim())
      ? (rule.value ?? "")
      : value;
  }
  if (value === null || value === undefined || value === "") return value;
  const text = value instanceof Date ? value.toISOString() : String(value);
  switch (rule.operation) {
    case "trim":
      return text.trim();
    case "normalize-space":
      return text.trim().replace(/\s+/g, " ");
    case "uppercase":
      return text.toLocaleUpperCase("id-ID");
    case "lowercase":
      return text.toLocaleLowerCase("id-ID");
    case "replace":
      if (!rule.find)
        throw new Error("Teks yang dicari wajib diisi untuk transformasi ganti teks.");
      return text.replaceAll(rule.find, rule.replacement ?? "");
    case "parse-number": {
      const normalized = text.trim();
      if (!/^-?\d+(?:[.,]\d+)?$/.test(normalized))
        throw new Error(`Nilai "${text}" bukan angka yang valid.`);
      const number = Number(normalized.replace(",", "."));
      if (!Number.isFinite(number)) throw new Error(`Nilai "${text}" bukan angka yang valid.`);
      return number;
    }
    case "normalize-date":
      return normalizeDate(text.trim());
  }
}

export function applyTransformRules<T extends Record<string, unknown>>(
  sheets: TransformSheet<T>[],
  rules: TransformRule[],
): TransformSheet<T>[] {
  return sheets.map((sheet) => {
    const sheetRules = rules.filter((rule) => rule.sheet === sheet.name);
    if (!sheetRules.length) return sheet;
    return {
      ...sheet,
      rows: sheet.rows.map((row, rowIndex) => {
        const next: Record<string, unknown> = { ...row };
        for (const rule of sheetRules) {
          if (!(rule.column in next)) continue;
          try {
            next[rule.column] = transformValue(next[rule.column], rule);
          } catch (error) {
            throw new Error(
              `${sheet.name} baris ${rowIndex + 2}, kolom ${rule.column}: ${error instanceof Error ? error.message : "transformasi gagal."}`,
            );
          }
        }
        return next as T;
      }),
    };
  });
}
