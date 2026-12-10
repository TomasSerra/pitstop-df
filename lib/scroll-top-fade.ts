import type { UIEvent } from "react";

export function setScrollTopFade(element: HTMLElement, distance: number, start = 0) {
  element.toggleAttribute("data-scroll-top-faded", distance > 0);
  if (distance <= 0) {
    element.style.removeProperty("--scroll-top-fade-end");
    element.style.removeProperty("--scroll-top-fade-start");
    return;
  }

  element.style.setProperty("--scroll-top-fade-start", `${start}px`);
  element.style.setProperty(
    "--scroll-top-fade-end",
    `calc(${start}px + min(${distance}px, var(--scroll-top-fade-size, 1.25rem)))`,
  );
}

export function updateScrollTopFade(event: UIEvent<HTMLDivElement>) {
  const scroller = event.currentTarget;
  setScrollTopFade(scroller, scroller.scrollTop);
}
