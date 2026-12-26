import type { MenuWords } from "@/src/shared/ui/menuWords"

/** Words that only name themselves. */
export const TOY_WORDS: MenuWords = {
  menu: (id) => id,
  lost: () => "lost",
  hold: () => "hold",
}
