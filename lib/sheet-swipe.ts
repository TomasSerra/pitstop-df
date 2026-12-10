type Swipe = {
  origin: Touch;
  scroller: HTMLElement | null;
  vertical: boolean;
  manualScroll: boolean;
  distance: number;
  lastY: number;
  lastTime: number;
  velocity: number;
};

/** Route stage swipes to the panel, or let a modal dismiss after scrolling reaches the top. */
export function bindSheetSwipe(
  sheet: HTMLElement,
  scroller: HTMLElement,
  options: { onDismiss: () => void } | { scrollProxy: HTMLElement },
) {
  const onDismiss = "onDismiss" in options ? options.onDismiss : undefined;
  const scrollProxy = "scrollProxy" in options ? options.scrollProxy : undefined;
  let swipe: Swipe | undefined;
  let settling: Animation | undefined;
  let dismissing = false;

  function start(event: TouchEvent) {
    const target = event.target;
    if (
      dismissing || sheet.closest("[inert]") || event.touches.length !== 1 ||
      !(target instanceof Element) ||
      target.closest("[data-vaul-no-drag], textarea:focus, input[type=range], [contenteditable]:not([contenteditable=false])")
    ) {
      reset();
      return;
    }

    const origin = event.touches[0];
    swipe = {
      origin,
      scroller: scroller.contains(target) ? scroller : null,
      vertical: false,
      manualScroll: false,
      distance: 0,
      lastY: origin.clientY,
      lastTime: event.timeStamp,
      velocity: 0,
    };
  }

  function move(event: TouchEvent) {
    const touch = event.touches[0];
    if (!swipe || !touch || touch.identifier !== swipe.origin.identifier) return;

    let dy = touch.clientY - swipe.lastY;
    if (!swipe.vertical) {
      const dx = touch.clientX - swipe.origin.clientX;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      if (Math.abs(dx) >= Math.abs(dy)) {
        swipe = undefined;
        return;
      }
      swipe.vertical = true;
    }

    const elapsed = Math.max(1, event.timeStamp - swipe.lastTime);
    swipe.lastY = touch.clientY;
    swipe.lastTime = event.timeStamp;

    if (scrollProxy) {
      if (event.cancelable) {
        event.preventDefault();
        scroller.scrollTop -= dy;
      }
      return;
    }

    const area = swipe.scroller;

    if (swipe.distance === 0 && area) {
      const top = Math.max(0, area.scrollTop);
      if (dy <= top) {
        if (swipe.manualScroll && event.cancelable) {
          event.preventDefault();
          area.scrollTop = top - dy;
        }
        return;
      }
      if (top > 0) {
        if (!event.cancelable) return; // The browser owns this scroll until it reaches the top.
        area.scrollTop = 0;
        dy -= top;
      }
    }

    if (event.cancelable) {
      event.preventDefault();
      swipe.manualScroll = true;
    }
    const nextDistance = swipe.distance + dy;
    if (nextDistance < 0 && area && swipe.manualScroll && event.cancelable) {
      area.scrollTop -= nextDistance;
    }
    swipe.distance = Math.max(0, nextDistance);
    swipe.velocity = dy / elapsed;
    settling?.cancel();
    sheet.style.translate = `0 ${swipe.distance}px`;
  }

  function end(event: TouchEvent) {
    if (!swipe || swipe.origin.identifier !== event.changedTouches[0]?.identifier) return;
    const { distance, lastTime, velocity, vertical, manualScroll } = swipe;
    if (vertical && (scrollProxy || distance > 0 || manualScroll) && event.cancelable) event.preventDefault();
    if (!onDismiss) {
      swipe = undefined;
      return;
    }
    const closeDistance = Math.max(56, Math.min(120, sheet.offsetHeight * 0.25));
    const flick = distance >= 32 && velocity >= 0.5 && event.timeStamp - lastTime < 100;
    if (distance >= closeDistance || flick) {
      swipe = undefined;
      dismissing = true;
      onDismiss();
    } else {
      reset();
    }
  }

  function reset() {
    const distance = swipe?.distance ?? 0;
    swipe = undefined;
    if (dismissing) return;
    sheet.style.removeProperty("translate");
    if (distance > 0 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      settling = sheet.animate(
        [{ translate: `0 ${distance}px` }, { translate: "0 0" }],
        { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    }
  }

  const target = scrollProxy ?? sheet;
  target.addEventListener("touchstart", start, { passive: true });
  target.addEventListener("touchmove", move, { passive: false });
  target.addEventListener("touchend", end, { capture: true, passive: false });
  target.addEventListener("touchcancel", reset);
  return () => {
    target.removeEventListener("touchstart", start);
    target.removeEventListener("touchmove", move);
    target.removeEventListener("touchend", end, true);
    target.removeEventListener("touchcancel", reset);
    settling?.cancel();
    sheet.style.removeProperty("translate");
  };
}
