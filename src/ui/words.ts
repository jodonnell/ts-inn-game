import i18next from "i18next"
import type { Seat } from "@/src/session/claimSeat"
import type { Clock, Season, Weekday } from "@/src/sim/clock"
import type { ChoiceId, LineId } from "@/src/sim/dialogue"
import type { Job } from "@/src/sim/jobs"
import type { SaveProblem } from "@/src/save/format"
import type { RoomProblem } from "@/src/session/room"

/** What a tap would do, with the number of the room it is about. */
export type TapHint =
  | Readonly<{ kind: "talk" | "goHome" | "goOut" | "goToLobby" }>
  | Readonly<{
      kind: "giveKey" | "takeKey" | "returnKey" | "goIn"
      room: string
    }>

/** What the staff text in the opening scene: one is sick, and one quits. */
export type TextId = "sick" | "quits"

/** What the menu says, and the lobby. */
export const MENU_IDS = [
  "continue",
  "playAlone",
  "withFriend",
  "wentOn",
  "newGame",
  "takesPlace",
  "startAnew",
  "howTo",
  "move",
  "or",
  "arrows",
  "act",
  "work",
  "yourName",
  "optional",
  "host",
  "enterCode",
  "code",
  "join",
  "badCode",
  "back",
  "leave",
  "toMain",
  "tryAgain",
  "reload",
  "room",
  "opening",
  "connecting",
  "comingBack",
  "share",
  "copy",
  "copied",
  "notCopied",
  "link",
  "waiting",
  "notFindable",
  "otherVersion",
  "failed",
  "over",
  "menu",
  "openMenu",
  "paused",
  "pausedUnsaved",
  "goesOn",
  "keepPlaying",
  "leaveGame",
  "endsForBoth",
  "endGame",
  "you",
  "someone",
  "yourFriend",
  "ready",
  "notReady",
] as const
export type MenuId = (typeof MENU_IDS)[number]

/** Why a room is over, or never opened. */
export const PROBLEM_IDS = [
  "codeTaken",
  "nobodyThere",
  "noNetwork",
  "unsupported",
  "cannotReach",
  "replaced",
  "full",
  "left",
  "other",
  "otherVersion",
  "lost",
  "gameLost",
  "gameOver",
] as const satisfies readonly RoomProblem[]

/** Why a saved game can't be gone on with. */
export const SAVE_PROBLEM_IDS = [
  ...(["newer", "damaged", "notASave", "tooLong"] as const),
] as const satisfies readonly SaveProblem[]

/** What is said of a friend by name: in the lobby, and then in the game. */
export const FRIEND_IDS = [
  ...(["isHere", "isReady", "waitingFor", "hasGone"] as const),
  ...(["gone", "givenUp", "left", "back", "came"] as const),
] as const
type FriendId = (typeof FRIEND_IDS)[number]

type Texts<Id extends string> = Readonly<Record<Id, string>>

/** Every word in one language. Leaving any of it out is a type error. */
type Language = Readonly<{
  line: Texts<LineId>
  choice: Texts<ChoiceId>
  tap: Texts<TapHint["kind"]>
  /** What holding interact would do. */
  job: Texts<Job["type"]>
  /** What someone is doing who holds it. */
  working: Texts<Job["type"]>
  weekday: Texts<Weekday>
  season: Texts<Season>
  date: string
  guest: string
  hold: string
  unfinished: string
  goOn: string
  talking: string
  away: string
  needsWebGL: string
  waitingFor: string
  taken: string
  otherVersion: string
  lost: string
  menu: Texts<MenuId>
  problem: Texts<RoomProblem>
  saveProblem: Texts<SaveProblem>
  friend: Texts<FriendId>
  skip: string
  shout: string
  text: Texts<TextId>
  skipWaiting: string
  skipWaitedFor: string
  skipWaitingFor: string
  skipWaitedForBy: string
}>

export const LOCALES = ["en", "es"] as const
export type Locale = (typeof LOCALES)[number]

const LANGUAGES: Readonly<Record<Locale, Language>> = {
  en: {
    line: {
      needsRoom:
        "That storm flooded the road. I'm soaked through and haven't slept all night. Do you have a room?",
      willWait: "Thank you. I'll wait here.",
      turnedAway:
        "I understand. I'll keep walking and hope somewhere else has space.",
      assigned:
        "Thank you for the key. Here is 50 for the room. I can finally get some rest.",
      reassigned:
        "Thank you for the other room. Here is the old key for the rack. I'm glad I can finally rest.",
      complaint:
        "There is water dripping from the ceiling and a puddle on the floor. I can't sleep in there. Do you have another room?",
    },
    choice: {
      seeWhatICanDo: "I'll see what I can do.",
      noRoomTonight: "I'm sorry, we can't take you tonight.",
    },
    tap: {
      talk: "Talk",
      giveKey: "Give the Room {{room}} key",
      takeKey: "Take the Room {{room}} key",
      returnKey: "Put back the Room {{room}} key",
      goIn: "Go into Room {{room}}",
      goHome: "Go into your room",
      goOut: "Go out to the hallway",
      goToLobby: "Go to the lobby",
    },
    job: {
      mud: "Clean up the mud",
      bed: "Make the bed",
      leak: "Contain the leak",
    },
    working: {
      mud: "Cleaning up",
      bed: "Making the bed",
      leak: "Containing the leak",
    },
    weekday: {
      friday: "Friday",
      saturday: "Saturday",
      sunday: "Sunday",
      monday: "Monday",
      tuesday: "Tuesday",
      wednesday: "Wednesday",
      thursday: "Thursday",
    },
    season: {
      spring: "Spring",
      summer: "Summer",
      fall: "Fall",
      winter: "Winter",
    },
    date: "{{weekday}}, {{season}} {{day}}",
    guest: "Guest",
    hold: "Hold",
    unfinished: "Unfinished",
    goOn: "Go on",
    talking: "Talking",
    away: "Away",
    needsWebGL:
      "This game needs 3D graphics (WebGL), and your browser can't start them. Try updating it, turning on hardware acceleration in its settings, or using another browser.",
    waitingFor:
      "Waiting for player {{seat}}. Open this address in another window, with seat={{seat}} instead of seat={{own}}, and keep both windows in view, side by side.",
    taken:
      "Player {{seat}} is already playing in another window. Go on there, or close that window and reload this one.",
    otherVersion:
      "One of you has an older version of the game. Reload both windows to play together.",
    lost: "The other player has gone quiet, so the game has stopped. It goes on by itself once they are back.",
    menu: {
      continue: "Continue",
      playAlone: "Play alone",
      withFriend: "Play with a friend",
      wentOn:
        "You have since played in another window, so the game has ended here.",
      newGame: "Start a new game?",
      takesPlace: "A new game takes the place of your saved one.",
      startAnew: "Start anew",
      howTo: "How to play",
      move: "Walk",
      or: "or",
      arrows: "arrow keys",
      act: "Talk, take things, open doors",
      work: "Clean and fix",
      yourName: "Your name",
      optional: "optional",
      host: "Host a game",
      enterCode: "Join with a code",
      code: "Room code",
      join: "Join",
      badCode:
        "That can't be a room code. It has 6 letters and digits, like ABC234, and never 0, 1, I, L or O.",
      back: "Back",
      leave: "Leave the room",
      toMain: "Back to the menu",
      tryAgain: "Try again",
      reload: "Reload",
      room: "Your room",
      opening: "Opening a room…",
      connecting: "Connecting…",
      comingBack:
        "The connection was lost. Trying to get back, for two minutes at most…",
      share: "Your friend comes in with this code, or with a link.",
      copy: "Copy invite link",
      copied: "Copied. Now send it to your friend.",
      notCopied: "Your browser didn't let it be copied. Here it is:",
      link: "Invite link",
      waiting: "Waiting for your friend to come in…",
      notFindable:
        "Out of touch with the service that connects players. Nobody can come in until it's back.",
      otherVersion:
        "Somebody came with another version of the game. Reload this page and theirs, and share the new code.",
      failed: "Not connected",
      over: "The game is over",
      menu: "Menu",
      openMenu: "Open the menu",
      paused:
        "The game is paused. It's saved, so you can leave and go on another time.",
      pausedUnsaved:
        "The game is paused. It can't be saved in this browser, so leaving ends it.",
      goesOn: "The game goes on meanwhile.",
      keepPlaying: "Keep playing",
      leaveGame: "Leave the game",
      endsForBoth: "Then the game is over for both of you.",
      endGame: "End the game",
      you: "you",
      someone: "Your friend",
      yourFriend: "your friend",
      ready: "Ready",
      notReady: "Not yet",
    },
    problem: {
      codeTaken: "No free room could be found. Try again.",
      nobodyThere:
        "There is no room with this code. Check the code, and that your friend still has the room open.",
      noNetwork:
        "The service that connects players can't be reached. Check your internet connection, and try again.",
      unsupported:
        "This browser can't connect to another player. Try a recent Chrome, Edge, Firefox or Safari.",
      cannotReach:
        "Your friend's room is there, but your two networks let no connection through. Another network may help, such as a phone's.",
      replaced:
        "You are playing in another window now. Go on there, and close this one.",
      full: "Nobody else can come in now. If you were in this game, try again in a minute.",
      left: "Your friend has closed the room.",
      other: "Something went wrong with the connection. Try again.",
      otherVersion:
        "You two have different versions of the game. Reload both pages, and join with the new code.",
      lost: "The connection to your friend was lost, and didn't come back.",
      gameLost:
        "The connection to your friend was lost, and didn't come back. If they closed the game, it is over for both of you. If they still play, try again: you go on from where you were.",
      gameOver: "Your friend has left, so the game is over for both of you.",
    },
    saveProblem: {
      newer:
        "Your saved game is from a newer version of the game. Refresh the page to get that version, and then you can go on.",
      damaged: "Your saved game is damaged and can't be opened.",
      notASave:
        "What was saved here is no game, or only part of one, and can't be opened.",
      tooLong:
        "What was saved here is far too long for a game, and can't be opened.",
    },
    friend: {
      isHere: "{{name}} is here. Press Ready, both of you, to start.",
      isReady: "{{name}} is ready. Are you?",
      waitingFor: "Waiting for {{name}} to be ready…",
      hasGone: "{{name}} has gone. The same code lets them back in.",
      gone: "{{name}} lost the connection. Waiting for them…",
      givenUp: "{{name}} hasn't come back. Whoever has the code can come in.",
      left: "{{name}} has left. Whoever has the code can come in.",
      back: "{{name}} is back.",
      came: "{{name}} is here.",
    },
    skip: "Skip",
    shout: "One minute!",
    text: {
      sick: "So sorry, been hugging the toilet all night. Can't come in.",
      quits: "I quit. Nothing personal. Mostly.",
    },
    skipWaiting: "Waiting for the other player",
    skipWaitedFor: "The other player wants to skip",
    skipWaitingFor: "Waiting for {{name}}",
    skipWaitedForBy: "{{name}} wants to skip",
  },
  es: {
    line: {
      needsRoom:
        "La tormenta inundó el camino. Estoy empapado y no he dormido en toda la noche. ¿Tiene una habitación?",
      willWait: "Gracias. Esperaré aquí.",
      turnedAway:
        "Entiendo. Seguiré caminando y espero que haya sitio en otro lugar.",
      assigned:
        "Gracias por la llave. Aquí tiene 50 por la habitación. Por fin podré descansar.",
      reassigned:
        "Gracias por la otra habitación. Aquí tiene la llave anterior para el llavero. Por fin podré descansar.",
      complaint:
        "Cae agua del techo y hay un charco en el suelo. No puedo dormir ahí. ¿Tiene otra habitación?",
    },
    choice: {
      seeWhatICanDo: "Veré qué puedo hacer.",
      noRoomTonight: "Lo siento, no podemos alojarle esta noche.",
    },
    tap: {
      talk: "Hablar",
      giveKey: "Dar la llave de la habitación {{room}}",
      takeKey: "Tomar la llave de la habitación {{room}}",
      returnKey: "Devolver la llave de la habitación {{room}}",
      goIn: "Entrar en la habitación {{room}}",
      goHome: "Entrar en tu habitación",
      goOut: "Salir al pasillo",
      goToLobby: "Ir al vestíbulo",
    },
    job: {
      mud: "Limpiar el barro",
      bed: "Hacer la cama",
      leak: "Contener la gotera",
    },
    working: {
      mud: "Limpiando",
      bed: "Haciendo la cama",
      leak: "Conteniendo la gotera",
    },
    weekday: {
      friday: "Viernes",
      saturday: "Sábado",
      sunday: "Domingo",
      monday: "Lunes",
      tuesday: "Martes",
      wednesday: "Miércoles",
      thursday: "Jueves",
    },
    season: {
      spring: "primavera",
      summer: "verano",
      fall: "otoño",
      winter: "invierno",
    },
    date: "{{weekday}}, {{day}} de {{season}}",
    guest: "Huésped",
    hold: "Mantén",
    unfinished: "Sin terminar",
    goOn: "Continuar",
    talking: "Hablando",
    away: "Ausente",
    needsWebGL:
      "Este juego necesita gráficos 3D (WebGL) y tu navegador no puede iniciarlos. Prueba a actualizarlo, a activar la aceleración por hardware en sus ajustes o a usar otro navegador.",
    waitingFor:
      "Esperando al jugador {{seat}}. Abre esta dirección en otra ventana, con seat={{seat}} en vez de seat={{own}}, y deja las dos a la vista, una al lado de la otra.",
    taken:
      "El jugador {{seat}} ya está jugando en otra ventana. Sigue allí, o cierra esa ventana y recarga esta.",
    otherVersion:
      "Uno de los dos tiene una versión más antigua del juego. Recargad las dos ventanas para jugar juntos.",
    lost: "El otro jugador no responde y el juego se ha parado. Seguirá solo en cuanto vuelva.",
    menu: {
      continue: "Continuar partida",
      playAlone: "Jugar a solas",
      withFriend: "Jugar con alguien",
      wentOn:
        "Después has jugado en otra ventana, así que la partida ha terminado aquí.",
      newGame: "¿Empezar una partida nueva?",
      takesPlace: "Una partida nueva ocupará el lugar de la guardada.",
      startAnew: "Empezar de nuevo",
      howTo: "Cómo se juega",
      move: "Caminar",
      or: "o",
      arrows: "flechas",
      act: "Hablar, tomar cosas, abrir puertas",
      work: "Limpiar y arreglar",
      yourName: "Tu nombre",
      optional: "opcional",
      host: "Crear una partida",
      enterCode: "Unirse con un código",
      code: "Código de la sala",
      join: "Unirse",
      badCode:
        "Eso no puede ser un código. Tiene 6 letras y números, como ABC234, y nunca 0, 1, I, L ni O.",
      back: "Volver",
      leave: "Salir de la sala",
      toMain: "Volver al menú",
      tryAgain: "Intentar de nuevo",
      reload: "Recargar",
      room: "Vuestra sala",
      opening: "Abriendo una sala…",
      connecting: "Conectando…",
      comingBack:
        "Se ha perdido la conexión. Intentando volver, durante dos minutos como mucho…",
      share: "La otra persona entra con este código o con un enlace.",
      copy: "Copiar enlace de invitación",
      copied: "Copiado. Ahora envíaselo a la otra persona.",
      notCopied: "Tu navegador no ha dejado copiarlo. Aquí está:",
      link: "Enlace de invitación",
      waiting: "Esperando a que entre la otra persona…",
      notFindable:
        "Sin contacto con el servicio que conecta a los jugadores. Nadie puede entrar hasta que vuelva.",
      otherVersion:
        "Alguien ha venido con otra versión del juego. Recargad las dos páginas y comparte el código nuevo.",
      failed: "Sin conexión",
      over: "Fin de la partida",
      menu: "Menú",
      openMenu: "Abrir el menú",
      paused:
        "La partida está en pausa. Está guardada: puedes salir y seguir en otro momento.",
      pausedUnsaved:
        "La partida está en pausa. En este navegador no se puede guardar: si sales, se acaba.",
      goesOn: "La partida sigue mientras tanto.",
      keepPlaying: "Seguir jugando",
      leaveGame: "Salir de la partida",
      endsForBoth: "Entonces la partida termina para los dos.",
      endGame: "Terminar la partida",
      you: "tú",
      someone: "La otra persona",
      yourFriend: "la otra persona",
      ready: "Listo",
      notReady: "Aún no",
    },
    problem: {
      codeTaken: "No se ha encontrado ninguna sala libre. Inténtalo de nuevo.",
      nobodyThere:
        "No hay ninguna sala con este código. Comprueba el código, y que la otra persona siga en la sala.",
      noNetwork:
        "No se puede llegar al servicio que conecta a los jugadores. Comprueba tu conexión a internet e inténtalo de nuevo.",
      unsupported:
        "Este navegador no puede conectar con otro jugador. Prueba una versión reciente de Chrome, Edge, Firefox o Safari.",
      cannotReach:
        "La sala existe, pero vuestras dos redes no dejan pasar la conexión. Otra red puede ayudar, como la de un móvil.",
      replaced:
        "Ahora estás jugando en otra ventana. Sigue allí y cierra esta.",
      full: "Ahora no puede entrar nadie más. Si estabas en esta partida, inténtalo otra vez en un minuto.",
      left: "La otra persona ha cerrado la sala.",
      other: "Algo ha fallado en la conexión. Inténtalo de nuevo.",
      otherVersion:
        "Tenéis versiones distintas del juego. Recargad las dos páginas y entra con el código nuevo.",
      lost: "Se ha perdido la conexión con la otra persona, y no ha vuelto.",
      gameLost:
        "Se ha perdido la conexión con la otra persona, y no ha vuelto. Si ha cerrado el juego, la partida ha terminado para los dos. Si sigue jugando, inténtalo de nuevo: seguirás donde estabas.",
      gameOver:
        "La otra persona se ha ido, así que la partida ha terminado para los dos.",
    },
    saveProblem: {
      newer:
        "Tu partida guardada es de una versión más nueva del juego. Recarga la página para tener esa versión y podrás seguir.",
      damaged: "Tu partida guardada está dañada y no se puede abrir.",
      notASave:
        "Lo que se guardó aquí no es una partida, o solo una parte, y no se puede abrir.",
      tooLong:
        "Lo que se guardó aquí es demasiado largo para ser una partida, y no se puede abrir.",
    },
    friend: {
      isHere: "{{name}} ya está aquí. Pulsad «Listo» los dos para empezar.",
      isReady: "{{name}} quiere empezar. ¿Y tú?",
      waitingFor: "Esperando a {{name}}…",
      hasGone: "{{name}} se ha ido. Puede volver con el mismo código.",
      gone: "{{name}} ha perdido la conexión. Esperando a que vuelva…",
      givenUp: "{{name}} no ha vuelto. Puede entrar quien tenga el código.",
      left: "{{name}} se ha ido. Puede entrar quien tenga el código.",
      back: "{{name}} ha vuelto.",
      came: "{{name}} ya está aquí.",
    },
    skip: "Saltar",
    shout: "¡Un momento!",
    text: {
      sick: "Perdón, llevo toda la noche abrazada al inodoro. No puedo ir.",
      quits: "Renuncio. Nada personal. Bueno, casi nada.",
    },
    skipWaiting: "Esperando al otro jugador",
    skipWaitedFor: "El otro jugador quiere saltar",
    skipWaitingFor: "Esperando a {{name}}",
    skipWaitedForBy: "{{name}} quiere saltar",
  },
}

/** The language to use for one like "es-MX": Spanish, or English for the rest. */
export const localeOf = (language: string | null | undefined): Locale =>
  language?.split("-")[0] === "es" ? "es" : "en"

const twoDigits = (value: number) => String(value).padStart(2, "0")

/** The words for what is in the game's state, in one language. */
export const createWords = (locale: Locale) => {
  const i18n = i18next.createInstance()
  void i18n.init({
    initAsync: false,
    interpolation: { escapeValue: false },
    lng: locale,
    resources: { [locale]: { translation: LANGUAGES[locale] } },
  })
  return {
    line: (id: LineId) => i18n.t(`line.${id}`),
    choice: (id: ChoiceId) => i18n.t(`choice.${id}`),
    tap: (hint: TapHint) => i18n.t(`tap.${hint.kind}`, { ...hint }),
    job: (type: Job["type"]) => i18n.t(`job.${type}`),
    working: (type: Job["type"]) => i18n.t(`working.${type}`),
    date: ({ weekday, season, day }: Omit<Clock, "night">) =>
      i18n.t("date", {
        weekday: i18n.t(`weekday.${weekday}`),
        season: i18n.t(`season.${season}`),
        day,
      }),
    /** Like 05:32, in every language. */
    time: ({ hour, minute }: Pick<Clock, "hour" | "minute">) =>
      `${twoDigits(hour)}:${twoDigits(minute)}`,
    guest: () => i18n.t("guest"),
    /** Goes before the key that is held. */
    hold: () => i18n.t("hold"),
    /** A job with some work done that nobody is working on. */
    unfinished: () => i18n.t("unfinished"),
    /** Goes on with a conversation, or ends it. */
    goOn: () => i18n.t("goOn"),
    talking: () => i18n.t("talking"),
    /** Over a player whose window is gone. */
    away: () => i18n.t("away"),
    needsWebGL: () => i18n.t("needsWebGL"),
    /** The window of the player in the other seat isn't there. */
    waitingFor: (seat: Seat) => i18n.t("waitingFor", { seat, own: 3 - seat }),
    /** Another window plays as this one's player. */
    taken: (seat: Seat) => i18n.t("taken", { seat }),
    /** The two windows have different versions of the game. */
    otherVersion: () => i18n.t("otherVersion"),
    /** Nothing has come from the window that runs the game for a while. */
    lost: () => i18n.t("lost"),
    menu: (id: MenuId) => i18n.t(`menu.${id}`),
    problem: (problem: RoomProblem) => i18n.t(`problem.${problem}`),
    saveProblem: (problem: SaveProblem) => i18n.t(`saveProblem.${problem}`),
    /** Says it of "your friend" if they gave no name. */
    friend: (id: FriendId, name: string) =>
      i18n.t(`friend.${id}`, {
        name:
          name ||
          i18n.t(id === "waitingFor" ? "menu.yourFriend" : "menu.someone"),
      }),
    /** Skips the opening scene. */
    skip: () => i18n.t("skip"),
    /** What the manager shouts at the bell, from bed. */
    shout: () => i18n.t("shout"),
    /** What one of the staff texts them then. */
    text: (id: TextId) => i18n.t(`text.${id}`),
    /** Another player hasn't asked to skip it yet, or has when this one hasn't. */
    skipWaiting: (name: string) =>
      i18n.t(name ? "skipWaitingFor" : "skipWaiting", { name }),
    skipWaitedFor: (name: string) =>
      i18n.t(name ? "skipWaitedForBy" : "skipWaitedFor", { name }),
  }
}

export type Words = ReturnType<typeof createWords>
