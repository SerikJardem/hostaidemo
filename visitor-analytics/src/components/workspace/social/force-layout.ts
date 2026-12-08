// Lightweight force-directed layout (no external dependency).
// Good enough for the small graphs produced by the social analysis.

export interface LayoutNode {
  id: string;
  x: number;
  y: number;
}

export interface SimNode {
  id: string;
  mass: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface SimEdge {
  a: string;
  b: string;
  weight: number;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function runForceLayout(
  nodeIds: string[],
  edges: SimEdge[],
  width: number,
  height: number,
  iterations = 320,
): Map<string, LayoutNode> {
  if (nodeIds.length === 0) return new Map();
  const rand = mulberry32(98765);
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) / 2.6;

  const nodes: SimNode[] = nodeIds.map((id, i) => {
    const angle = (i / Math.max(1, nodeIds.length)) * Math.PI * 2;
    return {
      id,
      mass: 1,
      x: cx + Math.cos(angle) * radius * (0.6 + rand() * 0.4),
      y: cy + Math.sin(angle) * radius * (0.6 + rand() * 0.4),
      vx: 0,
      vy: 0,
    };
  });
  const idx = new Map(nodes.map((n, i) => [n.id, i] as const));

  const edgeList = edges
    .map((e) => ({ a: idx.get(e.a), b: idx.get(e.b), weight: e.weight }))
    .filter((e): e is { a: number; b: number; weight: number } => e.a !== undefined && e.b !== undefined);

  const repulsion = 2600;
  const springLen = 90;
  const springK = 0.045;
  const centerK = 0.012;
  const damping = 0.82;

  for (let it = 0; it < iterations; it++) {
    // Repulsion (O(n^2), fine for small graphs)
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        let dist2 = dx * dx + dy * dy;
        if (dist2 < 0.01) {
          dx = rand() - 0.5;
          dy = rand() - 0.5;
          dist2 = 0.01;
        }
        const dist = Math.sqrt(dist2);
        const force = repulsion / dist2;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }
    }
    // Spring attraction along edges
    for (const e of edgeList) {
      const a = nodes[e.a];
      const b = nodes[e.b];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 0.01;
      const force = (dist - springLen) * springK * (0.5 + e.weight * 0.25);
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      a.vx += fx;
      a.vy += fy;
      b.vx -= fx;
      b.vy -= fy;
    }
    // Centering + integrate
    for (const n of nodes) {
      n.vx += (cx - n.x) * centerK;
      n.vy += (cy - n.y) * centerK;
      n.vx *= damping;
      n.vy *= damping;
      n.x += n.vx;
      n.y += n.vy;
      // keep within bounds
      const pad = 58;
      n.x = Math.max(pad, Math.min(width - pad, n.x));
      n.y = Math.max(pad, Math.min(height - pad, n.y));
    }
  }

  const out = new Map<string, LayoutNode>();
  for (const n of nodes) out.set(n.id, { id: n.id, x: n.x, y: n.y });
  return out;
}
