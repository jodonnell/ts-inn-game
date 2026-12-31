// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { PEOPLE, type PersonId, type Refuge } from "@/src/game/sim/refuge/state"
import { HEARTS, overnight, TRIPS } from "@/src/game/sim/refuge/wishes"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { End, Morning } from "@/src/game/ui/refuge/Told"
import { NAMES, TEXT } from "@/src/game/ui/refuge/words"

/* What is told of the night, and of all of them at the end, where two live in the diner. */

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const { refuge: begun } = beginSpotter({ seed: 5, players: ["p1", "p2"] })

/** Each has so many hearts, and has got what they asked for or not. */
const likes = (
  hearts: Partial<Record<PersonId, number>>,
  met: readonly PersonId[] = [],
): Refuge => {
  const wishes = { ...begun.wishes }
  for (const who of PEOPLE)
    wishes[who] = {
      wants: wishes[who].wants,
      hearts: hearts[who] ?? HEARTS.starts,
      ...(met.includes(who) && { met: true as const }),
    }
  return { ...begun, wishes }
}
const morningOf = (refuge: Refuge): Refuge => ({
  ...refuge,
  phase: "morning",
  ...overnight(refuge),
})
const rowOf = (who: PersonId) =>
  screen
    .queryAllByRole("listitem")
    .find((row) => row.textContent!.includes(NAMES[who]))
const heartsIn = (row: HTMLElement | undefined) =>
  row?.querySelector("[role=img]")?.getAttribute("aria-label")

describe("the morning", () => {
  const show = (refuge: Refuge) =>
    render(<Morning refuge={morningOf(refuge)} onWake={() => undefined} />)

  it("tells of everybody, also when all got what they asked for", () => {
    show(likes({}, PEOPLE))
    for (const who of PEOPLE)
      expect(heartsIn(rowOf(who))).toBe(TEXT.hearts(HEARTS.starts))
  })

  it("shows the hearts that are left, and that one was lost", () => {
    show(likes({}, ["cook"]))
    expect(heartsIn(rowOf("mechanic"))).toBe(TEXT.hearts(HEARTS.starts - 1))
    expect(rowOf("mechanic")!.textContent).toContain("−1")
    expect(rowOf("cook")!.textContent).not.toContain("−1")
  })

  it("warns of who has only one heart left, and of nobody else", () => {
    show(likes({ mechanic: 2 }))
    expect(screen.getByText(TEXT.lastHeart)).toBeTruthy()
    cleanup()
    show(likes({}))
    expect(screen.queryByText(TEXT.lastHeart)).toBeNull()
  })

  it("tells of who left without hearts", () => {
    show(likes({ mechanic: 1 }))
    expect(rowOf("mechanic")!.textContent).toMatch(/gone/)
    expect(heartsIn(rowOf("mechanic"))).toBeUndefined()
  })

  it("tells who gave something", () => {
    show(likes({ cook: HEARTS.most }, ["cook"]))
    expect(rowOf("cook")!.textContent).toMatch(/two tins/)
  })
})

describe("the end", () => {
  const show = (refuge: Refuge, waits = false) => {
    const again = vi.fn()
    render(<End friend="Jacob" refuge={refuge} again={again} isGuest={waits} />)
    return again
  }
  const over = (refuge: Refuge, gone: readonly PersonId[]): Refuge => {
    const people = { ...refuge.people }
    for (const who of gone) people[who] = { ...people[who], alive: false }
    return { ...refuge, phase: "over", day: TRIPS, people }
  }
  const text = () => document.body.textContent

  it("says how many stayed, and with how many hearts", () => {
    show(over(likes({ cook: 5, mechanic: 0 }), ["mechanic"]))
    expect(text()).toContain("Three of the four stayed")
    expect(text()).toContain(
      `${2 * HEARTS.starts + 5} of ${PEOPLE.length * HEARTS.most}`,
    )
    expect(heartsIn(rowOf("cook"))).toBe(TEXT.hearts(5))
  })

  it("says after which night the last one left", () => {
    show({ ...over(likes({}), PEOPLE), day: 3 })
    expect(screen.getByRole("heading").textContent).toBe(TEXT.endAlone)
    expect(text()).toContain("third night")
  })

  it("begins again with E, but not with the one that ended the morning", () => {
    const again = show(over(likes({}), []))
    fireEvent.keyDown(window, { code: "KeyE" })
    act(() => void vi.advanceTimersByTime(3000))
    fireEvent.keyDown(window, { code: "KeyE", repeat: true })
    expect(again).not.toHaveBeenCalled()
    fireEvent.keyDown(window, { code: "KeyE" })
    expect(again).toHaveBeenCalledOnce()
  })

  it("tells a guest that the friend begins again, as only they can", () => {
    const again = show(over(likes({}), []), true)
    act(() => void vi.advanceTimersByTime(3000))
    fireEvent.keyDown(window, { code: "KeyE" })
    expect(again).not.toHaveBeenCalled()
    expect(screen.queryByRole("button")).toBeNull()
    expect(text()).toContain(TEXT.againBy("Jacob"))
  })
})
