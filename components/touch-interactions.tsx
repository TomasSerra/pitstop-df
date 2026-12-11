"use client";

import { useEffect } from "react";

const editable = 'input, textarea, [contenteditable]:not([contenteditable="false"])';
const pressable = 'button, a[href], summary, [role="button"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="switch"], [role="option"]';

export function TouchInteractions() {
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)");
    const standaloneNavigator = navigator as Navigator & { standalone?: boolean };
    const coarsePointer = window.matchMedia("(pointer: coarse)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const animations = new WeakMap<HTMLElement, Animation>();
    let press: { id: number; x: number; y: number; animation: Animation } | undefined;

    function onTouchStart(event: TouchEvent) {
      // WebKit starts history navigation on the initial touch at the edge.
      if (event.cancelable && event.touches.length === 1 && event.touches[0].clientX < 16) {
        event.preventDefault();
      }
    }

    function syncEdgeGesture() {
      if (standalone.matches || standaloneNavigator.standalone) {
        document.addEventListener("touchstart", onTouchStart, { capture: true, passive: false });
      } else {
        document.removeEventListener("touchstart", onTouchStart, true);
      }
    }

    function onContextMenu(event: MouseEvent) {
      const pointerType = "pointerType" in event ? event.pointerType : undefined;
      if (
        (pointerType === "touch" || (!pointerType && coarsePointer.matches)) &&
        event.target instanceof Element &&
        !event.target.closest(editable)
      ) {
        event.preventDefault();
      }
    }

    function onPointerDown(event: PointerEvent) {
      if (event.pointerType !== "touch" || !event.isPrimary || !(event.target instanceof Element)) return;
      const target = event.target.closest<HTMLElement>(pressable);
      if (!target || target.matches(':disabled, [aria-disabled="true"], [data-disabled]')) return;

      animations.get(target)?.cancel();
      const effect = reducedMotion.matches ? { opacity: 0.8 } : { scale: 0.96 };
      const animation = target.animate(
        [{ ...effect, offset: 0 }, { ...effect, offset: 0.4, easing: "ease-out" }, {}],
        { duration: 170 },
      );
      animations.set(target, animation);
      press = { id: event.pointerId, x: event.clientX, y: event.clientY, animation };
    }

    function onPointerEnd(event: PointerEvent) {
      if (press?.id !== event.pointerId) return;
      if (event.type === "pointercancel") press.animation.cancel();
      press = undefined;
    }

    function onPointerMove(event: PointerEvent) {
      if (press?.id !== event.pointerId) return;
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < 8) return;
      press.animation.cancel();
      press = undefined;
    }

    syncEdgeGesture();
    standalone.addEventListener("change", syncEdgeGesture);
    document.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("pointerdown", onPointerDown, { capture: true, passive: true });
    document.addEventListener("pointermove", onPointerMove, { capture: true, passive: true });
    document.addEventListener("pointerup", onPointerEnd, true);
    document.addEventListener("pointercancel", onPointerEnd, true);
    return () => {
      standalone.removeEventListener("change", syncEdgeGesture);
      document.removeEventListener("touchstart", onTouchStart, true);
      document.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointermove", onPointerMove, true);
      document.removeEventListener("pointerup", onPointerEnd, true);
      document.removeEventListener("pointercancel", onPointerEnd, true);
      press?.animation.cancel();
    };
  }, []);

  return null;
}
