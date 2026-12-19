export interface Hex {
  readonly q: number;
  readonly r: number;
}

export const board: readonly Hex[] = Array.from({ length: 25 }, (_, i) => ({
  q: Math.floor(i / 5),
  r: i % 5,
}));

const directions: readonly Hex[] = [
  { q: 1, r: 0 }, { q: 1, r: -1 }, { q: 0, r: -1 },
  { q: -1, r: 0 }, { q: -1, r: 1 }, { q: 0, r: 1 },
];

export function sameHex(a: Hex, b: Hex): boolean {
  return a.q === b.q && a.r === b.r;
}

export function onBoard(hex: Hex): boolean {
  return Number.isInteger(hex.q) && Number.isInteger(hex.r)
    && hex.q >= 0 && hex.q < 5 && hex.r >= 0 && hex.r < 5;
}

export function distance(a: Hex, b: Hex): number {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

export function neighbors(hex: Hex): Hex[] {
  return directions.map(({ q, r }) => ({ q: hex.q + q, r: hex.r + r }))
    .filter(onBoard);
}
