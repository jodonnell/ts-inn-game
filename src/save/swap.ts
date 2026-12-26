import { isLooseGoose } from "@/src/sim/goose"
import type { GameState, KeyHolder, Person, Whereabouts } from "@/src/sim/state"

/**
 * The same game with its two players the other way round: each has the other's
 * id and turn, and is where they were, with what they had. So whoever keeps it
 * is its first player.
 */
export const swapPlayers = (state: GameState): GameState => {
  const [one, two] = state.players
  /** Sally keeps what she has. */
  const other = (id: string) =>
    id === one.id ? two.id : id === two.id ? one.id : id
  const carriedBy = <T extends Whereabouts>(at: T): T =>
    at.kind === "carried" ? { ...at, by: other(at.by) } : at
  const swappedAll = <T extends Whereabouts>(
    things: Readonly<Record<string, T>>,
  ): Readonly<Record<string, T>> =>
    Object.fromEntries(
      Object.entries(things).map(([id, at]) => [id, carriedBy(at)]),
    )
  const swapped = (holder: KeyHolder): KeyHolder =>
    holder === "rack" || holder.kind === "guest"
      ? holder
      : { ...holder, id: other(holder.id) }
  const swappedPerson = <T extends Person | undefined>(who: T): T =>
    who?.kind === "player" ? { ...who, id: other(who.id) } : who
  const {
    goose,
    grudge,
    choir,
    dog,
    wedding,
    walker,
    strayBob,
    snowFight,
    seance,
    toddler,
    brokenBed,
  } = state
  return {
    ...state,
    brokenBed: brokenBed && {
      ...brokenBed,
      heldBy: brokenBed.heldBy.map(other),
    },
    goose: isLooseGoose(goose)
      ? {
          ...goose,
          ...(goose.after && { after: swappedPerson(goose.after) }),
          ...(goose.last && { last: swappedPerson(goose.last) }),
        }
      : goose,
    grudge: grudge && swappedPerson(grudge),
    // Whom somebody with the hiccups has seen: see hiccups.ts
    guests: state.guests.map((guest) =>
      guest.hiccups
        ? {
            ...guest,
            hiccups: {
              ...guest.hiccups,
              seen: guest.hiccups.seen.map((each) => ({
                ...each,
                player: other(each.player),
              })),
            },
          }
        : guest,
    ),
    ...(choir && {
      choir: {
        ...choir,
        singers: choir.singers.map((each) =>
          each.after === undefined
            ? each
            : { ...each, after: other(each.after) },
        ),
      },
    }),
    ...(dog?.leader !== undefined && {
      dog: { ...dog, leader: other(dog.leader) },
    }),
    ...(wedding?.ringBy !== undefined && {
      wedding: { ...wedding, ringBy: other(wedding.ringBy) },
    }),
    ...(walker?.by !== undefined && {
      walker: { ...walker, by: other(walker.by) },
    }),
    ...(strayBob?.by !== undefined && {
      strayBob: { ...strayBob, by: other(strayBob.by) },
    }),
    // Those who come in from the street keep what they have thrown.
    ...(snowFight && {
      snowFight: {
        ...snowFight,
        balls: snowFight.balls.map((ball) => ({
          ...ball,
          by: other(ball.by),
        })),
      },
    }),
    ...(seance?.teeth.by !== undefined && {
      seance: {
        ...seance,
        teeth: { ...seance.teeth, by: other(seance.teeth.by) },
      },
    }),
    ...(toddler?.by !== undefined && {
      toddler: { ...toddler, by: other(toddler.by) },
    }),
    keys: Object.fromEntries(
      Object.entries(state.keys).map(([room, holder]) => [
        room,
        swapped(holder),
      ]),
    ),
    litter: swappedAll(state.litter),
    bags: swappedAll(state.bags),
    towels: swappedAll(state.towels),
    cups: swappedAll(state.cups),
    trays: swappedAll(state.trays),
    buckets: swappedAll(state.buckets),
    keepsakes: swappedAll(state.keepsakes),
    linen: swappedAll(state.linen),
    luggage: swappedAll(state.luggage),
    cart: state.cart && carriedBy(state.cart),
    ...(state.valuer?.here?.shown && {
      valuer: {
        ...state.valuer,
        here: {
          ...state.valuer.here,
          shown: {
            ...state.valuer.here.shown,
            by: other(state.valuer.here.shown.by),
          },
        },
      },
    }),
    oldKeys: swappedAll(state.oldKeys),
    numbers: swappedAll(state.numbers),
    players: [
      { ...two, id: one.id },
      { ...one, id: two.id },
    ],
  }
}
