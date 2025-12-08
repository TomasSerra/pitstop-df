"use client";

import { Button } from "@/components/ui/button";

interface EmptyStateCardProps {
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  /** If true, uses min-h-[50vh] for centering. If false, uses p-8 padding */
  fullHeight?: boolean;
}

export function EmptyStateCard({
  title,
  description,
  action,
  fullHeight = true,
}: EmptyStateCardProps) {
  if (fullHeight) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center p-4">
        <div className="text-center">
          <p className="text-muted-foreground">{title}</p>
          {description && (
            <p className="mt-2 text-sm text-muted-foreground">{description}</p>
          )}
          {action && (
            <Button className="mt-4" onClick={action.onClick}>
              {action.label}
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 text-center">
      <p className="text-muted-foreground">{title}</p>
      {description && (
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      )}
      {action && (
        <Button className="mt-4" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}
