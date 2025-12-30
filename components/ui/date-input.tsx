import * as React from "react";
import { Calendar } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface DateInputProps extends Omit<React.ComponentProps<"input">, "type"> {}

function DateInput({ className, ...props }: DateInputProps) {
  return (
    <div className="relative">
      <Input
        type="date"
        className={cn("pr-10", className)}
        {...props}
      />
      <Calendar className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
    </div>
  );
}

export { DateInput };
