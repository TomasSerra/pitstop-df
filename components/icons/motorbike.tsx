import { forwardRef } from "react";
import type { LucideProps } from "lucide-react";

/** Lucide-style motorcycle (lucide-react has none). */
export const Motorbike = forwardRef<SVGSVGElement, LucideProps>(function Motorbike(
  { size = 24, strokeWidth = 2, color = "currentColor", className, ...props },
  ref
) {
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <circle cx="5" cy="16" r="3" />
      <circle cx="19" cy="16" r="3" />
      <path d="M5 16h5l3-5h4l2 5" />
      <path d="M8 11h5" />
      <path d="M15 6h2l1.5 5" />
    </svg>
  );
});
