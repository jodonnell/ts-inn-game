import type { LetterId } from "@/src/sim/stories/letters"
import { bankLettersEn } from "@/src/ui/words/bankLetters"
import { describe, expect, it } from "vitest"
import { es as spanish } from "@/src/ui/words/es"
import { CHOIR_SONG } from "@/src/sim/choir"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { DIALOGUE, type KindWordId, type LineId } from "@/src/sim/dialogue"
import { OUTBURSTS } from "@/src/sim/intruding"
import { NO_COFFEE, PRAISES } from "@/src/sim/coffee"
import { MINDS } from "@/src/sim/minding"
import { innItemsIn } from "@/src/sim/shop"
import type { Wrong } from "@/src/sim/state"
import { WOKEN_BY_CLOCK } from "@/src/sim/alarmClocks"
import { SONG, WOKEN_BY_NOISE } from "@/src/sim/singing"
import { clockAt } from "@/src/sim/clock"
import { PHRASE_MS, TUNE_MS } from "@/src/ui/voice"
import { STAFF_TEXTS } from "@/src/ui/StaffTexts"
import {
  CODE_PROBLEM_IDS,
  createWords,
  FRIEND_IDS,
  localeOf,
  LOCALES,
  LONGEST_LETTER,
  LONGEST_SENTENCE,
  MENU_IDS,
  PROBLEM_IDS,
  SAVE_PROBLEM_IDS,
} from "@/src/ui/words"
import { sentenceSteps } from "@/src/sim/speech"

const ALL_LAUNDRY = [
  ...(["usedLinen", "wetLinen", "cleanLinen"] as const),
  ...(["usedTowels", "wetTowels"] as const),
]
const LUGGAGE = ["suitcase", "holdall"] as const
/** All that E does with the linen of beds, from the bed to the shelves. */
const ALL_LINEN_TAPS = [
  ...(["stripBed", "needsLinen"] as const),
  ...(["takeUsedTowels", "hangTowels", "needsTowels"] as const),
  ...(["washLinen", "swapWash", "takeWash"] as const),
  ...(["dryLinen", "swapDry", "takeDry"] as const),
  ...(["shelveLinen", "takeLinen", "notClean", "noneClean"] as const),
]

/** What E does with clean sheets for a guest who has called for them. */
const FOR_GUESTS = ["giveSheets", "leaveSheets"] as const

const ABOUT = {
  ...({ bill: 50, night: 50, wrong: "bed", room: "3", envied: "2" } as const),
}
const OTHER = { room: "3", price: 50 }
const lineIds = Object.keys(DIALOGUE) as LineId[]
// A short question has the same answers as its long one.
const choiceIds = [
  ...new Set(
    Object.values(DIALOGUE).flatMap(({ choices }) =>
      choices.map(({ id }) => id),
    ),
  ),
]

describe.each(LOCALES)("the words in %s", (locale) => {
  const words = createWords(locale)

  it("cover every line and choice, each with its own", () => {
    const all = [
      ...lineIds.map((id) => words.line(id, ABOUT)),
      ...choiceIds.map((id) => words.choice(id, OTHER)),
    ]
    expect(new Set(all).size).toBe(lineIds.length + choiceIds.length)
    // A missing one would show its key.
    for (const text of all) expect(text).toMatch(/^\S.+[.?!♪…—]$/)
  })

  it("have letters from the bank, of up to three sentences each, all of which fit", () => {
    const ids = Object.keys(bankLettersEn) as LetterId[]
    // The third is a Wednesday, which is the longest day.
    const letters = ids.map((id) => words.letter({ id, day: 3 }))
    expect(new Set(letters.map(({ text }) => text)).size).toBe(ids.length)
    for (const { text, signed } of letters) {
      expect(text.match(/(?<!\bMr)[.?!](?=\s|$)/g)!.length).toBeLessThanOrEqual(
        3,
      )
      expect(text.length).toBeLessThanOrEqual(LONGEST_LETTER)
      const by = { en: /the bank$|Tull$/i, es: /el banco$|Tull$/i }[locale]
      expect(signed).toMatch(by)
      expect(text).not.toContain("{{")
    }
    const { signed } = words.letter({ id: "cruel1", isSigned: true })
    expect(signed).toMatch(/Tull$/)
  })

  it("have a player say they'll be right with a guest, in a sentence that fits over a head", () => {
    const said = {
      en: "I'll be right with you.",
      es: "Enseguida estoy con usted.",
    }[locale]
    expect(words.choice("rightWithYou", null)).toBe(said)
    expect(said.length).toBeLessThanOrEqual(LONGEST_SENTENCE)
  })

  it("name what it costs to have a guest leave who won't", () => {
    const { pays } = CONFIG.wontLeave
    expect(words.choice("payToGo", null)).toContain(` ${pays} `)
  })

  it("have a player say something kind to a guest, on one line, that can still be read", () => {
    const kind = {
      goodMorning: ["Good morning!", "¡Buenos días!"],
      goodAfternoon: ["Good afternoon!", "¡Buenas tardes!"],
      goodEvening: ["Good evening!", "¡Buenas noches!"],
      haveANiceDay: ["Have a nice day!", "¡Que tenga un buen día!"],
      haveANiceEvening: ["Have a nice evening!", "¡Que pase una buena noche!"],
      sleepWell: ["Sleep well!", "¡Que descanse!"],
      enjoyYourStay: ["Enjoy your stay!", "¡Disfrute de su estancia!"],
      safeTravels: ["Safe travels!", "¡Que tenga un buen viaje!"],
    } as const satisfies Record<KindWordId, readonly string[]>
    for (const [id, said] of Object.entries(kind)) {
      const text = words.choice(id as KindWordId, null)
      expect(text).toBe(said[LOCALES.indexOf(locale)])
      expect(text.length).toBeLessThanOrEqual(LONGEST_SENTENCE)
      const { sentence, answerSteps, stepsPerSecond } = CONFIG
      const typed = text.length * sentence.stepsPerCharacter
      expect(typed).toBeLessThanOrEqual(answerSteps - stepsPerSecond)
    }
    const hint = { en: "Say something kind", es: "Decir algo amable" }[locale]
    expect(words.tap({ kind: "greet" })).toBe(hint)
  })

  it("name the price of a room as it is offered", () => {
    const { "room-5": one, "room-1": two } = CONFIG.roomPrices
    expect(words.choice("offerRoom5", null)).toMatch(
      new RegExp(` 5\\b.*\\. ${one}\\.$`),
    )
    expect(words.choice("offerMaster", null)).toMatch(
      new RegExp(` .+\\. ${two}\\.$`),
    )
    // Or with a better bed in it
    for (const id of ["offerRoom5", "offerMaster"] as const)
      expect(words.choice(id, null, 123)).toMatch(/\. 123\.$/)
    // Any other is offered in the same words.
    const five = { room: "5", price: one }
    expect(words.choice("offerRoom", five)).toBe(
      words.choice("offerRoom5", null),
    )
  })

  it("never ask a guest to wait as a room is offered, which may be ready", () => {
    const offers = ["offerRoom5", "offerRoom", "offerMaster"] as const
    const about = { room: "5", price: 50 }
    const said = [
      ...offers.map((offer) => words.choice(offer, about)),
      ...(["willWait", "willWaitLonger", "choosesMaster"] as const).map(
        (line) => words.line(line, ABOUT),
      ),
    ]
    for (const text of said)
      expect(text).not.toMatch(/can wait|puede esperar|ready|lista/)
  })

  it("have a guest who is walked in on, or woken by a noise or a clock, shout with three marks", () => {
    for (const line of [...OUTBURSTS, ...WOKEN_BY_NOISE, ...WOKEN_BY_CLOCK])
      expect(words.line(line, ABOUT)).toMatch(
        locale === "es" ? /^(¿¿¿.+\?\?\?|¡¡¡.+!!!)$/ : /.(\?\?\?|!!!)$/,
      )
  })

  it("have a guest who may choose name the room that is offered as such", () => {
    const named = { en: "master bedroom", es: "habitación principal" }[locale]
    expect(words.choice("offerMaster", null)).toContain(named)
    expect(words.line("choosesMaster", ABOUT)).toContain(named)
  })

  it("have the text before the game name the one room that is left to clean", () => {
    const { rooms, guestRooms } = innWorld
    const unmade = Object.keys(guestRooms).filter((room) =>
      rooms[room].fixtures.some(({ startsDone }) => !startsDone),
    )
    expect(unmade).toHaveLength(1)
    const { label } = guestRooms[unmade[0]].keySlot
    expect(words.text("sick").match(/\d+/g)).toEqual([label])
    expect(words.choice("offerRoom5", null)).toContain(label)
  })

  it("ask on the door of a guest who has settled in not to disturb them", () => {
    const sign = { en: "Do not disturb", es: "No molestar" }[locale]
    expect(words.doorCards().doNotDisturb).toBe(sign)
  })

  it("ask on the door of a guest who is out to make up their room", () => {
    const { makeUpRoom, doNotDisturb } = words.doorCards()
    const sign = { en: "Make up room", es: "Arreglar cuarto" }[locale]
    expect(makeUpRoom).toBe(sign)
    // In letters as big as those of the other card: they shrink with long words.
    const longest = (text: string) =>
      Math.max(...text.split(" ").map(({ length }) => length))
    expect(longest(makeUpRoom)).toBeLessThanOrEqual(longest(doNotDisturb))
  })

  it("name what a night costs as a guest gets the key of a room", () => {
    for (const line of ["assigned", "assignedToday"] as const)
      for (const night of [90, 100])
        expect(words.line(line, { ...ABOUT, night })).toContain(` ${night} `)
  })

  it("name what the guest pays for their nights as they check out", () => {
    for (const bill of [50, 180])
      expect(words.line("checksOut", { ...ABOUT, bill })).toContain(` ${bill} `)
  })
})

describe.each(LOCALES)("the sentences of guests in %s", (locale) => {
  const words = createWords(locale)
  const wrongs = ["bed", "floor", "both"] as const
  // Every line and each complaint.
  const everySaid = [
    ...lineIds.map((id) => [id, ABOUT] as const),
    ...wrongs.map((wrong) => ["complaint", { ...ABOUT, wrong }] as const),
  ]

  it("each fit on one line over a head", () => {
    for (const [id, about] of everySaid)
      for (const sentence of words.sentences(id, about))
        expect(sentence.length).toBeLessThanOrEqual(LONGEST_SENTENCE)
    expect(words.sentences("needsRoom", ABOUT).length).toBeGreaterThan(1)
  })

  it("are all shown together in the box, as the line was", () => {
    for (const [id, about] of everySaid)
      expect(words.sentences(id, about).join(" ")).toBe(words.line(id, about))
  })

  it("end with what a guest asks, when they want an answer", () => {
    const asks = {
      en: ["Do you have a room?", "I can't sleep in there like that."],
      es: ["¿Tiene una habitación?", "Así no puedo dormir ahí."],
    }[locale]
    expect(words.sentences("needsRoom", ABOUT).at(-1)).toBe(asks[0])
    for (const wrong of wrongs)
      expect(words.sentences("complaint", { ...ABOUT, wrong }).at(-1)).toBe(
        asks[1],
      )
  })
})

it.each<[LineId, string, string]>([
  [
    "needsRoom",
    "That storm flooded the road. I'm soaked through and haven't slept all night. Do you have a room?",
    "La tormenta inundó el camino. Estoy empapado y no he dormido en toda la noche. ¿Tiene una habitación?",
  ],
  [
    "turnedAway",
    "I understand. I'll keep walking and hope somewhere else has space.",
    "Entiendo. Seguiré caminando y espero que haya sitio en otro lugar.",
  ],
  [
    "assigned",
    "Thank you for the key. 50 a night, paid when I check out. I can finally get some rest.",
    "Gracias por la llave. 50 por noche, a pagar cuando me vaya. Por fin podré descansar.",
  ],
  [
    "reassigned",
    "Thank you for the other room. Here is the old key for the rack. I'm glad I can finally rest.",
    "Gracias por la otra habitación. Aquí tiene la llave anterior para el tablero. Por fin podré descansar.",
  ],
])(
  "has a guest say what they need and how they take it: %s",
  (line, ...said) => {
    const words = LOCALES.map(createWords)
    expect(words.map((each) => each.line(line, ABOUT))).toEqual(said)
    expect(words.map((each) => each.guest())).toEqual(["Guest", "Huésped"])
  },
)

it.each([
  [
    "bed",
    "Excuse me, but the bed wasn't made. I can't sleep in there like that.",
    "Disculpe, pero la cama estaba sin hacer. Así no puedo dormir ahí.",
  ],
  [
    "floor",
    "Excuse me, but there was still stuff on the floor. I can't sleep in there like that.",
    "Disculpe, pero había cosas tiradas por el suelo. Así no puedo dormir ahí.",
  ],
  [
    "both",
    "Excuse me, but the bed wasn't made, and there was still stuff on the floor. I can't sleep in there like that.",
    "Disculpe, pero la cama estaba sin hacer y había cosas tiradas por el suelo. Así no puedo dormir ahí.",
  ],
] as const)("has a guest name what was wrong: %s", (wrong, ...complaints) => {
  const about = { ...ABOUT, wrong }
  expect(
    LOCALES.map((each) => createWords(each).line("complaint", about)),
  ).toEqual(complaints)
})

it("has a guest who chose the master bedroom say what they wait for", () => {
  const said = LOCALES.map((each) =>
    createWords(each).line("choosesMaster", ABOUT),
  )
  expect(said).toEqual([
    "How kind of you to ask! Then I'd love the master bedroom. I'll wait here for the key.",
    "¡Qué amable de su parte preguntarme! Entonces me encantaría la habitación principal. Esperaré la llave aquí.",
  ])
})

it("shows what is hummed as notes, for just as long as its tune", () => {
  const hummed = lineIds.filter((id) => DIALOGUE[id].isHummed)
  expect(hummed.length).toBeGreaterThan(1)
  for (const id of hummed) {
    for (const words of LOCALES.map(createWords))
      for (const sentence of words.sentences(id, ABOUT))
        expect(sentence).toMatch(/^♪ [\p{L}, -]+ ♪$/u)
    const steps = DIALOGUE[id].sentences.reduce(
      (sum, each) => sum + sentenceSteps(each, CONFIG),
      0,
    )
    const left = (1000 * steps) / CONFIG.stepsPerSecond - TUNE_MS
    expect(left).toBeGreaterThanOrEqual(0)
    expect(left).toBeLessThan(200)
  }
})

it("shows what is sung as notes, for as long as its phrase of the tune", () => {
  const sung = lineIds.filter((id) => DIALOGUE[id].sung)
  expect(sung).toEqual([
    ...SONG.loudly,
    ...SONG.softly,
    ...CHOIR_SONG,
    "choirThanks",
  ])
  for (const id of sung) {
    for (const words of LOCALES.map(createWords))
      for (const sentence of words.sentences(id, ABOUT))
        expect(sentence).toMatch(/^♪ .+ ♪$/u)
    const steps = DIALOGUE[id].sentences.reduce(
      (sum, each) => sum + sentenceSteps(each, CONFIG),
      0,
    )
    const left = (1000 * steps) / CONFIG.stepsPerSecond - PHRASE_MS
    expect(left).toBeGreaterThanOrEqual(0)
    expect(left).toBeLessThan(800)
  }
})

it("has a singer asked to keep it down, who is sorry", () => {
  const said = LOCALES.map((locale) => {
    const words = createWords(locale)
    const hint = words.tap({ kind: "hush" })
    return [
      hint,
      words.choice("keepItDown", null),
      words.line("saysSorry", ABOUT),
    ]
  })
  expect(said).toEqual([
    ["Ask them to keep it down", "Shh! People are sleeping.", "Shhh… sorry!"],
    [
      "Pedirle que baje la voz",
      "¡Chis! Hay gente durmiendo.",
      "Shhh… ¡perdón!",
    ],
  ])
})

it("has a player tell the time to who is an hour early", () => {
  const said = LOCALES.map((locale) => {
    const words = createWords(locale)
    return [
      words.tap({ kind: "tellTime" }),
      words.choice("clocksWentBack", null),
      words.line("upSinceFiveTwice", ABOUT),
    ]
  })
  expect(said).toEqual([
    [
      "Tell them the time",
      "The clocks went back an hour!",
      "I've been up since five. Twice.",
    ],
    [
      "Decirle qué hora es",
      "¡Han atrasado una hora los relojes!",
      "Llevo en pie desde las cinco. Dos veces.",
    ],
  ])
})

it("has a player see off a mouse that they got out of the inn", () => {
  expect(
    LOCALES.map((each) => createWords(each).choice("andStayOut", null)),
  ).toEqual(["And stay out!", "¡Y no vuelvas!"])
})

it("has a player call after the garbage truck, and Sally remind them of it", () => {
  const all = LOCALES.map(createWords)
  expect(all.map((each) => each.choice("waitOneMore", null))).toEqual([
    ...["Wait! There's one more!", "¡Espere! ¡Queda una más!"],
  ])
})

it("has a player know what to do when the lights go out", () => {
  expect(
    LOCALES.map((each) => createWords(each).choice("theLights", null)),
  ).toEqual(["The lights! …The fuse box!", "¡La luz! …¡Los fusibles!"])
})

it("has a player know how far the hot water goes, and tell who may shower", () => {
  const said = LOCALES.map((each) =>
    (["hotWaterForTwo", "mayShower", "notYet"] as const).map((id) =>
      createWords(each).choice(id, null),
    ),
  )
  expect(said).toEqual([
    [
      "Hot water for two showers at a time!",
      "Go ahead, it's your turn!",
      "Not yet. Wait a little, please.",
    ],
    [
      "¡Solo hay agua caliente para dos duchas!",
      "¡Adelante, le toca a usted!",
      "Todavía no. Espere un poco, por favor.",
    ],
  ])
  for (const text of said.flat())
    expect(text.length).toBeLessThanOrEqual(LONGEST_SENTENCE)
})

it("has a player know where smoke comes from", () => {
  expect(
    LOCALES.map((each) => createWords(each).choice("theChimney", null)),
  ).toEqual(["Smoke! …The chimney!", "¡Humo! …¡La chimenea!"])
})

it("has a player know what they think of children", () => {
  expect(
    LOCALES.map((each) => createWords(each).choice("neverAgain", null)),
  ).toEqual(["Never. Again.", "Nunca. Más."])
})

it("has a player know the goose again, and what keeps it out", () => {
  const said = LOCALES.map((each) =>
    (["wasThatAHonk", "itsHerAgain"] as const).map((id) =>
      createWords(each).choice(id, null),
    ),
  )
  expect(said).toEqual([
    ["Was that a HONK? Shut the front door!", "It's her! She remembers me!"],
    [
      "¿Eso ha sido un GRAZNIDO? ¡A cerrar la puerta!",
      "¡Es ella! ¡Se acuerda de mí!",
    ],
  ])
})

it("has a player know how to be rid of a raccoon", () => {
  expect(
    LOCALES.map((each) => createWords(each).choice("openForRaccoon", null)),
  ).toEqual([
    "The front door has to be open!",
    "¡Hay que abrir la puerta de la calle!",
  ])
})

it("has a player whom the goose is after say what it does, and what to do", () => {
  const said = LOCALES.map((each) =>
    (["ouch", "itFollowsMe", "shutTheDoor"] as const).map((id) =>
      createWords(each).choice(id, null),
    ),
  )
  expect(said).toEqual([
    [
      "OWWW! My behind!",
      "It follows me! To the front door!",
      "It's out! Quick, shut the door!",
    ],
    [
      "¡AAAY! ¡Mi trasero!",
      "¡Me sigue! ¡A la puerta de la calle!",
      "¡Está fuera! ¡Rápido, a cerrar la puerta!",
    ],
  ])
})

it("has a guest on the phone say which room they are in, and what they want", () => {
  const said = LOCALES.map((each) =>
    createWords(each).line("asksForTowel", { ...ABOUT, room: "4" }),
  )
  expect(said).toEqual([
    "Hello, I'm in Room 4. Could I get an extra towel?",
    "Hola, llamo de la habitación 4. ¿Podría traerme otra toalla?",
  ])
})

it("has a guest scream about a mouse, and then thank whoever was rid of it", () => {
  const said = LOCALES.map((locale) => {
    const words = createWords(locale)
    return (["mouse", "getItOut", "mouseOut", "mouseOutAtOnce"] as const).map(
      (line) => words.line(line, ABOUT),
    )
  })
  expect(said).toEqual([
    [
      "MOUUUUUUUSE!",
      "GET IT OUT! GET IT OUT!",
      "Is it gone? Finally. Thank you.",
      "You're my hero! I wasn't scared, of course.",
    ],
    [
      "¡UN RATÓÓÓÓÓN!",
      "¡SÁQUELO! ¡SÁQUELO!",
      "¿Se ha ido? Por fin. Gracias.",
      "¡Me ha salvado la vida! Yo no tenía miedo, claro.",
    ],
  ])
})

it("has a guest who minds what lies on the floor say so", () => {
  const said = (locale: "en" | "es") =>
    MINDS.map((line) => createWords(locale).line(line, ABOUT))
  expect(said("en")).toEqual([
    "Is that meant to be lying there?",
    "Somebody could trip over that.",
    "Does nobody tidy up here?",
  ])
  expect(said("es")).toEqual([
    "¿Eso tiene que estar ahí tirado?",
    "Alguien podría tropezar con eso.",
    "¿Aquí nadie recoge nada?",
  ])
})

it("has a guest speak of the coffee, or that there is none", () => {
  const said = (locale: "en" | "es") =>
    [...NO_COFFEE, ...PRAISES].map((line) =>
      createWords(locale).line(line, ABOUT),
    )
  expect(said("en")).toEqual([
    "No coffee? What kind of inn is this?",
    "Empty. Of course it is.",
    "All I wanted was a cup of coffee…",
    "Mmm, that smells good.",
    "Ah, just what I needed.",
  ])
  expect(said("es")).toEqual([
    "¿No hay café? ¿Qué clase de posada es esta?",
    "Vacía. Cómo no.",
    "Yo solo quería una taza de café…",
    "Mmm, qué bien huele.",
    "Ah, justo lo que necesitaba.",
  ])
})

it("has a guest who gets their towel glad of it, but less so if it is late", () => {
  const said = LOCALES.flatMap((each) =>
    (["getsTowel", "getsTowelLate"] as const).map((line) =>
      createWords(each).line(line, ABOUT),
    ),
  )
  expect(said).toEqual([
    "Oh, the towel! Thank you so much.",
    "Oh, the towel. I'd nearly given up on it.",
    "¡Ah, la toalla! Muchísimas gracias.",
    "Ah, la toalla. Ya casi ni la esperaba.",
  ])
})

it("has a guest call about their toilet, and thank who unblocks it", () => {
  const said = LOCALES.map((each) => {
    const words = createWords(each)
    return [
      words.line("saysToiletBlocked", { ...ABOUT, room: "4" }),
      words.choice("seeToIt", null),
      words.line("toiletWorks", ABOUT),
      words.line("toiletWorksLate", ABOUT),
    ]
  })
  expect(said).toEqual([
    [
      "Hello, I'm in Room 4. I'm afraid the toilet is blocked.",
      "Oh dear. I'll see to it.",
      "Oh, it works again! Thank you so much.",
      "Oh, it works again. That took a while.",
    ],
    [
      "Hola, llamo de la habitación 4. Me temo que el váter está atascado.",
      "Vaya. Ahora lo arreglo.",
      "¡Ah, ya funciona! Muchísimas gracias.",
      "Ah, ya funciona. Pues ha tardado lo suyo.",
    ],
  ])
})

it("has a guest call about a full bin, and thank who empties it", () => {
  const said = LOCALES.map((each) => {
    const words = createWords(each)
    return [
      words.line("saysBinIsFull", { ...ABOUT, room: "4" }),
      words.line("getsBinEmptied", ABOUT),
      words.line("getsBinEmptiedLate", ABOUT),
    ]
  })
  expect(said).toEqual([
    [
      "Hello, I'm in Room 4. Could somebody empty my bin?",
      "Oh, much better! Thank you so much.",
      "Oh, the bin. I'd got used to the smell.",
    ],
    [
      "Hola, llamo de la habitación 4. ¿Podrían vaciarme la papelera?",
      "¡Ah, mucho mejor! Muchísimas gracias.",
      "Ah, la papelera. Ya me había hecho al olor.",
    ],
  ])
})

it("has a guest call about a cobweb, and thank who sweeps it", () => {
  const said = LOCALES.map((each) => {
    const words = createWords(each)
    return [
      words.line("saysCobweb", { ...ABOUT, room: "4" }),
      words.line("getsCobwebSwept", ABOUT),
      words.line("getsCobwebSweptLate", ABOUT),
    ]
  })
  expect(said).toEqual([
    [
      "Hello, I'm in Room 4. There's a cobweb over my bed. I can't sleep under that.",
      "Oh, it's gone! I can breathe again.",
      "Oh, it's gone. It had started to feel like family.",
    ],
    [
      "Hola, llamo de la habitación 4. Hay una telaraña sobre mi cama. Así no puedo dormir.",
      "¡Ah, ya no está! Vuelvo a respirar.",
      "Ah, ya no está. Empezaba a ser de la familia.",
    ],
  ])
})

it("has a guest call for clean sheets, and thank who brings them", () => {
  const said = LOCALES.map((each) => {
    const words = createWords(each)
    return [
      words.line("asksForSheets", { ...ABOUT, room: "4" }),
      words.choice("bringSheets", null),
      words.line("getsSheets", ABOUT),
      words.line("getsSheetsLate", ABOUT),
      ...FOR_GUESTS.map((kind) => words.tap({ kind })),
    ]
  })
  expect(said).toEqual([
    [
      "Hello, I'm in Room 4. Could I have clean sheets? Don't ask.",
      "Clean sheets. I won't ask.",
      "Oh, clean sheets! You can have these.",
      "Oh, the sheets. I'd got used to the towels.",
      ...["Swap the sheets for the used ones"],
      ...["Leave the sheets, and take the used ones"],
    ],
    [
      "Hola, llamo de la habitación 4. ¿Me dan sábanas limpias? No pregunte.",
      "Sábanas limpias. No pregunto.",
      "¡Ah, sábanas limpias! Tenga, estas para usted.",
      "Ah, las sábanas. Ya me apañaba con las toallas.",
      ...["Cambiar las sábanas por las usadas"],
      ...["Dejar las sábanas y llevarte las usadas"],
    ],
  ])
})

it("tells what E does with the eggs of the hen", () => {
  const said = LOCALES.map((each) => {
    const words = createWords(each)
    return (["takeEgg", "leaveEggs"] as const).map((kind) =>
      words.tap({ kind }),
    )
  })
  expect(said).toEqual([
    ["Pick up the egg", "Leave the eggs at the desk"],
    ["Recoger el huevo", "Dejar los huevos en el mostrador"],
  ])
})

it("has a guest call because another room got a coffee", () => {
  const about = { ...ABOUT, room: "4", envied: "2" }
  const said = LOCALES.map((each) =>
    createWords(each).line("enviesCoffee", about),
  )
  expect(said).toEqual([
    "Hello, I'm in Room 4. Room 2 got a coffee. I'm not saying anything. " +
      "I'm just calling.",
    "Hola, llamo de la habitación 4. A la 2 le han subido un café. " +
      "Yo no digo nada. Solo llamo.",
  ])
})

it("tells what to do with a bucket, and with what dripped past it", () => {
  const said = LOCALES.map((each) => {
    const words = createWords(each)
    return [
      words.tap({ kind: "pickUp", thing: "bucket" }),
      words.tap({ kind: "putDown", thing: "bucket" }),
      words.tap({ kind: "setBucket" }),
      words.tap({ kind: "emptyBucket" }),
      words.job("puddle"),
      words.working("puddle"),
    ]
  })
  expect(said).toEqual([
    [
      ...["Pick up the bucket", "Put down the bucket"],
      ...["Put the bucket under the leak", "Pour out the water"],
      ...["Mop up the water", "Mopping"],
    ],
    [
      ...["Recoger el cubo", "Dejar el cubo"],
      ...["Poner el cubo bajo la gotera", "Vaciar el cubo"],
      ...["Fregar el agua", "Fregando"],
    ],
  ])
})

it("has a guest call for a coffee, and thank who brings it", () => {
  const said = LOCALES.map((each) => {
    const words = createWords(each)
    return [
      words.line("asksForCoffee", { ...ABOUT, room: "4" }),
      words.choice("bringCoffee", null),
      words.line("getsCoffee", ABOUT),
      words.line("getsCoffeeLate", ABOUT),
      words.tap({ kind: "pourCoffee" }),
      words.tap({ kind: "returnCup" }),
      words.tap({ kind: "giveCoffee" }),
      words.tap({ kind: "leaveCoffee" }),
      words.tap({ kind: "pickUp", thing: "cup" }),
      words.tap({ kind: "putDown", thing: "cup" }),
      words.tap({ kind: "pickUp", thing: "emptyCup" }),
      words.tap({ kind: "putDown", thing: "emptyCup" }),
    ]
  })
  expect(said).toEqual([
    [
      "Hello, I'm in Room 4. Could you bring me up a coffee?",
      "Of course, one coffee coming up.",
      "Ah, my coffee! You're a lifesaver.",
      "Oh, the coffee. It's nearly cold by now.",
      ...["Pour a cup of coffee", "Put the cup back"],
      ...["Hand over the coffee", "Leave the coffee by the bed"],
      ...["Pick up the cup of coffee", "Put down the cup of coffee"],
      ...["Pick up the empty cup", "Put down the empty cup"],
    ],
    [
      "Hola, llamo de la habitación 4. ¿Me podría subir un café?",
      "Claro, ahora le subo uno.",
      "¡Ah, mi café! Me salva usted la vida.",
      "Ah, el café. Ya está casi frío.",
      ...["Servir una taza de café", "Devolver la taza"],
      ...["Entregar el café", "Dejar el café junto a la cama"],
      ...["Recoger la taza de café", "Dejar la taza de café"],
      ...["Recoger la taza vacía", "Dejar la taza vacía"],
    ],
  ])
})

it("has a guest who has settled in speak of no key or money", () => {
  const said = LOCALES.map((each) => createWords(each).line("settledIn", ABOUT))
  expect(said).toEqual([
    "I'm just glad to be out of that storm. Now all I want is to sleep.",
    "Me alegro de estar a salvo de esa tormenta. Ahora solo quiero dormir.",
  ])
})

it("has every line take as long to say as the rules say, in whichever language is slowest", () => {
  const wrongs: readonly Wrong[] = ["bed", "floor", "both"]
  /** Every way a line can be said, as words.ts says it. */
  const aboutsOf = (key: LineId) => {
    if (key === "complaint") return wrongs.map((wrong) => ({ ...ABOUT, wrong }))
    return [50, 180].map((price) => ({ ...ABOUT, bill: price, night: price }))
  }
  const stepsOf = (lengths: readonly number[]) =>
    lengths.reduce((sum, each) => sum + sentenceSteps(each, CONFIG), 0)
  for (const [key, { sentences: lengths }] of Object.entries(DIALOGUE)) {
    const line = key as LineId
    const said = LOCALES.flatMap((locale) =>
      aboutsOf(key as LineId).map((about) =>
        createWords(locale)
          .sentences(line, about)
          .map(({ length }) => length),
      ),
    )
    const slowest = Math.max(...said.map(stepsOf))
    expect(stepsOf(lengths), key).toBe(slowest)
    expect(said, key).toContainEqual(lengths)
  }
})

it("has English and Spanish side by side, each in its own words", () => {
  expect(LOCALES).toEqual(["en", "es"])
  const [en, es] = LOCALES.map(createWords)
  for (const id of lineIds)
    expect(en.line(id, ABOUT)).not.toBe(es.line(id, ABOUT))
})

describe("the words of hints", () => {
  const [en, es] = LOCALES.map(createWords)

  it("name the number of a room that is off its door", () => {
    const kinds = ["takeNumber", "dropNumber", "hangNumber"] as const
    expect(kinds.map((kind) => en.tap({ kind, room: "3" }))).toEqual([
      "Pick up the number 3",
      "Put down the number 3",
      "Hang the number 3 on this door",
    ])
    expect(kinds.map((kind) => es.tap({ kind, room: "3" }))).toEqual([
      "Recoger el número 3",
      "Dejar el número 3",
      "Colgar el número 3 en esta puerta",
    ])
  })

  it("say what a tap does, and with which room", () => {
    expect([
      en.tap({ kind: "talk" }),
      en.tap({ kind: "giveKey", room: "1", isMaster: false }),
      en.tap({ kind: "takeKey", room: "3", isMaster: false }),
      en.tap({ kind: "returnKey", room: "3", isMaster: false }),
      en.tap({ kind: "openDoor" }),
      en.tap({ kind: "closeDoor" }),
      en.tap({ kind: "answerPhone" }),
    ]).toEqual([
      "Talk",
      "Give the Room 1 key",
      "Take the Room 3 key",
      "Put back the Room 3 key",
      "Open the door",
      "Close the door",
      "Answer the phone",
    ])
    expect(es.tap({ kind: "takeKey", room: "3", isMaster: false })).toBe(
      "Tomar la llave de la habitación 3",
    )
    expect([
      es.tap({ kind: "openDoor" }),
      es.tap({ kind: "closeDoor" }),
      es.tap({ kind: "answerPhone" }),
    ]).toEqual(["Abrir la puerta", "Cerrar la puerta", "Contestar el teléfono"])
  })

  it("say what is done with a key on a wrong hook, and to say sorry", () => {
    const kinds = ["takeFromHook", "hangOnHook", "sendWithKey"] as const
    const hintsIn = (words: typeof en) => [
      ...kinds.map((kind) => words.tap({ kind, room: "3", isMaster: false })),
      words.tap({ kind: "apologize" }),
    ]
    expect(hintsIn(en)).toEqual([
      "Take the key from the hook of Room 3",
      "Hang the key on the hook of Room 3",
      "Send them to Room 3 with this key",
      "Say sorry",
    ])
    expect(hintsIn(es)).toEqual([
      "Tomar la llave del gancho de la habitación 3",
      "Colgar la llave en el gancho de la habitación 3",
      "Mandarle a la habitación 3 con esta llave",
      "Pedir perdón",
    ])
  })

  it("say which room is the master bedroom, whatever it has to do with", () => {
    const kinds = ["giveKey", "takeKey", "returnKey"] as const
    const hintsIn = (words: typeof en) =>
      kinds.map((kind) => words.tap({ kind, room: "1", isMaster: true }))
    expect(hintsIn(en)).toEqual([
      "Give the Room 1 key, for the master bedroom",
      "Take the Room 1 key, for the master bedroom",
      "Put back the Room 1 key, for the master bedroom",
    ])
    expect(hintsIn(es)).toEqual([
      "Dar la llave de la habitación 1, la principal",
      "Tomar la llave de la habitación 1, la principal",
      "Devolver la llave de la habitación 1, la principal",
    ])
  })

  it("say what there is to pick up", () => {
    const things = ["towels", "pillow", "bottle", "tray"] as const
    const pickUp = (words: typeof en) =>
      things.map((thing) => words.tap({ kind: "pickUp", thing }))
    expect(pickUp(en)).toEqual([
      "Pick up the towels",
      "Pick up the pillow",
      "Pick up the bottle",
      "Pick up the tray",
    ])
    expect(pickUp(es)).toEqual([
      "Recoger las toallas",
      "Recoger la almohada",
      "Recoger la botella",
      "Recoger la bandeja",
    ])
  })

  it("say what there is to put down, or back where it belongs", () => {
    const hints = (words: typeof en) =>
      (["putDown", "putBack"] as const).map((kind) =>
        words.tap({ kind, thing: "pillow" }),
      )
    expect(hints(en)).toEqual(["Put down the pillow", "Put the pillow back"])
    expect(hints(es)).toEqual([
      "Dejar la almohada",
      "Devolver la almohada a la cama",
    ])
  })

  it("say what else guests leave, and where it goes", () => {
    const rubbish = ["newspaper", "tin", "crisps", "takeaway"] as const
    const things = ["shoe", "sock", "book", "cards"] as const
    const hints = (words: typeof en) => [
      ...[...rubbish, ...things].flatMap((thing) => [
        words.tap({ kind: "pickUp", thing }),
        words.tap({ kind: "putDown", thing }),
      ]),
      ...rubbish.map((thing) => words.tap({ kind: "throwAway", thing })),
      ...things.map((thing) => words.tap({ kind: "tidyAway", thing })),
    ]
    expect(hints(en)).toEqual([
      ...["Pick up the newspaper", "Put down the newspaper"],
      ...["Pick up the empty can", "Put down the empty can"],
      ...["Pick up the crisp packet", "Put down the crisp packet"],
      ...["Pick up the takeaway box", "Put down the takeaway box"],
      ...["Pick up the shoe", "Put down the shoe"],
      ...["Pick up the sock", "Put down the sock"],
      ...["Pick up the book", "Put down the book"],
      ...["Pick up the cards", "Put down the cards"],
      ...["Put the newspaper in the bin", "Put the empty can in the bin"],
      ...["Put the crisp packet in the bin", "Put the takeaway box in the bin"],
      ...["Put the shoe in the wardrobe", "Put the sock in the wardrobe"],
      ...["Put the book on the desk", "Put the cards on the desk"],
    ])
    expect(hints(es)).toEqual([
      ...["Recoger el periódico", "Dejar el periódico"],
      ...["Recoger la lata vacía", "Dejar la lata vacía"],
      ...["Recoger la bolsa de patatas", "Dejar la bolsa de patatas"],
      ...["Recoger la caja de comida", "Dejar la caja de comida"],
      ...["Recoger el zapato", "Dejar el zapato"],
      ...["Recoger el calcetín", "Dejar el calcetín"],
      ...["Recoger el libro", "Dejar el libro"],
      ...["Recoger las cartas", "Dejar las cartas"],
      "Echar el periódico a la papelera",
      "Echar la lata vacía a la papelera",
      "Echar la bolsa de patatas a la papelera",
      "Echar la caja de comida a la papelera",
      "Guardar el zapato en el armario",
      "Guardar el calcetín en el armario",
      "Dejar el libro en el escritorio",
      "Dejar las cartas en el escritorio",
    ])
  })

  it("say what is in a basket, and that no more fits in there", () => {
    const hints = (words: typeof en) => [
      words.tap({ kind: "throwAway", thing: "several" }),
      words.tap({ kind: "tidyAway", thing: "several", into: "wardrobe" }),
      words.tap({ kind: "tidyAway", thing: "several", into: "writing-desk" }),
      words.tap({ kind: "putDown", thing: "basketful" }),
      words.tap({ kind: "basketFull" }),
      words.tap({ kind: "needsHands" }),
    ]
    expect(hints(en)).toEqual([
      "Put the trash in the bin",
      "Put them in the wardrobe",
      "Put them on the desk",
      "Put down all that is in the basket",
      "The basket is full",
      "You need empty hands for that",
    ])
    expect(hints(es)).toEqual([
      "Echar la basura a la papelera",
      "Guardarlos en el armario",
      "Dejarlos en el escritorio",
      "Dejar todo lo que hay en la cesta",
      "La cesta está llena",
      "Para eso necesitas las manos vacías",
    ])
  })

  it("say what there is to put in the bin, and when it is full", () => {
    const hints = (words: typeof en) => [
      ...(["bottle", "tray"] as const).map((thing) =>
        words.tap({ kind: "throwAway", thing }),
      ),
      ...(["bottle", "tray"] as const).map((thing) =>
        words.tap({ kind: "putDown", thing }),
      ),
      words.tap({ kind: "binFull" }),
    ]
    expect(hints(en)).toEqual([
      ...["Put the bottle in the bin", "Put the tray in the bin"],
      ...["Put down the bottle", "Put down the tray"],
      "The bin is full",
    ])
    expect(hints(es)).toEqual([
      ...["Echar la botella a la papelera", "Echar la bandeja a la papelera"],
      ...["Dejar la botella", "Dejar la bandeja"],
      "La papelera está llena",
    ])
  })

  it("say there is a bag to take out of the bin, to put down and to pick up", () => {
    const hints = (words: typeof en) => [
      words.tap({ kind: "takeOut" }),
      words.tap({ kind: "putDown", thing: "bag" }),
      words.tap({ kind: "pickUp", thing: "bag" }),
    ]
    expect(hints(en)).toEqual([
      ...["Take out the bag", "Put down the bag", "Pick up the bag"],
    ])
    expect(hints(es)).toEqual([
      ...["Sacar la bolsa", "Dejar la bolsa", "Recoger la bolsa"],
    ])
  })

  it("say what is done at the big can in the closet, and with its big bag", () => {
    const hints = (words: typeof en) => [
      words.tap({ kind: "putInCan" }),
      words.tap({ kind: "canFull" }),
      words.tap({ kind: "bigBinFull" }),
      words.tap({ kind: "emptyCan" }),
      words.tap({ kind: "putDown", thing: "bigBag" }),
      words.tap({ kind: "pickUp", thing: "bigBag" }),
    ]
    expect(hints(en)).toEqual([
      ...["Put the bag in the trash can", "The trash can is full"],
      "The big bin is full",
      ...["Take out the big bag", "Put down the big bag"],
      "Pick up the big bag",
    ])
    expect(hints(es)).toEqual([
      ...["Echar la bolsa al cubo de basura", "El cubo de basura está lleno"],
      "El contenedor está lleno",
      ...["Sacar la bolsa grande", "Dejar la bolsa grande"],
      "Recoger la bolsa grande",
    ])
  })

  it("tell in How to play of the big can, and how many bags it holds", () => {
    const { canHolds } = CONFIG
    expect(en.menu("cleaning")).toContain(`holds ${canHolds} bags`)
    expect(es.menu("cleaning")).toContain(`caben ${canHolds} bolsas`)
  })

  it("say the towels are put down, or hung back on their rail", () => {
    const hints = (words: typeof en) => [
      words.tap({ kind: "putDown", thing: "towels" }),
      words.tap({ kind: "hangBack" }),
    ]
    expect(hints(en)).toEqual(["Put down the towels", "Hang the towels back"])
    expect(hints(es)).toEqual([
      "Dejar las toallas",
      "Colgar las toallas en el toallero",
    ])
  })

  it("say what is done with a towel from the closet", () => {
    const kinds = (
      ["takeTowel", "returnTowel", "giveTowel", "leaveTowel"] as const
    ).slice()
    expect(kinds.map((kind) => en.tap({ kind }))).toEqual([
      ...["Take a towel", "Put the towel back"],
      ...["Hand over the towel", "Leave the towel on the bed"],
    ])
    const thing = "towel"
    const about = (["putDown", "pickUp"] as const).slice()
    expect(about.map((kind) => en.tap({ kind, thing }))).toEqual([
      ...["Put down the towel", "Pick up the towel"],
    ])
    expect(about.map((kind) => es.tap({ kind, thing }))).toEqual([
      ...["Dejar la toalla", "Recoger la toalla"],
    ])
    expect(kinds.map((kind) => es.tap({ kind }))).toEqual([
      ...["Tomar una toalla", "Devolver la toalla a su sitio"],
      ...["Entregar la toalla", "Dejar la toalla en la cama"],
    ])
  })

  it("say what is done with the linen of a bed", () => {
    const hints = (words: typeof en) => [
      ...ALL_LINEN_TAPS.map((kind) => words.tap({ kind })),
      ...ALL_LAUNDRY.flatMap((thing) => [
        words.tap({ kind: "putDown", thing }),
        words.tap({ kind: "pickUp", thing }),
      ]),
    ]
    expect(hints(en)).toEqual([
      ...["Strip the bed", "It needs clean sheets from the supply closet"],
      ...["Take the used towels", "Hang up clean towels"],
      ...["It needs clean towels from the supply closet"],
      ...["Put it in the washer", "Swap it for the washed laundry"],
      ...["Take the wet laundry out of the washer", "Put it in the dryer"],
      ...["Swap it for the dry laundry"],
      ...["Take the clean laundry out of the dryer"],
      ...["Put the clean sheets back", "Take clean sheets"],
      ...["It has to be washed and dried first"],
      ...["There are no clean ones left"],
      ...["Put down the used sheets", "Pick up the used sheets"],
      ...["Put down the wet sheets", "Pick up the wet sheets"],
      ...["Put down the clean sheets", "Pick up the clean sheets"],
      ...["Put down the used towels", "Pick up the used towels"],
      ...["Put down the wet towels", "Pick up the wet towels"],
    ])
    expect(hints(es)).toEqual([
      ...["Deshacer la cama", "Hacen falta sábanas limpias del almacén"],
      ...["Tomar las toallas usadas", "Colgar toallas limpias"],
      ...["Hacen falta toallas limpias del almacén"],
      ...["Meterla en la lavadora", "Cambiarla por la ropa lavada"],
      ...["Sacar la ropa mojada de la lavadora"],
      ...["Meterla en la secadora", "Cambiarla por la ropa seca"],
      ...["Sacar la ropa limpia de la secadora"],
      ...["Devolver las sábanas limpias a su sitio", "Tomar sábanas limpias"],
      ...["Antes hay que lavarla y secarla", "No queda nada limpio"],
      ...["Dejar las sábanas usadas", "Recoger las sábanas usadas"],
      ...["Dejar las sábanas mojadas", "Recoger las sábanas mojadas"],
      ...["Dejar las sábanas limpias", "Recoger las sábanas limpias"],
      ...["Dejar las toallas usadas", "Recoger las toallas usadas"],
      ...["Dejar las toallas mojadas", "Recoger las toallas mojadas"],
    ])
    expect(
      [en, es].map((words) =>
        words.tap({ kind: "putDown", thing: "linenAndTowels" }),
      ),
    ).toEqual([
      "Put down the sheets and towels",
      "Dejar las sábanas y las toallas",
    ])
  })

  it("tell in how to play that linen is washed, dried and put on the shelves", () => {
    expect(en.menu("cleaning")).toMatch(/washer.*dryer.*shelves/)
    expect(es.menu("cleaning")).toMatch(/lavadora.*secadora.*estantes/)
  })

  it("say the bag goes in the big bin in the street", () => {
    expect(en.tap({ kind: "dump" })).toBe("Throw the bag in the big bin")
    expect(es.tap({ kind: "dump" })).toBe("Tirar la bolsa al contenedor")
  })

  it("say what holding does, how it goes, and what is left", () => {
    const jobs = [
      ...(["mud", "bed", "coffee", "toilet", "fire"] as const),
      ...(["fuses", "douse", "flue", "plug", "cord"] as const),
    ] as const
    expect([en.hold(), es.hold()]).toEqual(["Hold", "Mantén"])
    expect(jobs.map(en.job)).toEqual([
      ...["Clean up the mud", "Make the bed", "Make coffee"],
      ...["Unblock the toilet", "Put wood on the fire"],
      ...["Put the power back on", "Put out the fire", "Clear the chimney"],
      ...["Pull the plug", "Take the washer by its cord"],
    ])
    expect(jobs.map(en.working)).toEqual([
      ...["Cleaning up", "Making the bed", "Making coffee"],
      ...["Unblocking the toilet"],
      ...["Putting wood on the fire", "Seeing to the fuses"],
      ...["Putting out the fire", "Clearing the chimney"],
      ...["Pulling the plug", "Taking the cord"],
    ])
    expect(en.unfinished()).toBe("Unfinished")
  })
})

describe.each(LOCALES)("the texts of the staff in %s", (locale) => {
  const words = createWords(locale)

  it("can be read while it is there, even by a slow reader", () => {
    const count = `${STAFF_TEXTS.sick.from} ${words.text("sick")}`.split(" ")
    const seconds = CONFIG.scene.steps.texts / CONFIG.stepsPerSecond
    expect(count.length / 3).toBeLessThan(seconds)
  })

  it("came shortly before the game starts", () => {
    const { hour, minute } = STAFF_TEXTS.sick.at
    expect(60 * hour + minute).toBeGreaterThan(CONFIG.startMinute - 60)
    expect(60 * hour + minute).toBeLessThan(CONFIG.startMinute)
  })
})

describe("the words of the clock", () => {
  const start = clockAt(0)

  it("read as the weekday, season and day, and a time of 24 hours", () => {
    const { date, time } = createWords("en")
    expect(`${date(start)} ${time(start)}`).toBe("Friday, Spring 13 05:32")
    const words = {
      ...start,
      weekday: "monday",
      season: "fall",
      day: 3,
    } as const
    expect(date(words)).toBe("Monday, Fall 3")
    expect(time({ ...start, hour: 23, minute: 7 })).toBe("23:07")
  })

  it("follow the order of words in Spanish", () => {
    const { date } = createWords("es")
    expect(date(start)).toBe("Viernes, 13 de primavera")
  })
})

it("has every word in both languages, none of them the same", () => {
  const all = LOCALES.map((locale) => {
    const words = createWords(locale)
    const date = (step: number) => words.date(clockAt(step))
    const day = 18000
    return [
      ...[words.guest(), words.talking(), words.needsWebGL()],
      ...[words.hold(), words.unfinished(), words.lost()],
      ...[words.waitingFor(1), words.waitingFor(2)],
      ...[words.taken(1), words.taken(2)],
      ...[words.skip(), words.shout()],
      ...[words.skipWaiting(""), words.skipWaitedFor("")],
      ...[words.skipWaiting("Ana"), words.skipWaitedFor("Ana")],
      ...MENU_IDS.map(words.menu),
      ...PROBLEM_IDS.map((id) => words.problem(id)),
      ...(["gameLost", "gameOver"] as const).flatMap((id) => [
        words.problem(id, true),
        words.problem(id, false),
      ]),
      ...SAVE_PROBLEM_IDS.map(words.saveProblem),
      ...CODE_PROBLEM_IDS.map(words.codeProblem),
      ...CODE_PROBLEM_IDS.map(words.fileProblem),
      ...FRIEND_IDS.map((id) => words.friend(id, "Ana")),
      words.away(),
      words.text("sick"),
      ...(
        [
          ...(["mud", "bed", "coffee", "toilet", "fire", "fuses"] as const),
          ...(["douse", "flue", "looseFuses"] as const),
        ] as const
      ).flatMap((job) => [words.job(job), words.working(job)]),
      ...(
        [
          ...(["talk", "openDoor", "closeDoor", "answerPhone"] as const),
          ...([
            "greet",
            "calm",
            "catch",
            "hush",
            "tellTime",
            "scare",
            "water",
            "search",
          ] as const),
          ...(["takeTeeth", "showTeeth"] as const),
          ...(["throwSnow", "hushFight"] as const),
        ] as const
      ).map((kind) => words.tap({ kind })),
      ...(["giveKey", "takeKey", "returnKey"] as const).flatMap((kind) =>
        [true, false].map((isMaster) =>
          words.tap({ kind, room: "3", isMaster }),
        ),
      ),
      ...(["towels", "pillow", "bottle", "tray"] as const).map((thing) =>
        words.tap({ kind: "pickUp", thing }),
      ),
      ...(["putDown", "putBack"] as const).map((kind) =>
        words.tap({ kind, thing: "pillow" }),
      ),
      ...(["bottle", "tray"] as const).flatMap((thing) => [
        words.tap({ kind: "putDown", thing }),
        words.tap({ kind: "throwAway", thing }),
      ]),
      words.tap({ kind: "binFull" }),
      words.tap({ kind: "takeOut" }),
      words.tap({ kind: "putDown", thing: "bag" }),
      words.tap({ kind: "pickUp", thing: "bag" }),
      words.tap({ kind: "dump" }),
      ...(["putInCan", "canFull", "emptyCan"] as const).map((kind) =>
        words.tap({ kind }),
      ),
      ...(["putDown", "pickUp"] as const).map((kind) =>
        words.tap({ kind, thing: "bigBag" }),
      ),
      words.tap({ kind: "putDown", thing: "towel" }),
      words.tap({ kind: "pickUp", thing: "towel" }),
      words.tap({ kind: "putDown", thing: "towels" }),
      words.tap({ kind: "hangBack" }),
      ...(["takeTowel", "returnTowel", "giveTowel", "leaveTowel"] as const).map(
        (kind) => words.tap({ kind }),
      ),
      ...ALL_LINEN_TAPS.map((kind) => words.tap({ kind })),
      ...[...ALL_LAUNDRY, ...LUGGAGE].flatMap((thing) => [
        words.tap({ kind: "putDown", thing }),
        words.tap({ kind: "pickUp", thing }),
      ]),
      ...(["takeCart", "leaveCart", "loadCart", "unload"] as const).map(
        (kind) => words.tap({ kind }),
      ),
      ...[0, 1, 2, 3, 4, 5, 6].map((days) => date(days * day)),
      ...[1, 2, 3].map((seasons) => date(seasons * 31 * day)),
    ]
  })
  const [en, es] = all
  // A missing one would show its key, or a gap for its room.
  for (const text of all.flat()) expect(text).not.toMatch(/\w\.\w|\{|undefined/)
  en.forEach((text, index) => expect(text).not.toBe(es[index]))
  expect(new Set(en).size).toBe(en.length)
  expect(new Set(es).size).toBe(es.length)
})

it.each([
  ["es", "es"],
  ["es-MX", "es"],
  ["en-GB", "en"],
  ["fr", "en"],
  ["", "en"],
  [null, "en"],
  [undefined, "en"],
])("picks a language for %j: %s", (language, locale) => {
  expect(localeOf(language)).toBe(locale)
})

it("says the name of a friend, or that it is a friend, at either end", () => {
  const [en, es] = LOCALES.map(createWords)
  expect(en.friend("isReady", "Ana")).toMatch(/^Ana is ready/)
  expect(en.friend("isReady", "")).toMatch(/^Your friend is ready/)
  expect(en.friend("waitingFor", "")).toMatch(/^Waiting for your friend/)
  expect(es.friend("isReady", "")).toMatch(/^La otra persona/)
  expect(es.friend("waitingFor", "")).toMatch(/ a la otra persona/)
  expect(en.skipWaiting("Ana")).toBe("Waiting for Ana")
  expect(en.skipWaitedFor("")).toBe("The other player wants to skip")
})

it("shows a name just as it is, whatever is in it", () => {
  const name = "$t(menu.join) {{name}}"
  expect(createWords("en").friend("isReady", name)).toContain(name)
  expect(createWords("en").skipWaiting(name)).toContain(name)
})

describe.each([
  [
    "en",
    ["End of the day", "Taken in today", "Checked out", "Left undone"],
    "Nobody today.",
    [
      "They could choose their room.",
      "The bed wasn't made.",
      "There was still stuff on the floor.",
      "The bed wasn't made, and there was still stuff on the floor.",
      "They waited a long time.",
      "Somebody came into their room after they had settled in.",
      "Noise in their room woke them up.",
      "They were hungover, and wanted quiet.",
      "Somebody came home singing, and woke them up.",
      "A choir rehearsed in the lobby, and woke them up.",
      "The washer rattled, and woke them up.",
      "Somebody sang karaoke in the lobby, and woke them up.",
      "Somebody's hiccups woke them up.",
      "Somebody scared their hiccups away.",
      "An alarm clock went on ringing near them.",
      "They could hear the one they used to be married to through the wall.",
      "They slept far away from the one they used to be married to.",
      "A quarrel next door woke them up.",
      "The washer banged at their door, and woke them up.",
      "You walked off while they were talking to you.",
      "They saw something left lying on the floor.",
      "There were cobwebs wherever they looked.",
      "They were around broken floorboards for hours.",
      "The door of their room was left open.",
      "There was a mouse in their room.",
      "The mouse was chased out of their room in no time.",
      "They saw a mouse running about the inn.",
      "There was a bat in their room.",
      "The bat was led out of their room in no time.",
      "They saw a raccoon in the rubbish.",
      "Percy Vale has Trevor back, and with him an act.",
      "Trevor is gone. Percy Vale has no act without him.",
      "They waded through foam.",
      "The roof leaked onto their bed.",
      "A goose bit them.",
      "Something, or somebody, smelled of skunk.",
      "Their door had no number, so they walked into another room.",
      "Another guest took their room for their own.",
      "They were locked in their bathroom for hours.",
      "Somebody let them out of their bathroom in no time.",
      "They slipped on an egg.",
      "A bee stung them.",
      "There was water up to their door.",
      "The hot water ran out on them in the shower.",
      "Smoke drove them out to the street.",
      "The lights went out during their séance.",
      "They held a séance, and it went well.",
      "A snowball hit them, indoors.",
      "Their runaway toddler was brought back to bed.",
      "Nobody caught their runaway toddler.",
      "You took them for a thief.",
      "What they asked for came late, or not at all.",
      "Next door got a coffee, and nobody answered their call.",
      "They froze, as the fire was left to burn down.",
      "They came for a coffee, and the machine was empty.",
      "Nobody found them in time for their taxi.",
      "The taxi had broken down, and they missed their train.",
      "They were an hour early, and nobody told them.",
      "Their room was made up while they were out.",
      "Nobody made up their room while they were out.",
      "They expected more for what they paid.",
      "Their luggage was in their room in no time.",
      "Their luggage came very late, or not at all.",
      "They had to carry their luggage down themselves.",
      "But there were cookies at the desk.",
      "There were bathrobes in it, too.",
      "They waited in the lobby for hours, and found nothing wrong.",
      "They fell out with a friend, and you got them talking again.",
      "They fell out with a friend, and nobody could mend it.",
      "Their breakfast was hot and in time.",
      "Their breakfast was burnt.",
      "Their breakfast came late.",
      "Their breakfast was cold.",
      "Their breakfast never came.",
      "They wouldn't leave, and you brought them what they love.",
      "Their sheets and towels were carried off from under them.",
      "Their bed broke, and they had another in no time.",
      "Their bed broke, and nobody brought another.",
      "They found the manager asleep on the floor.",
    ],
    ["2 out of 5 stars", "1 out of 5 stars"],
    [
      "The master bedroom isn't made up. It pays $90.",
      "Room 3 isn't made up. It pays $50.",
    ],
    [
      "The master bedroom's bin wasn't emptied.",
      "Room 3's bin wasn't emptied.",
    ],
    [
      "Tomorrow",
      "3 guests take the 9:15 train.",
      "They'll be at the desk at 8:50, in a hurry.",
    ],
    "Continue",
  ],
  [
    "es",
    ["Fin del día", "Ingresos de hoy", "Cuentas pagadas", "Quedó pendiente"],
    "Hoy, nadie.",
    [
      "Pudo elegir su habitación.",
      "La cama estaba sin hacer.",
      "Había cosas tiradas por el suelo.",
      "La cama estaba sin hacer y había cosas tiradas por el suelo.",
      "Esperó mucho tiempo.",
      "Alguien entró en su habitación cuando ya se había instalado.",
      "Le despertó el ruido en su habitación.",
      "Tenía resaca y quería tranquilidad.",
      "Alguien volvió cantando y le despertó.",
      "Un coro ensayó en el vestíbulo y le despertó.",
      "El traqueteo de la lavadora le despertó.",
      "Alguien cantó en el karaoke del vestíbulo y le despertó.",
      "El hipo de alguien le despertó.",
      "Alguien le quitó el hipo de un susto.",
      "Un despertador no paraba de sonar cerca.",
      "Oían a su ex a través de la pared.",
      "Durmieron bien lejos de su ex.",
      "Una pelea en la habitación de al lado les despertó.",
      "La lavadora aporreó su puerta y le despertó.",
      "Te fuiste mientras te estaba hablando.",
      "Vio algo tirado por el suelo.",
      "Había telarañas por todas partes.",
      "Pasó horas entre tablas rotas.",
      "Dejaron abierta la puerta de su habitación.",
      "Había un ratón en su habitación.",
      "Echaron al ratón de su habitación enseguida.",
      "Vio un ratón suelto por la posada.",
      "Había un murciélago en su habitación.",
      "Sacaron al murciélago de su habitación enseguida.",
      "Vio un mapache en la basura.",
      "Percy Vale recuperó a Trevor, y con él su número.",
      "Trevor se fue. Sin él, Percy Vale no tiene número.",
      "Tuvo que andar entre espuma.",
      "Le cayó una gotera en la cama.",
      "Le mordió un ganso.",
      "Algo, o alguien, olía a mofeta.",
      "Su puerta no tenía número y se metió en otra habitación.",
      "Otro huésped se metió en su habitación creyendo que era la suya.",
      "Pasó horas sin poder salir del baño.",
      "Le abrieron la puerta del baño enseguida.",
      "Resbaló con un huevo.",
      "Le picó una abeja.",
      "El agua le llegaba hasta la puerta.",
      "Se quedó sin agua caliente en plena ducha.",
      "El humo les echó a la calle.",
      "Se fue la luz en plena sesión de espiritismo.",
      "Su sesión de espiritismo salió bien.",
      "Le dieron con una bola de nieve, y dentro.",
      "Le devolvieron al peque fugado para dormir.",
      "Nadie atrapó a su peque fugado.",
      "Se le acusó de robar.",
      "Lo que pidió llegó tarde o no llegó.",
      "La habitación de al lado tuvo café, y nadie cogió su llamada.",
      "Pasó mucho frío, porque nadie echó leña al fuego.",
      "Quiso tomarse un café y la cafetera estaba vacía.",
      "Nadie lo encontró a tiempo para su taxi.",
      "El taxi estaba averiado, y perdió su tren.",
      "Iba una hora adelantado y nadie se lo dijo.",
      "Arreglaron su habitación mientras estaba fuera.",
      "Nadie arregló su habitación mientras estaba fuera.",
      "Esperaba más por lo que pagó.",
      "Su equipaje llegó a su habitación enseguida.",
      "Su equipaje llegó muy tarde, o nunca.",
      "Tuvo que bajar su equipaje sin ayuda.",
      "Pero había galletas en recepción.",
      "Y además había albornoces.",
      "Esperó horas en el vestíbulo, y todo estaba bien.",
      "Hizo las paces con alguien, gracias a sus recados.",
      "Se había peleado con alguien, y nadie lo arregló.",
      "El desayuno llegó caliente y a su hora.",
      "El desayuno estaba quemado.",
      "El desayuno llegó tarde.",
      "El desayuno estaba frío.",
      "El desayuno no llegó nunca.",
      "No quería irse, y le trajeron lo que más le gusta.",
      "Le quitaron las sábanas y las toallas antes de irse.",
      "Se le rompió la cama y enseguida tuvo otra.",
      "Se le rompió la cama y nadie le llevó otra.",
      "Se encontró a alguien del hotel durmiendo en el suelo.",
    ],
    ["2 de 5 estrellas", "1 de 5 estrellas"],
    [
      "La habitación principal está sin hacer. Por ella se pagan $90.",
      "La habitación 3 está sin hacer. Por ella se pagan $50.",
    ],
    [
      "Falta vaciar la papelera de la habitación principal.",
      "Falta vaciar la papelera de la habitación 3.",
    ],
    [
      "Mañana",
      "3 huéspedes toman el tren de las 9:15.",
      "Bajarán al mostrador a las 8:50, con prisa.",
    ],
    "Continuar",
  ],
] as const)(
  "the report in %s",
  (locale, headings, ends, reasons, stars, undone, binsLeft, train, goOn) => {
    const words = createWords(locale)

    it("says what each part of it is, and how it ended", () => {
      const ids = ["title", "taken", "checkedOut", "undone"] as const
      expect(ids.map(words.report)).toEqual(headings)
      expect(words.report("nobody")).toBe(ends)
      expect(words.choice("goOn", null)).toBe(goOn)
    })

    it("gives each reason for the stars, and reads them out", () => {
      const all = [
        ...["couldChoose", "bed", "floor", "both"],
        ...[
          "longWait",
          "disturbed",
          "woken",
          "hungover",
          "heardSinging",
          "heardChoir",
          ...["heardWasher", "heardKaraoke"],
          "heardHiccups",
          "hiccupsCured",
          "heardAlarm",
          "quarreled",
          "keptApart",
          ...["heardQuarrel", "washerBanged"],
          "ignored",
          "sawLitter",
          "sawCobwebs",
          "sawBrokenFloor",
          "doorLeftOpen",
        ],
        ...["mouse", "mouseGoneAtOnce", "sawMouse"],
        ...[
          "bat",
          "batOutAtOnce",
          "sawRaccoon",
          "trevorHome",
          "trevorGone",
          "inFoam",
          "wetBed",
        ],
        ...[
          ...["gooseBit", "smelledSkunk"],
          "lostWay",
          "strangerIn",
          "stuckLong",
          "letOutSoon",
          "slipped",
          "stung",
        ],
        ...["wetSlippers", "coldShower", "smokedOut"],
        ...["sawGhost", "goodSeance", "snowed"],
        ...["toddlerBack", "toddlerLate", "accused"],
        ...[
          "lateWish",
          "leftOut",
          "wasCold",
          "noCoffee",
          "missedTaxi",
          "noTaxi",
          "hourEarly",
        ],
        ...["madeUp", "notMadeUp", "expectedMore"],
        ...["luggageSoon", "luggageLate", "carriedLuggage"],
        ...["cookies", "bathrobes", "likedLobby"],
        ...["madePeace", "stillNotSpeaking"],
        ...["goodBreakfast", "burntBreakfast", "lateBreakfast"],
        ...["coldBreakfast", "noBreakfast"],
        ...["coaxed", "carriedOut"],
        ...["newBedSoon", "noNewBed", "foundAsleep"],
      ] as const
      expect(all.map(words.reason)).toEqual(reasons)
      expect([2, 1].map(words.stars)).toEqual(stars)
    })

    it("says which room isn't made up, and what it pays", () => {
      const rooms = [
        { room: "1", isMaster: true, price: 90 },
        { room: "3", isMaster: false, price: 50 },
      ]
      expect(rooms.map(words.notMadeUp)).toEqual(undone)
      expect(rooms.map(words.binLeft)).toEqual(binsLeft)
    })

    it("warns of the train of the next day", () => {
      const lines = [words.report("tomorrow"), words.forTrain(3)]
      expect([...lines, words.report("lineForTrain")]).toEqual(train)
    })
  },
)

it("keeps a number and its percent sign on one line in Spanish", () => {
  const texts = JSON.stringify(spanish)
  expect(texts).toMatch(/\u00a0%/)
  expect(texts).not.toMatch(/ %/)
})

it("says of all that the inn can buy what it is and does, in each language", () => {
  for (const id of innItemsIn(CONFIG)) {
    const said = LOCALES.map(createWords).map((words) => [
      words.item(id),
      words.aboutItem(id),
    ])
    for (const text of said.flat()) {
      expect(text).toMatch(/\p{L}/u)
      // No key without words, and no number left out of them
      expect(text).not.toMatch(/\{\{|^choice\.|^aboutItem\./)
    }
    expect(said[0]).not.toEqual(said[1])
  }
})
