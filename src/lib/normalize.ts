import YAML from "yaml";

export type StructuredFormat = "json" | "yaml";

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      out[key] = sortKeys((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
}

/** Parse JSON first, then YAML (YAML is a superset of JSON, but JSON errors are clearer). */
function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (jsonError) {
    const looksLikeJson = /^\s*[{[]/.test(text);
    const docs = YAML.parseAllDocuments(text);
    for (const d of docs) {
      if (d.errors.length) {
        if (looksLikeJson && jsonError instanceof Error) throw new Error(`Invalid JSON: ${jsonError.message}`);
        throw new Error(`Invalid YAML: ${d.errors[0].message.split("\n")[0]}`);
      }
    }
    const values = docs.map((d) => d.toJS());
    return values.length === 1 ? values[0] : values;
  }
}

function hasUnsafeNumber(value: unknown): boolean {
  if (typeof value === "number") {
    return !Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value));
  }
  if (value && typeof value === "object") return Object.values(value).some(hasUnsafeNumber);
  return false;
}

export interface NormalizeResult {
  text: string;
  error?: string;
  precisionWarning?: string;
}

/**
 * Parse `text` as JSON or YAML, sort object keys recursively and print it in `format`,
 * so that formatting and key order differences disappear from the diff.
 */
export function normalize(text: string, format: StructuredFormat, sort = true): NormalizeResult {
  if (!text.trim()) return { text };
  try {
    let value = parse(text);
    if (hasUnsafeNumber(value)) {
      return {
        text,
        precisionWarning: "This number cannot be safely normalized. Comparing both sides without normalization.",
      };
    }
    if (sort) value = sortKeys(value);
    const out =
      format === "json"
        ? JSON.stringify(value, null, 2) + "\n"
        : YAML.stringify(value, { indent: 2, lineWidth: 0, sortMapEntries: false });
    return { text: out };
  } catch (e) {
    return { text, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Keep the comparison symmetric when normalizing either side could lose precision. */
export function normalizePair(left: string, right: string, format: StructuredFormat) {
  const a = normalize(left, format);
  const b = normalize(right, format);
  if (a.precisionWarning || b.precisionWarning) {
    return [{ ...a, text: left }, { ...b, text: right }] as const;
  }
  return [a, b] as const;
}
