/** As much of an HTML tree's node as is needed here. */
interface Node {
  type: string;
  value?: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: Node[];
}

function textOf(node: Node): string {
  return node.type === "text" ? (node.value ?? "") : (node.children ?? []).map(textOf).join("");
}

/** Gives a post's headings ids made from their words, so they can be linked to. */
export function rehypeHeadingIds() {
  return (tree: Node) => {
    const taken = new Map<string, number>();
    const visit = (node: Node) => {
      for (const child of node.children ?? []) {
        if (/^h[1-4]$/.test(child.tagName ?? "")) {
          const words = textOf(child).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "part";
          const times = taken.get(words) ?? 0;
          taken.set(words, times + 1);
          // Prefixed, so that a heading called "Main" cannot take the page's own id.
          child.properties = { ...child.properties, id: `h-${words}${times ? `-${times + 1}` : ""}` };
        }
        visit(child);
      }
    };
    visit(tree);
  };
}
