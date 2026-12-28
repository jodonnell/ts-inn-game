import type { Held } from "@/src/outside/combat/sim/raid/kit"
import type { WareId } from "@/src/outside/town/sim/gives"
import type { Locale } from "@/src/shared/ui/locale"
import type { Offer } from "../sim/bench"

/* What is written on the panel of who makes things at the inn. */

export type BenchWords = Readonly<{
  title: (name: string) => string
  mend: string
  mended: string
  /** What is called more shortly here than at the front door. */
  wares: Readonly<Partial<Record<WareId, string>>>
  plate: string
  rounds: (many: number) => string
  guns: Readonly<Record<Held, string>>
  /** What each step makes of a gun, in a few words. */
  steps: Readonly<Record<Held, readonly string[]>>
  /** How far a gun is, for who can't see the marks. */
  stepsOf: (done: number, all: number) => string
  isDone: string
  /** Of what all have of already. */
  isOwned: string
  again: string
  lacks: Readonly<
    Record<NonNullable<Exclude<Offer["lacks"], "nothing">>, string>
  >
  youHave: (many: number) => string
  /** To pay with. */
  has: (money: number, metal: number) => string
  /** What it costs, if that is nothing. */
  free: string
  make: string
}>

export const BENCH_WORDS: Readonly<Record<Locale, BenchWords>> = {
  en: {
    title: (name) => `${name}'s workbench`,
    mend: "Mend your blue heart",
    mended: "It is as good as new",
    wares: { plate: "Second plate" },
    plate: "One more blue heart for everybody",
    rounds: (many) => `${many} more of them`,
    guns: {
      ...{ pistol: "Pistols", knife: "Knives" },
      ...{ shotgun: "Your shotgun", nailer: "Your nail gun" },
    },
    steps: {
      pistol: ["Larger magazine", "Loaded sooner", "Silencer"],
      shotgun: ["Four shells in it", "Loaded sooner", "Reaches further"],
      nailer: ["Seven nails in it", "Loaded sooner", "One nail for two"],
      knife: ["Lighter, and quicker"],
    },
    stepsOf: (done, all) => `${done} of ${all} steps`,
    isDone: "There is nothing left to better",
    isOwned: "Everybody has one",
    again: "Again, for half",
    lacks: {
      money: "Not enough money",
      metal: "Not enough scrap metal",
      need: "You have plenty",
    },
    youHave: (many) => `You have ${many}`,
    has: (money, metal) => `You have $${money} and ${metal} × scrap metal`,
    free: "For nothing",
    make: "have it made",
  },
  es: {
    title: (name) => `El taller de ${name}`,
    mend: "Arreglar tu corazón azul",
    mended: "Queda como nuevo",
    wares: { plate: "Segunda plancha" },
    plate: "Un corazón azul más para todos",
    rounds: (many) => `${many} más`,
    guns: {
      ...{ pistol: "Pistolas", knife: "Cuchillos" },
      ...{ shotgun: "Tu escopeta", nailer: "Tu clavadora" },
    },
    steps: {
      pistol: ["Cargador más grande", "Se carga antes", "Silenciador"],
      shotgun: ["Le caben cuatro", "Se carga antes", "Llega más lejos"],
      nailer: ["Le caben siete", "Se carga antes", "Un clavo para dos"],
      knife: ["Más ligero y más rápido"],
    },
    stepsOf: (done, all) => `${done} de ${all} pasos`,
    isDone: "Ya no se puede mejorar",
    isOwned: "Todos la tienen ya",
    again: "Otra vez, por la mitad",
    lacks: {
      money: "No hay bastante dinero",
      metal: "No hay bastante chatarra",
      need: "Tienes de sobra",
    },
    youHave: (many) => `Tienes ${many}`,
    has: (money, metal) => `Tienes $${money} y ${metal} × chatarra`,
    free: "Gratis",
    make: "encargarlo",
  },
}
