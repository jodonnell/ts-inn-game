import { useSyncExternalStore } from "react"
import { GUN_STEPS, KNIFE_STEPS } from "@/src/outside/combat/sim/raid/betters"
import { armPicture } from "@/src/outside/combat/ui/raid/armPictures"
import { Hearts } from "@/src/outside/combat/ui/yard/Hearts"
import type { Pocket } from "@/src/outside/town/session/pocket"
import { MADE_ROUNDS } from "@/src/outside/town/sim/gives"
import { LOOT_PICTURES } from "@/src/outside/town/ui/lootPictures"
import { Key } from "@/src/outside/town/ui/SearchWindow"
import type { TownWords } from "@/src/outside/town/ui/townWords"
import type { BenchHud } from "./benchHud"
import type { BenchWords } from "./benchWords"
import "./bench.css"

type Offered = BenchHud["offers"][number]
type Words = Readonly<{ text: TownWords; own: BenchWords }>

/** What it is called, and what comes of it. */
const saidOf = (
  offer: Offered,
  { text, own }: Words,
): Readonly<{ name: string; does: string; has?: string }> => {
  switch (offer.kind) {
    case "mend":
      return { name: own.mend, does: own.mended }
    case "ware":
      return {
        name: own.wares[offer.ware] ?? text.wares[offer.ware],
        does: offer.lacks === "nothing" ? own.isOwned : own.plate,
      }
    case "rounds":
      return {
        name: text.loot[offer.rounds],
        does: own.rounds(MADE_ROUNDS[offer.rounds].gives),
        has: own.youHave(offer.has),
      }
    case "step":
      return {
        name: own.guns[offer.gun],
        does: own.steps[offer.gun][offer.step - 1] ?? own.isDone,
      }
  }
}

const Picture = ({ offer }: Readonly<{ offer: Offered }>) => {
  if (offer.kind === "rounds")
    return <img src={LOOT_PICTURES[offer.rounds]} alt="" draggable={false} />
  if (offer.kind === "step")
    return (
      <img src={armPicture(offer.gun, offer.has)} alt="" draggable={false} />
    )
  const left = offer.kind === "ware" ? 1 : 0
  return <Hearts left={0} most={0} blue={{ left, most: 1 }} label="" />
}

/** One for each step, and those lit that it has. */
const Steps = ({
  offer: { gun, has },
  own,
}: Readonly<{
  offer: Extract<Offered, { kind: "step" }>
  own: BenchWords
}>) => {
  const all = gun === "knife" ? KNIFE_STEPS : GUN_STEPS
  return (
    <span className="bench-steps" role="img" aria-label={own.stepsOf(has, all)}>
      {Array.from({ length: all }, (_, i) => (
        <i key={i} data-is-done={i < has} />
      ))}
    </span>
  )
}

const Row = ({
  offer,
  isMarked,
  onPoint,
  onChoose,
  ...words
}: Words &
  Readonly<{
    offer: Offered
    isMarked: boolean
    onPoint: () => void
    onChoose: () => void
  }>) => {
  const { text, own } = words
  const { name, does, has } = saidOf(offer, words)
  const { price, metal, lacks } = offer
  const needs = metal > 0 ? [`${metal} × ${text.loot.metal.toLowerCase()}`] : []
  return (
    <button
      type="button"
      className="bench-row"
      style={{ gridColumn: offer.x + 1, gridRow: offer.y + 1 }}
      data-is-marked={isMarked}
      data-can-have={lacks === null}
      // So that a click never gives it focus.
      onMouseDown={(event) => event.preventDefault()}
      onMouseEnter={onPoint}
      onClick={onChoose}
    >
      <span className="bench-picture">
        <Picture offer={offer} />
      </span>
      <span className="bench-said">
        <b>{name}</b>
        {offer.kind === "step" && <Steps {...{ offer, own }} />}
        {has && <small>{has}</small>}
        <span>{does}</span>
      </span>
      {lacks !== "nothing" && (
        <span className="bench-costs">
          <b>{text.price(price, needs) || own.free}</b>
          {offer.isAgain && <small>{own.again}</small>}
          {lacks && <small className="lacks">{own.lacks[lacks]}</small>}
        </span>
      )}
    </button>
  )
}

/** All that somebody who lives at the inn makes at their work, in the look of the chest. */
export const BenchWindow = ({
  bench: { who, says, money, metal, offers },
  text,
  own,
  pocket,
}: Words & Readonly<{ bench: BenchHud; pocket: Pocket }>) => {
  const mark = useSyncExternalStore(pocket.watch, pocket.mark)
  const title = own.title(text.people[who].name)
  return (
    <div className="town-search bench" role="dialog" aria-label={title}>
      <h3 className="framed-plate">{title}</h3>
      <p className="bench-says">{text.lines[says][0]}</p>
      <div className="bench-rows">
        {offers.map((offer, i) => (
          <Row
            key={`${offer.x} ${offer.y}`}
            {...{ offer, text, own }}
            isMarked={mark?.i === i}
            onPoint={() => pocket.pointAt({ side: "there", i })}
            onChoose={() => pocket.choose(offer.choice)}
          />
        ))}
      </div>
      <p className="bench-has">{own.has(money, metal)}</p>
      <p className="town-how">
        <Key name="E" does={own.make} />
        <Key name="Tab" does={text.leave} />
      </p>
    </div>
  )
}
