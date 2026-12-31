import type { StreetPicture } from "@/src/outside/town/render/yardView"
import type { Pocket } from "@/src/outside/town/session/pocket"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { doesAtPump } from "@/src/outside/town/sim/pumping"
import { carBeside } from "@/src/outside/town/sim/siphoning"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { Locale } from "@/src/shared/ui/locale"
import { Loud } from "./Loud"
import { SearchWindow } from "./SearchWindow"
import {
  clockText,
  NO_KEY,
  type Clock,
  type StreetHud as StreetHudState,
  type Tip,
} from "./townHud"
import { TOWN_WORDS, type TripWords } from "./townWords"
import "./town.css"

/** How full the backpack is, by its places. */
const Places = ({
  used,
  most,
  label,
}: Readonly<{ used: number; most: number; label: string }>) => (
  <span className="town-places" role="img" aria-label={label}>
    {Array.from({ length: most }, (_, i) => (
      <i key={i} data-is-full={i < used} />
    ))}
  </span>
)

/** How long one can still be outdoors. */
const OutdoorClock = ({
  clock: { seconds, state },
  label,
}: Readonly<{ clock: Clock; label: string }>) => (
  <div
    className="town-clock framed-sign"
    role="timer"
    aria-label={label}
    data-state={state}
  >
    {clockText(seconds)}
  </div>
)

/** How full the backpack is, and how loud one is with that, under the hearts. */
export const Carried = ({
  locale,
  hud: { used, most, loud },
}: Readonly<{
  locale: Locale
  hud: StreetHudState
}>) => {
  const text = TOWN_WORDS[locale]
  return (
    <div className="town-carried framed-sign">
      <Places
        {...{ used, most }}
        label={`${text.pack} ${text.places_(used, most)}`}
      />
      <Loud {...{ loud, text }} />
    </div>
  )
}

/** With what something is done: keys, or a gamepad if one has that in hand. */
const Keys = ({ keys, pad }: Readonly<{ keys?: string; pad?: string }>) => (
  <>
    {keys && <kbd className="by-keys">{keys}</kbd>}
    {pad && <kbd className="by-pad">{pad}</kbd>}
  </>
)

/** What there is over the street besides the fight. */
export const StreetHud = ({
  locale,
  hud,
  pocket,
  trip,
  tip = null,
}: Readonly<{
  locale: Locale
  hud: StreetHudState
  pocket: Pocket | undefined
  trip: TripWords
  tip?: Tip | null
}>) => {
  const text = TOWN_WORDS[locale]
  return (
    <>
      {hud.clock && <OutdoorClock clock={hud.clock} label={text.outdoors} />}
      <div className="town-says" aria-live="polite">
        {hud.clock?.seconds === 0 && <p className="warns">{text.outOfTime}</p>}
        {hud.leaves && (
          <p>{hud.leaves === "in" ? text.leaving : text.leavingSomebody}</p>
        )}
      </div>
      {hud.prompt && (
        <p className="town-prompt framed-sign" aria-live="polite">
          {!NO_KEY.includes(hud.prompt) && <Keys keys="E" pad="A" />}{" "}
          {text.does[hud.prompt]}
        </p>
      )}
      {hud.open && pocket && (
        <SearchWindow {...{ open: hud.open, text, pocket, trip }} />
      )}
      {tip && !hud.open && !hud.prompt && (
        <p className="town-tip" aria-live="polite">
          {trip.tips[tip].map(({ does, ...keys }) => (
            <span key={does}>
              <Keys {...keys} /> {does}
            </span>
          ))}
        </p>
      )}
    </>
  )
}

/** For how full the can at the pump is, from 0 to 1, for who is beside it. */
export const pumpedShare =
  (playerId: string) =>
  ({ yard, town }: StreetPicture): number | null => {
    const night = town?.night
    const own = yard.fighters[playerId]
    if (!night?.pump) return null
    const does = doesAtPump(mapOf(yard.map), night, playerId, own)
    return does === "pumping" ? night.pump.ran / NIGHT.pump.takes : null
  }

/** For how much of its fuel is out of the car whose filler one is beside, from 0 to 1. */
export const siphonedShare =
  (playerId: string) =>
  ({ yard, town }: Pick<StreetPicture, "yard" | "town">): number | null => {
    const night = town?.night
    const own = yard.fighters[playerId]
    const car = night && carBeside(mapOf(yard.map), night, own)
    const ran = (car && night.cars?.[car.id]) || 0
    return ran > 0 ? ran / NIGHT.siphon.takes : null
  }
