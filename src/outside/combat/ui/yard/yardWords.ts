import type { Blue } from "@/src/outside/combat/sim/yard/state"
import type { Locale } from "@/src/shared/ui/locale"

/* All that is said and written in the yard. It is kept apart from the words of the inn. */

export type LineKind =
  | ("runner" | "spitter" | "last" | "shout")
  // Only where one goes out
  | ("hider" | "caller" | "wonders" | "calls")

type YardWords = Readonly<{
  wave: (number: number) => string
  lastWave: string
  lastName: string
  lost: string
  won: string
  again: string
  wait: string
  /** By the key or the button that is held for it. */
  help: (key: string) => string
  helped: string
  loading: string
  hearts: (left: number, most: number, blue?: Blue) => string
  rounds: (left: number, most: number) => string
  friend: string
  keys: readonly (readonly [string, string])[]
}>

export const LINES: Readonly<
  Record<Locale, Readonly<Record<LineKind, readonly string[]>>>
> = {
  en: {
    runner: [
      "Is breakfast... still on...",
      "I asked for... a late check-out...",
      "My key card... stopped working...",
      "Eleven o'clock... is not... morning...",
      "Where is... the shuttle...",
      "I never touched... the minibar...",
      "One more... night...",
      "Somebody took... my towel...",
    ],
    spitter: [
      "This coffee... is cold...",
      "Two stars... two...",
      "There is a hair... in my...",
      "I'd like to speak... to the manager...",
      "The soup... was sour...",
      "Do you call this... orange juice...",
      "I shall write... a review...",
      "The pillows... too soft...",
    ],
    last: [
      "I have been here... since 1974...",
      "Put it... on my room...",
      "I know... the owner...",
      "What... bill...",
    ],
    shout: ["Excuse me!!", "Hello?!", "Service!!", "HEY!"],
    hider: [
      "Mine... all mine...",
      "Nobody touches... the luggage...",
      "Is there... a porter...",
      "Seven pieces... seven...",
    ],
    caller: [
      "Who is... in charge here...",
      "I want... a name...",
      "This is... unacceptable...",
      "My husband... is a lawyer...",
    ],
    calls: ["MANAGER!!", "I WANT THE MANAGER!!", "OVER HERE!! HERE!!"],
    wonders: ["Hm?", "Is somebody... there?", "Room service?", "Hello...?"],
  },
  es: {
    runner: [
      "¿Aún hay... desayuno...?",
      "Yo pedí... salir más tarde...",
      "Mi tarjeta... no abre...",
      "Las once... no es... por la mañana...",
      "¿Y el autobús... al aeropuerto...?",
      "Yo no toqué... el minibar...",
      "Una noche... más...",
      "Alguien tiene... mi toalla...",
    ],
    spitter: [
      "Este café... está frío...",
      "Dos estrellas... dos...",
      "Hay un pelo... en mi...",
      "Quiero hablar... con el encargado...",
      "La sopa... estaba agria...",
      "¿A esto lo llaman... zumo...?",
      "Voy a escribir... una reseña...",
      "Las almohadas... muy blandas...",
    ],
    last: [
      "Llevo aquí... desde 1974...",
      "Cárguelo... a mi habitación...",
      "Conozco... al dueño...",
      "¿Qué... cuenta...?",
    ],
    shout: ["¡¡Oiga!!", "¡¿Hola?!", "¡¡Servicio!!", "¡EH!"],
    hider: [
      "Es mío... todo mío...",
      "El equipaje... no se toca...",
      "¿No hay... un mozo...?",
      "Siete bultos... siete...",
    ],
    caller: [
      "¿Quién manda... aquí...?",
      "Quiero... un nombre...",
      "Esto es... inaceptable...",
      "Mi marido... es abogado...",
    ],
    calls: ["¡¡ENCARGADO!!", "¡¡QUE VENGA EL ENCARGADO!!", "¡¡AQUÍ!! ¡¡AQUÍ!!"],
    wonders: [
      "¿Eh?",
      "¿Hay... alguien?",
      "¿Servicio de habitaciones?",
      "¿Hola...?",
    ],
  },
}

export const YARD_WORDS: Readonly<Record<Locale, YardWords>> = {
  en: {
    wave: (number) => `Wave ${number}`,
    lastWave: "The last guest",
    lastName: "Has never checked out",
    lost: "You have been checked out",
    won: "Everybody has checked out",
    again: "Shoot, or press any key, to start again",
    wait: "Somebody can still help you up",
    help: (key) => `Hold ${key} to help them up`,
    helped: "Up you get",
    loading: "Reloading",
    hearts: (left, most, blue) =>
      `${left} of ${most} hearts${blue ? `, ${blue.left} of ${blue.most} blue` : ""}`,
    rounds: (left, most) => `${left} of ${most} rounds`,
    friend: "The other",
    keys: [
      ["WASD", "walk"],
      ["Mouse", "aim and shoot"],
      ["Space / right button", "roll"],
      ["R", "reload"],
    ],
  },
  es: {
    wave: (number) => `Oleada ${number}`,
    lastWave: "El último huésped",
    lastName: "Nunca dejó la habitación",
    lost: "Ha dejado usted el hotel",
    won: "Todos han dejado el hotel",
    again: "Dispara, o pulsa una tecla, para empezar de nuevo",
    wait: "Aún pueden ayudarte a levantarte",
    help: (key) => `Mantén ${key} para levantar a quien ha caído`,
    helped: "¡Arriba!",
    loading: "Recargando",
    hearts: (left, most, blue) =>
      `${left} de ${most} corazones${blue ? `, ${blue.left} de ${blue.most} azules` : ""}`,
    rounds: (left, most) => `${left} de ${most} balas`,
    friend: "Tu pareja",
    keys: [
      ["WASD", "andar"],
      ["Ratón", "apuntar y disparar"],
      ["Espacio / botón derecho", "rodar"],
      ["R", "recargar"],
    ],
  },
}
