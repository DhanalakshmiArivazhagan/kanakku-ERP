import { brandAssets } from "../lib/brand";
import { cn } from "./ui/utils";

export function BrandLogo({ variant = "full", className }: { variant?: "full" | "compact" | "mark"; className?: string }) {
  const src = variant === "mark" ? brandAssets.mark : brandAssets.wordmark;
  return <img src={src} alt="Kanaku"
    className={cn("block max-w-full shrink-0 object-contain", variant === "full" ? "w-72" : variant === "compact" ? "w-40" : "size-12", className)} />;
}
