/**
 * Extracts dynamic template variable names in order of appearance.
 * Supports both named variables ({{no_order}}, {{nama_pelanggan}})
 * and positional variables ({{1}}, {{2}}).
 */
export function extractTemplateVariables(...texts: (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];

  for (const text of texts) {
    if (!text) continue;
    const matches = text.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g);
    for (const m of matches) {
      const key = m[1];
      if (key && !seen.has(key)) {
        seen.add(key);
        ordered.push(key);
      }
    }
  }

  return ordered;
}

/**
 * Replaces {{var_name}} placeholders in template text with provided values.
 */
export function interpolateTemplateText(
  text: string | null | undefined,
  values: Record<string, string>
): string {
  if (!text) return '';
  return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (full, key: string) => {
    const val = values[key];
    return val !== undefined && val !== '' ? val : full;
  });
}
