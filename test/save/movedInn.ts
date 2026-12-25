import { quietPlan as innPlan } from "../quietInn"
import { bagSizeOf } from "@/src/sim/litter"
import { luggageSizeOf } from "@/src/sim/luggage"
import { CONFIG } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import {
  middleOf,
  roomAt,
  type Place,
  type Point,
  type World,
} from "@/src/sim/world"
import { buildWorld } from "@/src/sim/buildWorld"

/** The inn with its rooms as they are, but where these say, in tiles. */
export const innWith = (at: Readonly<Record<string, Point>>): World =>
  buildWorld({
    ...innPlan,
    rooms: Object.fromEntries(
      Object.entries(innPlan.rooms).map(([name, room]) => [
        name,
        { ...room, at: at[name] ?? room.at },
      ]),
    ),
  })

/** The inn with every room in it moved by so many tiles. */
export const innMovedBy = ({ x, y }: Point): World =>
  innWith(
    Object.fromEntries(
      Object.entries(innPlan.rooms).map(([name, room]) => [
        name,
        { x: room.at.x + x, y: room.at.y + y },
      ]),
    ),
  )

/** Every door of an inn, closed. */
export const closedDoorsOf = ({ rooms }: World): GameState["doors"] =>
  Object.fromEntries(
    Object.values(rooms).flatMap(({ doors }) =>
      doors.map(({ id }) => [id, false]),
    ),
  )

/**
 * The same game in another inn, with everybody, all mud and all that lies on a
 * floor in the same spot of the same room. Mud and things are in the room their
 * middle is in. The doors are the other inn's: those it has that the game
 * didn't are closed.
 */
export const movedInto = (
  from: World,
  to: World,
  state: GameState,
): GameState => {
  const moved = <T extends Place>(thing: T, at: Point = thing): T => {
    const room = roomAt(from, at)
    const [was, is] = [from.rooms[room], to.rooms[room]]
    return { ...thing, x: thing.x - was.x + is.x, y: thing.y - was.y + is.y }
  }
  return {
    ...state,
    doors: Object.fromEntries(
      Object.keys(closedDoorsOf(to)).map((id) => [
        id,
        state.doors[id] === true,
      ]),
    ),
    players: state.players.map((player) => ({
      ...player,
      place: moved(player.place),
    })),
    guests: state.guests.map((guest) => ({
      ...guest,
      place: moved(guest.place),
    })),
    bus: state.bus && {
      ...state.bus,
      riders: state.bus.riders.map((rider) => ({
        ...rider,
        place: moved(rider.place),
      })),
    },
    maid: {
      ...state.maid,
      ...(state.maid.here && {
        here: { ...state.maid.here, place: moved(state.maid.here.place) },
      }),
    },
    ...(state.handyman?.here && {
      handyman: {
        ...state.handyman,
        here: {
          ...state.handyman.here,
          place: moved(state.handyman.here.place),
        },
      },
    }),
    mud: state.mud.map((mud) => moved(mud, middleOf(mud))),
    litter: Object.fromEntries(
      Object.entries(state.litter).map(([id, at]) => {
        if (at.kind !== "floor") return [id, at]
        const { width, height } = Object.values(from.rooms)
          .flatMap(({ litter }) => litter)
          .find((thing) => thing.id === id)!
        return [id, moved(at, middleOf({ ...at, width, height }))]
      }),
    ),
    bags: Object.fromEntries(
      Object.entries(state.bags).map(([id, at]) => {
        if (at.kind !== "floor") return [id, at]
        return [id, moved(at, middleOf({ ...at, ...bagSizeOf(id, CONFIG) }))]
      }),
    ),
    towels: Object.fromEntries(
      Object.entries(state.towels).map(([id, at]) => {
        if (at.kind !== "floor") return [id, at]
        return [id, moved(at, middleOf({ ...at, ...CONFIG.towel.size }))]
      }),
    ),
    luggage: Object.fromEntries(
      Object.entries(state.luggage).map(([id, at]) => {
        if (at.kind !== "floor") return [id, at]
        const size = luggageSizeOf(id, CONFIG)
        return [id, moved(at, middleOf({ ...at, ...size }))]
      }),
    ),
    cart:
      state.cart?.kind === "floor"
        ? moved(
            state.cart,
            middleOf({ ...state.cart, ...CONFIG.luggage.cart.size }),
          )
        : state.cart,
    cups: Object.fromEntries(
      Object.entries(state.cups).map(([id, at]) => {
        if (at.kind !== "floor") return [id, at]
        return [id, moved(at, middleOf({ ...at, ...CONFIG.coffee.cupSize }))]
      }),
    ),
  }
}
