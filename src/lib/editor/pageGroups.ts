import type { Node as PMNode } from "@tiptap/pm/model";
import { toPageWordNumber } from "./numberToWords";

// Comic pages vs. sheets.
//
// A comic page that runs past one 8.5x11 sheet spills onto *continuation*
// sheets: `page` nodes with `continued: true` (stored as Page.kind CONTINUED).
// A continuation belongs to the comic page before it, so it takes no page
// number of its own, carries a small "PAGE FIVE (cont.)" label instead of the
// full heading, and continues that page's panel numbering. Freeform (blank)
// sheets are skipped by numbering as before.
//
// Every place that numbers pages — editor headings, outline, print view, PDF,
// report — goes through `describeSheets`, so they can never disagree.
//
// A `continued` flag only counts when the sheet right before it is a script
// page (or another continuation). A stray continuation at the very start, or
// right after a blank page, has no page to continue, so it reads as a real page
// rather than silently merging into some unrelated earlier page.

export type SheetInput = { type: string; continued: boolean; panels: number };

export type SheetInfo = {
  kind: "page" | "cont" | "freeform";
  // Comic page number (1-based) for page and cont sheets; null for freeform.
  pageNo: number | null;
  // Panels on earlier sheets of the same comic page — added to this sheet's
  // local panel numbers so numbering runs on across continuations.
  panelOffset: number;
  // Panels across the whole comic page (head sheet + continuations).
  groupPanels: number;
  // Index of the comic page's head sheet (itself for a head; -1 for freeform).
  head: number;
};

export function describeSheets(sheets: SheetInput[]): SheetInfo[] {
  const out: SheetInfo[] = [];
  let pageNo = 0;
  let head = -1;
  let running = 0;
  for (let i = 0; i < sheets.length; i++) {
    const s = sheets[i];
    if (s.type === "freeformPage") {
      out.push({ kind: "freeform", pageNo: null, panelOffset: 0, groupPanels: 0, head: -1 });
      head = -1;
      continue;
    }
    const prev = i > 0 ? sheets[i - 1] : null;
    if (s.continued && prev != null && prev.type === "page" && head >= 0) {
      out.push({ kind: "cont", pageNo, panelOffset: running, groupPanels: 0, head });
      running += s.panels;
    } else {
      pageNo++;
      head = i;
      running = s.panels;
      out.push({ kind: "page", pageNo, panelOffset: 0, groupPanels: 0, head });
    }
  }
  // Second pass: every sheet of a group learns the group's panel total.
  const totals = new Map<number, number>();
  out.forEach((info, i) => {
    if (info.head >= 0) totals.set(info.head, (totals.get(info.head) ?? 0) + sheets[i].panels);
  });
  for (const info of out) if (info.head >= 0) info.groupPanels = totals.get(info.head) ?? 0;
  return out;
}

// A comic page and its continuations (or a lone freeform sheet), as a range of
// top-level indices [start, end). The outline and page commands move and
// delete these whole, so a continuation never gets separated from its page.
export type PageUnit = { start: number; end: number };

export function pageUnits(infos: SheetInfo[]): PageUnit[] {
  const units: PageUnit[] = [];
  infos.forEach((info, i) => {
    if (info.kind === "cont" && units.length > 0) units[units.length - 1].end = i + 1;
    else units.push({ start: i, end: i + 1 });
  });
  return units;
}

export function unitIndexOf(units: PageUnit[], sheetIndex: number): number {
  return units.findIndex((u) => sheetIndex >= u.start && sheetIndex < u.end);
}

// --- adapters ---------------------------------------------------------------

function countPanels(children: { type: string }[]): number {
  return children.filter((c) => c.type === "panel").length;
}

export function sheetsFromPM(doc: PMNode): SheetInput[] {
  const sheets: SheetInput[] = [];
  doc.forEach((node) => {
    let panels = 0;
    node.forEach((child) => {
      if (child.type.name === "panel") panels++;
    });
    sheets.push({ type: node.type.name, continued: node.attrs.continued === true, panels });
  });
  return sheets;
}

type JSONLike = { type?: string; attrs?: Record<string, unknown>; content?: JSONLike[] };

export function sheetsFromJSON(nodes: JSONLike[]): SheetInput[] {
  return nodes.map((node) => ({
    type: String(node.type ?? "page"),
    continued: node.attrs?.continued === true,
    panels: countPanels((node.content ?? []).map((c) => ({ type: String(c.type ?? "") }))),
  }));
}

// --- labels -----------------------------------------------------------------

export function pageHeadingText(pageNo: number, groupPanels: number): string {
  return `${toPageWordNumber(pageNo)} (${groupPanels} Panel${groupPanels === 1 ? "" : "s"})`;
}

export function contLabelText(pageNo: number): string {
  return `PAGE ${toPageWordNumber(pageNo)} (cont.)`;
}
