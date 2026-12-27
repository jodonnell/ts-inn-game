import { dampAfter, dampOf, type Damp } from "@/src/outside/town/render/dampFog"

/** To try out what the fog could look like: G goes on to the next look. Only if asked for. */
export const createDampTrial = (
  asked: string | null,
  container: HTMLElement,
) => {
  if (asked === null) return null
  let damp: Damp = dampOf(asked)
  const label = document.createElement("div")
  Object.assign(label.style, {
    ...{ position: "fixed", bottom: "12px", left: "16px", color: "#dfe6f5" },
    font: "16px sans-serif",
    ...{ textShadow: "0 1px 3px #000", pointerEvents: "none" },
  })
  const tell = () => (label.textContent = `Fog: ${damp} (G for the next)`)
  tell()
  container.append(label)
  const onKeyDown = ({ code, repeat }: KeyboardEvent) => {
    if (code !== "KeyG" || repeat) return
    damp = dampAfter(damp)
    tell()
  }
  window.addEventListener("keydown", onKeyDown)
  return {
    now: () => damp,
    dispose() {
      window.removeEventListener("keydown", onKeyDown)
      label.remove()
    },
  }
}
