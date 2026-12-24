/** Viewport box of the control a hint is pointing at. */
export type TourAnchor = { top: number; left: number; width: number; height: number };

export type TourTip = { top: number; left: number; width: number };

const TIP_H = 188;
const GAP = 12;
const MARGIN = 12;

/**
 * Keep the hint card off the top of the page.
 * A card placed just under the menu or the mobile tabs was covering the KPI row.
 */
export function placeTourCard(anchor: TourAnchor, vw: number, vh: number): TourTip {
  const inSidebar = vw >= 768 && anchor.left < 48 && anchor.width > 0 && anchor.width <= 280;
  if (inSidebar && anchor.width >= 120) {
    const width = Math.min(240, Math.max(160, anchor.width - 16));
    const left = Math.max(MARGIN, anchor.left + 4);
    let top = anchor.top + anchor.height + GAP;
    if (top + TIP_H > vh - MARGIN) top = Math.max(MARGIN, anchor.top - GAP - TIP_H);
    return { top, left, width };
  }

  const width = Math.min(300, Math.max(160, vw - MARGIN * 2));
  const left = Math.min(Math.max(MARGIN, anchor.left), Math.max(MARGIN, vw - width - MARGIN));
  let top = anchor.top + anchor.height + GAP;
  // Anything that would land in the top band covers the title and the first numbers.
  if (top < 260 || top + TIP_H > vh - MARGIN) {
    top = Math.max(MARGIN, vh - TIP_H - MARGIN);
  }
  return { top, left, width };
}
