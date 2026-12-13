import type { EditorState } from "@tiptap/pm/state";
import type { Node as PMNode } from "@tiptap/pm/model";
import { describeSheets, sheetsFromPM, type SheetInfo } from "./pageGroups";

// Position immediately before the nearest ancestor of `typeName` containing `pos`, or null.
export function findAncestorPos(state: EditorState, pos: number, typeName: string): number | null {
  const $pos = state.doc.resolve(pos);
  for (let depth = $pos.depth; depth >= 1; depth--) {
    if ($pos.node(depth).type.name === typeName) {
      return $pos.before(depth);
    }
  }
  return null;
}

export function findAncestorNode(state: EditorState, pos: number, typeName: string): PMNode | null {
  const $pos = state.doc.resolve(pos);
  for (let depth = $pos.depth; depth >= 1; depth--) {
    if ($pos.node(depth).type.name === typeName) {
      return $pos.node(depth);
    }
  }
  return null;
}

// 1-based panel number: how many `panel`-type siblings precede (and include)
// the panel starting at `panelPos` within its sheet, plus the panels on earlier
// sheets of the same comic page — so numbering runs on across continuations.
export function panelNumberAt(state: EditorState, panelPos: number): number {
  const $pos = state.doc.resolve(panelPos);
  const parent = $pos.parent;
  const index = $pos.index();
  let count = 0;
  for (let i = 0; i <= index && i < parent.childCount; i++) {
    if (parent.child(i).type.name === "panel") count++;
  }
  const info = describeSheets(sheetsFromPM(state.doc))[$pos.index(0)];
  return count + (info?.panelOffset ?? 0);
}

// Numbering facts for the top-level sheet starting at `pagePos`: its comic page
// number, whether it's a continuation, and its page's panel total. Blank pages
// and continuations don't advance the page count (see pageGroups.ts).
export function sheetInfoAt(state: EditorState, pagePos: number): SheetInfo | null {
  const childIndex = state.doc.resolve(pagePos).index();
  return describeSheets(sheetsFromPM(state.doc))[childIndex] ?? null;
}

export function panelCountInPage(pageNode: PMNode): number {
  let count = 0;
  pageNode.forEach((child) => {
    if (child.type.name === "panel") count++;
  });
  return count;
}

// Given the position right before a node (as returned by findAncestorPos or
// getPos()), the position right after that whole node.
export function afterNodeAt(state: EditorState, beforePos: number): number {
  const node = state.doc.resolve(beforePos).nodeAfter;
  return node ? beforePos + node.nodeSize : beforePos;
}

// Given the position right before a node, the position right before its own
// closing token — i.e. the end of its content, for appending a last child.
export function contentEndOfNodeAt(state: EditorState, beforePos: number): number {
  const node = state.doc.resolve(beforePos).nodeAfter;
  return node ? beforePos + node.nodeSize - 1 : beforePos;
}
