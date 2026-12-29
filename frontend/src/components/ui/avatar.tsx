import { AvatarImage } from "@/components/ui/avatar-image";
import { hueFor } from "@/lib/hues";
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
 * A member's photo, or their initials in a colour that is always theirs. Decorative by default: the name is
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
      data-hue={hueFor(name)}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--primary)_24%,var(--surface))] font-semibold text-primary",
        className
      )}
      style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.36)) }}
    >
      {initials(name)}
      {src && <AvatarImage src={src} size={size} />}
    </span>
  );
}
