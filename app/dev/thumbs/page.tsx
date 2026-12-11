import { notFound } from "next/navigation";
import { ThumbStudio } from "./thumb-studio";

/**
 * Dev-only: renders every 3D model in every chassis color at thumbnail size
 * (480×270) so the stepper/edit-form thumbnails can be captured. See CLAUDE.md.
 */
export default function ThumbsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <ThumbStudio />;
}
