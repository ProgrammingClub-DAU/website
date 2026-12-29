import { hashOf } from "@/lib/automaton";
import type { EventType } from "@/types/api";

/**
 * The site's hues. Each section has one, and everything about that section wears it
 * wherever it appears: its header, its links, its place in the menu and on the home
 * page. `data-hue` on an element gives it, and all inside it, that hue; the colours
 * are in app/globals.css.
 */
export const HUES = ["blue", "violet", "pink", "orange", "gold", "green", "teal"] as const;
export type Hue = (typeof HUES)[number];

/** A hue for something that has none of its own. The same text always gets the same one. */
export function hueFor(text: string): Hue {
  return HUES[(hashOf(text) >>> 8) % HUES.length];
}

export const EVENT_HUES: Record<EventType, Hue> = {
  IPC: "violet",
  JUNIORS_CONTEST: "green",
  INTER_WING: "teal",
  ROUND_ROBIN_RELAY: "pink",
  LECTURE: "blue",
  POST_CONTEST_DISCUSSION: "gold",
};
