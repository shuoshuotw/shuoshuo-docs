"use client";

import { useEffect, useState } from "react";

// The main site's lines (shuoshuo-client components/missing-poem.tsx): what is gone while something stays
const LINES = ["於今腐草無螢火，終古垂楊有暮鴉。", "人間四月芳菲盡，山寺桃花始盛開。", "無情最是台城柳，依舊煙籠十里堤。", "只今惟有西江月，曾照吳王宮裡人。"];

/**
 * One of four lines, picked once the page is in the browser, as the exported page is one for everyone. Until then the
 * first line holds its place unseen (they are all one length), so nothing moves.
 */
export function MissingPoem() {
  const [line, setLine] = useState<string | null>(null);
  useEffect(() => setLine(LINES[Math.floor(Math.random() * LINES.length)]!), []);
  return (
    <span className="missing-poem" data-shown={line !== null}>
      {line ?? LINES[0]}
    </span>
  );
}
