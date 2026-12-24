import type { ArrivalCompany, CompanyMember } from "./types";

/** How many nearest co-arrivals each guest keeps, besides the connector's links. */
export const CLUSTER_K = 2;

const MAX_CLUSTERS = 6;
const MAX_PEOPLE = 24;

export interface ClusterNode {
  id: string;
  refCode: string;
  name: string;
  photoUrl: string | null;
  visitCount: number;
  reach: number;
  clusterId: string;
  hub: boolean;
}

export interface ClusterLink {
  a: string;
  b: string;
  /** Shared nights. Higher means a nearer neighbor. */
  weight: number;
  /** Crosses two companies. Drawn, but it does not pull the clusters together. */
  bridge: boolean;
}

export interface GraphCluster {
  id: string;
  hubId: string | null;
  memberIds: string[];
}

export interface ClusterView {
  nodes: ClusterNode[];
  links: ClusterLink[];
  clusters: GraphCluster[];
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/**
 * Turn arrival companies into separated neighborhoods.
 * Inside a company each guest links to their k nearest co-arrivals, and the
 * connector links to everyone in that company. A guest is drawn once, in the
 * company where they connect the most people.
 */
export function buildClusterView(companies: ArrivalCompany[]): ClusterView {
  const ranked = [...companies].sort((a, b) => {
    const ar = a.influencerId ? (a.members[0]?.reach ?? 0) : 0;
    const br = b.influencerId ? (b.members[0]?.reach ?? 0) : 0;
    return br - ar || b.members.length - a.members.length || (b.dates[0] ?? "").localeCompare(a.dates[0] ?? "");
  });

  const chosen: ArrivalCompany[] = [];
  const seen = new Set<string>();
  for (const company of ranked) {
    if (chosen.length >= MAX_CLUSTERS) break;
    const fresh = company.members.filter((member) => !seen.has(member.id));
    if (fresh.length < 2 && chosen.length > 0) continue;
    if (seen.size + fresh.length > MAX_PEOPLE && chosen.length > 0) continue;
    chosen.push(company);
    for (const member of company.members) seen.add(member.id);
  }

  const home = new Map<string, string>();
  const people = new Map<string, CompanyMember>();
  for (const company of chosen) {
    for (const member of company.members) {
      if (!people.has(member.id)) people.set(member.id, member);
      if (!home.has(member.id)) home.set(member.id, company.id);
    }
  }

  const similarity = new Map<string, number>();
  for (const company of chosen) {
    const ids = company.members.map((member) => member.id);
    const nights = Math.max(1, company.dates.length);
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const key = pairKey(ids[i], ids[j]);
        similarity.set(key, (similarity.get(key) ?? 0) + nights);
      }
    }
  }

  const links: ClusterLink[] = [];
  const linked = new Set<string>();
  const add = (a: string, b: string, weight: number) => {
    if (a === b) return;
    const key = pairKey(a, b);
    if (linked.has(key)) return;
    linked.add(key);
    links.push({
      a,
      b,
      weight,
      bridge: home.get(a) !== home.get(b),
    });
  };

  const ids = [...people.keys()];
  for (const id of ids) {
    const neighbors = ids
      .filter((other) => other !== id && (similarity.get(pairKey(id, other)) ?? 0) > 0)
      .sort(
        (a, b) =>
          (similarity.get(pairKey(id, b)) ?? 0) - (similarity.get(pairKey(id, a)) ?? 0) ||
          a.localeCompare(b),
      );
    for (const other of neighbors.slice(0, CLUSTER_K)) {
      add(id, other, similarity.get(pairKey(id, other)) ?? 1);
    }
  }

  // The connector keeps a link to every person in the company, so the cluster
  // shows several connections rather than a single pair.
  for (const company of chosen) {
    const hub = company.influencerId ?? company.members[0]?.id;
    if (!hub) continue;
    for (const member of company.members) {
      if (member.id === hub) continue;
      add(hub, member.id, (similarity.get(pairKey(hub, member.id)) ?? 1) + 1);
    }
  }

  const clusters: GraphCluster[] = chosen
    .map((company) => ({
      id: company.id,
      hubId: company.influencerId,
      memberIds: company.members.map((member) => member.id).filter((id) => home.get(id) === company.id),
    }))
    .filter((cluster) => cluster.memberIds.length > 0);

  const nodes: ClusterNode[] = [...people.values()].map((member) => ({
    id: member.id,
    refCode: member.refCode,
    name: member.name,
    photoUrl: member.photoUrl,
    visitCount: member.visitCount,
    reach: member.reach,
    clusterId: home.get(member.id) ?? "",
    hub: clusters.some((cluster) => cluster.hubId === member.id && cluster.id === home.get(member.id)),
  }));

  return { nodes, links, clusters };
}

export interface PlacedNode {
  id: string;
  x: number;
  y: number;
}

const FACE_GAP = 14;

export function clusterCanvas(count: number): { width: number; height: number; cols: number; rows: number } {
  const cols = count <= 1 ? 1 : count <= 4 ? 2 : 3;
  const rows = Math.max(1, Math.ceil(count / cols));
  const cell = count <= 1 ? 640 : 360;
  const width = count <= 1 ? 760 : cols * 360;
  return { width, height: rows * cell, cols, rows };
}

/**
 * Place each company in its own cell. Faces inside a cell keep a gap.
 * Links that cross companies are not used as springs, so clusters stay apart.
 */
export function layoutClusters(
  nodes: { id: string; clusterId: string; r: number; hub: boolean }[],
  links: { a: string; b: string; bridge: boolean }[],
  clusterIds: string[],
  width: number,
  height: number,
): Map<string, PlacedNode> {
  const grid = clusterCanvas(clusterIds.length);
  const cellW = width / grid.cols;
  const cellH = height / grid.rows;
  const cellOf = new Map<string, { cx: number; cy: number; left: number; top: number }>();
  clusterIds.forEach((id, index) => {
    const col = index % grid.cols;
    const row = Math.floor(index / grid.cols);
    cellOf.set(id, {
      cx: col * cellW + cellW / 2,
      cy: row * cellH + cellH / 2,
      left: col * cellW,
      top: row * cellH,
    });
  });

  const placed = nodes.map((node) => {
    const cell = cellOf.get(node.clusterId) ?? { cx: width / 2, cy: height / 2, left: 0, top: 0 };
    return { ...node, x: cell.cx, y: cell.cy };
  });
  const byCluster = new Map<string, typeof placed>();
  for (const node of placed) {
    const list = byCluster.get(node.clusterId);
    if (list) list.push(node);
    else byCluster.set(node.clusterId, [node]);
  }
  for (const [clusterId, members] of byCluster) {
    const cell = cellOf.get(clusterId);
    if (!cell) continue;
    const hub = members.find((member) => member.hub) ?? members[0];
    const others = members.filter((member) => member !== hub);
    hub.x = cell.cx;
    hub.y = cell.cy;
    const orbit = Math.min(cellW, cellH) * (members.length <= 4 ? 0.26 : 0.32);
    others.forEach((member, index) => {
      const angle = (index / Math.max(1, others.length)) * Math.PI * 2 - Math.PI / 2;
      member.x = cell.cx + Math.cos(angle) * orbit;
      member.y = cell.cy + Math.sin(angle) * orbit;
    });
  }

  const index = new Map(placed.map((node, i) => [node.id, i]));
  for (let step = 0; step < 48; step++) {
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        if (dist < 0.01) {
          dx = 1;
          dy = 0;
          dist = 1;
        }
        const extra = a.clusterId === b.clusterId ? FACE_GAP : FACE_GAP + 48;
        const min = a.r + b.r + extra;
        if (dist >= min) continue;
        const push = (min - dist) / 2;
        const ux = dx / dist;
        const uy = dy / dist;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
      }
    }
    for (const link of links) {
      if (link.bridge) continue;
      const ia = index.get(link.a);
      const ib = index.get(link.b);
      if (ia === undefined || ib === undefined) continue;
      const a = placed[ia];
      const b = placed[ib];
      if (a.clusterId !== b.clusterId) continue;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.01;
      const rest = a.r + b.r + FACE_GAP + 8;
      const pull = (dist - rest) * 0.12;
      const ux = dx / dist;
      const uy = dy / dist;
      a.x += ux * pull;
      a.y += uy * pull;
      b.x -= ux * pull;
      b.y -= uy * pull;
    }
    for (const node of placed) {
      const cell = cellOf.get(node.clusterId);
      if (!cell) continue;
      const pad = node.r + 18;
      node.x = Math.max(cell.left + pad, Math.min(cell.left + cellW - pad, node.x));
      node.y = Math.max(cell.top + pad, Math.min(cell.top + cellH - pad, node.y));
      if (node.hub) {
        node.x += (cell.cx - node.x) * 0.2;
        node.y += (cell.cy - node.y) * 0.2;
      }
    }
  }

  const out = new Map<string, PlacedNode>();
  for (const node of placed) out.set(node.id, { id: node.id, x: node.x, y: node.y });
  return out;
}
