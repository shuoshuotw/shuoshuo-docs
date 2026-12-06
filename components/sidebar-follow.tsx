"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// How long the sidebar takes to glide to the page's row, slow to leave and slow to arrive
const GLIDE = 700;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * The sidebar follows the page shown. Fumadocs brings the page's row into view itself, through the sidebar's own
 * scroll(), at once; from the second page on that call glides there instead (the first page's row is simply there
 * on arrival). The browser's own smooth scrolling is quicker than the glide, and cannot be slowed.
 *
 * And the API's tag folders start open (app/(docs)/layout.tsx: foldTags), while Fumadocs opens a folder for the page
 * shown only when the folder starts shut: one the reader shut stayed shut when a link led into it, the page's row
 * hidden and nothing for the sidebar to scroll to. This opens it, at once rather than unfolding (styles:
 * data-opening): Fumadocs scrolls as the row mounts, and while a folder unfolds the sidebar is too short yet to bring
 * a row near its end into view.
 */
export function SidebarFollow({ tags }: { tags: Record<string, string> }) {
  const pathname = usePathname();

  useEffect(() => {
    const viewport = document.querySelector<HTMLElement>("#nd-sidebar [data-radix-scroll-area-viewport]");
    if (!viewport) return;
    let frame = 0;
    const stop = () => cancelAnimationFrame(frame);
    const glide = (options: ScrollToOptions | number, y = 0) => {
      if (typeof options === "number") return Element.prototype.scroll.call(viewport, options, y);
      stop();
      const from = viewport.scrollTop;
      const to = Math.max(0, Math.min(options.top ?? from, viewport.scrollHeight - viewport.clientHeight));
      if (to === from || matchMedia("(prefers-reduced-motion: reduce)").matches) return void (viewport.scrollTop = to);
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min((now - start) / GLIDE, 1);
        viewport.scrollTop = from + (to - from) * easeInOut(t);
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };
    // After the first page's own scroll, which runs with this effect
    const ready = requestAnimationFrame(() => Object.defineProperty(viewport, "scroll", { value: glide, configurable: true }));
    // The reader's own scrolling takes over
    viewport.addEventListener("wheel", stop, { passive: true });
    viewport.addEventListener("pointerdown", stop);
    return () => {
      cancelAnimationFrame(ready);
      stop();
      Reflect.deleteProperty(viewport, "scroll");
      viewport.removeEventListener("wheel", stop);
      viewport.removeEventListener("pointerdown", stop);
    };
  }, []);

  useEffect(() => {
    const tag = tags[pathname.replace(/\/$/, "")];
    const sidebar = document.getElementById("nd-sidebar");
    const shut = [...(sidebar?.querySelectorAll<HTMLButtonElement>("button[data-state=closed]") ?? [])].find((button) => button.textContent === tag);
    if (!sidebar || !shut) return;
    sidebar.dataset.opening = "";
    shut.click();
    // Fumadocs has scrolled to the row by the next frame. The mark stays past the unfolding's own length (150ms):
    // taken off sooner, the unfolding would go on from as far as its time had got
    setTimeout(() => delete sidebar.dataset.opening, 300);
  }, [pathname, tags]);

  return null;
}
