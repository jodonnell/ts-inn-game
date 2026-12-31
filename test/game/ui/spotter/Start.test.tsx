// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { Note, NOTES, Start } from "@/src/game/ui/spotter/Start"

/* The first pages, which somebody opens who knows nothing of the game yet. */

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const LINK = "https://example.com/?seat=2&room=ABC234"
const links = {
  ...{ alone: "/?helper=1", here: "/?seat=1" },
  walk: "/?seat=1&room=ABC234",
}

describe("the first page", () => {
  it("begins with a friend at once, by the keyboard too", () => {
    render(<Start links={links} />)
    const first = screen.getByRole("link", { name: "Play together" })
    expect(first.getAttribute("href")).toBe(links.walk)
    expect(document.activeElement).toBe(first)
  })

  it("says for each of the two what they do, and with which keys", () => {
    render(<Start links={links} />)
    const walks = screen.getByRole("region", { name: "One walks" })
    const flies = screen.getByRole("region", { name: "One flies" })
    for (const each of [walks, flies])
      expect(each.textContent).toContain("WASD")
    expect(walks.textContent).toContain("Shift run")
    expect(flies.textContent).toContain("Space up")
  })
})

describe("the page while a friend isn't there", () => {
  const show = () =>
    render(
      <Note
        friend="Chief"
        note="waiting"
        link={LINK}
        alone="/?helper=1"
        first="/"
      />,
    )
  const copy = () =>
    fireEvent.click(screen.getByRole("button", { name: /Copy/ }))

  it("copies the link for them", async () => {
    const writeText = vi.fn(() => Promise.resolve())
    vi.stubGlobal("navigator", { clipboard: { writeText } })
    show()
    copy()
    expect(await screen.findByText(/^Copied/)).toBeTruthy()
    expect(writeText).toHaveBeenCalledWith(LINK)
  })

  it("marks the link to be copied by hand where the browser doesn't let it", async () => {
    vi.stubGlobal("navigator", {})
    show()
    copy()
    expect(await screen.findByText(/Ctrl/)).toBeTruthy()
    const field = screen.getByRole<HTMLInputElement>("textbox")
    expect(field.value).toBe(LINK)
    expect(field.selectionEnd! - field.selectionStart!).toBe(LINK.length)
  })
})

it.each(NOTES)("leaves nobody stuck on the page for %s", (note) => {
  render(<Note friend="Chief" note={note} first="/" />)
  expect(screen.getByRole("heading").textContent).not.toBe("")
  const first = screen.getByRole("link", { name: "Back to the start" })
  expect(first.getAttribute("href")).toBe("/")
})
