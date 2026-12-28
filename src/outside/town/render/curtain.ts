/* What is over the picture: a dark sheet until the town is built, and a glow that leads home. */

const WORDS = {
  inn: {
    en: "The door of the inn shuts behind you.",
    es: "La puerta de la posada se cierra detrás de ti.",
  },
  diner: { en: "It's still raining.", es: "Sigue lloviendo." },
}

export const createCurtain = (
  container: HTMLElement,
  locale: "en" | "es",
  /** Where one lives. */
  home: keyof typeof WORDS = "inn",
) => {
  const sheet = document.createElement("div")
  sheet.textContent = WORDS[home][locale]
  Object.assign(sheet.style, {
    ...{ position: "fixed", inset: "0", display: "grid", placeItems: "center" },
    ...{ background: "#0b0f20", color: "#e9c98f", transition: "opacity 0.9s" },
    ...{ font: "italic 1.3rem Georgia, serif", pointerEvents: "none" },
    zIndex: "-1",
  })
  const glow = document.createElement("div")
  Object.assign(glow.style, {
    ...{ position: "fixed", width: "26rem", height: "26rem", opacity: "0" },
    ...{ margin: "-13rem 0 0 -13rem", pointerEvents: "none", zIndex: "-1" },
    background:
      "radial-gradient(closest-side, rgb(255 170 70 / 0.5), rgb(255 150 60 / 0.16) 45%, transparent)",
    ...{ mixBlendMode: "screen", left: "0", top: "0" },
  })
  container.append(glow)
  return {
    /** Until everything is there. */
    drop: () => container.append(sheet),
    lift() {
      sheet.style.opacity = "0"
      setTimeout(() => sheet.remove(), 1000)
    },
    /** The inn is there in the window, or beyond its edge, where it glows a little. */
    showHome(
      { x, y }: Readonly<{ x: number; y: number }>,
      { width, height }: Readonly<{ width: number; height: number }>,
    ) {
      const [dx, dy] = [x - width / 2, y - height / 2]
      const over = Math.max(
        Math.abs(dx) / (width / 2),
        Math.abs(dy) / (height / 2),
      )
      const share = 1 / Math.max(1, over)
      glow.style.opacity = Math.min(1, Math.max(0, (over - 1) * 1.6)).toFixed(2)
      glow.style.transform = `translate(${(width / 2 + dx * share).toFixed(0)}px, ${(height / 2 + dy * share).toFixed(0)}px)`
    },
    dispose() {
      sheet.remove()
      glow.remove()
    },
  }
}
