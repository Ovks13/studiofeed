export interface GridPoint {
  x: number;
  y: number;
}

export function tileKey(x: number, y: number): string {
  return x + "," + y;
}

const DIRS: [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.414],
  [1, -1, 1.414],
  [-1, 1, 1.414],
  [-1, -1, 1.414]
];

export function findPath8(
  start: GridPoint,
  goal: GridPoint,
  walkable: Set<string>
): GridPoint[] {
  const sx = Math.round(start.x);
  const sy = Math.round(start.y);
  const gx = Math.round(goal.x);
  const gy = Math.round(goal.y);

  const startK = tileKey(sx, sy);
  const goalK = tileKey(gx, gy);
  if (startK === goalK) return [];
  if (!walkable.has(goalK)) return [];

  const open = new Set<string>([startK]);
  const closed = new Set<string>();
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[startK, 0]]);
  const fScore = new Map<string, number>([[startK, Math.hypot(gx - sx, gy - sy)]]);

  let steps = 0;
  const MAX_STEPS = 2600;

  while (open.size > 0 && steps++ < MAX_STEPS) {
    let current = "";
    let bestF = Infinity;
    for (const key of open) {
      const f = fScore.get(key) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        current = key;
      }
    }

    if (current === goalK) {
      const path: GridPoint[] = [];
      let cur: string | undefined = current;
      while (cur && cur !== startK) {
        const comma = cur.indexOf(",");
        const cx = Number(cur.slice(0, comma));
        const cy = Number(cur.slice(comma + 1));
        path.push({ x: cx, y: cy });
        cur = cameFrom.get(cur);
      }
      path.reverse();
      return path;
    }

    open.delete(current);
    closed.add(current);
    const comma = current.indexOf(",");
    const cx = Number(current.slice(0, comma));
    const cy = Number(current.slice(comma + 1));
    const curG = gScore.get(current) ?? Infinity;

    for (const [dx, dy, cost] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      const nk = tileKey(nx, ny);
      if (closed.has(nk) || !walkable.has(nk)) continue;

      if (dx !== 0 && dy !== 0) {
        if (!walkable.has(tileKey(cx + dx, cy)) || !walkable.has(tileKey(cx, cy + dy))) {
          continue;
        }
      }

      const tentativeG = curG + cost;
      if (tentativeG < (gScore.get(nk) ?? Infinity)) {
        cameFrom.set(nk, current);
        gScore.set(nk, tentativeG);
        fScore.set(nk, tentativeG + Math.hypot(gx - nx, gy - ny));
        open.add(nk);
      }
    }
  }

  return [];
}
