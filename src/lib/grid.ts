/** Letter grid for "trace the word": the solution is hidden as a path of neighbouring cells (diagonals too, no cell twice). */
export interface Grid { n: number; cells: string[]; path: number[] }

/** Grid side for a word: 4x4 up to 5 letters, 5x5 up to 9, else 6x6. */
export const gridSize = (len: number) => (len <= 5 ? 4 : len <= 9 ? 5 : 6);

/** Words that fit a grid: single words of 3 to 12 letters. */
export const gridOk = (word: string) => { const l = [...word].length; return l >= 3 && l <= 12 && !/\s/.test(word); };

const near = (a: number, b: number, n: number) => a !== b && Math.abs(((a / n) | 0) - ((b / n) | 0)) <= 1 && Math.abs((a % n) - (b % n)) <= 1;

/** Cells next to `k` in a random order. */
function around(k: number, n: number): number[] {
  const r = (k / n) | 0, c = k % n, out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc);
  }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** Random self-avoiding walk of `len` cells (depth-first with backtracking; always exists on these sizes). */
function walk(len: number, n: number): number[] {
  const path: number[] = [], used = new Set<number>();
  const go = (k: number): boolean => {
    path.push(k); used.add(k);
    if (path.length === len) return true;
    for (const m of around(k, n)) if (!used.has(m) && go(m)) return true;
    path.pop(); used.delete(k);
    return false;
  };
  go(Math.floor(Math.random() * n * n));
  return path;
}

/** Cells are lower case, so a capital letter never gives the start away. `filler` = letters for the other cells. */
export function makeGrid(word: string, filler: string[]): Grid {
  const letters = [...word.toLowerCase()];
  const n = gridSize(letters.length), path = walk(letters.length, n);
  const pool = [...filler.map(c => c.toLowerCase()).filter(c => /\p{L}/u.test(c)), ...letters];
  const cells: string[] = Array(n * n).fill('');
  path.forEach((k, i) => { cells[k] = letters[i]; });
  for (let k = 0; k < cells.length; k++) if (!cells[k]) cells[k] = pool[Math.floor(Math.random() * pool.length)];
  return { n, cells, path };
}

/** May cell `k` be added to the traced path? First cell: any. Then a free neighbour of the last cell. */
export const canAdd = (trace: number[], k: number, n: number) => !trace.includes(k) && (!trace.length || near(trace[trace.length - 1], k, n));
