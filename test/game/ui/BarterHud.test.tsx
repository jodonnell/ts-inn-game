// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import type { Tip } from "@/src/game/sim/barter"
import { TownHud } from "@/src/game/ui/TownHud"
import { HOME_WORDS } from "@/src/game/ui/homeWords"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { placeNameOf } from "@/src/outside/town/ui/townHud"
import { townWordsOf } from "@/src/outside/town/ui/townWords"
import type { Picture } from "@/src/render/gameView"
import { LOCALES } from "@/src/shared/ui/locale"
import { innWorld } from "@/src/sim/rooms"
import { createPictures } from "@/src/ui/pictures"
import { begun, withTown } from "../sim/days"

/* Where something lies, by a guest who had nothing else to give. */

afterEach(cleanup)

const map = mapOf(begun().town!.map)
const spot = map.spots.find((each) => placeNameOf(map, each) !== null)!
const tip: Tip = { spot: spot.id, what: "metal" }

describe.each(LOCALES)("a tip in %s", (locale) => {
  const mount = (tips: readonly Tip[]) => {
    const state = withTown(begun(), { tips })
    const pictures = createPictures()
    const picture = {
      frame: { previous: state, current: state, alpha: 0 },
      view: {
        ...{ width: 1000, height: 800, pixelsPerTile: 50 },
        centre: { x: 0, y: 0 },
      },
    } as unknown as Picture
    act(() => pictures.show(picture))
    render(
      <TownHud {...{ locale, world: innWorld, playerId: "ann", pictures }} />,
    )
  }
  const { loot, places } = townWordsOf(locale)
  const line = HOME_WORDS[locale].tip(
    loot.metal,
    places[placeNameOf(map, spot)!],
  )

  it("is on the slip with what it is and where", () => {
    mount([tip])
    expect(line).toContain(loot.metal)
    expect(line).toContain(places[placeNameOf(map, spot)!])
    expect(screen.getByText(line)).toBeDefined()
  })

  it("isn't there while nobody knows of anything", () => {
    mount([])
    expect(screen.queryByText(line)).toBeNull()
  })
})
