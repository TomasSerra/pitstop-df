"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { XIcon } from "lucide-react";
import { Drawer as DrawerPrimitive } from "vaul";

import { bindSheetSwipe } from "@/lib/sheet-swipe";
import { updateScrollTopFade } from "@/lib/scroll-top-fade";
import { cn } from "@/lib/utils";

/**
 * Responsive sheet: a vaul bottom drawer on mobile, a centered modal on
 * desktop (≥ 1024px, Tailwind `lg`, same breakpoint as the home layout).
 * Consumers keep using the Drawer* API; every part switches with the root.
 */
const DESKTOP_QUERY = "(min-width: 1024px)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function useIsDesktop() {
  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false
  );
}

const DrawerModeContext = React.createContext(false);
const DrawerSwipeContext = React.createContext(true);
const useModal = () => React.useContext(DrawerModeContext);

function Drawer({
  open,
  defaultOpen,
  onOpenChange,
  modal,
  children,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Root>) {
  const isDesktop = useIsDesktop();
  return (
    <DrawerModeContext.Provider value={isDesktop}>
      {isDesktop ? (
        <DialogPrimitive.Root
          data-slot="drawer"
          open={open}
          defaultOpen={defaultOpen}
          onOpenChange={onOpenChange}
          modal={modal}
        >
          {children}
        </DialogPrimitive.Root>
      ) : (
        <DrawerPrimitive.Root
          data-slot="drawer"
          open={open}
          defaultOpen={defaultOpen}
          onOpenChange={onOpenChange}
          modal={modal}
          {...props}
          handleOnly
          noBodyStyles
          repositionInputs={false}
        >
          <DrawerSwipeContext.Provider
            value={props.dismissible !== false && !props.snapPoints?.length && (props.direction ?? "bottom") === "bottom"}
          >
            {children}
          </DrawerSwipeContext.Provider>
        </DrawerPrimitive.Root>
      )}
    </DrawerModeContext.Provider>
  );
}

function DrawerTrigger(props: React.ComponentProps<typeof DrawerPrimitive.Trigger>) {
  const Comp = useModal() ? DialogPrimitive.Trigger : DrawerPrimitive.Trigger;
  return <Comp data-slot="drawer-trigger" {...props} />;
}

function DrawerPortal(props: React.ComponentProps<typeof DrawerPrimitive.Portal>) {
  const Comp = useModal() ? DialogPrimitive.Portal : DrawerPrimitive.Portal;
  return <Comp data-slot="drawer-portal" {...props} />;
}

function DrawerClose(props: React.ComponentProps<typeof DrawerPrimitive.Close>) {
  const Comp = useModal() ? DialogPrimitive.Close : DrawerPrimitive.Close;
  return <Comp data-slot="drawer-close" {...props} />;
}

const overlayClass =
  "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-[rgba(60,10,20,0.32)] backdrop-blur-[6px]";

function DrawerOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Overlay>) {
  const Comp = useModal() ? DialogPrimitive.Overlay : DrawerPrimitive.Overlay;
  return <Comp data-slot="drawer-overlay" className={cn(overlayClass, className)} {...props} />;
}

type DrawerContentProps = React.ComponentProps<typeof DrawerPrimitive.Content> & {
  /** Mobile only: cover the whole screen (no handle, no rounded top). Desktop stays a modal. */
  fullScreen?: boolean;
};

function DrawerContent({ fullScreen, ...props }: DrawerContentProps) {
  return useModal() ? <ModalContent {...props} /> : <SheetContent fullScreen={fullScreen} {...props} />;
}

function splitDrawerChildren(children: React.ReactNode) {
  const items = React.Children.toArray(children);
  const isA = (child: React.ReactNode, type: unknown) => React.isValidElement(child) && child.type === type;
  return {
    bars: items.filter((child) => isA(child, DrawerBar)),
    footers: items.filter((child) => isA(child, DrawerFooter)),
    body: items.filter((child) => !isA(child, DrawerBar) && !isA(child, DrawerFooter)),
  };
}

function SheetContent({
  className,
  children,
  fullScreen,
  ...props
}: DrawerContentProps) {
  const { bars, footers, body } = splitDrawerChildren(children);
  const canSwipe = React.useContext(DrawerSwipeContext);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const dismiss = React.useCallback(() => closeRef.current?.click(), []);

  return (
    <DrawerPortal data-slot="drawer-portal">
      <DrawerOverlay />
      <DrawerPrimitive.Content
        data-slot="drawer-content"
        onOpenAutoFocus={(e) => e.preventDefault()}
        className={cn(
          "mobile-sheet glass-strong glass-modal group/drawer-content fixed z-50 flex h-auto flex-col overflow-hidden",
          "data-[vaul-drawer-direction=bottom]:inset-x-0 data-[vaul-drawer-direction=bottom]:bottom-[var(--sheet-bottom-inset,0px)] data-[vaul-drawer-direction=bottom]:max-h-[var(--sheet-max-height)] data-[vaul-drawer-direction=bottom]:rounded-t-[32px] md:mx-auto md:max-w-lg",
          // Vaul's ::after (a filler below the sheet) has nothing to fill here, and lets the sheet scroll past its end.
          fullScreen &&
            "mobile-sheet-full after:hidden h-[var(--sheet-max-height)] data-[vaul-drawer-direction=bottom]:rounded-none md:max-w-none",
          className
        )}
        {...props}
      >
        {fullScreen ? (
          <div className="shrink-0 pt-[env(safe-area-inset-top)]" />
        ) : (
          <div
            className="shrink-0 pt-4"
            onPointerDownCapture={(event) => {
              // The touch gesture owns the handle. Vaul still handles mouse drags.
              if (canSwipe && event.pointerType === "touch") event.stopPropagation();
            }}
          >
            <DrawerPrimitive.Handle preventCycle className="h-1.5! w-12! touch-none! bg-muted-foreground/30!" />
          </div>
        )}
        {bars}
        <SheetScrollArea onSwipeDismiss={canSwipe ? dismiss : undefined}>{body}</SheetScrollArea>
        {footers}
        {canSwipe && <DrawerPrimitive.Close ref={closeRef} hidden />}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  );
}

function SheetScrollArea({
  children,
  onSwipeDismiss,
}: {
  children: React.ReactNode;
  onSwipeDismiss?: () => void;
}) {
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useLayoutEffect(() => {
    const scroller = scrollRef.current;
    const sheet = scroller?.parentElement;
    if (scroller && sheet && onSwipeDismiss) {
      return bindSheetSwipe(sheet, scroller, { onDismiss: onSwipeDismiss });
    }
  }, [onSwipeDismiss]);

  React.useLayoutEffect(() => {
    const scroller = scrollRef.current;
    const sheet = scroller?.parentElement;
    const viewport = window.visualViewport;
    if (!scroller || !sheet || !viewport) return;

    let frame = 0;
    function updateViewport() {
      frame = 0;
      if (!scroller || !sheet || !viewport) return;
      const viewportOverlap = window.innerHeight - viewport.height;
      const bottom = Math.max(0, viewportOverlap - viewport.offsetTop);
      sheet.style.setProperty("--sheet-visible-height", `${viewport.height}px`);
      sheet.style.setProperty("--sheet-bottom-inset", `${bottom}px`);
      sheet.toggleAttribute("data-keyboard-open", viewportOverlap >= 80);

      const field = document.activeElement;
      if (
        restoreField || !(field instanceof HTMLElement) || !scroller.contains(field) ||
        !field.matches("input, textarea, [contenteditable]:not([contenteditable=false])")
      ) return;
      const bounds = scroller.getBoundingClientRect();
      const area = field.getBoundingClientRect();
      if (area.top < bounds.top + 8) {
        scroller.scrollTop += area.top - bounds.top - 8;
      } else if (area.bottom > bounds.bottom - 8) {
        scroller.scrollTop += Math.min(area.bottom - bounds.bottom + 8, area.top - bounds.top - 8);
      }
    }

    function scheduleUpdate() {
      if (!frame) frame = window.requestAnimationFrame(updateViewport);
    }

    // WebKit may pan the entire viewport when a tap focuses a field near the keyboard.
    // Handle that first focus synchronously, then reveal the field in the sheet's scroller.
    const isTouchWebKit = CSS.supports("-webkit-touch-callout", "none");
    let start: Touch | undefined;
    let restoreField: (() => void) | undefined;
    function onTouchStart(event: TouchEvent) {
      start = event.touches.length === 1 ? event.touches[0] : undefined;
    }

    function onTouchEnd(event: TouchEvent) {
      const origin = start;
      const touch = event.changedTouches[0];
      const field = event.target;
      start = undefined;
      if (!origin || !touch || touch.identifier !== origin.identifier || event.defaultPrevented || !event.cancelable) return;
      if (Math.hypot(touch.clientX - origin.clientX, touch.clientY - origin.clientY) > 8) return;
      const isKeyboardField = field instanceof HTMLTextAreaElement || (
        field instanceof HTMLInputElement &&
        ["text", "number", "search", "url", "email", "tel", "password"].includes(field.type)
      );
      if (!isKeyboardField || field.disabled || field.readOnly || field === document.activeElement) return;

      event.preventDefault();
      restoreField?.();
      const previousTranslate = field.style.translate;
      const previousTransition = field.style.transition;
      field.style.transition = "none";
      field.style.translate = "0 -2000px";
      const resetFrame = window.requestAnimationFrame(() => {
        restoreField?.();
        scheduleUpdate();
      });
      restoreField = () => {
        window.cancelAnimationFrame(resetFrame);
        field.style.translate = previousTranslate;
        // Commit the return to its original position with transitions still disabled.
        field.getBoundingClientRect();
        field.style.transition = previousTransition;
        restoreField = undefined;
      };
      field.focus({ preventScroll: true });
    }

    viewport.addEventListener("resize", scheduleUpdate);
    viewport.addEventListener("scroll", scheduleUpdate);
    window.addEventListener("resize", scheduleUpdate);
    scroller.addEventListener("focusin", scheduleUpdate);
    if (isTouchWebKit) {
      scroller.addEventListener("touchstart", onTouchStart, { passive: true });
      scroller.addEventListener("touchend", onTouchEnd, { passive: false });
    }
    updateViewport();
    return () => {
      viewport.removeEventListener("resize", scheduleUpdate);
      viewport.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      scroller.removeEventListener("focusin", scheduleUpdate);
      scroller.removeEventListener("touchstart", onTouchStart);
      scroller.removeEventListener("touchend", onTouchEnd);
      window.cancelAnimationFrame(frame);
      restoreField?.();
    };
  }, []);

  return (
    <div ref={scrollRef} onScroll={updateScrollTopFade} data-slot="drawer-scroll" className="scroll-top-fade min-h-0 flex-1 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-none">
      {children}
    </div>
  );
}

/** Desktop: centered modal with a pinned footer and a close button. */
function ModalContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Content>) {
  const { bars, footers, body } = splitDrawerChildren(children);

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay data-slot="drawer-overlay" className={overlayClass} />
      <DialogPrimitive.Content
        data-slot="drawer-content"
        onOpenAutoFocus={(e) => e.preventDefault()}
        className={cn(
          "glass-strong glass-modal fixed top-1/2 left-1/2 z-50 flex max-h-[min(85dvh,780px)] w-[calc(100%-48px)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[28px] duration-200",
          "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
          className
        )}
        {...(props as React.ComponentProps<typeof DialogPrimitive.Content>)}
      >
        {bars}
        <div onScroll={updateScrollTopFade} className="scroll-top-fade flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-contain pt-2">
          {body}
        </div>
        {footers}
        <DialogPrimitive.Close
          aria-label="Cerrar"
          className="absolute top-5 right-5 flex size-9 items-center justify-center rounded-full bg-muted/70 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <XIcon className="size-4" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/**
 * Actions pinned above the scrolling content (direct child of DrawerContent).
 * The desktop modal adds its own close button at the right end.
 */
function DrawerBar({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-bar"
      className={cn("flex shrink-0 items-center gap-2 px-4 pt-3 pb-1 lg:justify-end lg:pt-5 lg:pr-16 lg:pl-6", className)}
      {...props}
    />
  );
}

function DrawerHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-header"
      className={cn(
        "flex flex-col gap-2 px-6 pt-4 pb-2 text-center",
        "lg:pr-16 lg:text-left",
        className
      )}
      {...props}
    />
  );
}

function DrawerFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-footer"
      className={cn(
        "flex shrink-0 flex-col gap-2 px-6 pb-[var(--sheet-footer-bottom,max(1.5rem,env(safe-area-inset-bottom)))] pt-2",
        "lg:flex-row lg:items-stretch lg:justify-end lg:gap-3 lg:border-t lg:border-border/60 lg:py-4",
        className
      )}
      {...props}
    />
  );
}

/** "Cancelar" shown only in the desktop modal footer (mobile closes by swipe). */
function DrawerCancel({ className, children = "Cancelar", ...props }: React.ComponentProps<"button">) {
  const isModal = useModal();
  if (!isModal) return null;
  return (
    <DialogPrimitive.Close asChild>
      <button
        type="button"
        className={cn(
          "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          className
        )}
        {...props}
      >
        {children}
      </button>
    </DialogPrimitive.Close>
  );
}

function DrawerTitle({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Title>) {
  const Comp = useModal() ? DialogPrimitive.Title : DrawerPrimitive.Title;
  return (
    <Comp
      data-slot="drawer-title"
      className={cn("text-lg font-semibold leading-none", className)}
      {...props}
    />
  );
}

function DrawerDescription({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Description>) {
  const Comp = useModal() ? DialogPrimitive.Description : DrawerPrimitive.Description;
  return (
    <Comp
      data-slot="drawer-description"
      className={cn("text-muted-foreground text-sm", className)}
      {...props}
    />
  );
}

function DrawerBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-body"
      className={cn("px-6 py-4", className)}
      {...props}
    />
  );
}

export {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerBar,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
  DrawerCancel,
  DrawerTitle,
  DrawerDescription,
};
