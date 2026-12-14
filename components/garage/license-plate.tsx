import { formatPlate, plateStyle } from "@/lib/vehicle-details";
import { cn } from "@/lib/utils";

/**
 * License plate drawn like the real one: Mercosur (white, blue band) or the
 * previous black one, depending on its format. `size="sm"` is the home banner's chip.
 */
export function LicensePlate({
  plate,
  size = "lg",
  className,
}: {
  plate: string;
  size?: "sm" | "lg";
  className?: string;
}) {
  const text = formatPlate(plate);
  const classic = plateStyle(plate) === "classic";

  if (size === "sm") {
    return (
      <span
        className={cn(
          "inline-flex h-5 shrink-0 items-center rounded-[5px] border px-1.5 text-[11px] font-bold leading-none tracking-wide whitespace-nowrap",
          classic
            ? "border-[#16171b] bg-[#16171b] text-white"
            : "border-[#1b1d24]/35 border-t-[3px] border-t-[#1d3fa3] bg-white text-[#16171b]",
          className
        )}
      >
        {text}
      </span>
    );
  }

  return (
    <div
      className={cn(
        "inline-flex w-60 max-w-full flex-col overflow-hidden rounded-[14px] border-2 text-center",
        "shadow-[0_14px_24px_-14px_rgba(20,10,15,0.55),0_2px_4px_-1px_rgba(20,10,15,0.18)]",
        classic ? "border-[#16171b] bg-[#16171b] text-white" : "border-[#16171b] bg-white text-[#16171b]",
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "py-1 text-[10px] font-semibold leading-none tracking-[0.14em]",
          classic ? "pt-1.5 pb-0 text-white/80" : "bg-[#1d3fa3] text-white"
        )}
      >
        {classic ? "ARGENTINA" : "REPÚBLICA ARGENTINA"}
      </span>
      <span
        className={cn(
          "truncate px-3 pt-1.5 pb-2 font-bold leading-none tracking-[0.04em]",
          // Formats outside the known ones can be longer.
          text.length > 10 ? "text-2xl" : "text-[2.125rem]"
        )}
      >
        {text}
      </span>
    </div>
  );
}
