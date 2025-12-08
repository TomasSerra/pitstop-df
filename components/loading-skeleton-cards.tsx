"use client";

import { Card, CardContent } from "@/components/ui/card";

interface LoadingSkeletonCardsProps {
  count?: number;
  height?: string;
}

export function LoadingSkeletonCards({
  count = 3,
  height = "h-20",
}: LoadingSkeletonCardsProps) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }, (_, i) => (
        <Card key={i}>
          <CardContent className="p-4">
            <div className={`${height} animate-pulse rounded bg-muted`} />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
