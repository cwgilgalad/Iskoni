export function missingData(data: string): string;
/** The chapters a gate value names, or null for the story alone. A bad value throws. */
export function parseGate(value: string): { from: number; to: number } | null;
export const USAGE: string;
/** The gate the arguments ask for, the open chapters for a bare --gate, or undefined for none. */
export function gateValue(argv: string[]): string | undefined;
export function testRun(argv: string[]): { files: string[]; env: Record<string, string> };
