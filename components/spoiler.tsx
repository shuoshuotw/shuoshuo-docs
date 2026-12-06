"use client";

import { type KeyboardEvent, type ReactNode, useState } from "react";

/** `||hidden||` in the content (lib/remark-spoiler.ts): blurred until it is clicked, then plain text for good. */
export function Spoiler({ children }: { children?: ReactNode }) {
  const [shown, setShown] = useState(false);
  const show = () => setShown(true);
  const control = {
    role: "button",
    tabIndex: 0,
    "aria-label": "顯示隱藏的內容",
    onClick: show,
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      show();
    },
  };
  return (
    <span className="spoiler" data-shown={shown || undefined} {...(shown ? {} : control)}>
      <span className="spoiler-text">{children}</span>
    </span>
  );
}
