import type { Buffer } from 'node:buffer';

export interface JSONByteRange {
  start: number;
  end: number;
  bytes: number;
  sha256: string;
}

/** Hashes the original text or bytes. */
export function digest(value: string | Uint8Array): string;
export const pointPaths: Readonly<Record<string, string>>;
export const factLeaves: readonly string[];
/** Finds exact byte ranges and hashes for the selected JSON pointers. */
export function locateJSONRanges(
  bytes: Buffer,
  pointers: readonly string[]
): Record<string, JSONByteRange>;
/** Parses the retained fields from their indexed ranges. */
export function extractFact(
  bytes: Buffer,
  pointPointer: string,
  ranges: Record<string, JSONByteRange>
): Record<string, unknown>;
