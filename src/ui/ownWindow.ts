const isShownAs = (mode: string) =>
  window.matchMedia?.(`(display-mode: ${mode})`).matches ?? false

/**
 * Whether the game has a window of its own, as when Steam starts it with
 * Chrome's `--app`. Full screen, that has nothing to close it with. Ask as the
 * page loads: later on, a tab may fill the screen too.
 */
export const hasOwnWindow = () =>
  // An iPhone's home screen has no full screen, and doesn't let a page close.
  document.fullscreenEnabled &&
  (isShownAs("standalone") || isShownAs("fullscreen"))
