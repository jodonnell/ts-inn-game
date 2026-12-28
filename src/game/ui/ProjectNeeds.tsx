import { useMemo, useSyncExternalStore, type CSSProperties } from "react"
import type { WholeState } from "@/src/game/sim/state"
import { FOUND } from "@/src/outside/town/sim/gives"
import { LOOT_PICTURES } from "@/src/outside/town/ui/lootPictures"
import { RARITY_COLORS } from "@/src/outside/town/ui/rarity"
import type { TownWords } from "@/src/outside/town/ui/townWords"
import { middleOf, type World } from "@/src/sim/world"
import { Floating, overPlace } from "@/src/ui/Floating"
import type { Pictures } from "@/src/ui/pictures"
import { heightOver, projectsShownTo, type ProjectShown } from "./projectHud"
import "./projectNeeds.css"

/** What each thing that is to be built still lacks, over that thing. */

const createShown = (world: World, pictures: Pictures, id: string) => {
  let last: readonly ProjectShown[] = []
  let text = "[]"
  return () => {
    const state: WholeState | undefined = pictures.latest()?.frame.current
    if (!state) return last
    const next = projectsShownTo(world, state, id)
    const nextText = JSON.stringify(next)
    if (nextText === text) return last
    text = nextText
    return (last = next)
  }
}

type Shared = Readonly<{ pictures: Pictures; text: TownWords }>

const Needs = ({
  shown: { id, stage, at, needs, isInPack },
  pictures,
  text,
}: Shared & Readonly<{ shown: ProjectShown }>) => {
  const { x, y } = middleOf(at)
  const over = useMemo(() => overPlace({ x, y }, heightOver(id)), [x, y, id])
  const hint = needs.find(
    ({ what, has, takes }) => has < takes && text.lookFor[what],
  )
  return (
    <Floating pictures={pictures} by={over} clearOfClock>
      <div className="project-needs note">
        <ul>
          {needs.map(({ what, takes, has }) => (
            <li
              key={what}
              data-is-there={has >= takes}
              style={
                {
                  "--rarity": RARITY_COLORS[FOUND[what].rarity],
                } as CSSProperties
              }
            >
              <img src={LOOT_PICTURES[what]} alt={text.loot[what]} />
              <b>{`${has}/${takes}`}</b>
            </li>
          ))}
        </ul>
        {id === "scrubber" && <p>{text.betterScrubber[stage]}</p>}
        {isInPack ? (
          <p>{text.isInPack}</p>
        ) : (
          hint && <p>{text.lookFor[hint.what]}</p>
        )}
      </div>
    </Floating>
  )
}

export const ProjectNeeds = ({
  world,
  playerId,
  pictures,
  text,
}: Shared & Readonly<{ world: World; playerId: string }>) => {
  const getShown = useMemo(
    () => createShown(world, pictures, playerId),
    [world, pictures, playerId],
  )
  const all = useSyncExternalStore(pictures.watch, getShown)
  return all.map((shown) => (
    <Needs key={shown.id} {...{ shown, pictures, text }} />
  ))
}
