import type { RegularLineId } from "@/src/outside/town/sim/regularLines"
import type { Locale } from "@/src/shared/ui/locale"

/* The words of those who come back to the inn. They go into the words of the town: see townWords.ts. */

/** Whoever comes back, by the name that the rules have for them. */
type Named = "silas" | "kevin" | "judith" | "hugo" | "stanley"

export type RegularWords = Readonly<{
  lines: Readonly<Record<RegularLineId, readonly string[]>>
  names: Readonly<Record<Named, string>>
  /** On the slip, for as long as they are there and haven't got it. */
  wants: Readonly<Record<Named, string>>
  /** What E gives to one of them. */
  giveBlanket: string
}>

export const REGULAR_WORDS: Readonly<Record<Locale, RegularWords>> = {
  en: {
    lines: {
      silas1Hello: [
        "Grieve. I keep the lighthouse. Kept. The light's out, so now I keep the stairs.",
        "A room, please, and a light that stays on all night. I haven't slept in the dark for forty years.",
        "It isn't for me, of course. It's for the ships.",
      ],
      silas2Well: [
        "It's Grieve again. Nobody ran aground here last time. I put that in the log.",
        "I've brought you a can of lamp oil. It's only going bad where I am.",
        "The same again, please. A room, and no dark.",
      ],
      silas2Badly: [
        "Grieve. Last time the lights went out on me. I stood in the hallway all night and called out the hours.",
        "Nobody answered. That's normal, at sea.",
        "I'll try again. A light that stays on. I'm not asking for a foghorn.",
      ],
      silas3Well: [
        "Here's Grieve. I've told the lighthouse that I'm seeing somebody else.",
        "One more night with the light on, please. And here's more oil. I know you'd do it without.",
      ],
      silas3Badly: [
        "Grieve. You had it dark on me. I've written it down, but in pencil.",
        "One more night. It doesn't have to be bright. It only has to be there.",
      ],
      silasFull: [
        "Grieve. You had no room the last time. I sat in the road with a lantern, so that nobody would drive into me.",
        "Nobody did. So it works.",
        "A room, if there is one now. And a light that stays on.",
      ],
      silas1Chat: [
        "Forty years, and I've never lost a ship. I've never seen many, either.",
        "Last spring one came down past the point, at night. Lamps all along it, in rows. Beautiful.",
        "I signalled. It didn't answer. I've got it in the log as rude.",
      ],
      silas2Chat: [
        "Your lamps hum. Mine used to tick. One gets used to being kept company.",
        "People think it's lonely up there. It was never lonely. It was round.",
      ],
      silas3Chat: [
        "I went up once more, to say goodbye. A hundred and ninety-two steps.",
        "Then I'd forgotten my hat. So it was a long goodbye.",
      ],
      silasByeWell: [
        "No dark all night. I slept. I didn't know that it goes by so fast.",
        "I've left you a little one for the shelf. It doesn't work either, but it knows what it's for.",
      ],
      silasByeBadly: [
        "Well, it got dark. So I talked to the others until they went back to their rooms.",
        "I've left you a little one for the shelf. It's tin. If things go wrong again, look at that.",
      ],
      kevin1Hello: [
        "Strand, alarm clocks! A room for one, please. And for eleven clocks.",
        "I've been getting people out of bed for twelve years. Do you know what nobody has ever offered me? Breakfast.",
        "A proper one. At a table. I'd have the clocks go off for it.",
      ],
      kevin2Well: [
        "Strand! You remember. You gave me breakfast. I've told everybody. It took a while, they were asleep.",
        "Here's some coffee. My clients pay me in it. They're very angry, but they're awake.",
        "And tomorrow, the same again? A proper one?",
      ],
      kevin2Badly: [
        "Strand, alarm clocks. No, I'm not cross about breakfast. I sell the sound of being cross.",
        "I got up at five for it. By eleven different clocks. And then there was hardly any breakfast to get up for.",
        "Tomorrow, perhaps? A proper one?",
      ],
      kevin3Well: [
        "Strand. I'm down to one clock. The rest are sold. People want to know when things are.",
        "Coffee, for you. I'd like to have breakfast here once more. I've dreamt of it. I never dream, I don't have the time.",
      ],
      kevin3Badly: [
        "Strand. I'm down to one clock. It's the one that nobody wanted. We understand each other.",
        "One proper breakfast. Then I'll stop asking. It goes off by itself after three times.",
      ],
      kevinFull: [
        "Strand! You were full the last time. I slept in a barn. I sold a clock to the farmer's rooster.",
        "He's thinking about it. A room for one? And breakfast tomorrow, a proper one?",
      ],
      kevin1Chat: [
        "This one's called Dawn Chorus. This one's Bucket of Spoons. You can sleep with a pillow on it. You can't sleep through it.",
        "I set them all to the right time once. It was awful. Everything happened at once.",
      ],
      kevin2Chat: [
        "My wife left at 6:15. I know, because it was the demo.",
        "She took the quiet one. I didn't know that we had a quiet one.",
      ],
      kevin3Chat: [
        "Do you know what I thought when I woke up here last time? Nothing. For four whole minutes.",
        "I timed it, of course. But only afterwards.",
      ],
      kevinByeWell: [
        "Toast! And somebody asked how I'd slept. Nobody ever asks me that. They tell me.",
        "The last clock stays here. It runs backwards a bit. You'll get used to it, you've got the time.",
      ],
      kevinByeBadly: [
        "No, no, I ate something. I had a mint. It was a big one.",
        "The last clock stays here. It runs backwards a bit. Perhaps you'll get to breakfast yet.",
      ],
      judith1Hello: [
        "Two keys, please. One is for Leonard. Leonard, say hello.",
        "He's shy. Could we have a room that faces away from it? He droops.",
        "And there's a draught. Not that I feel it. But if somebody had a blanket, he'd never ask you himself.",
      ],
      judith2Well: [
        "Leonard insisted. He leaned the whole way here.",
        "He's saved you some of his water. A bottle. He says you looked dry.",
        "He hasn't brought up the blanket. I only mention it because he hasn't.",
      ],
      judith2Badly: [
        "We're back. Leonard has lost a leaf over it. The draught, last time. He says it's nobody's fault.",
        "He said it in such a tone.",
        "If there should be a blanket this time, just put it near us. He'll pretend not to notice.",
      ],
      judith3Well: [
        "There you are! He's put out a new leaf for you. This one. Don't touch it, please. You may look.",
        "And here's some water, from him. It's still a blanket that he needs, at night. He's not getting any younger. He's getting bigger.",
      ],
      judith3Badly: [
        "It's us. Leonard has forgiven you. I haven't, but I'm only holding the pot.",
        "He'd still like a blanket. I've told him not to get his hopes up. He got them up.",
      ],
      judithFull: [
        "You had no room for us the last time. We stood in the rain. Leonard says that he liked it. He was being polite.",
        "Is there one now, that faces away from it? And a blanket, perhaps, for the draught? It's for Leonard.",
      ],
      judith1Chat: [
        "He was my mother's. She told him everything. I've been trying to find out what.",
        "He's turned towards you. No, a bit more. There. He never does that.",
      ],
      judith2Chat: [
        "A gentleman asked what kind he is. I said, patient.",
        "Then he poured his coffee into him. Leonard was up all night, and so was I, reading to him.",
      ],
      judith3Chat: [
        "He's too big for the train now. They want a ticket for him. A full one! He isn't even forty.",
        "We've had a talk, he and I. A piece of him would like to settle down.",
      ],
      judithByeWell: [
        "He slept right through, under his blanket. I looked every hour. He didn't.",
        "This is a piece of him. It's called Leonard as well. Just talk to him, and never about soup.",
      ],
      judithByeBadly: [
        "He was a bit cold. He'd never say so. I'm saying so.",
        "This is a piece of him, all the same. He wanted that. He says somebody here has to learn.",
      ],
      judithGets: [
        "Oh! Leonard, look. It's a blanket. It's tartan inside, I think, where it was washed less.",
        "He's gone quite still. That's him being moved.",
      ],
      hugo1Hello: [
        "Hello. I'd like to… is it \"rent\" a room? I've got it written down.",
        "It's my first night away from home. I'm nineteen. I mean, I've been away before. But only in the garden.",
        "Does somebody come and say good night? At home somebody does. I'll be down in the lobby in the evening. In case.",
      ],
      hugo2Well: [
        "It's me, Hugo! I've rented before. Here.",
        "My mother made too many sandwiches. She says they're for whoever talked to me. That's you.",
        "I'll sit in the lobby again in the evening, if that's still allowed.",
      ],
      hugo2Badly: [
        "Hello. It's Hugo. I was here before. You may not have noticed, that's all right.",
        "I said good night to the lamp. It was fine. It's a good lamp.",
        "I'll be in the lobby again in the evening. Not for any reason.",
      ],
      hugo3Well: [
        "Hugo Lamb, a room for one, one night, please! I didn't look at the paper.",
        "More sandwiches. I made these. You can tell by the corners.",
        "I've got something to tell you. But in the evening. It's an evening thing.",
      ],
      hugo3Badly: [
        "A room for one, please. One night. I know how it goes now.",
        "I'll sit in the lobby for a bit in the evening. I've got some news. I can tell it to the lamp, if everybody's busy.",
      ],
      hugoFull: [
        "Hello. I was here before, and there was no room, so I went home again. I told them it had been lovely.",
        "So now I really have to stay one. Is there a room? I'd be in the lobby in the evening. It would be nice if somebody said good night.",
      ],
      hugo1Chat: [
        "You came! I mean, good evening. I've used the towel. Where do I hand it in?",
        "It's very quiet here. At home there's a clock, and my father. They go off at different times.",
        "Good night, then. That's how it's done, isn't it? One of us says it, and then it's night.",
      ],
      hugo2Chat: [
        "I turned the lamp off by myself last time. And then on again. But I'd done it.",
        "I've written home that there was a mouse in my room, and that I handled it. We both handled it. It has the bed.",
        "Good night! I said it first this time.",
      ],
      hugo3Chat: [
        "I've got a room. My own one, for always. It's above a shop that sells string.",
        "I'm a bit scared of it. You get used to it, don't you? You all live here. You must have been scared once.",
        "Good night. It's a good thing to say. I'm going to say it to people.",
      ],
      hugoByeWell: [
        "I slept. In the dark! I only noticed in the morning.",
        "So I don't need my night light. It's a rabbit. It's for whoever comes here for the first time. Do I just go? I just go. Goodbye!",
      ],
      hugoByeBadly: [
        "I didn't sleep much, but I did it very quietly. I think that counts.",
        "I've put my night light on your shelf. It's a rabbit. If somebody comes who's new, put it on, please. Then they'll know that somebody thought of it.",
      ],
      stanley1Hello: [
        "The usual room. I know the owner.",
        "I never wait, you see. It's something between the owner and me. He comes to meet me with the key in his hand.",
        "I'm not looking at the clock. I'm only standing in front of it.",
      ],
      stanley2Well: [
        "Ah. You're quick. I've put in a word for you with the owner.",
        "He sends you this. A bottle of wine. It was at my house, by chance.",
        "I needn't say that I don't like to wait. You know me. I know the owner.",
      ],
      stanley2Badly: [
        "Ogg. I was kept standing here the last time. The owner was beside himself. I had to calm him down.",
        "He says it won't happen again. The key, please. I don't wait. I know the owner.",
      ],
      stanley3Well: [
        "There you are. I was just telling the owner about you. On the way here. In my head.",
        "Another bottle. He insisted. And I'm not in a hurry today, but do hurry.",
      ],
      stanley3Badly: [
        "Ogg. I'd have gone to the other inn. But I know that owner too, and we don't speak.",
        "The key. Quickly, if it's no trouble. People are looking at me.",
      ],
      stanleyFull: [
        'Full! To me! I\'ve had a word with the owner. He said, "Stanley, that must have been a mistake."',
        "So we'll say no more about it. The usual room, and the key right away, please. I don't wait.",
      ],
      stanley1Chat: [
        "Lovely man, the owner. Tall. Or he was standing on something.",
        "What was his name again? No, you say it first. I want to see if you know.",
      ],
      stanley2Chat: [
        "I rang him about my bed. The owner. It rang down here, at your desk. Twice.",
        "I let it ring. He's a busy man.",
      ],
      stanley3Chat: [
        'Between us. I\'ve never met him. There was a man in the doorway once, and he said, "Mind the step, Mr. Ogg."',
        "He knew my name. I'd have it on my bag, that's true. But he'd read it.",
        "So I've always said that I know the owner. It opens doors. This one, mostly.",
      ],
      stanleyByeWell: [
        "You had that key out before I'd put down my bag. He used to do that. The man in the doorway.",
        "I've left a photograph on your shelf. The two of us. My thumb is over him, but it's a good likeness of the thumb.",
      ],
      stanleyByeBadly: [
        "I stood for a while, yes. One sees a lot from there. It's a nice floor.",
        "I've left a photograph on your shelf. The owner and me. My thumb is over him. So it could be anybody. It could be you.",
      ],
    },
    names: {
      silas: "Silas Grieve",
      kevin: "Kevin Strand",
      judith: "Judith Sparrow",
      hugo: "Hugo Lamb",
      stanley: "Stanley Ogg",
    },
    wants: {
      silas: "Silas Grieve can't sleep if the lights go out.",
      kevin: "Kevin Strand would like a proper breakfast tomorrow.",
      judith: "Judith Sparrow needs a blanket. It's for Leonard.",
      hugo: "Hugo Lamb sits in the lobby in the evening. In case somebody says good night.",
      stanley: "Stanley Ogg doesn't wait for his key. He knows the owner.",
    },
    giveBlanket: "Give Leonard the blanket",
  },
  es: {
    lines: {
      silas1Hello: [
        "Farola. Soy el farero. Lo era. La luz se apagó, así que ahora cuido la escalera.",
        "Una habitación, por favor, y una luz que no se apague en toda la noche. Llevo cuarenta años sin dormir a oscuras.",
        "No es por mí, claro. Es por los barcos.",
      ],
      silas2Well: [
        "Soy Farola otra vez. La última noche aquí no encalló nadie. Lo anoté en el cuaderno.",
        "Le traigo una lata de aceite para lámparas. En casa solo se estropea.",
        "Lo mismo que la otra vez. Una habitación, y nada de oscuridad.",
      ],
      silas2Badly: [
        "Farola. La otra vez se me fue la luz. Me pasé la noche en el pasillo, cantando las horas.",
        "No contestó nadie. En el mar es lo normal.",
        "Lo intento otra vez. Una luz que no se apague. Tampoco pido una sirena.",
      ],
      silas3Well: [
        "Aquí Farola. Le he dicho al faro que me veo con otra luz.",
        "Una noche más con la luz encendida, por favor. Y aquí tiene más aceite. Ya sé que lo haría igual.",
      ],
      silas3Badly: [
        "Farola. Me dejaron a oscuras. Lo tengo apuntado, pero a lápiz.",
        "Una noche más. No hace falta que brille mucho. Solo que esté.",
      ],
      silasFull: [
        "Farola. La otra vez no quedaban habitaciones. Me senté en la carretera con un farol, para que nadie me atropellara.",
        "Y nadie me atropelló. O sea que funciona.",
        "Una habitación, si ahora hay. Y una luz que no se apague.",
      ],
      silas1Chat: [
        "Cuarenta años, y nunca he perdido un barco. Ver, tampoco es que haya visto muchos.",
        "En primavera bajó uno más allá del cabo, de noche. Lleno de luces, en filas. Precioso.",
        "Le hice señales. No contestó. En el cuaderno consta como maleducado.",
      ],
      silas2Chat: [
        "Sus lámparas zumban. La mía hacía tictac. Uno se acostumbra a la compañía.",
        "La gente cree que ahí arriba uno está solo. Solo, nunca. Dando vueltas, siempre.",
      ],
      silas3Chat: [
        "Subí una vez más, a despedirme. Ciento noventa y dos escalones.",
        "Y luego me había dejado el gorro. Fue una despedida larga.",
      ],
      silasByeWell: [
        "Ni un momento a oscuras. He dormido. No sabía que se pasara tan rápido.",
        "Le dejo uno pequeño en el estante. Tampoco funciona, pero sabe para qué está.",
      ],
      silasByeBadly: [
        "Bueno, se fue la luz. Les di conversación a los demás hasta que volvieron a sus cuartos.",
        "Le dejo uno pequeño en el estante. Es de hojalata. Si vuelve a pasar, mire hacia ahí.",
      ],
      kevin1Hello: [
        "¡Cuerda, despertadores! Habitación individual, por favor. Y para once relojes.",
        "Llevo doce años sacando a la gente de la cama. ¿Sabe qué no me ha ofrecido nadie? El desayuno.",
        "Uno como es debido. En una mesa. Pondría todos los relojes para eso.",
      ],
      kevin2Well: [
        "¡Cuerda! Se acuerda de mí. Me dio de desayunar. Se lo he contado a todo el mundo. Tardé, porque dormían.",
        "Tenga, café. Los clientes me pagan así. Están furiosos, pero despiertos.",
        "¿Y mañana otra vez? ¿Uno como es debido?",
      ],
      kevin2Badly: [
        "Cuerda, despertadores. No, no me enfadé por el desayuno. Yo el enfado lo vendo.",
        "Me levanté a las cinco. Con once relojes. Y casi no había desayuno por el que levantarse.",
        "¿Mañana, quizás? ¿Uno como es debido?",
      ],
      kevin3Well: [
        "Cuerda. Ya solo me queda un reloj. Los otros los vendí. La gente quiere saber cuándo es todo.",
        "Café, para usted. Me gustaría desayunar aquí una vez más. He soñado con eso. Yo nunca sueño, no me da tiempo.",
      ],
      kevin3Badly: [
        "Cuerda. Ya solo me queda un reloj. El que no quiso nadie. Nos entendemos.",
        "Un desayuno como es debido. Después ya no insisto. A la tercera me apago solo.",
      ],
      kevinFull: [
        "¡Cuerda! La otra vez estaba lleno. Dormí en un granero. Le vendí un reloj al gallo.",
        "Se lo está pensando. ¿Una individual? ¿Y mañana un desayuno, como es debido?",
      ],
      kevin1Chat: [
        "Este se llama Coro del Alba. Y este, Cubo de Cucharas. Se les puede poner una almohada encima. Dormir, no se puede.",
        "Una vez los puse todos en hora. Fue horrible. Pasó todo a la vez.",
      ],
      kevin2Chat: [
        "Mi mujer se fue a las 6:15. Lo sé porque fue durante la demostración.",
        "Se llevó el silencioso. Yo no sabía que teníamos uno silencioso.",
      ],
      kevin3Chat: [
        "¿Sabe qué pensé la otra vez, al despertarme aquí? Nada. Durante cuatro minutos enteros.",
        "Los cronometré, claro. Pero después.",
      ],
      kevinByeWell: [
        "¡Tostadas! Y me preguntaron qué tal había dormido. A mí eso nadie me lo pregunta. Me lo echan en cara.",
        "El último reloj se queda aquí. Va un poco hacia atrás. Ya se acostumbrará, tiempo no le falta.",
      ],
      kevinByeBadly: [
        "No, no, algo he comido. Un caramelo de menta. De los grandes.",
        "El último reloj se queda aquí. Va un poco hacia atrás. A lo mejor así llegan al desayuno.",
      ],
      judith1Hello: [
        "Dos llaves, por favor. Una es para Leonardo. Leonardo, saluda.",
        "Es tímido. ¿Podría ser una habitación que no dé hacia eso? Se me pone mustio.",
        "Y hay corriente. Yo no la noto. Pero si alguien tuviera una manta… Él jamás se la pediría.",
      ],
      judith2Well: [
        "Leonardo se empeñó. Vino todo el camino inclinado hacia aquí.",
        "Le ha guardado agua de la suya. Una botella. Dice que por aquí la gente está muy seca.",
        "De la manta no ha dicho nada. Lo comento solo porque no ha dicho nada.",
      ],
      judith2Badly: [
        "Aquí estamos otra vez. A Leonardo le costó una hoja. La corriente. Dice que no es culpa de nadie.",
        "Lo dijo con un tono…",
        "Si esta vez hubiera una manta, déjela cerca, sin más. Él hará como que no la ve.",
      ],
      judith3Well: [
        "¡Por fin! Ha echado una hoja nueva por usted. Esta. No la toque, por favor. Mirar, sí.",
        "Y tenga, agua, de su parte. De noche sigue necesitando una manta. No se hace más joven. Se hace más grande.",
      ],
      judith3Badly: [
        "Somos nosotros. Leonardo le ha perdonado. Yo no, pero yo solo llevo la maceta.",
        "Sigue queriendo una manta. Le dije que no se hiciera ilusiones. Se las hizo.",
      ],
      judithFull: [
        "La otra vez no había sitio para nosotros. Nos quedamos bajo la lluvia. Leonardo dice que le gustó. Lo dice por educación.",
        "¿Hay ahora una que no dé hacia eso? ¿Y quizás una manta, por la corriente? Es para Leonardo.",
      ],
      judith1Chat: [
        "Era de mi madre. Se lo contaba todo. Llevo años intentando sonsacárselo.",
        "Se ha girado hacia usted. No, un poco más. Ahí. No lo hace nunca.",
      ],
      judith2Chat: [
        "Un señor me preguntó de qué clase es. Le dije que de los pacientes.",
        "Luego le echó el café encima. Leonardo no pegó ojo, y yo tampoco. Le estuve leyendo.",
      ],
      judith3Chat: [
        "Ya no cabe en el tren. Quieren que pague billete. ¡Entero! Si no ha cumplido ni los cuarenta.",
        "Lo hemos hablado, él y yo. A una parte de él le gustaría echar raíces.",
      ],
      judithByeWell: [
        "Ha dormido de un tirón, con su manta. Lo miré cada hora. Él a mí, no.",
        "Esto es un esqueje. También se llama Leonardo. Háblele, y nunca de sopa.",
      ],
      judithByeBadly: [
        "Ha pasado un poco de frío. Él no lo diría. Lo digo yo.",
        "Aun así, esto es un esqueje. Lo quiso él. Dice que aquí alguien tiene que aprender.",
      ],
      judithGets: [
        "¡Oh! Mira, Leonardo. Una manta. Por dentro es de cuadros, creo, donde la lavaron menos.",
        "Se ha quedado muy quieto. Es que está emocionado.",
      ],
      hugo1Hello: [
        "Hola. Quisiera… ¿se dice «alquilar» una habitación? Lo traigo apuntado.",
        "Es mi primera noche fuera de casa. Tengo diecinueve años. Bueno, ya había dormido fuera. Pero en el jardín.",
        "¿Pasa alguien a dar las buenas noches? En casa, sí. Al anochecer estaré en el vestíbulo. Por si acaso.",
      ],
      hugo2Well: [
        "¡Soy yo, Hugo! Ya he alquilado antes. Aquí.",
        "Mi madre hizo demasiados bocadillos. Dice que son para quien habló conmigo. O sea, usted.",
        "Por la noche me sentaré otra vez en el vestíbulo, si todavía se puede.",
      ],
      hugo2Badly: [
        "Hola. Soy Hugo. Ya estuve aquí. A lo mejor no se dio cuenta nadie, no pasa nada.",
        "Le di las buenas noches a la lámpara. Estuvo bien. Es una buena lámpara.",
        "Por la noche estaré otra vez en el vestíbulo. Por nada en especial.",
      ],
      hugo3Well: [
        "¡Hugo Cordero, una individual, una noche, por favor! No he mirado el papel.",
        "Más bocadillos. Estos los hice yo. Se nota en las esquinas.",
        "Tengo que contarle una cosa. Pero de noche. Es una cosa de noche.",
      ],
      hugo3Badly: [
        "Una individual, por favor. Una noche. Ya sé cómo va.",
        "Por la noche me sentaré un rato en el vestíbulo. Tengo una noticia. Si están todos ocupados, se la cuento a la lámpara.",
      ],
      hugoFull: [
        "Hola. Ya estuve aquí, pero no había sitio, así que me volví a casa. Dije que había sido precioso.",
        "Ahora tengo que quedarme de verdad. ¿Hay habitación? Por la noche estaría en el vestíbulo. Sería bonito que alguien me diera las buenas noches.",
      ],
      hugo1Chat: [
        "¡Ha venido! Digo, buenas noches. He usado la toalla. ¿Dónde se entrega?",
        "Aquí hay mucho silencio. En casa hay un reloj, y mi padre. Suenan a horas distintas.",
        "Pues buenas noches. Se hace así, ¿no? Uno lo dice, y entonces ya es de noche.",
      ],
      hugo2Chat: [
        "La otra vez apagué la lámpara yo solo. Y luego la volví a encender. Pero la apagué.",
        "He escrito a casa que había un ratón en mi habitación y que lo arreglé. Lo arreglamos entre los dos. La cama es suya.",
        "¡Buenas noches! Esta vez lo he dicho yo primero.",
      ],
      hugo3Chat: [
        "Tengo una habitación. Mía, para siempre. Está encima de una tienda de cuerdas.",
        "Me da un poco de miedo. Uno se acostumbra, ¿no? Ustedes viven aquí. Alguna vez también les daría miedo.",
        "Buenas noches. Es bonito decirlo. Se lo voy a decir a la gente.",
      ],
      hugoByeWell: [
        "He dormido. ¡A oscuras! Me di cuenta por la mañana.",
        "Así que ya no necesito mi lucecita. Es un conejo. Es para quien venga por primera vez. ¿Me voy y ya está? Me voy y ya está. ¡Adiós!",
      ],
      hugoByeBadly: [
        "No he dormido mucho, pero en completo silencio. Creo que cuenta.",
        "He dejado mi lucecita en el estante. Es un conejo. Si viene alguien nuevo, enciéndala, por favor. Así sabrá que alguien pensó en eso.",
      ],
      stanley1Hello: [
        "La habitación de siempre. Conozco al dueño.",
        "Es que yo no espero nunca. Es algo entre el dueño y yo. Sale a recibirme con la llave en la mano.",
        "No estoy mirando el reloj. Solo estoy delante.",
      ],
      stanley2Well: [
        "Ah. Qué rapidez. Le he hablado bien de usted al dueño.",
        "Le manda esto. Una botella de vino. Estaba en mi casa, por casualidad.",
        "No hace falta que diga que no me gusta esperar. Usted me conoce. Yo conozco al dueño.",
      ],
      stanley2Badly: [
        "Ochoa. La otra vez me tuvieron aquí de pie. El dueño se puso como una fiera. Tuve que calmarlo yo.",
        "Dice que no volverá a pasar. La llave, por favor. Yo no espero. Conozco al dueño.",
      ],
      stanley3Well: [
        "Aquí está. Ahora mismo le hablaba de usted al dueño. Por el camino. Mentalmente.",
        "Otra botella. Insistió él. Y hoy no tengo prisa, pero dese prisa.",
      ],
      stanley3Badly: [
        "Ochoa. Habría ido a la otra posada. Pero también conozco a ese dueño, y no nos hablamos.",
        "La llave. Rápido, si no es molestia. Me está mirando la gente.",
      ],
      stanleyFull: [
        "¡Completo! ¡A mí! He hablado con el dueño. Me dijo: «Estanislao, eso ha tenido que ser un error».",
        "Así que no se hable más. La habitación de siempre, y la llave enseguida, por favor. Yo no espero.",
      ],
      stanley1Chat: [
        "Un hombre encantador, el dueño. Alto. O estaba subido a algo.",
        "¿Cómo se llamaba? No, dígalo usted primero. Quiero ver si lo sabe.",
      ],
      stanley2Chat: [
        "Lo llamé por lo de mi cama. Al dueño. Sonó aquí abajo, en su mostrador. Dos veces.",
        "Lo dejé sonar. Es un hombre ocupado.",
      ],
      stanley3Chat: [
        "Entre nosotros. No lo conozco. Una vez había un hombre en la puerta, y me dijo: «Cuidado con el escalón, señor Ochoa».",
        "Sabía mi nombre. Lo llevo en la maleta, es verdad. Pero lo había leído.",
        "Desde entonces digo que conozco al dueño. Abre puertas. Sobre todo, esta.",
      ],
      stanleyByeWell: [
        "Tenía usted la llave en la mano antes de que yo soltara la maleta. Él hacía eso. El hombre de la puerta.",
        "Le he dejado una foto en el estante. Los dos juntos. Mi pulgar lo tapa, pero el pulgar ha salido muy bien.",
      ],
      stanleyByeBadly: [
        "He estado un rato de pie, sí. Desde ahí se ve mucho. Es un suelo bonito.",
        "Le he dejado una foto en el estante. El dueño y yo. Mi pulgar lo tapa. Así que podría ser cualquiera. Podría ser usted.",
      ],
    },
    names: {
      silas: "Silas Farola",
      kevin: "Kevin Cuerda",
      judith: "Judit Gorrión",
      hugo: "Hugo Cordero",
      stanley: "Estanislao Ochoa",
    },
    wants: {
      silas: "Silas Farola no duerme si se va la luz.",
      kevin: "Kevin Cuerda quisiera mañana un desayuno como es debido.",
      judith: "Judit Gorrión necesita una manta. Es para Leonardo.",
      hugo: "Hugo Cordero estará al anochecer en el vestíbulo. Por si alguien le da las buenas noches.",
      stanley:
        "Estanislao Ochoa no espera a que le den la llave. Conoce al dueño.",
    },
    giveBlanket: "Darle la manta a Leonardo",
  },
}
