export type SizeSystem = 'UK' | 'US' | 'EU';

export interface SizeChartRow {
  uk: string;
  us: string;
  eu: string;
  cm: string;
}

export const SNEAKER_SIZE_CHART: SizeChartRow[] = [
  { uk: 'UK 6', us: 'US 7', eu: 'EU 40', cm: '25.0 cm' },
  { uk: 'UK 7', us: 'US 8', eu: 'EU 41', cm: '25.8 cm' },
  { uk: 'UK 8', us: 'US 9', eu: 'EU 42', cm: '26.7 cm' },
  { uk: 'UK 9', us: 'US 10', eu: 'EU 43', cm: '27.5 cm' },
  { uk: 'UK 10', us: 'US 11', eu: 'EU 44', cm: '28.3 cm' },
  { uk: 'UK 11', us: 'US 12', eu: 'EU 45', cm: '29.2 cm' },
];

const BY_UK = new Map(SNEAKER_SIZE_CHART.map((r) => [r.uk.toUpperCase(), r]));

export function convertUkSizeLabel(ukLabel: string, system: SizeSystem): string {
  if (system === 'UK') return ukLabel;
  const row = BY_UK.get(ukLabel.trim().toUpperCase());
  if (!row) return ukLabel;
  return system === 'US' ? row.us : row.eu;
}
