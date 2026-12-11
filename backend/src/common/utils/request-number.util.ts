/**
 * Generates a human-readable request number.
 * Format: SR-YYYY-NNNNN  (e.g. SR-2026-00042)
 * The sequence portion should come from a database counter or be derived
 * from an auto-incremented surrogate.
 */
export function generateRequestNumber(year: number, sequence: number): string {
  return `SR-${year}-${String(sequence).padStart(5, '0')}`;
}

export function generateIncidentNumber(year: number, sequence: number): string {
  return `INC-${year}-${String(sequence).padStart(5, '0')}`;
}

export function generateAssetTag(prefix: string, sequence: number): string {
  return `${prefix.toUpperCase()}-${String(sequence).padStart(4, '0')}`;
}
