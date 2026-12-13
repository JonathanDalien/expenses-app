import type { LabelHTMLAttributes } from "react";
import { cn } from "../lib/cn";

export function Label({
  className,
  ...props
}: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("grid gap-1.5 text-sm leading-none font-medium", className)}
      {...props}
    />
  );
}
