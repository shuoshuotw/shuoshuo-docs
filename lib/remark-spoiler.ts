/**
 * Discord's spoiler, `||hidden||`, which Markdown has no syntax of its own for: what stands between two `||` of one
 * paragraph (or heading, cell, link…) becomes <Spoiler> (components/spoiler.tsx). Code is left as it is, and a `||`
 * with no partner after it stays in the text.
 */
type Node = { type: string; value?: string; children?: Node[] };

// Where a `||` stood, while a paragraph's pieces are laid out; never left in the tree
const MARK: Node = { type: "spoiler-mark" };

export function remarkSpoiler() {
  return (tree: Node) => walk(tree);
}

function walk(node: Node) {
  if (!node.children) return;
  node.children.forEach(walk);
  if (!node.children.some((child) => child.type === "text" && child.value?.includes("||"))) return;

  const pieces = node.children.flatMap((child): Node[] =>
    child.type === "text" && child.value
      ? child.value.split("||").flatMap((value, index) => [...(index > 0 ? [MARK] : []), ...(value ? [{ type: "text", value }] : [])])
      : [child],
  );
  const out: Node[] = [];
  let open: Node[] | null = null;
  for (const piece of pieces) {
    if (piece !== MARK) (open ?? out).push(piece);
    else if (!open) open = [];
    else {
      // hName: plain Markdown (the API pages' descriptions) has no MDX, and renders it as <spoiler> instead
      out.push({ type: "mdxJsxTextElement", name: "Spoiler", attributes: [], children: open, data: { hName: "spoiler" } } as Node);
      open = null;
    }
  }
  if (open) out.push({ type: "text", value: "||" }, ...open);
  node.children = out;
}
