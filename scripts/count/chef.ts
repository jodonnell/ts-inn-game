import { bedOf, spotInBed } from "@/src/sim/beds"
import { MINUTES_PER_DAY } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { gameFrom } from "@/src/sim/laterDay"
import { amountFor } from "@/src/sim/money"
import { coursesOn } from "@/src/sim/menu"
import { randomBelow, seedRandom } from "@/src/shared/sim/random"
import { coursesOf } from "@/src/sim/recipes"
import { innWorld as inn } from "@/src/sim/rooms"
import type { Breakfast, Dish, GameState, Guest, MenuId } from "@/src/sim/state"
import { starsOf } from "@/src/sim/stays"
import { withKitchen } from "@/src/sim/tryingOut"
import { PLAYERS as SEATS } from "@/src/shared/session/together"
import { Bot } from "./bot"
import { playDay, PLAYERS, type Meals, type PlayerKind } from "./games"

/*
 * What the chef is worth on one day: the same morning is played with and without him, in an
 * inn whose rooms are all taken, with so many breakfasts ordered. Nobody checks out on it, and
 * nothing goes wrong. What counts is what all guests would pay by the evening: their night by
 * their stars, and what they ate.
 *
 * It is a wage that makes him worth it, so it isn't taken off.
 */

/** What can be ordered with so much on the menu, what is ordered twice as often listed twice. */
const dishesOf = (menu: readonly MenuId[]): readonly Dish[] => {
  const courses = coursesOn(
    { menu: Object.fromEntries(menu.map((id) => [id, 0])) },
    DAY,
    CONFIG,
  )
  return CONFIG.dishes
    .filter(({ what }) => what.every((course) => courses.includes(course)))
    .flatMap(({ what, times = 1 }) => Array.from({ length: times }, () => what))
}
const DAY = 4

/** The wings that the inn has grown by. */
export const WINGS = Object.fromEntries(
  Object.entries(inn.wings ?? {})
    .filter(([, { guestRooms }]) =>
      guestRooms.every((room) => Object.hasOwn(inn.guestRooms, room)),
    )
    .map(([name]) => [name, { opensOn: 1, isOpen: true as const }]),
)

/** The morning of a day on which every room is taken, and so many want breakfast. */
export const morningWith = (
  seed: number,
  orders: number,
  isChefIn: boolean,
  menu: readonly MenuId[] = [],
): GameState => {
  const dishes = dishesOf(menu)
  const midnight = DAY * MINUTES_PER_DAY
  return gameFrom(
    inn,
    { seed, players: [SEATS[1]] },
    midnight + CONFIG.chef.comes,
    (morning) => {
      const [first] = morning.guests
      let random = seedRandom(seed * 101)
      const draw = (below: number) => {
        const { value, random: next } = randomBelow(random, below)
        random = next
        return value
      }
      const taken = Object.keys(inn.guestRooms)
        .map((room) => ({ room, order: draw(1000) }))
        .toSorted((one, other) => one.order - other.order)
      const { from, to } = CONFIG.breakfast.by
      const times = Math.ceil((to - from) / CONFIG.breakfast.every)
      const guests = taken.map(({ room }, i): Guest => {
        const there = morning.guests.find((each) => each.room === room)
        const dish = dishes[draw(dishes.length)]
        const isThirsty =
          menu.includes("juice") && draw(100) < (CONFIG.beside.juice ?? 0)
        const breakfast: Breakfast = {
          what: isThirsty ? [...coursesOf(dish), "juice"] : dish,
          by: midnight + from + CONFIG.breakfast.every * draw(times),
        }
        return {
          ...(there ?? {
            ...{ ...first, id: `sleeper-${room}-1`, room },
            place: spotInBed(bedOf(inn, room)!, 0),
          }),
          // Nobody is out by day, so that all are asked for the same.
          purpose: "rest",
          ...(i < orders && { breakfast }),
        }
      })
      const state = withKitchen(inn, { ...morning, guests })
      return {
        ...{ ...state, closedRooms: [], wings: WINGS },
        kitchen: {
          ...state.kitchen!,
          ...(menu.length > 0 && {
            menu: Object.fromEntries(menu.map((id) => [id, 0])),
          }),
        },
        troubles: { ...state.troubles, day: DAY },
        ...(isChefIn && { chef: { hired: [DAY] } }),
      }
    },
    CONFIG,
  )
}

type Worth = Readonly<{
  /** What the nights are worth by the stars, and what was eaten. */
  nights: number
  eaten: number
  meals: Meals
}>

const dayWith = (
  kind: PlayerKind,
  seed: number,
  orders: number,
  isChefIn: boolean,
  menu: readonly MenuId[],
): Worth => {
  const begun = morningWith(seed, orders, isChefIn, menu)
  const bot = new Bot(PLAYERS[kind], seed * 31, CONFIG)
  const { state, meals } = playDay(begun, [bot], seed, CONFIG)
  const sum = (of: (guest: Guest) => number) =>
    state.guests
      .filter(({ id }) => id.startsWith("sleeper-"))
      .reduce((all, guest) => all + of(guest), 0)
  return {
    nights: sum((guest) =>
      guest.room === null
        ? 0
        : amountFor(
            CONFIG.roomPrices[guest.room],
            starsOf(guest, CONFIG),
            CONFIG,
          ),
    ),
    eaten: sum(({ ate }) => ate?.costs ?? 0),
    meals,
  }
}

const mean = (all: readonly number[]) =>
  all.reduce((sum, each) => sum + each, 0) / all.length
const errorOf = (all: readonly number[]) =>
  Math.sqrt(
    all.reduce((sum, each) => sum + (each - mean(all)) ** 2, 0) /
      Math.max(1, all.length - 1) /
      all.length,
  )

/** A line for each number of orders: the day without him, with him, and the difference. */
export const printChef = (
  kinds: readonly PlayerKind[],
  counts: readonly number[],
  seeds: readonly number[],
  menu: readonly MenuId[],
) => {
  const rooms = Object.keys(inn.guestRooms).length
  const heads = ["eaten", "good", "nights", "| eaten", "good", "nights"]
  const pad = (text: string | number) => String(text).padStart(9)
  for (const kind of kinds) {
    console.log(`\n${kind}, ${rooms} rooms, ${seeds.length} days each`)
    console.log(
      ["orders", ...heads, "| more", "+-", "of meals"].map(pad).join(""),
    )
    for (const orders of counts.filter((each) => each <= rooms)) {
      const pairs = seeds.map((seed) =>
        [false, true].map((isIn) => dayWith(kind, seed, orders, isIn, menu)),
      )
      const cells = [0, 1].flatMap((i) => [
        mean(pairs.map((pair) => pair[i].eaten)).toFixed(0),
        mean(pairs.map((pair) => pair[i].meals.good ?? 0)).toFixed(1),
        mean(pairs.map((pair) => pair[i].nights)).toFixed(0),
      ])
      const more = pairs.map(
        ([out, there]) => there.eaten + there.nights - out.eaten - out.nights,
      )
      const ofMeals = pairs.map(([out, there]) => there.eaten - out.eaten)
      console.log(
        [
          ...[orders, ...cells, mean(more).toFixed(0)],
          ...[errorOf(more).toFixed(0), mean(ofMeals).toFixed(0)],
        ]
          .map(pad)
          .join(""),
      )
    }
  }
}
