import { describe, expect, test } from "bun:test";
import { buildClusterView, clusterCanvas, layoutClusters } from "../src/lib/cluster-graph";
import type { ArrivalCompany, CompanyMember } from "../src/lib/types";

function member(id: string, reach: number, companies = 1): CompanyMember {
  return {
    id,
    refCode: id,
    name: id,
    photoUrl: null,
    visitCount: reach >= 4 ? 4 : 2,
    reach,
    companies,
  };
}

function company(
  id: string,
  members: CompanyMember[],
  influencerId: string | null,
  date = "2026-12-08",
): ArrivalCompany {
  return { id, dates: [date], spanSeconds: 20, influencerId, members };
}

function degree(view: ReturnType<typeof buildClusterView>, id: string): number {
  return view.links.filter((link) => link.a === id || link.b === id).length;
}

describe("cluster graph", () => {
  test("a connector links to several people, not a single pair", () => {
    const view = buildClusterView([
      company("c1", [member("hub", 8, 2), member("a", 2), member("b", 2), member("c", 2)], "hub"),
    ]);
    expect(view.clusters).toHaveLength(1);
    expect(degree(view, "hub")).toBeGreaterThanOrEqual(3);
    for (const id of ["a", "b", "c"]) {
      expect(degree(view, id)).toBeGreaterThanOrEqual(2);
    }
  });

  test("two companies stay in separate regions", () => {
    const view = buildClusterView([
      company("c1", [member("h", 6, 2), member("a", 2), member("b", 2)], "h", "2026-12-08"),
      company("c2", [member("p", 5, 2), member("c", 2), member("d", 2)], "p", "2026-12-07"),
    ]);
    expect(view.clusters).toHaveLength(2);
    const canvas = clusterCanvas(view.clusters.length);
    const pos = layoutClusters(
      view.nodes.map((node) => ({ id: node.id, clusterId: node.clusterId, r: 22, hub: node.hub })),
      view.links,
      view.clusters.map((cluster) => cluster.id),
      canvas.width,
      canvas.height,
    );
    const box = (ids: string[]) => {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const id of ids) {
        const point = pos.get(id)!;
        minX = Math.min(minX, point.x - 22);
        maxX = Math.max(maxX, point.x + 22);
        minY = Math.min(minY, point.y - 22);
        maxY = Math.max(maxY, point.y + 22);
      }
      return { minX, maxX, minY, maxY };
    };
    const first = box(view.clusters[0].memberIds);
    const second = box(view.clusters[1].memberIds);
    const separated =
      first.maxX < second.minX - 8 ||
      second.maxX < first.minX - 8 ||
      first.maxY < second.minY - 8 ||
      second.maxY < first.minY - 8;
    expect(separated).toBe(true);
  });

  test("a guest who is in two companies is drawn once", () => {
    const view = buildClusterView([
      company("c1", [member("hub", 8, 2), member("a", 2), member("b", 2)], "hub"),
      company("c2", [member("hub", 8, 2), member("c", 2), member("d", 2)], "hub", "2026-12-07"),
    ]);
    expect(view.nodes.filter((node) => node.id === "hub")).toHaveLength(1);
  });
});
