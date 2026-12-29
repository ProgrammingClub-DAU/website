/**
 * The algorithms that run behind the page headers, one per page.
 *
 * Each works on a grid of cells and is stepped by components/effects/algorithm-field.tsx.
 * They are real implementations, kept short: what the header says is running is
 * what runs.
 */

import { nextLine } from "@/lib/automaton";

/** How a cell is painted. 0 is empty; the rest index the field's palette. */
export type Shade = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export const FAINT = 1;
export const SOFT = 2;
export const BLUE = 3;
export const GOLD = 4;
/** 5 to 9: the first five Codeforces rank colours. */
export const RANK = 5;

export type Grid = Uint8Array;

export interface Algorithm {
  name: string;
  /** Steps in one frame, for a grid of this many cells. */
  pace: (cells: number, cols: number) => number;
  /**
   * Writes shades into `grid`, yielding after each step. Ends when it is done.
   * `touched` collects the cells the pointer goes over; an algorithm that can do
   * something with them takes them out.
   */
  run: (grid: Grid, cols: number, rows: number, touched: Set<number>) => Generator<void>;
}

/** An elementary cellular automaton from one live cell, scrolling once it is full. */
export function automaton(rule: number): Algorithm {
  return {
    name: `Rule ${rule}`,
    pace: () => 0.5,
    run: function* (grid, cols, rows) {
      let line = new Uint8Array(cols);
      line[Math.floor(cols * 0.62)] = 1;
      for (let step = 0; step < rows * 9; step++) {
        const row = Math.min(step, rows - 1);
        if (step >= rows) grid.copyWithin(0, cols);
        for (let x = 0; x < cols; x++) {
          if (row > 0 && grid[(row - 1) * cols + x] === GOLD) grid[(row - 1) * cols + x] = BLUE;
          grid[row * cols + x] = line[x] ? GOLD : 0;
        }
        line = nextLine(line, rule);
        yield;
      }
    },
  };
}

const random = (n: number) => Math.floor(Math.random() * n);

function shuffled(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = random(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Yields the two places being compared or swapped. */
type Sort = (a: number[]) => Generator<[number, number]>;

const quicksort: Sort = function* (a) {
  const stack: [number, number][] = [[0, a.length - 1]];
  while (stack.length) {
    const [low, high] = stack.pop()!;
    if (low >= high) continue;
    const pivot = a[(low + high) >> 1];
    let i = low;
    let j = high;
    while (i <= j) {
      while (a[i] < pivot) yield [i++, j];
      while (a[j] > pivot) yield [i, j--];
      if (i <= j) {
        [a[i], a[j]] = [a[j], a[i]];
        yield [i++, j--];
      }
    }
    stack.push([low, j], [i, high]);
  }
};

const heapsort: Sort = function* (a) {
  const sift = function* (from: number, end: number): Generator<[number, number]> {
    let root = from;
    while (2 * root + 1 < end) {
      let child = 2 * root + 1;
      if (child + 1 < end && a[child + 1] > a[child]) child++;
      if (a[root] >= a[child]) return;
      [a[root], a[child]] = [a[child], a[root]];
      yield [root, child];
      root = child;
    }
  };
  for (let i = (a.length >> 1) - 1; i >= 0; i--) yield* sift(i, a.length);
  for (let end = a.length - 1; end > 0; end--) {
    [a[0], a[end]] = [a[end], a[0]];
    yield [0, end];
    yield* sift(0, end);
  }
};

const bubbleSort: Sort = function* (a) {
  for (let end = a.length - 1; end > 0; end--) {
    let swapped = false;
    for (let i = 0; i < end; i++) {
      if (a[i] > a[i + 1]) {
        [a[i], a[i + 1]] = [a[i + 1], a[i]];
        swapped = true;
      }
      yield [i, i + 1];
    }
    if (!swapped) return;
  }
};

/** Bars standing on `floor`, tall ones in higher rank colours. */
function drawBars(grid: Grid, cols: number, a: number[], floor: number, tallest: number, at?: [number, number]) {
  for (let x = 0; x < cols; x++) {
    const share = (a[x] + 1) / a.length;
    const height = Math.max(1, Math.round(share * tallest));
    const color = at?.includes(x) ? GOLD : RANK + Math.min(4, Math.floor(share * 5));
    for (let y = 0; y < tallest; y++) grid[(floor - y) * cols + x] = y < height ? color : 0;
  }
}

function sorting(sort: Sort): Algorithm["run"] {
  return function* (grid, cols, rows) {
    const a = shuffled(cols);
    for (const at of sort(a)) {
      drawBars(grid, cols, a, rows - 1, rows - 1, at);
      yield;
    }
    drawBars(grid, cols, a, rows - 1, rows - 1);
  };
}

const NEIGHBOURS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;

export const ALGORITHMS = {
  heapsort: { name: "Heapsort", pace: (_, cols) => Math.max(1, Math.round(cols / 26)), run: sorting(heapsort) },

  race: {
    name: "Bubble sort against quicksort",
    pace: (_, cols) => Math.max(1, Math.round(cols / 14)),
    run: function* (grid, cols, rows) {
      const half = Math.floor((rows - 1) / 2);
      const first = shuffled(cols);
      const second = [...first];
      const lanes = [
        { a: first, steps: bubbleSort(first), floor: half - 1 },
        { a: second, steps: quicksort(second), floor: rows - 1 },
      ];
      for (let running = true; running; ) {
        running = false;
        for (const { a, steps, floor } of lanes) {
          const { value, done } = steps.next();
          drawBars(grid, cols, a, floor, half, done ? undefined : value);
          if (!done) running = true;
        }
        yield;
      }
    },
  },

  bfs: {
    name: "Breadth-first search",
    pace: (cells) => Math.max(1, Math.round(cells / 420)),
    run: function* (grid, cols, rows) {
      // Rooms sit on even cells; carving a passage opens the cell between two.
      const open = new Uint8Array(cols * rows);
      const w = (cols + 1) >> 1;
      const h = (rows + 1) >> 1;
      const stack = [0];
      open[0] = 1;
      while (stack.length) {
        const room = stack[stack.length - 1];
        const x = room % w;
        const y = Math.floor(room / w);
        const ways = NEIGHBOURS.filter(([dx, dy]) => {
          const nx = x + dx;
          const ny = y + dy;
          return nx >= 0 && ny >= 0 && nx < w && ny < h && !open[ny * 2 * cols + nx * 2];
        });
        if (ways.length === 0) {
          stack.pop();
          continue;
        }
        const [dx, dy] = ways[random(ways.length)];
        open[(y * 2 + dy) * cols + x * 2 + dx] = 1;
        open[(y + dy) * 2 * cols + (x + dx) * 2] = 1;
        stack.push((y + dy) * w + x + dx);
      }
      // A few extra openings, so there is more than one way through.
      for (let i = 0; i < (cols * rows) / 60; i++) open[random(cols * rows)] = 1;

      for (let i = 0; i < grid.length; i++) grid[i] = open[i] ? 0 : FAINT;
      const start = (rows >> 2) * 2 * cols;
      const goal = ((rows - 1) >> 1) * 2 * cols + ((cols - 1) >> 1) * 2;
      const from = new Int32Array(cols * rows).fill(-1);
      from[start] = start;
      let edge = [start];
      let distance = 0;
      while (edge.length && from[goal] === -1) {
        const next: number[] = [];
        // The same colour is the same distance from the start.
        const band = RANK + 1 + (Math.floor(distance++ / 12) % 4);
        for (const cell of edge) {
          grid[cell] = band;
          for (const [dx, dy] of NEIGHBOURS) {
            const x = (cell % cols) + dx;
            const y = Math.floor(cell / cols) + dy;
            const to = y * cols + x;
            if (x < 0 || y < 0 || x >= cols || y >= rows || !open[to] || from[to] !== -1) continue;
            from[to] = cell;
            grid[to] = GOLD;
            next.push(to);
          }
          yield;
        }
        edge = next;
      }
      for (let cell = goal; from[cell] !== -1 && cell !== start; cell = from[cell]) {
        grid[cell] = GOLD;
        yield;
      }
      grid[start] = GOLD;
    },
  },

  sieve: {
    name: "Sieve of Eratosthenes",
    pace: (cells) => Math.max(1, Math.round(cells / 110)),
    run: function* (grid, cols, rows) {
      const n = cols * rows;
      grid.fill(BLUE);
      grid[0] = 0;
      for (let p = 2; p * p <= n; p++) {
        if (grid[p - 1] !== BLUE) continue;
        for (let m = p * p; m <= n; m += p) {
          if (grid[m - 1] === BLUE) grid[m - 1] = GOLD;
          yield;
          // Each prime strikes out its multiples in a colour of its own. Half are even, and go dark.
          if (grid[m - 1] === GOLD) grid[m - 1] = p === 2 ? 0 : p === 3 ? RANK + 1 : p === 5 ? RANK + 2 : p === 7 ? RANK + 3 : RANK + 4;
        }
      }
    },
  },

  life: {
    name: "Conway's Game of Life",
    pace: () => 0.45,
    run: function* (grid, cols, rows, touched) {
      let alive = new Uint8Array(cols * rows).map(() => (Math.random() < 0.3 ? 1 : 0));
      const age = new Uint8Array(cols * rows);
      for (let generation = 0; generation < 260; generation++) {
        const next = new Uint8Array(cols * rows);
        // The pointer leaves life behind it.
        for (const cell of touched) for (const near of [cell, cell + 1, cell + cols]) if (near < alive.length) alive[near] = 1;
        touched.clear();
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < cols; x++) {
            let around = 0;
            for (let dy = -1; dy <= 1; dy++)
              for (let dx = -1; dx <= 1; dx++)
                if (dx || dy) around += alive[((y + dy + rows) % rows) * cols + ((x + dx + cols) % cols)];
            const i = y * cols + x;
            next[i] = around === 3 || (alive[i] && around === 2) ? 1 : 0;
            age[i] = next[i] ? Math.min(20, age[i] + 1) : 0;
            grid[i] = !next[i] ? (alive[i] ? FAINT : 0) : age[i] === 1 ? GOLD : age[i] > 8 ? SOFT : BLUE;
          }
        }
        alive = next;
        yield;
      }
    },
  },

  rule30: automaton(30),

  percolation: {
    name: "Union-find",
    pace: (cells) => Math.max(1, Math.round(cells / 200)),
    run: function* (grid, cols, rows) {
      const n = cols * rows;
      const parent = Array.from({ length: n + 2 }, (_, i) => i);
      const find = (i: number) => {
        while (parent[i] !== i) i = parent[i] = parent[parent[i]];
        return i;
      };
      const open = new Uint8Array(n);
      const [left, right] = [n, n + 1];
      let count = 0;
      for (const cell of shuffled(n)) {
        open[cell] = 1;
        const x = cell % cols;
        const y = Math.floor(cell / cols);
        if (x === 0) parent[find(cell)] = find(left);
        if (x === cols - 1) parent[find(cell)] = find(right);
        for (const [dx, dy] of NEIGHBOURS) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || !open[ny * cols + nx]) continue;
          parent[find(cell)] = find(ny * cols + nx);
        }
        grid[cell] = SOFT;
        const joined = find(left) === find(right);
        if (count++ % 24 === 0 || joined) {
          const source = find(left);
          for (let i = 0; i < n; i++) if (open[i]) grid[i] = find(i) === source ? (joined ? GOLD : BLUE) : SOFT;
        }
        yield;
        if (joined) return;
      }
    },
  },

  pascal: {
    name: "Pascal's triangle, odd numbers only",
    pace: (_, cols) => Math.max(2, cols / 5),
    run: function* (grid, cols, rows) {
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          // Lucas: C(n, k) is odd exactly when k is a submask of n. Repeats every 32 columns.
          const n = y;
          const k = (x % 34) - Math.floor((34 - y) / 2);
          if (k >= 0 && k <= n && (n & k) === k) grid[y * cols + x] = x % 68 < 34 ? GOLD : RANK + 1 + (Math.floor(x / 68) % 4);
          yield;
        }
      }
    },
  },

  hilbert: {
    name: "Hilbert curve",
    pace: (cells) => Math.max(1, Math.round(cells / 1300)),
    run: function* (grid, cols, rows) {
      // Drawn on the even cells, so that the turns of the curve stay apart.
      const side = 2 ** Math.floor(Math.log2((rows + 1) / 2));
      const tiles = Math.max(1, Math.floor((cols * 0.7) / (side * 2)));
      // Against the right edge, clear of the words on the left.
      const left = Math.max(0, cols - tiles * side * 2 + 1);
      const top = (rows - side * 2 + 1) >> 1;
      let last: [number, number] | null = null;
      for (let d = 0; d < side * side * tiles; d++) {
        let t = d % (side * side);
        let x = 0;
        let y = 0;
        for (let s = 1; s < side; s *= 2) {
          const rx = 1 & (t >> 1);
          const ry = 1 & (t ^ rx);
          if (ry === 0) {
            if (rx === 1) [x, y] = [s - 1 - x, s - 1 - y];
            [x, y] = [y, x];
          }
          x += s * rx;
          y += s * ry;
          t >>= 2;
        }
        // The curve always leaves along the bottom, ready for the next tile.
        const at: [number, number] = [
          left + (Math.floor(d / (side * side)) * side + x) * 2,
          top + (Math.log2(side) % 2 === 0 ? y : side - 1 - y) * 2,
        ];
        const color = RANK + Math.min(4, Math.floor((d / (side * side * tiles)) * 5));
        grid[at[1] * cols + at[0]] = color;
        if (last && Math.abs(at[0] - last[0]) + Math.abs(at[1] - last[1]) === 2)
          grid[((at[1] + last[1]) / 2) * cols + (at[0] + last[0]) / 2] = color;
        last = at;
        yield;
      }
    },
  },

  flood: {
    name: "Flood fill",
    pace: (cells) => Math.max(1, Math.round(cells / 130)),
    run: function* (grid, cols, rows) {
      const count = Math.max(6, Math.round((cols * rows) / 130));
      let edge = shuffled(cols * rows).slice(0, count);
      const colors = [RANK, RANK + 1, RANK + 2, RANK + 3, RANK + 4, GOLD, BLUE];
      edge.forEach((cell, i) => (grid[cell] = colors[i % colors.length]));
      while (edge.length) {
        const next: number[] = [];
        for (const cell of edge) {
          for (const [dx, dy] of NEIGHBOURS) {
            const x = (cell % cols) + dx;
            const y = Math.floor(cell / cols) + dy;
            const to = y * cols + x;
            if (x < 0 || y < 0 || x >= cols || y >= rows || grid[to] || Math.random() < 0.25) continue;
            grid[to] = grid[cell];
            next.push(to);
          }
          yield;
        }
        edge = next;
      }
    },
  },

  knight: {
    name: "Knight's tour, by Warnsdorff's rule",
    pace: (cells) => Math.max(1, Math.round(cells / 260)),
    run: function* (grid, cols, rows) {
      const jumps = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
      const free = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows && !grid[y * cols + x];
      const exits = (x: number, y: number) => jumps.filter(([dx, dy]) => free(x + dx, y + dy)).length;
      let x = random(cols);
      let y = random(rows);
      for (let move = 0; ; move++) {
        grid[y * cols + x] = GOLD;
        yield;
        grid[y * cols + x] = (x + y) % 2 ? RANK + 1 + (Math.floor((move * 8) / grid.length) % 4) : SOFT;
        const next = jumps
          .map(([dx, dy]) => [x + dx, y + dy])
          .filter(([nx, ny]) => free(nx, ny))
          .sort((p, q) => exits(p[0], p[1]) - exits(q[0], q[1]))[0];
        if (!next) return;
        [x, y] = next;
      }
    },
  },

  intervals: {
    name: "Interval scheduling",
    pace: (_, cols) => Math.max(0.5, cols / 170),
    run: function* (grid, cols, rows) {
      const lanes = Math.floor(rows / 2);
      const meetings: { row: number; from: number; to: number }[] = [];
      for (let lane = 0; lane < lanes; lane++) {
        for (let x = random(9); x < cols - 4; ) {
          const length = 4 + random(13);
          meetings.push({ row: lane * 2 + 1, from: x, to: Math.min(cols - 1, x + length) });
          x += length + 3 + random(10);
        }
      }
      const paint = (m: (typeof meetings)[number], shade: number, until = m.to) => {
        for (let x = m.from; x <= until; x++) grid[m.row * cols + x] = shade;
      };
      meetings.forEach((m) => paint(m, SOFT));
      // Earliest finish first; take each one that starts after the last taken ended.
      meetings.sort((a, b) => a.to - b.to);
      let free = -1;
      let i = 0;
      for (let now = 0; now < cols; now++) {
        for (; i < meetings.length && meetings[i].to === now; i++) {
          const m = meetings[i];
          if (m.from > free) {
            paint(m, GOLD);
            free = m.to;
          } else paint(m, FAINT);
        }
        yield;
      }
    },
  },
} satisfies Record<string, Algorithm>;

export type AlgorithmKey = keyof typeof ALGORITHMS;
