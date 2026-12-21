import { innWorld } from "@/src/sim/rooms"
import { inRoom } from "../places"
import { closedDoorsOf } from "./movedInn"

type Old = Readonly<{ map: string; x: number; y: number }>
type OldState = Readonly<{
  players: readonly Readonly<{ place: Old }>[]
  guests: readonly Readonly<{ place: Old }>[]
  mud: readonly Old[]
}>

/** A state saved when each room was a map of its own, as it is in the inn. */
export const inOneInn = <T extends OldState>(state: T) => {
  const moved = ({ map, ...point }: Old) => inRoom(map, point)
  return {
    ...state,
    // As saves of version 3 and before had no doors, all are closed.
    doors: closedDoorsOf(innWorld),
    players: state.players.map((player) => ({
      ...player,
      place: moved(player.place),
    })),
    guests: state.guests.map((guest) => ({
      ...guest,
      place: moved(guest.place),
    })),
    mud: state.mud.map((mud) => {
      const { map: _, ...rest } = mud
      void _
      return { ...rest, ...moved(mud) }
    }),
  }
}
