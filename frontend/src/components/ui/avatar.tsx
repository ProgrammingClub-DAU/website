import { AvatarImage } from "@/components/ui/avatar-image";
import { cn } from "@/lib/utils";

/** "Madhav Thesiya" -> "MT". */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

/**
 * A member's photo, or their initials. Decorative by default: the name is
 * always written beside it.
 */
export function Avatar({
  src,
  name,
  size = 36,
  className,
}: {
  src: string | null | undefined;
  name: string;
  size?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-3 font-semibold text-fg-muted",
        className
      )}
      style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.36)) }}
    >
      {initials(name)}
      {src && <AvatarImage src={src} size={size} />}
    </span>
  );
}
