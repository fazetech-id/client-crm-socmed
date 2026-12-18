import { describe, it, expect } from 'vitest';
import { parseSocialMetricsCsv, SOCIAL_CSV_TEMPLATE } from './csv-importer';

describe('csv-importer', () => {
  it('parses the provided CSV template cleanly', () => {
    const result = parseSocialMetricsCsv(SOCIAL_CSV_TEMPLATE);
    expect(result.errors).toHaveLength(0);
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0].followers).toBe(49200);
    expect(result.rows[1].engagements).toBe(1820);
  });

  it('reports invalid date rows', () => {
    const badCsv = 'date,followers,reach\nnot-a-date,1000,500';
    const result = parseSocialMetricsCsv(badCsv);
    expect(result.rows).toHaveLength(0);
    expect(result.errors.length).toBeGreaterThan(0);
  });
});
