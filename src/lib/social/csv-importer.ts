import Papa from 'papaparse';
import { z } from 'zod';

const csvRowSchema = z.object({
  date: z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Format tanggal tidak valid (gunakan YYYY-MM-DD)',
  }),
  followers: z.coerce.number().int().min(0),
  followersGained: z.coerce.number().int().default(0),
  impressions: z.coerce.number().int().min(0).default(0),
  reach: z.coerce.number().int().min(0).default(0),
  engagements: z.coerce.number().int().min(0).default(0),
  profileViews: z.coerce.number().int().min(0).default(0),
  clicks: z.coerce.number().int().min(0).default(0),
});

export type ParsedSocialMetricRow = z.infer<typeof csvRowSchema>;

export interface CsvParseResult {
  rows: ParsedSocialMetricRow[];
  errors: string[];
}

export function parseSocialMetricsCsv(csvContent: string): CsvParseResult {
  const parsed = Papa.parse<Record<string, string>>(csvContent.trim(), {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });

  const rows: ParsedSocialMetricRow[] = [];
  const errors: string[] = [];

  if (parsed.errors.length > 0) {
    for (const err of parsed.errors) {
      errors.push(`Baris ${(err.row ?? 0) + 1}: ${err.message}`);
    }
  }

  parsed.data.forEach((rawRow, idx) => {
    const validated = csvRowSchema.safeParse(rawRow);
    if (!validated.success) {
      const msg = validated.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', ');
      errors.push(`Baris ${idx + 2}: ${msg}`);
    } else {
      rows.push(validated.data);
    }
  });

  return { rows, errors };
}

export const SOCIAL_CSV_TEMPLATE = [
  'date,followers,followersGained,impressions,reach,engagements,profileViews,clicks',
  '2026-12-15,49200,150,42000,33000,1650,1900,580',
  '2026-12-16,49380,180,45100,35200,1820,2100,640',
].join('\n');
