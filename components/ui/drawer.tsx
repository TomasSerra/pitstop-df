"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { XIcon } from "lucide-react";
import { Drawer as DrawerPrimitive } from "vaul";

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
        >
          {children}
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

function DrawerContent(props: React.ComponentProps<typeof DrawerPrimitive.Content>) {
  return useModal() ? <ModalContent {...props} /> : <SheetContent {...props} />;
}

/** Mobile: vaul bottom sheet (unchanged). */
function SheetContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Content>) {
  // Separate footer from other children so it stays outside the scrollable area
  const childArray = React.Children.toArray(children);
  const footer = childArray.find(
    (child): child is React.ReactElement =>
      React.isValidElement(child) &&
      (child.props as { "data-slot"?: string })["data-slot"] === "drawer-footer"
  );
  const otherChildren = childArray.filter(
    (child) =>
      !(
        React.isValidElement(child) &&
        (child.props as { "data-slot"?: string })["data-slot"] === "drawer-footer"
      )
  );

  return (
    <DrawerPortal data-slot="drawer-portal">
      <DrawerOverlay />
      <DrawerPrimitive.Content
        data-slot="drawer-content"
        onOpenAutoFocus={(e) => e.preventDefault()}
        className={cn(
          "glass-strong glass-modal group/drawer-content fixed z-50 flex h-auto flex-col",
          "data-[vaul-drawer-direction=bottom]:inset-x-0 data-[vaul-drawer-direction=bottom]:bottom-0 data-[vaul-drawer-direction=bottom]:mt-24 data-[vaul-drawer-direction=bottom]:max-h-[85svh] data-[vaul-drawer-direction=bottom]:rounded-t-[32px] md:mx-auto md:max-w-lg",
          className
        )}
        {...props}
      >
        {/* Handle */}
        <div className="mx-auto mt-4 h-1.5 w-12 shrink-0 rounded-full bg-muted-foreground/30" />
        {/* Scrollable content wrapper */}
        <div className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-contain">
          {otherChildren}
        </div>
        {/* Footer outside scroll area, always at bottom */}
        {footer}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  );
}

/** Desktop: centered modal with a pinned footer and a close button. */
function ModalContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Content>) {
  const childArray = React.Children.toArray(children);
  const isFooter = (child: React.ReactNode) =>
    React.isValidElement(child) && child.type === DrawerFooter;
  const footer = childArray.find(isFooter);
  const otherChildren = childArray.filter((child) => !isFooter(child));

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
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-contain pt-2">
          {otherChildren}
        </div>
        {footer}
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
        "flex flex-col gap-2 px-6 pb-6 pt-2",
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
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
  DrawerCancel,
  DrawerTitle,
  DrawerDescription,
};
