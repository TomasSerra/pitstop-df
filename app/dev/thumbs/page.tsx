import { notFound } from "next/navigation";
import { ThumbStudio } from "./thumb-studio";

/**
 * Dev-only: renders every 3D model in every chassis color at thumbnail size
 * (480×270) or hero size (960×540) so they can be captured. See CLAUDE.md.
 */
export default function ThumbsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <ThumbStudio />;
}
