/** So many steps lie between two twitches of one who sleeps, and so many one takes. */
const [EVERY, LASTS] = [190, 14]

/** How far somebody twitches in their sleep at a step: mostly not at all. `who` is any number of theirs. */
export const twitchOf = (now: number, who: number) => {
  const own = Math.abs(Math.sin(who * 12.9898 + 1.7) * 43758.5453) % 1
  const at = (now + own * EVERY * 3) % (EVERY * (0.8 + own * 0.6))
  if (at >= LASTS) return 0
  const part = at / LASTS
  return Math.sin(part * Math.PI * 4) * (1 - part) * 0.22
}
