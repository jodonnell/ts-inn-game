import type { LootId } from "@/src/outside/town/sim/place"
import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react"
import { FOUND, WARES } from "@/src/outside/town/sim/gives"
import { isResident } from "@/src/game/sim/residents"
import type { WholeState } from "@/src/game/sim/state"
import type { Meanwhile } from "@/src/game/sim/meanwhile"
import { growthOf } from "@/src/sim/wings"
import { numberOf } from "@/src/ui/hud/places"
import { Hearts } from "@/src/outside/combat/ui/yard/Hearts"
import { YARD_WORDS } from "@/src/outside/combat/ui/yard/yardWords"
import { HEARTS } from "@/src/game/sim/people"
import type { AtBreakfast } from "@/src/game/sim/breakfast"
import type { Act } from "@/src/game/sim/acts"
import type { World } from "@/src/sim/world"
import { Floating, overPerson } from "@/src/ui/Floating"
import type { Pictures } from "@/src/ui/pictures"
import type { Locale } from "@/src/shared/ui/locale"
import type { Pocket } from "@/src/outside/town/session/pocket"
import { SearchWindow } from "@/src/outside/town/ui/SearchWindow"
import { RARITY_COLORS } from "@/src/outside/town/ui/rarity"
import { HomeNotes, sayingsIn } from "./HomeNotes"
import { BenchWindow } from "./BenchWindow"
import { BENCH_WORDS } from "./benchWords"
import { StoveWindow } from "./StoveWindow"
import { STOVE_WORDS, type StoveWords } from "./stoveWords"
import { HOME_WORDS, type HomeWords } from "./homeWords"
import { clockText } from "@/src/outside/town/ui/townHud"
import { ProjectNeeds } from "./ProjectNeeds"
import { EventsOnSlip, EventsOver } from "./EventsOver"
import { homeHudOf, newsOf, type HomeHud } from "./homeHud"
import { townWordsOf, type TownWords } from "@/src/outside/town/ui/townWords"
import "@/src/outside/town/ui/town.css"

/** What is over the inn that has to do with the town. There is nothing in the classic game. */

const createShown = (world: World, pictures: Pictures, id: string) => {
  let last: HomeHud | null = null
  let text = ""
  return () => {
    const state: WholeState | undefined = pictures.latest()?.frame.current
    if (!state?.town) return null
    const next = homeHudOf(world, state, id)
    const nextText = JSON.stringify(next)
    if (nextText === text) return last
    text = nextText
    return (last = next)
  }
}

const breakfastText = (
  what: AtBreakfast,
  { isLast, thin, more, left }: HomeHud["breakfast"],
  does: HomeWords["breakfast"]["does"],
): string => {
  if (what === "setOut")
    return does.setOut(Math.min(thin, left.food), more === 0)
  if (what === "addRest") return does.addRest(more)
  return what === "fetch" && isLast ? does.fetchLast : does[what]
}

const promptText = (
  act: Exclude<Act, { kind: "event" }>,
  text: TownWords,
  own: HomeWords,
  stove: StoveWords,
  { breakfast, dinner }: HomeHud,
  world: World,
): string => {
  switch (act.kind) {
    case "breakfast":
      return breakfastText(act.does, breakfast, own.breakfast.does)
    case "dinner":
      return stove.does(stove.dishes[dinner.tonight ?? "usual"].name)
    case "give":
      return own.favor.give(own.favor.things[act.what])
    case "giveStory":
      return act.gift.what === "blanket"
        ? text.regulars.giveBlanket
        : text.gives[act.gift.what]
    case "talk":
      return text.does.talk
    case "goOn":
      return text.does.goOn
    case "buy": {
      const { price, needs } = WARES[act.ware]
      const things = (["wood", "metal"] as const).flatMap((each) =>
        needs[each] > 0
          ? [text.needs(needs[each], text.loot[each].toLowerCase())]
          : [],
      )
      const what = `${text.wares[act.ware]}, ${text.price(price, things)}`
      if (!act.can) return `${what}. ${text.does.cannotBuy}`
      return (price > 0 ? text.does.buy : text.does.make)(what)
    }
    case "refuel":
      return act.lacks ? text.cannotRefuel[act.lacks] : text.does.refuel
    case "takeWater":
      return text.does.takeWater(act.portions)
    case "bench":
      return text.does.bench(text.people[act.who].name)
    case "giveRoom": {
      const room = numberOf(world, act.room)
      return act.can
        ? text.does.giveRoom(text.people[act.who].name, room)
        : text.does.roomNotReady(room)
    }
    case "eat":
      return text.does.eat(text.meals[act.meal])
    default:
      return text.does[act.kind]
  }
}

/** All of it in one line, with the rooms by their numbers. */
const meanwhileText = (
  { waits, rings, left, gaveUp, out, battery }: Meanwhile,
  world: World,
  { meanwhile: text }: TownWords,
): string => {
  const rooms = left.map((room) => numberOf(world, room))
  const all = [
    ...(waits > 0 ? [text.waits(waits)] : []),
    ...(rings ? [text.rings] : []),
    ...(rooms.length > 0 ? [text.left(rooms)] : []),
    ...(gaveUp > 0 ? [text.gaveUp(gaveUp)] : []),
    ...out.map((each) => text[each]),
    ...(battery === undefined ? [] : [text.battery(battery)]),
  ]
  return all.length > 0 ? all.join(" ") : text.nothing
}

/** Each of these once, and how many of it, if it is more than one. */
const countedIn = (
  all: readonly LootId[],
  { loot }: TownWords,
): readonly string[] =>
  [...new Set(all)].map((what) => {
    const many = all.filter((each) => each === what).length
    return many > 1 ? `${many} × ${loot[what]}` : loot[what]
  })

/** So long until each piece that was brought home is counted up, in ms. */
const PIECE = 420
/** And for so long all of it is there after that. */
const STAYS = 6500

const News = ({
  world,
  news,
  bags,
  text,
  play,
}: Readonly<{
  world: World
  news: NonNullable<HomeHud["news"]>
  bags: HomeHud["bags"]
  text: TownWords
  play?: (piece: "piece" | "all") => void
}>) => {
  const { kind, pieces, total, left, rescued } = newsOf(news, bags)
  const [shown, setShown] = useState(0)
  const [isOver, setIsOver] = useState(false)
  const many = pieces.length
  useEffect(() => {
    if (shown > many) {
      const timer = setTimeout(() => setIsOver(true), STAYS)
      return () => clearTimeout(timer)
    }
    const timer = setTimeout(() => {
      setShown(shown + 1)
      play?.(shown < many ? "piece" : "all")
    }, PIECE)
    return () => clearTimeout(timer)
  }, [shown, many, play])
  if (isOver) return null
  return (
    <div className="town-news note" role="status">
      <h2>{text.news[kind]}</h2>
      {news.meanwhile && (
        <p className="meanwhile">
          {meanwhileText(news.meanwhile, world, text)}
        </p>
      )}
      {rescued && <p className="came">{text.people[rescued].came}</p>}
      {news.lost && (
        <p>
          {kind !== "noAir" && `${text.news.noAirLeft} `}
          {news.lost.length > 0
            ? text.news.lost(countedIn(news.lost, text))
            : text.news.unpaid}
        </p>
      )}
      {!news.lost && many === 0 && left.length === 0 && (
        <p>{text.news.nothing}</p>
      )}
      <ul>
        {pieces.slice(0, shown).map(({ what, worth, rarity }, i) => (
          <li
            key={i}
            style={{ "--rarity": RARITY_COLORS[rarity] } as CSSProperties}
          >
            <b>{text.loot[what]}</b> <small>{text.uses[what]}</small>{" "}
            {worth > 0 && <span>{text.worth(worth)}</span>}
          </li>
        ))}
      </ul>
      {many > 0 && shown > many && (
        <p className="total">{text.news.total(total)}</p>
      )}
      {left.map(({ place }, i) => (
        <p key={i} className="left">
          {text.news.left((place && text.places[place]) || text.somewhere)}
        </p>
      ))}
    </div>
  )
}

type TownHudProps = Readonly<{
  locale: Locale
  world: World
  playerId: string
  pictures: Pictures
  onCount?: (piece: "piece" | "all") => void
  /** What one does at the chest by the keys and the mouse. */
  pocket?: Pocket
}>

export const TownHud = ({
  locale,
  world,
  playerId,
  pictures,
  onCount,
  pocket,
}: TownHudProps) => {
  const getShown = useMemo(
    () => createShown(world, pictures, playerId),
    [world, pictures, playerId],
  )
  const hud = useSyncExternalStore(pictures.watch, getShown)
  // Rooms are named by their numbers, those of a wing too.
  const whole = useMemo(() => growthOf(world).at(-1)!, [world])
  const who = hud?.talk?.who
  const overTalker = useMemo(
    () => (who === undefined ? null : overPerson({ kind: "guest", id: who })),
    [who],
  )
  const text = townWordsOf(locale, hud?.map)
  const own = HOME_WORDS[locale]
  if (!hud) return null
  const { talk, prompt, slip, bags, stock, news, hearts, seesBroken } = hud
  const placeText = (place: string | null) =>
    (place && text.places[place]) || text.somewhere
  const says = hud.isResting
    ? text.resting
    : hud.hasBread
      ? text.carriesBread
      : hud.breakfast.carries
        ? own.breakfast.carries[hud.breakfast.carries]
        : hud.isToLook && !talk && !hud.isInBed
          ? text.looksForFood
          : null
  return (
    <div className="hud town-home">
      {hud.pale > 0 && (
        <div className="town-pale" style={{ opacity: hud.pale }} />
      )}
      {!hud.isInBed && !hud.isReading && (
        <aside className="town-slip note">
          {hearts && (
            <Hearts
              {...{ left: hearts.left, most: HEARTS, blue: hearts.blue }}
              label={YARD_WORDS[locale].hearts(
                ...([hearts.left, HEARTS, hearts.blue] as const),
              )}
            />
          )}
          <h3>{text.heard}</h3>
          <ul>
            {slip.map(({ id, isDone }) => (
              <li key={id} data-is-done={isDone}>
                {text.tasks[id]}
              </li>
            ))}
            {bags.map(({ isOwn, place }, i) => (
              <li key={i} className="bag">
                {(isOwn ? text.bag : text.friendsBag)(placeText(place))}{" "}
                {isOwn && text.oneChance}
              </li>
            ))}
          </ul>
          {hud.isToUnpack && <p>{text.isToUnpack}</p>}
          <p className={hud.fuel.days < 1 ? "lacks" : undefined}>
            {hud.fuel.isOut ? text.noFuel : text.fuelFor(hud.fuel.days)}
          </p>
          {hud.surge && (
            <p className={hud.surge === "sealed" ? "" : "lacks"}>
              {text.surge[hud.surge]}
            </p>
          )}
          <EventsOnSlip {...{ locale, world, playerId, pictures }} />
          {hud.air && <p className="lacks">{text.air[hud.air]}</p>}
          {hud.isDry && <p className="lacks">{text.isDry}</p>}
          {hud.hasNoFood && <p className="lacks">{text.hasNoFood}</p>}
          <HomeNotes
            {...{ hud, world: whole, text: own, town: text }}
            dinner={STOVE_WORDS[locale]}
          />
          <p>{hud.door === "open" ? text.isOpen : text.opensAt}</p>
          {stock.length > 0 && (
            <p className="stock">
              <b>{text.stock}:</b>{" "}
              {stock.map(([what, many]) => (
                <span
                  key={what}
                  title={text.uses[what]}
                  style={
                    {
                      "--rarity": RARITY_COLORS[FOUND[what].rarity],
                    } as CSSProperties
                  }
                >
                  {text.loot[what]}
                  {many > 1 && ` ×${many}`}
                </span>
              ))}
            </p>
          )}
        </aside>
      )}
      <ProjectNeeds {...{ world, playerId, pictures, text }} />
      {talk && overTalker && (
        <Floating pictures={pictures} by={overTalker} clearOfClock>
          <div className="town-talk note" aria-live="polite">
            {isResident(talk.who) && <b>{text.people[talk.who].name}</b>}
            {talk.known && <b>{text.regulars.names[talk.known]}</b>}
            <p>{text.lines[talk.line][talk.page]}</p>
            <small>
              <kbd>E</kbd> {talk.isLast ? text.does.end : text.does.goOn}
            </small>
          </div>
        </Floating>
      )}
      {hud.wants.map((id) => (
        <Saying key={id} {...{ id, pictures }}>
          {text.wantsBread}
        </Saying>
      ))}
      {seesBroken && seesBroken !== who && (
        <Saying id={seesBroken} pictures={pictures}>
          {text.broken}
        </Saying>
      )}
      {sayingsIn(hud, own, STOVE_WORDS[locale])
        .filter(({ id }) => id !== who)
        .map(({ id, line }) => (
          <Saying key={`now ${id}`} {...{ id, pictures }}>
            {line}
          </Saying>
        ))}
      {hud.remarks && hud.remarks !== who && (
        <Saying key={hud.remarks} {...{ id: hud.remarks, pictures }}>
          {text.trophy}
        </Saying>
      )}
      <EventsOver {...{ locale, world, playerId, pictures }} />
      {!talk && !hud.isInBed && prompt && prompt.kind !== "event" && (
        <p className="town-prompt" aria-live="polite">
          <kbd>E</kbd>{" "}
          {promptText(
            ...([prompt, text, own, STOVE_WORDS[locale], hud, whole] as const),
          )}
        </p>
      )}
      {says && <p className="town-door">{says}</p>}
      {hud.friend && (
        <p className={hud.friend.isDown ? "town-friend down" : "town-friend"}>
          {hud.friend.isDown
            ? text.friendDown
            : text.friendOut(clockText(hud.friend.seconds))}
        </p>
      )}
      {hud.chest && pocket && (
        <SearchWindow {...{ open: hud.chest, text, pocket }} />
      )}
      {hud.bench && pocket && (
        <BenchWindow
          {...{ bench: hud.bench, text, pocket }}
          own={BENCH_WORDS[locale]}
        />
      )}
      {hud.dinner.panel && pocket && (
        <StoveWindow
          {...{ stove: hud.dinner.panel, text, pocket }}
          own={STOVE_WORDS[locale]}
        />
      )}
      {news && (
        <News
          key={news.at}
          {...{ world: whole, news, bags, text, play: onCount }}
        />
      )}
    </div>
  )
}

/** Over a guest, such as one who would like some of the bread. */
const Saying = ({
  id,
  pictures,
  children,
}: Readonly<{ id: string; pictures: Pictures; children: string }>) => {
  const over = useMemo(() => overPerson({ kind: "guest", id }), [id])
  return (
    <Floating pictures={pictures} by={over}>
      <p className="town-wants note">{children}</p>
    </Floating>
  )
}
