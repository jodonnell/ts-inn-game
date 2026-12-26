# Architecture

The game as it is now. How it came to be is in `docs/multiplayer-core-plan.md` and
`docs/graphics-upgrade-plan.md`, and what is still to be decided in `docs/open-questions.md`.

An inn for one player, or two online. It is TypeScript, built by Vite, for the browser and for the desktop
(Electron). three.js draws the inn, React everything over it, Howler plays the sounds, PeerJS links two
players, and i18next has the words in English and Spanish.

## Layers

The code is in four areas, of which the inn and what is outside know nothing of each other: see `docs/areas.md`. The
inn's folders are in `src/` itself, and the others have the same ones in `src/shared/`, `src/outside/combat/`,
`src/outside/town/` and `src/game/`.

`main.ts` starts `src/newGame.ts`, which puts the parts together. Each folder may import only what is listed, of its own
area and of those that this one may import:

| Folder            | What it is                                                  | May import       | Packages               |
| ----------------- | ----------------------------------------------------------- | ---------------- | ---------------------- |
| `src/sim/`        | The rules and their numbers: plain data in, plain data out  | nothing          | none                   |
| `src/shared/net/` | The connection, what goes over it, room codes               | sim              | peerjs                 |
| `src/save/`       | Saved games and save codes                                  | sim              |                        |
| `src/session/`    | Running a game: alone, host or guest; input; menu; autosave | sim, net, save   |                        |
| `src/render/`     | Draws the state in 3D                                       | sim              | three                  |
| `src/ui/`         | Menus, conversations, clock, words, sounds                  | all of the above | react, howler, i18next |

All but `sim` may import `assets/` too. Lint enforces this (`inn/folder-imports` in `eslint.config.js`), and
`test/layerRules.test.ts` checks the lint rules. Within a folder too, no files may import each other in a circle:
`test/importCycles.test.ts` sees to that.

## The rules: `src/sim/`

- **`World`** is what never changes: rooms, walls, furniture, doors, markers, beds. It is plain data, written by
  hand in `rooms.ts`, and checked by `buildWorld.ts` when it is built.
  Each guest room has a desk with a chair, and `atDesk` is the spot beside it to sit down from.
- **A standard guest room is small or large.** `src/sim/roomSizes.ts` says which, for each. A small one has its right
  wall three tiles further in, and leaves that end of its plot empty. The doors, the bathroom and all other rooms are in
  the same place at either size (`innPlanWith` in `rooms.ts`).
- **The inn is one place.** Its rooms sit side by side on one map, in one set of units, and share walls. Each door
  between two rooms has an id (their names, sorted), and a doorway through the wall. Which room someone is in comes
  from where they stand: the floor under them, or their half of a doorway.
- **The street** is the one room outside. The front door opens onto it from the lobby. The walk-in of the opening is
  at the desk already, and new guests walk in from the end of the street. One who checks out, is turned away, gives up on a room or goes out for a while walks out of it and
  off along the street.
- **New guests** come in from the street during play (`arrivals.ts`), three on Friday afternoon, one after another
  (`CONFIG.arrivals`), for the two rooms that are free by then, and on every later day one or so for each room that is
  free by its evening, spread over the day (`later`). The state's
  `arrivals` has when each of those still to come does, drawn as the game starts and then as each day begins, and how many have. What they are like is
  drawn as they come, each unlike other new ones who are there: they are guests like all others from then on, and `cameLater` tells them from the walk-in of the
  opening, whom the report is about. They ring the bell, and a note tells who can't see them. While two or more
  of them are in the inn with no room promised, they turn on each other and all shout at once (`quarrel.ts`), over whoever of
  them talks to a player. That changes nothing about what they do. In place of the lines about a
  night in the storm and sleep they have some of their own (`TODAY` in `talking.ts`), and only who comes in wet speaks of
  the flooded road. They stay in until the next day.
- **How long they stay** is drawn, but looked at once more as they settle in (`leavingDay.ts`): if nobody else would check out
  on the next day, or on a Sunday that they could stay until, they do then. On a Sunday it takes two of five rooms or more.
  Not those who have a name, a booking or a reservation, a review to write, or things to give away.
  Players tell them yes or no (`NEEDS_ROOM` in `answered.ts`). A yes names no room: which one they get is up to the key that they are
  handed. In a full inn (`isFull` in `freeRooms.ts`) there is only the no, and who is turned away then says that it is full. It costs nothing.
  A yes keeps no room: whoever gets the key first has it. Once others have all rooms, one who was told yes is `letDown`:
  they ask again, can be turned away and lose patience, until a room is free again (`keepPromises` in `talking.ts`).
  Nobody but the first guest (`firstGuest.ts`) waits at the desk for ever: who was told yes, was told to wait or complains leaves once they were kept
  waiting for `keptWaitingMinutes`, pays nothing, and their key goes back on the rack (`losePatience` in `patience.ts`).
  A guest's `look` is a number in the state, for `lodgers.ts` in `src/render/`: a new one gets one that nobody there has.
- **Guests walk round** what stands in a room, by the shortest way (`ways.ts`), and from the row at the desk to the front
  door as the carpet goes: along the desk, then up to the door.
- **What goes wrong on later days** by chance is drawn as each of them begins, from noon on Saturday on, by random numbers of its own
  (`troubles.ts`), out of the list in `laterEvents.ts`. `troubles` in the state has what that day brings and when it
  begins (`due`), and what has been `seen`. An event whose entry says `dry`, such as the mouse that comes in by the
  front door, never comes on a day with planned weather (`weather.ts`). That weather is no event of the list. The bus,
  the nap, the surprise party and the wedding below each fill the lobby, so no two of them are on the same day (`notWith`).
  What waits for somebody once it has begun is kept apart, until it has come or it is too late for that: `singersGo`,
  `batComesBy`, `dogComesOn`, `feudWaits` and `partyWaits`, and `bookedAt`, `hurry` and `stuckAt` in `troubles`.
  Each event has a file of its own. Edgar, Kevin Strand and the Ostranders are among those with a name whom an
  event has come in next (`named` in `troubles`, and `expectNamed` in `arrivals.ts`). On some days guests envy each
  other their coffee (`envy.ts`).
- **How a day picks** is in `pickEvents.ts`, which knows no event by name. Nothing comes again before all others that
  could come were seen, and a day has two of them if two fit: how often is in `config/troubles.ts`.
- **To add an event** for later days, add one entry at the end of `LATER_EVENTS` in `laterEvents.ts`, as saves know each by its
  place in there:

  ```ts
  {
    id: "geyser",
    weight: 1, // how likely it is, next to the others
    fromDay: 3, // the first day on which it may come; Friday is 0
    comes: { from: 9 * 60, to: 18 * 60 }, // when it may begin, in minutes after midnight
    dry: true, // may be left out; it then comes on days with planned weather too
    notWith: ["mouse"], // may be left out; either of two may say it
    start: startGeyser, // (world, state, config) => state
    // Only for games begun to try it out, and may be left out, as each of these may
    tryOut: {
      before: 120, // how long before it they begin, in minutes of the clock; else 30. Below 0 is after it
      prepare: fillRooms, // (world, state, config) => state, as they begin
      ways: { "big-geyser": withBig }, // more names to ask for it by, each for one way it can go by chance
      keep: keepIn, // (state) => state, in each step from then on until play begins
      inBed: true, // players are in bed by then, for what comes in the night
    },
  }
  ```

  At night `comes` goes on past `24 * 60`, up to `newDay`. What only comes in the course of another event has
  `comes: { in: "geyser", after: { from: 60, to: 180 } }`. What only comes on a day with planned rain or thunder, so
  many minutes after that has begun, has `comes: { inRain: { from: 45, to: 90 } }`. `start` is called once, at the end of the step in which it
  begins. All else is the event's own: a file with its rules, which `tick.ts` runs, its numbers in `config/`, and what it
  keeps in the state, with its check. It has to end by itself, as `due` only says when it began, and as the next day
  begins nothing here clears up after it. `start` must do without the random numbers in `troubles`, for
  `comingTomorrow` in `troubles.ts` to stay right: that tells, on any evening, what the next day brings.
  `test/sim/troubles.test.ts` checks every entry by itself. A save has events by their place in the list, and players
  have saves, so new ones go to its end. What else an event needs no line for is in `docs/merging-events.md`.

- **To try an event**, `withAsked(state, id, day, config)` in `troubles.ts` gives a state in which that day brings it and
  nothing else, whatever its `fromDay`. `laterDay` in `laterDay.ts` makes a whole game that begins half an hour of the
  clock before it, or as its `tryOut` says, with guests in the inn. They are asleep if that is before the morning. A development build does so with `?event=mouse`, and `&day=3` for another day
  than its first: press Play alone, or open it with `&seat=1` and `&seat=2` in two windows of a browser. That game is
  never saved, and leaves the saved one as it is. `?event=menu`, `menu-supper` and `menu-shop` begin in the same way with a
  kitchen that makes everything, at breakfast or before supper, or with the money to buy all that in the evening
  (`tryMenu.ts`). An event about somebody who checks out has its `tryOut` see to that
  there is one (`leavingToday.ts`).
- **A game can begin on the second day**, for who has played the first often enough. `secondDay` in `secondDay.ts` puts the
  inn together as two decent players usually leave it on Friday evening, from the new game that `createGame` makes, and
  plays the ending of that day with nobody doing anything. So it begins with the report, the bank and the shop, and
  goes by the rules from there. A development build does so with `?day=1`, and `scripts/count` with `--from=1`.
- **Stories that go on over many days** are in `stories/`, and are not drawn by chance. Each is a row of beats: a visit, a call,
  or something among the staff. `beats.ts` picks the beat of a day from what was done in those before it, and knows no
  story by name; `list.ts` has all there are. A beat takes the place of the second event of its day (`today.ts`), begins
  as `troubles.due` says, and none comes twice. How many go on at a time, and how long a beat waits for what it needs, is in
  `config/stories.ts`, as are the numbers of each story. A story that has begun goes on before another begins. A beat that is
  `isBooked` comes on its very day, and keeps events away that don't go with it.
  - `stories` in the state (`memory.ts`) has the beats that came, on which day, and what players did in each (`did`).
    While a beat isn't `over` nothing follows it, so every story has to end each of its beats by itself, whatever players do.
  - **Who comes** is either a guest with a name, let in by `guestCalled` or `comeIn` in `visits.ts`, with a nature from
    `config/storyPeople.ts`, or somebody who takes no room: one of the `cast` (`cast.ts`), who walks, waits, sits and
    leaves by rules of the story. `putOut.ts` makes the one out of the other. `cues` have what comes later that day.
  - **What they say** is in `affairLines.ts` and the like, with the words in `src/ui/words/`. A guest or one of the cast with
    `toTell` says that line as they are talked to. `answers.ts` tells the story what was answered, and that nobody did.
    Calls on the phone are in `calls.ts`, and things that are left in a room in `things.ts`.
  - **What stays** hangs on the board behind the desk (`board.ts`, drawn in `storyBoard.ts`).
  - **What lies about for a story** (`things.ts`, `keepsakes.ts`) is a keepsake that players carry, keep behind the desk, give
    back or throw away.
  - **What Sally and Lyle tell** (`staff.ts`) is in `stories.tells` until somebody asks them. Their quarrels as they meet are in
    `quarrels.ts`, his offer in `offer.ts`, and how it ends for them in `bothEnds.ts`.
  - **Ida Thripp's room** (`panel.ts`) is one of those that are open, and what she remembers of it goes by how the inn is
    built: near the phone or not, on the sunny side or not. A new room has clues by itself. Her case is in `suitcase.ts`.
  - **The letters of the bank** (`letters.ts`) are worked out for each evening from the beats and from what is owed. What is
    taken off the mortgage is in `relief.ts`. Its director goes round as the inspector does (`inspector.isFromBank`), and is
    drawn and heard as one of the cast.
  - **What Dot Marsh says** (`dot.ts`, `hints.ts`) has a line for each beat of all stories, or the type check fails.
- **To add a story**, add its beats to `list.ts`, its names of beats, deeds and people to `memory.ts`, and one step to `step.ts`.
  Then have the bot of `test/sim/stories/bot.ts` play it: each of its ways has to end, and leave a state that saves take.
  **To try a beat**, ask for it as for an event: `?event=affair-3`. Its `tryOut` has what was done before it, by more names if
  there are several ways to it, such as `?event=affair-3-lied`.
- **The hen** (`hen.ts`) gets about by the rules of the mouse, with numbers of her own (`config/hen.ts`), but strolls through
  the lobby and the hallway by herself. `hen` in the state has where she is and the eggs that lie about, and is missing while
  there is neither. Players drive her out of the front door, or she goes home in the evening. An egg goes in a player's
  pocket (`eggs.ts`), and at the front desk becomes `eggMoney`, which `moneyOf` counts. Who steps on one breaks it
  (`slipping.ts`): any guest who walks, and a player who runs, who is down as after a bite. What is left of it is one of the
  patches of `mud`, and only its id says that it is an egg.
- **Guests with a name** (`named` in the state) are like all others but for what `config/named.ts` has for them, a look of
  their own, and a few lines in place of those of others (`named.ts`). One comes as the first new guest of the day on which
  their event begins, or the next if two have theirs that day (`named` in `troubles`), and not if nobody comes in on it.
- **The hiccups** (`hiccups.ts`, numbers in `CONFIG.troubles.hiccups`) bring one guest down to a seat in the lobby, from
  where each can wake whoever sleeps. A tap by a player whom they haven't noticed scares them away for good. They notice
  who is in front of their seat, or runs nearby, and keep in mind whom for a moment (`seen`). A tap by one of those makes them
  wary, and then only water can be given. The hiccups end by themselves.
- **Kevin Strand** is a guest with a name (`named`), whose nature is in `config/named.ts` and isn't drawn. He sells alarm
  clocks. Once he has settled in, eleven of them are in the state (`clocks`), each with the time at which it goes off, drawn
  for hours at which players are up. Where they stand is worked out from the world (`clockSpots` in `alarmClocks.ts`): in
  his room, along the hallway, and one in the lobby. One that goes off rings until a player presses beside it, or it has run
  down (`alarms.ts`). After a while it wakes who sleeps near it, and as it runs down, who is up near it minds it too: once
  a stay. While one rings in his room he minds nobody who comes in, and no noise wakes him. As he leaves only the one in
  the lobby stays, which rings once more, and is gone by the next day.
- **The bell that is stuck** (`stuckBell.ts`, `bell` in the state) is a job at the desk, from both sides of it. Whoever
  holds it still frees it, in several goes: one that was held to its end stays, and one that is let go of is lost. Nobody
  holds it while they walk or talk. Who hears it is less happy the longer they do, unless shut doors are between
  (`stuckBellHeard.ts`). Meanwhile guests come to the desk to ask for something (`stuckBellAsks.ts`, on the plans `goAsk` and
  `ask`), from their seat in the lobby or from their room, and so interrupt who is at the bell. Once they are answered they
  want it as if they had called on the phone. It comes loose by itself after three hours.
- **The choir** (`choir.ts`, numbers in `config/choir.ts`) comes in early in the morning to rehearse in the lobby, and each line
  it sings can wake any guest who sleeps: less likely the fewer sing, and with the door to the hallway shut. A tap beside a
  singer quiets them for a moment, and they come along with that player, one with each, until they are out in the street. After
  a while all go out by themselves. If it has woken hardly anybody it leaves a tip, which counts as `earned`. Its singers
  aren't guests: `asSeen` only adds them to the guests of the state that is drawn and heard.
- **A guest who won't leave** (`wontLeave.ts`) is the first who is to check out once that event has begun, and alone in their room.
  Their `wontLeave` says how far that is. They sit down at the desk there, shout now and then that they stay, and can be
  talked to there. Their bed and towels are used by then, so anybody can carry those off by the usual rules. They want a
  coffee, or a towel if they drink none, as if they had called for it (`wants`), but it is never late. They go once they
  have it, once they were paid to, which is off their bill, once neither sheets nor towels are left, or in the
  evening. Then they check out as ever. Meanwhile the room is theirs, and who comes for it may find the inn full.
- **A secret reviewer** (`reviewer.ts`) is one of the new guests on some days: the first to come in once that event
  has begun. They have `reviews`, which `clues.ts`, `stepNotes` and the notebook that `src/render/` puts
  under their arm go by. They pay by a table of their own, `reviewPaysPercent`, and their payment has `review`, for the
  report to show it.
- **A guest who has vanished** (`vanished.ts`) checks out on the day of that event (`taxiAt` is when the
  taxi came), and has fallen asleep somewhere silly, by the furniture of a room that is open and no other guest's (`hidingPlaces`). They hide there (`hides`) until their taxi leaves. Their
  plan is `out` meanwhile, for all other rules to leave them alone, but their `place` is where they are. They mumble about
  it, which is heard through a shut door, and E looks into each such place once, for all players. Found, they hurry down
  to check out. Else they wake as the taxi leaves, mind it (`missedTaxi`), and go back up for an hour. They vanish only where
  no player sees it. The luggage cart counts as such a place while it is at home, and nobody pushes it before it was looked into.
- **On some days a plumber comes whom nobody has called** (`plumber.ts`). He is one of the guests, with a
  `plumber` field, who wants no room. What he answers to questions is in `plumberTalk.ts`: a real one has a good answer to
  each, and a fake to one of them. Sent off, he leaves. Let to work, or left waiting for too long, he goes to three toilets
  (`plumb`), and can be sent off there too. A fake leaves each blocked: it is kept in `troubles.clogged` until somebody who has
  the room can want it seen to, and is the same job as any blocked toilet. A real one mends them, and none is blocked by
  itself until `soundUntil`. He is one
  event, and a fake or a real one by chance: `?event=fake-plumber` and `?event=real-plumber` begin a game as each comes in.
- **The valuer** (`valuer.ts`) goes round the places of the inn's good things (`goods.ts`, and `goods` of the world), which
  are set out as his day begins and gone as it is over. The state keeps them among the bags, and only their ids tell them
  from those. What he sees near him, on a floor or in hand, goes on his list: `valued` in the state, by the day. The mortgage of
  that day is higher by it (`valued.ts`). He looks only in the lobby and the hallway, unless a player shows him round
  (`showRound`), whom he follows for a while.
- **The health inspector** (`inspector.ts`) is no player and no guest, as Sally isn't, and is in the state only while they
  are there. They go by the state alone, with nothing drawn: the lobby, the supply closet, and a few guest rooms that nobody
  is in. What is wrong near them they write down (`noted`), each thing once, and stand still for it. A press beside them,
  or one with a coffee in hand, holds them up for a while, only so often (`stalling.ts`). At the end what they found and the
  fine go into `inspections`, from which the evening's bill follows (`fineOf` in `money.ts`), and whether the certificate
  hangs in the lobby (`certificate.ts` in `src/render/`).
- **On a freezing evening** (`cold.ts`) it snows, and the fire in the lobby burns down fast. While it is good guests come
  down to sit by it and nobody rings the desk, and while it is low they ring for one towel after another, and mind it in the
  end. All of that goes by when the event began (`coldOf`), so nothing else is kept of it.
- **Who comes far too early** (`earlyGuest.ts`), at 7:30 AM, is a new guest like others, and one of those that the day has
  room for. If no room will be free by the evening they stay away. They ring at the desk, and sit down in the lobby if
  nobody has a key for them (`early`, with `sit` and no room). A player can give them one there. Meanwhile they look
  round, and say what is wrong: litter, no coffee, cobwebs, and broken boards near their seat. They mind each only if it is
  still so an hour later, and like the place if nothing is. After three hours that counts as a long wait, and they are at
  the desk like others.
- **Two who have booked the same room** come in together on some later days (`doubleBooked.ts`), or as soon after
  that as a room is free: `bookedAt` in `troubles` says that they are still to. They are guests like all others who come by day, but for
  `claims`: the room, which nobody else can have meanwhile, and what they have to show for it (`PROOFS` in `claims.ts`
  says which of it holds, and to players only its words do). A player who says whose the room is, or gives one of them its
  key, has decided. Who is wrong and isn't given it leaves. Who is right sits in at the desk (`sitIn.ts`), and so do both if
  nobody decides in time: until they get a room, that one or another, or until the evening. Whoever waits beside them
  loses patience twice as fast.
- **The Ostranders** (`ostranders.ts`), Neil and Carla, with their names and looks in `config/ostranders.ts`, come once in a
  game, by themselves, as the first two of their day (`arrivals.named`). In neighboring rooms they quarrel through the wall
  all night, and far apart they sleep. What guests with a name say in place of others is in `named.ts`.
- **A key on the wrong hook** (`wrongHook.ts`) is what comes of it if the next guest to check out is in a `hurry`: the key of a room that is free again hangs on the
  hook of one that somebody else has, best of one who is asleep. `wrongHook` in the state has whose key hangs on whose hook,
  and `keys` still who has it. Its tag and the empty hook show it, and for screen readers the hints, which speak of the hook. A player
  puts it right by hanging it where it belongs. If they give it to a guest instead, that one goes by its tag if a player has
  told them that room (`told`). Else they have the key of the free room but are `sentTo` the other one, and walk in on who is there. They hand the key in at the desk (`wrongRoom`), and wait for
  a room as at first. Who was walked in on (`strangerCameIn`) stays up for a while, minds nobody who comes in, and is
  over it once a player has said sorry (`apologize`). It rights itself once the key of that hook is back or either room
  can't be given, and who is on their way to a room that has become free goes to their own instead.
- **A guest who is locked in** their bathroom (`lockedIn.ts`) is `stuck` there, and `lockedIn` in the state has who, behind
  which door, and the mark on its lock. Four old keys lie about in the rooms that are nobody's (`oldKeys.ts`), one with that
  mark. They are carried like cups, but only `oldKeysIn` has them, and not `litterIn`: nobody minds them, and Sally leaves
  them alone. One that doesn't fit gets stuck for a moment. The guest shouts all over the inn, worse as time goes on, and
  names the mark in between or to who asks at the door. After four hours the door gives way.
- **The numbers of the guest rooms** (`numbers.ts`) all fall off at once, and lie about in the hallway until players hang
  them up again. `numbers` in the state has those that are off, carried and put down like bags, in no basket, and `wrongNumbers` the
  doors with one of another room, which falls off as soon as somebody uses the door. The key of a room shows whoever has it
  which door it fits (`whereTo.ts`). On the way to a room without its number a guest walks into another first
  (`astray.ts`, and `astray` in the state), and whoever stays there shouts, or wakes. In the morning all are back.
- **The garbage truck** (`garbage.ts`, `config/garbage.ts`) isn't drawn, and isn't in that list: it comes at 8 AM on
  Mondays and Thursdays (`truckOn`), besides whatever else does, so the state needs nothing for that. From Sunday on each bag stays in the big bin in the street (`dumpsters`), which
  takes no more once it is full, and only the truck empties it. On the days before, a bag thrown in is simply gone. The
  truck is only heard, 8 seconds before it empties the bin (`src/session/sounds/truck.ts`), and the report of the evening
  before says that it comes. What isn't in the bin by then waits for the next. With nowhere for a bag to go, Sally leaves
  the bins alone. `?event=garbage` begins a game shortly before the truck (`garbageMorning.ts`), as if it were an event
  of the list.
- **Two who aren't speaking** (`notSpeaking.ts`) sit down as far apart in the lobby as they can, and are `feud` in the state
  until it is over. They speak to each other only through players: each talk is one half of a message (`messages.ts`),
  heard from the one or told to the other, by turns. Any player can tell what another has heard. The right answer is
  the message word for word, and `warmth` counts those against the others. They make up at `closeAt`, or have had
  enough at `coldAt` or once it is `until`. If one is called away it ends with nothing lost or won. Until two can
  come down, `feudWaits` in the state says until when that may still be.
- **Who comes by bus** (`bus.ts`) is no guest: `bus` in the state has them all, until it is gone, with random numbers of its
  own. They line up in the lobby. The first in line goes to any guest room whose door stands open, if nobody is in there
  and its toilet works, and shuts the door on the way out. Some leave the toilet blocked, which is a job as if its guest
  had called about it. Who waits for too long strays into a room, and a guest there is `disturbed`. They all leave with
  the bus, and nobody of them is there for long after. In `src/render/` they wear the clothes of guests.
- **Those who nap** (`naps.ts`) are no guests. `nap` in the state has since when they are there, who is awake and what woke
  them, and when they left. Where each is follows from the step, on a way to a mat that is worked out once. A noise in the
  lobby wakes some of them: a player who runs, uses a door or treads on one, the phone, the bell, or a shout. They nod off
  again after a while. Who sleeps as the hour is over pays, into `tips`, and if all are awake at once they leave unpaid.
  `withNappers` adds them to the guests of the state that is drawn, and `mats.ts` in `src/render/` draws their mats.
- **A surprise party** (`surpriseParty.ts`) is for a guest who is up in their room. Three friends come in, and tell what is
  needed. E tells each to hide beside a seat (`spot`), where they get up again after a while as long as there is light. E at
  the fuse box pulls the fuses: the usual power failure, but `byHand`, with no lightning. E beside the guest on their way
  down stalls them, three times at most. As they come into the lobby, all must be down in the dark. If so, who is there is
  happier (`goodParty`), and there is money in `tips`, which `moneyOf` counts. If not, it is `partySpoiled` for them. Then
  the light is back, and the friends leave. They also do if the guest never comes. All of it is in `party` in the state,
  which is null otherwise. The friends are no guests: `withFriends` adds them to those of the state that is drawn.
  Until a guest can be surprised, `partyWaits` says until when that may still be.
- **A wedding in the lobby** (`wedding.ts`) is paid for in the morning. `wedding` in the state has its hour, who was shown
  to which seat, who has the lost ring, and how it ended. Who is there, where they are and what they say follows from that
  and the step (`weddingParty.ts`): they are no guests, and only `asSeen` puts them among the guests, to be drawn and heard.
  By the hour the lobby needs a clean floor, a good fire, coffee and everybody seated (`weddingNeeds`). In the ceremony the
  ring rolls off, to a spot worked out from the step in which it was booked (`ringOf`). It ends as `wed`, with a tip,
  or as `notReady` or `ruined`, with the money given back. All of that is in `tips`, as with the nap and the party.
- **The 9:15 train** (`train.ts`) is such an event. It begins in the night, as the day does, if at least two leave on that
  day: each of them has a train to catch (`trainAt`). The report of the evening before warns of it, by `comingTomorrow`.
  As they get up they draw when to set off, by how far they have to the desk, for all to be in line by 8:50, and run. At
  9:15 all who are there and aren't being served leave the key and the money, as after a long wait. Who comes down later
  has missed it and has time.
- **Smoke** (`smoke.ts`), another one, gets thicker while the fire burns, and goes out by the front door while that is
  open. At the stove the fire is put out first, and then the flue is cleared, both by the job `flue`. If nobody does, the
  soot falls down by itself after `smoke.lasts`. `GameState.smoke` is null while there is none. Once it is thick enough all
  guests who stay go out to the street (`smokedOut.ts`), by the plans `getOut`, `outside` and `goIn`, until most of it has
  gone. Who is at the desk keeps their place. What they had on is in `smokedOut`, for them to be drawn in their pajamas.
- **On some later evenings guests hold a séance** in the lobby (`seance.ts`), `seance` in the state while it lasts. A few of
  them get a seat each and stay in it. If too few are free they try for an hour, until `seanceBy`. Meanwhile the fuses work
  loose now and then: a job at the fuse box of its own, to be done in time, or the power fails and frightens who is there.
  It is dry, so `weather.ts` has the power back at `lightsBackAt`. The noises come from wind-up teeth (`teeth.ts`), which a
  player can take and show them. It takes itself out of the state as it ends, so it is apart from the other rules of a step.
- **A snowball fight** (`snowballs.ts`, `snowFight` in the state while there is one) is four neighbors, who are no guests.
  They throw open the front door, run about the lobby, and throw at whoever is there. Whom a ball hits drops what they
  carry, and a guest minds it once a stay (`snowed`). Where a ball lands there can be slush, which is mud by another look
  (`isSlush`). What players do about it is in `snowTaps.ts`: with the front door open they throw back, and two hits send
  one home. With it shut nobody gets more snow, and each goes home once told to. All go by themselves after two hours of the clock.
- **A bed breaks** at midnight on some later days (`brokenBed.ts`), under a guest who then sits in it and shouts. While it is,
  `brokenBed` in the state has whose it is, where the spare bed is and who has hold of that (`spareBed.ts`). The spare one starts at the marker
  `spare-bed` in the supply closet. It follows its holders through open doors in the step in which they walk (`haul`), and holds
  back who gets too far from it. It is put up once it is near the broken one. If none comes, the guest's plan is
  `takesBed`: they sleep in the manager's bed and go home in the morning, and `sleepElsewhere` alone moves them.
  If nobody is in bed at midnight, `bedWaits` says until when it still may break.
- **A thief** (`thief` on the guest, `thief.ts`) goes from their room to the supply closet for a towel or sheets, or to the
  coffee machine for a mug, one at a time and by day, and home again with it in hand for all to see (`lootInHand` in
  `loot.ts`). What they take from a shelf is missing there, but for the last of it, and `check.ts` counts it with all else
  that is about. Once anybody has something, E stops any guest who is out of their room (`confronting.ts`), and players
  wish them well or ask whether it was them. Who has any gives all of it back, and never does it again. All others are
  insulted. A thief who isn't caught leaves for good with it, and the inn buys as much anew (`spent.stolen`).
  If no guest can be one as it is time, `thiefWaits` says until when one still may.
- **Priscilla Oake** (`priscilla.ts`) is the first who comes in on such a day, with a look that nobody else has
  (`keepsakes.look`). If nobody does, another guest does the same. In the evening she lays five things in the hallway, and
  others come out one at a time and carry one home each. From 7 AM she stands by her door and wants all of it back by 10,
  handed over in person: a star more, or one less. Whoever has one of them in their room minds nobody who comes for it
  then. `priscilla` in the state is there until it is over, and `keepsakes` has each thing that she is without, on a floor
  or in hand, of a player or a guest. They are no litter, and no room is unclean for them. Who is about this has the
  plan to `potter`: they walk to `pottersTo` and see to it there.
  If nobody is up for it as it is time, `priscillaWaits` says until when somebody still may begin.
- **Who comes in from the rain** leaves a few patches of mud in the lobby on their way in, and seldom one in the
  hallway: drawn as they come in (`mud.ts`), the same for the walk-in and who was out. Nobody leaves any on the way out,
  in a doorway or in a guest room. None is left over other mud, nor made up for further on, so it never stacks.
- **The weather** follows from the step alone (`storm.ts`): the storm of the first day (`CONFIG.storm`), and after it the
  spells of rain in `CONFIG.weather`, each from when to when, how strong, with lightning or not, and when that puts the
  power out. So far it rains on Sunday, and there is a thunderstorm on Tuesday. All that is wet, drawn or heard goes by
  `rainIn` and `strikesOf`, on any day. `weather.ts` puts the power out, once in each such spell, and has it back
  as the rain is over if nobody has seen to it. The bill of the evening before says what is to come (`forecastFor`).
- **Guests** share one set of rules (`guests.ts`): see below.
- **`GameState`** is everything that changes, for all rooms at once: players, guests, who is still to come, keys, mud, mice, things
  on the floor, bins, the big can, bags, payments (as one sum once their day is over), which doors are open. It is plain JSON, so it can be sent, saved and compared.
  Nothing derived and no words are in it.
- **`tick(world, state, inputs, config)`** is one step, 20 a second. It returns a new state and leaves the old
  one alone. The same inputs always give the same game: no clock, no `Math.random`, only seeded numbers.
- **Nobody is "the player".** Players and guests have ids, and each is in a room. The rules take any number.
- **Units:** whole numbers, 3200 to a tile. All numbers that tune the game are in `config/`, by what they are about, and
  `config.ts` puts them together.
- **What E does** is worked out in one place, `interaction.ts`, for both the action and its hint. A guest who
  talks to a player never takes E from them: it picks an answer only beside that guest, with nothing else to use there. Last of all, with
  nothing to tap or hold, it has the player say something kind to a guest beside them who has nothing to talk about
  (`kindWords.ts`). One who comes home singing goes before a door, as they are soon gone. A kind word changes nothing for the guest, and only screen readers get a hint of it.
  Said to Sally it is marked, as there is one of her, and goes before a door that is further away. She grumbles something back (`grumbling.ts`), which changes nothing about what she does.
- **Doors** open and close with E, and stay as they are left. An open one can be closed from further away than anything
  else is used (`closeReach`), but only where E has nothing else to do in ordinary reach than put down what is in hand,
  and never from behind the counter. Walls block everyone but where a door is open, and nobody is moved from room to room: they walk. Guests open a closed
  door, go through and shut it behind them, but leave one that they find open as it is.
- **A guest room can be closed**, with its bathroom (`closedRooms` in the state). `openRooms.ts` tells which are open, and
  is what to ask where a rule goes through the guest rooms for one to give, clean, count or go to. Nobody opens the door of
  a closed one (`isBoardedUp` in `doors.ts`), and its key stays on its hook. A state in which a guest has one, or it is
  reserved, or in which anybody is shut in one, is refused. Its boards are made at the start, and only shown or hidden
  (`doorBoards.ts` in `src/render/`).
- **The storm closes some guest rooms** (`stormDamage.ts`), each from the day that the world has for it (`closesOn` in
  `rooms.ts`). Who settles in there before stays only until that day, and from then on nobody is given it, and Sally
  doesn't begin on it. It closes as soon as its guest has checked out and nobody is in it, its bathroom or its doorway, or
  in the morning if nobody slept there. What of other rooms lies in it goes back to its place, sheets and towels to their
  shelves, and bags and cups are thrown away. `stormHit` in the state has when that was: it happens once to a room, and
  the news of it goes by that. It doesn't wait for players who are away: they are moved out into the hallway.
- **The shop** (`shop.ts`) has things for one player, once each, and things for the inn, which are bought once for all.
  `waresFor` lists what it has for a player now, each of a `kind`, and each is picked by an id of its own.
  Each kind has a shelf, the cheapest first, and `leavesFor` has the pages of them all, with what is bought at the end of its shelf. Which page
  is open is no part of the state: it is in the controls of each window (`leaf` in `controls.ts`), as what is marked is,
  and up and down go only to what is on it.
  What the inn has bought for good is in `innOwns`. All that it can buy so is one list, `innShop` in `config/money.ts`, with
  the price and the numbers of each. The rule that one changes asks `hasUpgrade` (`upgrades.ts`), and buying, saving and
  checking go by the list. What Sally is paid more for by the day costs nothing there: it is
  agreed on, and taken back in the same place by an id of its own, and is on each evening's bill (see Sally below). As anything is bought, nobody in the shop can press
  anything for a moment.
- **Some of it makes a job quicker** (`tools.ts`): a broom and a mop for who has them, a plunger and the labels in the fuse
  box for whoever does that job. How much work a job takes stays the same. `workInStep` says how much of it a player
  does in each step: one, or two with such a thing. Two at one job add up, each with what they have.
- **Some of it is more of what there is**, for the inn. One function each says what holds now, by `innOwns`, and
  everything that asks goes by it: `cordTilesOf` in `talking.ts` (how far a call reaches, though never through a door),
  `binHoldsOf` in `litter.ts`, `patchesOf` in `mud.ts` (drawn as somebody comes in) and `sparesOf` in `linen.ts`. The
  spare sheets and towels come to their shelves as they are paid for. `check/things.ts` takes the most that there can ever
  be, and `check/together.ts` only as much as goes with what the inn has.
- **Each thing that the inn can buy** is an entry in `CONFIG.innShop` with a price and the numbers of its own rule.
  Doors shut themselves (`doorClosers.ts`), who gives the most stars leaves a tip
  (`tipFor` in `money.ts`), a faster washer and a karaoke machine wake who sleeps near them (`racket.ts`, `karaoke.ts`),
  a vending machine has wrappers dropped (`snacks.ts`), earplugs let half as much noise through and some alarms go
  unheard (`earplugs.ts`), a parrot repeats complaints (`parrot.ts`), and a cat lies down on made beds (`cat.ts`).
  Better beds (`betterBeds.ts`) are sold for one room at a time like repairs, and go by the guest: `fineBed`. What such
  machines earn is in `earned`, apart from what guests pay. What the state keeps for any of these is missing until the inn
  has it. Those that stand somewhere are no furniture, as the world never changes: `upgradeSpots.ts` says where they are,
  always where nobody can stand, and `upgrades.ts` in `src/render/` makes them all at the start and shows them later.
- **A closed room is repaired from the shop** (`repairs.ts`), one at a time in the order of the world. The id of a repair
  names its room, and in that moment nobody buys the next by mistake. `reopensOn` in the state has the day as which each such room is open again, and stays: the price of the
  next goes by how many there are, and the note in the morning by the day. It opens as that day begins (`reopening.ts`),
  before it is drawn who comes on it, or at once if it is paid for after that. It is filthy: the only way mud gets into
  a guest room, but for a hen party. Sally mops it there only while no guest is in.
- **Things on the floor** of a guest room are carried to where they belong. The state keeps where each one is:
  on a floor, in someone's hands, or put away. Each player carries one thing at a time, and a key besides, or several on a big key ring. The
  pillow goes back on its bed, the towels on the rail in their bathroom, and rubbish in a room's bin. What a guest
  forgot goes in the wardrobe of its room (a shoe, a sock) or on its desk (a book, cards). What comes to lie on a
  floor, and in which of the places for it, is drawn (`strewing.ts`): small things share theirs, one in each at a time.
  A bin holds a few things, and the state keeps how full each is. E at a bin with empty hands takes out its
  bag, which the state keeps from then on. A bag goes out of the front door to the big bin on the street, which
  gets rid of it until that fills up on later days (see the garbage truck above). On the way it can wait in the big can in the supply closet, of which the state keeps how many bags are
  in it. E there with empty hands takes them all out as one big bag, which is one of the state's bags too: its id
  says that it is big, and its `count` how many are in it. What of it doesn't fit in the big bin stays in hand. Bags and towels from the closet are put down and picked up by the same rules (`litter.ts`).
  A guest who has anything lying near them for 2 seconds, in the same room, says so and is less happy, once a stay
  (`minding.ts`). What is in the street doesn't count. In their own room and its bathroom, nor do the things that belong
  there, or anything at all before they have settled in, which they complain of instead.
- Guests who are up look around every few minutes for cobwebs and broken floorboards near them (`shabbiness.ts`). Once
  they have been around either for about four hours in all, in a row or not, they are less happy for it: once a stay
  for cobwebs, and once for floorboards. It is told in the report, and they say nothing of it.
- **Sheets and towels** of a room are replaced once its last guest has gone down to check out. Their bed is `used`
  (`linen.ts`), and E strips it. Their towels hang `used` on the rail in the bathroom (`towels.ts`), and E takes them
  off, which leaves them `inWash`. One can have both sheets and towels in hand, and nothing else with them. Clean ones
  come from two shelves in the supply closet, `linens` and `towels`: the sheets make any stripped bed, and the towels go
  on any empty rail. A bed that was only slept in, by a guest who is out, is made with the sheets that it has.
- **A basket** from the shop is one player's own, and carries three small things at once: whatever lay on a floor at
  first, sheets and towels, but no bag and no cup. `canHold` in `loose.ts` has the rule of what fits in somebody's hands
  together, for taps, machines and the check of a state alike. E picks up until it is full. Beside a place that is for
  any of it, all that goes there goes at once: rubbish in a bin, what was forgotten in a wardrobe or on a desk, sheets
  and towels in a machine, clean ones on their shelf. A bed and a rail take one each. With nothing else to do there E
  puts all of it down, each thing a bit apart (`spotsAround`). But it does nothing beside something that a full basket has
  no room for (`basketFull`), a shelf with stock and a machine that is done among them, or beside a bag to take out, which
  takes empty hands (`needsHands`). A shelf gives who has a clean one in hand more of them only as long as more beds or
  rails need any, and else takes all back.
  It is drawn on the arm of its player with all that is in it, in every window (`render/basket.ts`).
- **The laundry** (`laundry.ts`) is a washer, which runs for two hours, and a dryer, for one. E puts all in hand that is
  used in the washer, and all that is wet in the dryer. A machine keeps it until someone takes it out, or swaps it for
  what they hold. It may be more than they can hold, if somebody with a basket brought it: the rest lies at their feet then. While it runs, what is for it can be put down before it. The state has how many sheets and towels are
  on the shelves (`laundry`), two of each to begin with besides those in the rooms. All others are in a room, in a
  machine, in hand or on a floor, so there are always enough for every bed and rail.
- **Luggage.** From Saturday on who comes in brings one to three pieces (`luggage.ts`), whose ids say whose they are and
  how big. So a piece is there once, and for as long as its guest is. They put them down in a corner of the lobby
  (`luggage` in the world) before they go to the desk, and have them in hand again as they leave, wherever those were.
  `goesTo` in `bringing.ts` tells which room a piece is to be brought to: none before its guest has a room, then that,
  and on their last day the lobby. Only what is elsewhere can be picked up. A suitcase takes both hands, also the one for
  a key, and slows who carries it. Luggage isn't among what `litterIn` lists, so nobody tidies it up, and a room is as
  clean with it. What guests think of it is in `awaiting.ts`: they wait from when they have settled in
  (`awaitsLuggage`), ask on their last day for it to be brought down (`asksDown`), and go a little later for that.
  Until then they put away what is in their room, a piece at a time, out of all ways and while no player looks in
  (`unpacking.ts`). Nothing is kept of that: what lies in such a spot is unpacked, and drawn open.
- **The luggage cart** (`cart.ts`) is no furniture, as it moves. The state has where it stands, or who pushes it and which
  way they last went. It blocks nobody, so it can't shut anybody in, and it goes through every door that who pushes it
  does. Luggage on it is `onCart`. It can't be moved until the children of the first morning have gone, as one sleeps on it.
- **Conversations** are lines and choices by id in `dialogue.ts`. The words are in `src/ui/words/`.

## Guests: `src/sim/`

### Who they are, and how long they stay

**Guests** share one set of rules (`guests.ts`). What sets one apart is their `personality`: numbers in
`config/guests.ts`, which the rules ask for through `personalities.ts`. A new kind of guest is a new entry there. When they
sleep goes by another thing, their `trait`: see below.
Each has a day they check out (`checksOut`), counted from the day the game starts on, 0, and the day
they came (`cameOn`), below 0 for who was there already. On the day they check out they go down to the desk, give
their key back, pay for all their nights and leave (`checkingOut.ts`). With nobody to serve them they leave the key
and the money there. Nobody pays before that, and each pays once. The bed is to be made as soon as they go down.
No two set off at nearly the same time (`checkOut.apart`), though they can still meet at the desk. They
ring the bell there (`bell.ts`), which is heard all over the inn, and who can't see them reads in a corner
that they wait.

### Going out, and what they leave

On other days they may go out (`outings.ts`), decided once for each day (`decided`), as they get up or as it begins. When goes by
what they are here for, their `purpose` (`purposes.ts`): who works leaves by an alarm before 9 AM on weekdays and is back
after 6 PM, and who is on vacation is gone for most of the day. They are back well before bed. Who only rests plans
nothing, but goes for a walk of an hour to three, once a day at most (`walked`), when they want to get out. Who is here to party goes out in the evening, also on the day they came, and comes back late at
night. Then they are `hungover` until the afternoon (`hangovers.ts`): they sleep in, walk slowly, and mind being woken
or walked in on more than others (`wantedQuiet`).
From the front door to their room they are `tipsy` and sing out loud (`singing.ts`), a bit slower than others. Each
guest asleep behind a door that they pass in the hallway can wake from it, by chance, and shouts from bed, which costs a
little, once a stay (`heardSinging`). A song is heard further than talk, through every shut door on the way, by the
first of them. Any player beside the singer can ask them to keep it down with E. They say sorry and go on quietly, but
one in three begins again once, softly. That they sway is only in how they are drawn (`swaying.ts`).
On some later days two guests go out in the evening, as soon as two can (`twoSingers.ts`), and are back the next morning.
Two who were at the same party (`duet`, with the id of the other and when they are back) come home one behind the other
and sing the lines in turns (`duet.ts`). Each wakes others more easily. If only one of them was asked, they begin again a
few seconds later, for as long as the other still sings and no player walks beside them. Once both are quiet at the same
time they stay so, and each stops in their own room at the latest.
The purpose is as secret as the trait. While one is `out` they are kept at the end of the street, where nothing sees them nor they anything,
and still have their room and key. Nobody goes while a mouse is in their room, or is
still to come: they go late then, or not at all, as does who sleeps past it.
As they shut their door behind them, but for the evening, with nobody else of the room in it, they leave it to be made up
(`makingUp.ts`): the bed, the towels and a thing or two on the floor, each in one of its places in `rooms.ts`. Only
what is put away can land there again. Coming back they look at it: a room that is fully clean pleases them
(`madeUp`), a bed that isn't made bothers them (`notMadeUp`), each once a stay. They can sleep in a bed that isn't
made, which is no job while somebody lies in it. What they may have left brings no mouse, and the report doesn't
tell of it (`isLeftUndone` in `faults.ts`), nor of their bin. While a player is in the room or its bathroom, all of that waits
(`leavesMess`) until they have gone. If they never do, the guest finds the room as it was, and thinks nothing of it.
A guest room is fully clean (`isFullyClean` in `faults.ts`) once its bed is made, its things are where they belong,
nothing lies on its floor or its bathroom's, and its bin is empty. The report names a room that lacks only the last.
Who moves in or looks for a room asks for less (`wrongIn`): neither the bin nor the bathroom.

### In their room, and in the lobby

Who already sleeps in a room at the start is listed with that room, in `rooms.ts`.
Whether they stay in their room (`plan`) is kept apart from what they are `doing` there: sleeping, reading their
phone in bed, or sitting up, upset at being woken; working at the desk; upset by who walked in on them; or getting up and walking from one to the
other. While they are awake they read and work by turns, each time for as long as is drawn anew (`days.ts`), and one
of a room at a time has its desk.
Between two of these turns, who stays in may come down to sit in the lobby for a while (`sitting.ts`). The `seats` of
the world are worked out from the lobby's furniture (`seats.ts`), each with a place to stand beside it; one that nobody
can stand beside is none. A guest has their `seat` from when they are about to set off until they have got up from it,
so no two go to the same. They go only if they are back well before their evening or an outing, and not with a
hangover, a towel to come, a mouse in their room, or on the day they check out: so nothing comes due while they are
down. It is no outing, and leaves nothing to be made up. Whether they read their phone there or look round is only in
how they are drawn.
Some of those here for work do it from the lobby (`worksHere`, drawn once for the stay) rather than go out. As they get
up for a workday they plan their `shift`, from when until when. They go down by the same rules as others, but as soon as
it begins, not to the chess table, and no more than two at once. They have a break or two in their room, and work at
the desk there if no seat is free. Their room is left to be made up once a day, as they first go down (`leavesMess`
until then), and looked at once, when the shift is over and they are back in it. During a break it is as it is. The
laptop they have with them is only drawn (`laptop.ts` in `src/render`).
Who wants a coffee enough comes down for one, by the same rules (`coffee.ts`): with a seat already theirs, they stop at
the machine on the way to it (`getCoffee`, `atMachine`), one guest at a time. As they begin to fill their `cup`, all of
it happens in that one step: they want none for hours, and are a little less tired. Who finds none says so, and minds
once a stay (`noCoffee`). With a hangover they come down for this alone. The machine is empty as each day begins, until a
player makes coffee. Then it has so many `cups` (`pot.ts`), one less with each that a guest or a player takes, and with the
last it is empty again. How many goes by the best machine that the inn has bought (`cupsHeld`). One that a player brings back goes in again, if there is room. Nobody
goes before 7:30 AM (`from`), nor before 10 AM on the first day (`firstFrom`), for players to have had the time to make it.
What somebody up in their room does next is worked out in one place, `nextFor` in `routine.ts`: first what is due or
keeps them there, then bed once they are tired enough, then what they want the most if they want it enough, a coffee or
to get out, and else to go on reading and working by turns. To get out is a walk for who can go on one, and otherwise
a seat in the lobby.

### What goes on inside them

What goes on inside them is kept in meters (`meters.ts`): how high one was at some time, which way it goes since, and
the guest's own rates for that, drawn once. So the state only changes as it turns. How much they want a coffee
(`craving`) only rises, until they have one, and who drinks none has no such meter. It is as secret as the trait below.
How much they want to get out of their room (`restless`, in `restless.ts`) rises while they are up in it, faster by day
and most in the evening, and falls while they are anywhere else. The third is how tired they are (`tired`). It rises while they are awake, faster from the evening of their `trait` on,
and falls while they sleep. They go to bed once it is high enough, get up once it is low enough, and then decide on
their day. The
trait (early bird, ordinary, night owl or party animal) is a secret, which nothing drawn, said or shown may ask for,
but for the clues below.
Who has gone to sleep is `abed` until they are up for the day, so that whoever was woken lies down again, unless they
are nearly rested. An `alarm` has a guest up by some minute however tired, now for whoever checks out.
Who works has one too, which rings once a day; who has only just gone to bed sleeps through it, and stays in. The walk-in
hasn't slept all night, and so is as tired as can be. A guest's day begins at `newDay`, 4 AM, not at midnight
(`dayOf` in `clock.ts`), as some are up until after that.
Who settles in walks to their bed, and sleeps or reads there by how tired they are.

### Noise, and who walks in on them

A player's noise wakes who sleeps (`waking.ts`): a door of their room opened or shut, or running there, each by
chance. They sit up, shout at whoever is there, and a while after everyone has gone sleep again or stay up.
One who is awake as a player comes in from outside their room gets a start and shouts at them (`intruding.ts`), each
time. They drop what they do, which their `doing` keeps as `then`, until a while after everyone has left. Whatever
comes due meanwhile, such as checking out, comes first. It costs them happiness only once (`disturbed`). Nobody angers them
while a player talks to them, or while a mouse is in their room and a little after it is gone: none of that costs anything
either.
Nor does anyone who comes while they wait for something they have asked for, or soon after it is done. `stepAwaited` in
`awaited.ts` keeps that as `expects`, for all of a room: `now` while one of them waits, and then the step in which it was
done. If the door wakes them meanwhile, they say something thankful in place of the shouting. A new thing to ask for goes
in `isWaiting` there, and in the list of `test/sim/everythingAsked.test.ts`.
A shout carries further than what is said, one about a mouse furthest, and softly through a shut door into the
room behind it, where its words are over the door.

### The mouse

A guest room can have a mouse, listed with it in `rooms.ts` along with the room whose making up brings it, once a
game (`panic.ts`, and `mice.ts` for what others ask about it). While that other room isn't ready and a player is
upstairs, the guest gets up unseen and waits behind their door. In the step in which a player passes it, they burst
out screaming. They run about in the hallway for as long as the mouse is in their room, and after a while stand there
and tremble. How long the mouse stays costs them happiness, and to be rid of it in no time pleases them. The mouse
(`scurrying.ts`) runs from players along ways on the grid of `ways.ts`, and through open doors only. Once it is out
of the room the guest runs home, away from it for as long as they dare, shuts the door behind them and goes on
with their day. They do so at their bedtime too. The mouse is gone for good in the street, or at the end of the day.
Whoever is nearest as it runs out of the front door calls something after it (`mouseOut.ts`).
Any other guest who is awake and sees it near them in the inn shrieks and minds it, once a stay (`mouseSeen.ts`).

### The toddler

On some later evenings a toddler whom a guest looks after bursts out of that guest's room (`toddler.ts`), once one is up
in theirs. `toddler` in the state is missing while there is none. They run about on the mouse's floor (`scurrying.ts`), by
open doors and never through the front door, leave a few muddy prints, and run from players who come near: faster than
those walk, but not than they run. E beside them (`catch`) has them go by the hand of that player, until they are near the
door of their room, where they go in by themselves. They get loose from who leaves or is too far away. If nobody brings them
they trot home once they are worn out, or as everybody is asleep. Their guest shouts after them, and is happier for one
brought back (`toddlerBack`), or minds it (`toddlerLate`).
If no guest is up in their room as they are to, `toddlerWaits` in the state says until when one still may.
Until then no noise wakes them and nobody disturbs them.
On some later nights another comes for rubbish (`rubbishMouse.ts`): unseen, to the guest with the most of it in their bin,
on their floors and in bags there, and to nobody if there is none. It is `nesting` in `mice`, by the name of any guest
room, until the morning. Then that guest bursts out by the same rules as a player passes, or by themselves in the end. If
the rubbish is taken out before, it is gone as it came, and they never know. Nobody has it twice in a stay.
The evening before, the guest to whom it would come says through their door that something rustles (`rustling.ts`).
A mouse that comes by day (`bringMouse`) is there beside that one, by the name of another room if it has to.

### The raccoon

On some later days a raccoon runs in by the front door (`raccoon.ts`), with rubbish of the street. `GameState.raccoon` is
there only while it is. It runs from players by the rules of the mouse (`stepMouse`, with numbers of its own), so they
herd it, and it is gone for good once it is out of the front door. That it never opens itself. While nobody is near it opens
any other door on its way to the fullest bin, digs out what is in it (`loot`), and drops that as it runs about: things of the inn
that had been thrown away, which are picked up like any others. In the evening it leaves by itself, whoever is in its way.
Guests who see it shout what helps and mind it, once a stay. In `src/render/` it has a shape of its own on the joints of the
mouse (`raccoon.ts`, `raccoons.ts`).

### The bees

A swarm (`bees` in the state, missing while there is none) gets about on the same grid as the mouse (`bees.ts`), and through
open doors only, so players steer it with doors. It likes guest rooms. It goes after any cup of coffee that a player carries
or has put down, if it smells it, so it can be led out of the front door. Out there it is gone for good. It never goes out by
itself until the evening, when shut doors don't hold it. Players in its middle are slower and yelp.
Who is up in a room with bees runs down to a seat in the lobby, by the rules of `sitting.ts`, and stays there until they are
out of it. Who sits in the lobby goes up instead (`beeScare.ts`). Who is close to them is stung once a stay (`stung`).
`swarm.ts` in `src/render/` draws all the bees as one mesh, which it writes anew for each picture.

### Trevor

Percy Vale, a magician, has a mouse, Trevor, who gets out once in a game (`trevor.ts`): by day, while Percy is up in his
room. Percy runs about in the hallway and cries for him, by the rules of `panic.ts`. Trevor is `trevor` in the state, not
one of the `mice`. He gets about as they do, but is tame (`stepTame` in `scurrying.ts`): he comes to who stands or walks,
and runs only from who runs, for the front door as any mouse. Back in Percy's room he sits until Percy is there too. Out in
the street he is gone for good, which costs Percy three stars. If nobody sees to him he is back by the next day. Others
who see him mind him as a mouse. Only his bow tie tells him apart, of the red of Percy's own.

### The bat

On some later evenings a bat comes to the bedroom of a guest who is in (`bat.ts`). What the guest does is what they do for a
mouse, by `stepScene` in `panic.ts`: what is a mouse's or a bat's own, such as what they scream and what it costs, is in
`fears.ts`. The bat flies about the lamps of its room (`flyToLight`). While those are out it goes to the nearest room that
is lit (`isLampLit` in `bats.ts`), by the ways of the mouse, so through open doors only. The street is always lit, and there
it is gone. Who runs near it, or another guest who shouts, drives it back, further from the street. While it is about, and
only then, E by a lamp puts out all of its room, or lights them again: `GameState.bat` keeps which are out, so all are lit
once it has gone. It goes by itself after a few hours, unseen if it can, or as everybody is in bed.
Its event only has it wait for somebody to be in their room (`batComesBy`). Tests use `bringBat` to have one at once.

### The dog

`dog` in the state is there while a guest has theirs with them (`dog.ts`). He gets about on the floor of the mouse. What he
`does` is where he wants to be: by his owner until they have settled in, at rest in their room, on somebody else's bed for
a nap, by the player who leads him, or out of the inn once his owner has gone. Any shut door on the way there he `barks`
at, until it is opened or he has got it open himself after a while, so he is never stuck. After half of that everybody in
earshot minds it, once a stay (`heardDog`), and may wake. He doesn't push past a player in a doorway, and gives up on a nap
for that. A bed that he has been on is used, or rumpled if somebody has the room, and his paws leave mud as he comes in
from the street. A walk out there makes his owner happier (`dogWalked`), and him sleep for hours. Owners shut no door
behind them while he is there, and mind neither that theirs is open nor who comes in for him.

### The skunk

On some later days a skunk comes up the street and sits down by the front door (`skunk.ts`). `GameState.skunk` is missing
while there is none. It follows whoever has rubbish in hand, or some that lies about, by open doors and slower than one
walks: led to the far end of the street it is gone, and in the evening it goes by itself. There is always something in a
bin as it comes. A player who runs near it, or shuts a door there, gives it a fright. It warns them first, and sprays
all players near it if they run on or it has another soon after. Guests shut doors softly. By a front door that stands
open it comes in after a while.
Who is sprayed `reeks` (`reek.ts`) until that wears off, or is scrubbed off in any bath, sooner with help. No guest talks to
them. If it sprays indoors that room has `fumes` (`stench.ts`) for hours, less long with the front door open, and nobody
sits in the lobby while it does. Who smells either minds it once a stay. All of the smell is drawn as one set of puffs
(`skunkView.ts` in `src/render/`).

### The reservation

On some later days a room is reserved from the morning on: `troubles.reservation` in the state names it. A card on its door
and a sign at its key say so, and nobody else is offered it, gets its key or comes for it (`isKept` in `reserved.ts`).
`reservation.ts` has who comes: at 2 PM a guest who `bids`, and pays double for one night there, and at 5 PM the one who
`reserves` it, for three. Both are guests like all others but for that field and what they say at the desk. A player who
sells the room makes it `sold`, until the bidder goes without it. Then whoever has reserved it takes another, which they
mind (`notReserved`), or goes. It is over once they have a room, or are gone.

The room is drawn shortly before players get up (`reserveRoom`), and one fewer comes in on that day. `?event=reservation`
begins an hour before the first of the two comes, in an inn without guests.

### The sign out front

A neon VACANCY sign stands in the street, and its switch is on the wall of the manager's room (`vacancy` in the plan and
the `World`). `vacancy.ts` has what it does: E at the switch puts the sign out or on again (`flipSign`, which says which of
the two, so that two who press at once don't undo each other). `noVacancy` in the state is there only while it is off.
Then whoever is due in `arrivals.ts` goes by instead, for good, but for a few in a hundred (`desperatePercent`): those are
`desperate`, and beg for a room. The guest who comes far too early and the one who bids for a reserved room stay away too.
Who has booked or reserved comes as ever, and so does everybody who wants no room. The rules go by the switch alone, so a
power cut keeps nobody away.

`neonSign.ts` in `src/render/` draws it. While it is on, some of its red comes in at the manager's window: on the glass,
and as light in the room by way of `shineIn` in `windowLight.ts`. While it is off only the NO is lit, without a glow. It
is dark while the power is out.

### A geyser

On some later days a toilet erupts (`geyser.ts`), of somebody who can shout about it if there is anybody. `GameState.geyser`
is there for as long as any does, with the toilets that have gone (an `Eruption`, or "clear" once plunged) and the one that
goes `next`. What it is like at a moment is in `erupting.ts`, which other rules ask. Its bathroom is flooded as in the
pile-up (`floodIn`), and it is the job of a blocked toilet, worked on from anywhere in there and never undone by itself.
Unless it is plunged in time (`spreadSteps`), the nearest other toilet gurgles and then goes too. One that gurgles can be plunged
before that, for less work. Meanwhile water runs into the hallway: each puddle is one of the state's `mud`, which only its id
tells apart (`isGeyserPuddle`), so players and Sally mop it like any other. Who has enough of them at their door or feet minds once a
stay (`wetSlippers`). Nobody minds who comes in to help. It is over once nothing erupts, or by itself (`lastsSteps`), and what
nobody has mopped then dries.

### The ring in the drain

On some later days the wedding ring of a guest who is in their room goes down the drain of their basin, as soon as
there is such a guest (`stepRing.ts`, and `ring.ts` for what others ask about it). Until then, and up to 6 PM, `GameState.ring`
says that one is `toLose`. Then it has whose it is, since when, how far the basin has been plunged, and since when it is `up`. It is up for a moment once the basin
has had all of its work. A press catches it then, ahead of all else that E could do: that of another player, or of who
plunged, if they let go and press again in time. Otherwise it slips back, with some of the work still done. Both are
done from up to two tiles away, as there is little room by a basin. After three hours, or once its guest leaves, it is
gone for good. The guest keeps what became of it (`ring`), which moves their stars, and who got it back leaves a tip as
they check out (`amountFor`). Meanwhile they stay in their room, cry for help and mind nobody who comes in, and the
card with a plunger hangs on their door.

### Hot water for two

On some evenings the hot water runs short for a while (`hotWater.ts`, by when `due` says that it began). One guest of each
room comes to their door to ask for a shower, and players answer in a talk. Who is told to wait does so anew, and who hears
nothing goes anyway. With more than `atOnce` in the shower all of them come out to the hallway in towels, a star the less.
`shower` of a guest has on which day they asked, and since when they do what they are at. A card on their door shows who is
in the shower.

### Foam out of the washer

On some later days the washer has too much soap in it. Its foam comes over the closet, under its door and along the hallway.
It lies in patches on spots that follow from the world (`foam.ts`), and `foam` in the state has which there are. While the
washer runs each new one is as near to it as there is room, so it is to be stopped first. After that they spread for a while
at any of their ends, slower, and then go by themselves, the furthest first (`foamSpreads.ts`). What lies under foam can't be
picked up or mopped, nobody runs in it, and a guest who walks into it minds it once a stay (`foamMinded.ts`).

### The washer that walks

On some later days the washer shakes itself out of the supply closet (`walkingWasher.ts`; what others ask about it is in
`washer.ts`). `walker` in the state is there only while it is out of its place. It throws the closet's door open and hops
along the hallway, and into no other room, from one guest's door to another, to bang at each. Who sleeps behind that may
wake, which costs a star once a stay (`washerBanged`; `heardWasher` is for the loud one from the shop); who is up or passes only has something to say (`washerNoise.ts`).
It shies straight away from a player who comes near. With a wall in the way it is `held`, by one player for a moment before
it slips off to a side, and by two for as long as they stay. While it is, its plug is a job like any other. With that out it
is `off`, and follows who has it by the cord (`by`) into the closet, where it goes into its place by itself. Until then
nothing can be washed (`isRunning` in `laundry.ts`). Left alone it stops after a few hours, and is back by the next day.
In `src/render/` it is a thing of its own, also while it stands in the closet, and no part of the furniture there.

### The roof that leaks

On some days with planned rain or thunder the roof leaks (`leaks.ts`, and `CONFIG.leaks`) in five of the `leakSpots`, which are worked out from the world, over
guests' beds and open floor of the hallway and the lobby, one after another until the rain is over. `leaks` in the state has
for each how many steps it has dripped past any bucket. That makes puddles, which are kept among the `mud` and only told
from it by their ids (`isRoofPuddle`), so players and Sally mop them up alike. Or it soaks the bed: one that nobody has needs
clean sheets, and a guest's is to be made again. Who is in their room then minds it once a stay (`wetBed`), and who comes
near a puddle minds that like litter.
There are fewer `buckets`, which stand ready in front of the supply closet. They are carried by the rules of `litter.ts`, but are
no litter. `bucketTaps.ts` has what else E does with one in hand: set it right under a leak, also on a bed, or empty it
anywhere in the street. All of them are gone the next day.

### The morning after the clocks went back

On some later days half of the guests don't know that the clocks went back (`clocksBack.ts`). The clock of the game goes on
as ever, and no hour is played twice: only what those guests go by is an hour ahead (`aheadBy`), for when they get up, have
a coffee, go out and check out. `hourOff` of a guest is "unseen" until they are out of their room, and then "about", in which
they wonder aloud. E beside one tells them the time. At 10 AM all others notice by themselves, so nobody is off for longer.
It is the event `clocks` of `laterEvents.ts`, which begins at 4 AM. A game to try it out begins as players get up.

### The sleepwalker

At about 2 AM on some later nights a guest who sleeps gets up without waking (`sleepwalking.ts`): `sleepwalks` in what
they are `doing` says how far that has come. They go off along the hallway to a room where somebody sleeps: one whose
door is open, or else the furthest, whose door takes them a while. They get into the bed there. Whoever has it finds
them and makes a scene, which costs both of them happiness, and the sleepwalker goes home awake.
They follow a player who is beside them, and once that has brought them near their own door, and it is open, they go back
to bed and shut it. A player who runs near them, or shuts a door there, wakes them.
While they are about, the night goes by no faster than the day (`isNight` in `bedtime.ts`), so who is in bed is told of it
and can get up. With empty hands the doors on the way to them glow, and in the hallway that of their room (`whereTo.ts`).
It is never in the same night as a bed that breaks, which gets players up too (`notWith`).

### When all goes wrong at once

Late on the first day all goes wrong at once (`pileUp.ts`): a goose is sent in, a toilet runs over, which its guest shouts
of all over the inn, and the mouse is back. `GameState.pileUp` is the step in which it began, until the ending.
That toilet floods its whole bathroom (`flood.ts`). It is the job of any blocked toilet, but longer, worked on from
anywhere in there, and never undone by itself. How deep the water is follows from how far that job is (`floodIn`).
The goose comes in by the front door (`sendGoose` in `goose.ts`), once a game. Until then `GameState.goose` is
"notYet", and afterwards "gone". What it does goes by phases, each with the step since which it lasts: it storms in and
bites a guest, stalks the nearest person along the ways of the mouse, hisses, and charges in a straight line that it chose
before the end of the hiss, so that one can step out of it. After a bite it backs off and honks. A shut door
it bangs open. It is gone once the front door is shut on it outside, or once it is down the street, and it leaves by itself
before the ending. Who is bitten (`bitten.ts`) can do nothing for a moment and drops what they carry; a guest runs off.
On a later day on which it is out there (`gooseReturns.ts`, and in the state), guests leave the front door open behind them. It honks in
the street while that is open, and once it has stood open for an hour on end it comes in (`bringBackGoose`). Until its first
bite of that day it wants only whom it bit last (`grudge` in the state), if they are up and about, also behind shut doors.
It has had enough after some hours.
What nobody could have seen coming has guests stop, gape and shout (`surprise.ts`): the front door that flies open, the
goose, its bite, a scream, or light again. It follows from the state, so nothing of it is kept. A new event only has to be
added to `surprisesIn` there.

### A day on which nobody goes out

On some later days it storms all day: the event `storm-in`, on days without planned weather, and `stormIn` in the state until it
is over. How hard it rains then is that and the planned weather together (`rainIn` in `storm.ts`), without lightning. Whoever has no work to go to calls off their outing or
walk, and soon wants to get out of their room. People from the street come in for shelter besides (`stormIn.ts`): guests
like others, but with `shelters`, who never have a room, pay nothing, and are drawn from random numbers of the storm's
own. They bring mud and take the seats, and leave once it is over. With no seat free one stands about, at one of the
`spots` that `seats.ts` works out from the lobby.
Everybody in the lobby gets fed up (`fedUp.ts`), faster on their feet, and says so on the way there. A coffee ends that for
as long as it lasts: any player can hand one to anybody there, asked for or not. Once one has had enough, all who nearly
have go to the desk with them and shout (`toProtest`, `protest`), with a ring of the bell. Each keeps their seat meanwhile, and
goes back to it with a coffee, or once a player has talked them down, which doesn't last as long. If nobody listens they give up:
who stays here is less happy, once a stay (`coopedUp`), and the others go out in the rain. As they are many, a save has a
short row for each who shelters, without what is the same for all of them (`alikeIn`).

### Doors left open, and what they say in passing

Who leaves a guest's room is to shut its door (`leftOpen.ts`). It counts as left open once it has stood open for 8
seconds after a player opened it or went out of the room, with no player in there or near enough to close it by
then. A door that only guests have used doesn't count. Once its guest is in the room and awake to see it, at once or as they
wake or come back, it costs them happiness once a stay (`doorLeftOpen`), and the next player they pass hears of it.
A guest on their way through the inn who comes near a player says something that fits how they feel, or hums a tune
(`passingBy.ts`), once on each walk and without stopping. About every other time it is a clue instead to their trait, to
what they are here for, or to what they want now (`clues.ts`), which never names it. Who is unhappy gives none.

### What they ask for on the phone

By day, but for the first, one who is up in their room may ring the phone at the front desk (`phone.ts`). Whoever takes the call is told
what they want, which the guest keeps as `wants` until somebody brings it or they go down to check out. If nobody
does, or hangs up before that, they try again a few times that day. It has random numbers of its own, so calls
change nothing else that is drawn.
Calls, and who comes in from the street, keep out of the way of each other and of all else that is new (`pace.ts`): they wait
while two new things came just now or are about to, and the next one comes sooner after long without any. When the last
two came is `news` of the phone's state.
On some evenings from Saturday on somebody phones from outside (`bookings.ts`), on the same line, by an id that is no guest's
(`CALLER` in `booked.ts`). They ask for a room for the next day and say what they pay: who may ask, and all that sets
them apart, is in `config/bookings.ts`. A yes keeps a room for them (`bookings.kept`): one that nobody has, or else one
whose guest leaves by then. `isReserved` tells of it wherever it matters, so nobody else is offered it, and its key
stays on its hook, with a sign, until they are there. One less is drawn of those who come that day, and `stepBooked` in `arrivals.ts` has
them come. They are guests like all others then, but for `booked`, which says who they are. The room is kept until they have one, or have left, or
until their day is over. What each does besides goes by the rules that there are, with numbers of their own: the hen party
is here to party, so they go out on the evening they come (`goesOutAtOnce` in `waking.ts`), and sing on their way back. They are louder
than one alone, and say good night in front of their door, which wakes who sleeps next door too. As they go down to check out, their
room is left as filthy as one that the storm has been in (`withFilth` in `reopening.ts`). One guest stands for all three.
One minds each thing twice as much as others (`minds` in `stays.ts`), and one fills a thermos with all that is in the coffee machine
(`coffee.ts`), which leaves none for others. Somebody phones more often while the bank is owed anything.
What they want is a towel (`towels.ts`). Any player takes one from the shelves of the supply closet, and gives it to
them in their room, or lays it on their bed, also while they sleep or are out. The state keeps the towels that are out
of the closet, a few at most, in hand or on a floor, as it keeps bags. They are from the same stock as those of the
beds. One that goes to the guest is `lent` to their room, and is among its used ones. Nobody asks for
one while there is none to bring. Who comes in with it doesn't disturb them, awake or asleep. If it takes
longer than two hours or never comes, that costs them happiness once (`lateWish`). A card with a towel hangs on
their door for as long as they want it, in place of the one not to disturb. Another asks to make up the room while
they are out, or while nobody has it, until that is done.
Others call about something that is wrong with their room (`roomWishes.ts`), such as their bin, which is full from the
moment they say so, or the cobweb that hangs nearest to their bed (`webOverBed`). Whoever puts it right by the usual rules, that is what they wanted, and nothing more is kept of it.
Clean sheets are brought to them like a towel, and swapped for the used ones (`swapSheets` in `linen.ts`).
Each has a card of its own for the door. `doorCards.ts` in `src/render/` picks the one that hangs there.

On some later days they envy each other their coffee (`envy.ts`). In the afternoon one rings for a coffee as soon as somebody
next door is awake too. Once somebody has been brought one, whoever is awake
next door rings for one too, whether they drink any or not, and so does who is next door to them, three times in a row at
most and once a day for each room. Who is down in the lobby, or wants something else, rings once they can. `troubles.envy` in the state has whose coffee each room envied, which their call tells. Who envies one also rings
if they are about to leave, or have only just called. It costs them happiness once if nobody ever takes the call (`leftOut`).

### Who else answers the phone

Edgar Lumley was a night porter for forty years (`porter.ts`). He is a guest with a name (`named`, and `CONFIG.named` for
what others have drawn), a look of his own and two nights. Once the phone has rung for a moment he comes down to it (`toPhone`),
and takes the call if it still rings as he gets there (`onPhone`, `onCall`). A player who is there first has it, and he goes back up.
As he hangs up, who called has what they asked for as `wants`, and something else that players can bring as `promised`:
`withWishGranted` makes that their next wish. The card on their door has one after the other. He keeps in `tells` what he promised
until a player is near enough to hear it, at the desk for a while and then anywhere. If who called can't talk on, the call
comes again as any other does.

### The shoe

Somebody who has left can miss a shoe (`shoe.ts`), one that is in the wardrobe of a room, if there is one that a guest
has now. They are no guest: `shoe` in the state says which shoe it is, and how far it has come, and is null again once it
is over. They ring the desk between the calls of guests (`stepShoe.ts`), up to three times, until somebody has heard
which room it is. A card with a shoe then hangs on its door, until somebody has it in hand. With empty hands E takes it
out of the wardrobe, and from then on it is a thing like others (`litter.ts`), but whoever carries it is shown out.
A guest who is startled by who comes in for it can be told so (`shoeSorry.ts`), and then it costs them nothing. After two
hours and a half whose it is comes by. Where they are follows from the step (`ownerAt`), and `asSeen` adds them to the
guests that are drawn and heard. They wait out front, longer if asked to, and pay for the shoe, or leave without.
What they pay is one of the `tips` in the state, apart from what guests pay for their stay.

Those who ring from outside and come by, and are no guests, share a few rules: when they ring (`outsideCall.ts`), how they
walk in through the front door, wait in the lobby and leave (`stranger.ts`, by the step alone), and that nothing that is
done with guests is for them (`outsiders.ts`). `strangersSeen.ts` adds those in the lobby to the guests that are drawn.

### The box on the desk

Somebody checks out in a hurry and leaves a box on the front desk (`mothersBox.ts`, `stepBox.ts`). `mother` in the state is
missing but while that is so. The box is kept among `keepsakes`, but is none of Priscilla's (`givenAway`): it is carried and
put down as those are, and can be set on the desk again (`boxOnDesk.ts`), the only furniture on which a loose thing lies.
Whoever stands at the counter shoves it along a little in each step, so where it lies is the only count, until it falls off.
They ring: it is their mother. From then on the steps are counted (`cold`) in which she lies on a floor or is out in the street.
Two hours later they come into the lobby, wait, longer if asked to, and pay a tip if she is handed to them, a small one
if she lay about for too long. If not, they take her wherever she is, and pay nothing.

### The other lobby

Somebody waits in the lobby (`otherLobby.ts`, `stepOtherLobby.ts`) for somebody who rings from the lobby, as they say, of
another inn. `otherLobby` in the state is missing but while that is so. Which of three inns it is is drawn as it begins, and
each has lines of its own for what can be seen and heard there (`LINES_OF`). Which answer is right is in the dialogue: the
choices of those lines lead to `readsTheSign` or `signSaysNo`, and the step goes by which of them has been said. They ring
again until somebody has told them where they are. Who waits gets worried, can be calmed once, and leaves at last. Both stand
where `stranger.ts` has them, one on each side of the way in, and pay as they meet, less if one was sent astray.

### Bob

On some later evenings somebody in a good suit comes in who looks for his wife (`bob.ts`, `stepBob.ts`). `strayBob` in the
state is missing but while he is there, and `wife` in it is the guest who is his, drawn as he comes. He is no guest, but
walks as they do (`walkToGoal`), so his place is in the state and in saves by its room. On his own he goes to the nearest
door that he hasn't knocked at (`tried`), but never to hers, and wakes who sleeps there. When none is left, or it is late, he
lies down in front of hers until the morning, and she is less happy (`bobLost`). A player can take him along (`by`), and with
him beside them a tap at a door has him knock there, once at each. At hers she claims him (`bobBack`). She rings the desk
too, by `outsideCall.ts`, and says which room she has. Either way his review can be read the morning after (`bobWrites`). It
is for reading only, and doesn't count for the stars of the inn.

### The night cheese

On some later evenings, once the kitchen is open, a guest is hungry (`cheese.ts`). `cheese` on the guest says how far they
are with it, and stays as what came of it. They potter down to the kitchen, eat at the cabinet, and go back to bed. What
they have eaten is `gone` from the kitchen in the state. Out of that and the orders, the next morning has what is `left`:
each dish that is begun takes one of it (`cooking.ts`), and with none left there is nothing to begin. `left` is dropped, and
so there is no end to food again, once nobody waits for breakfast any more.

Whoever catches them at it can send them to bed, and nothing is gone, or let them eat, and they pay. On their way back
they lose crumbs up to their door, which are mud with an id of its own (`isCrumbs`), so they are saved and mopped up as mud
is. Afterwards players can ask them, and have them pay or go without their own breakfast.

An entry of `LATER_EVENTS` says with `needs` that it isn't drawn while the kitchen isn't open: see `possibleOn`.

### Sally

Sally, the old maid, is no player and no guest (`maid.ts`), and there is one at most. She misses the first day, and on
every other comes in late and leaves early, by times drawn for each day (`shift`) from random numbers of her own. The
state only says where she is (`maid.here`) while she is at the inn. She walks as guests do, at her own speed.
What she does is worked out on each step from what there is to do (`housework.ts`), a task at a time: she turns over
one guest room after another, with all that takes, and with none to do she mops up mud, and sees to
what is in the washer and the dryer. She takes used sheets and towels there from each room, and leaves them on the floor by a machine that runs. Each task has the same rules as
the tap or the work of a player, but takes her longer, and what she carries is carried by `SALLY`. She goes on with a
room until it is done or its guest is back in it, also when it is time to go. After each she smokes out front, and now
and then before it is done.
In `src/render/` she is one of the crowd like everybody else, with poses and a cigarette of her own (`cigarette.ts`).
What she is paid a day, `CONFIG.maid.wage`, is on the page after the report, before the mortgage (`money.ts`).
She can be paid more by the day for what is in `CONFIG.maid.extras`: full days, coffee, and gum (`extras.ts`). `extras` in the
state has, for each, the days as of which it was agreed on and taken back by turns. The bill for any day and all before it
follows from that, and only the next day can still change. Her times are drawn as players get up, when nobody
can be in the shop any more, so her hours and her pay of a day always agree. After a change she has something to say about it once
(`tells`): as she comes into the lobby with a player in it, or else to the first who speaks to her. Of two changes she
speaks one after the other, each time she comes in or is spoken to.
On days with coffee she stops at the machine in the lobby as she comes in, and when that cup has worn off
(`pickMeUp.ts`): with her hands free, between two tasks, and only once she is near. She takes a cup after players and
guests in the same step. While it lasts (`here.coffee`) she walks and works faster, by whole steps and nothing drawn, and
is drawn upright rather than bent. With none left she says so, and from then on only goes there once she sees some from
the lobby. While she is at the machine nobody can speak to her, or she would be in the way of who makes coffee.
The mortgage climbs from Sunday on (`CONFIG.mortgage`), and that page tells what the next day's will be.
If there isn't enough for all of it, the bank leaves the inn some of the money (`leaves`), which can be spent in the shop,
and wood and metal can be sold on that page. That goes to the bank at once (`sellForBill` in `shop.ts`).
Who can't pay all of it finds a letter from the bank there, ruder on each evening in a row (`eveningsShort`). For that the
state keeps the last day on which all was paid (`paidUp`), which stays as it is however many players close the bill.

### Lyle

Lyle, the handyman, is hired and let go in the shop by the day (`hiring.ts`), as Sally's extras are, and what he costs is on
each evening's bill besides her. There is nothing of him in the state (`handyman`) before that. On a day he is hired for he
comes in the morning, and sweeps cobwebs and mends floorboards (`handyman.ts`), twice as fast as a player and nothing else: all
in one room, and then in the nearest other. He goes into no closed room, nor into that of a guest who is in it. If only such
work is left he waits out front, and with none he goes home. He has random numbers of his own.
He can't be relied on: as players get up it is drawn whether he is late that day, or doesn't come (`turnsUp`). He is paid all
the same. A note tells everybody before he is due, with an excuse that goes by the day.
Sally can't stand him. He doesn't work where she does, nor in the guest room that she makes up: he goes on elsewhere, and she
takes no notice. As they come near each other they often have words (`feud.ts`), a line each, for which both stand still. As he
is hired she has something to say about it, as of her extras (`tells`), and on the morning on which he is let go she speaks of
nothing else until noon (`gloat` in `grumbling.ts`).
In the shop he is on the shelf of the staff, after what Sally can have (`kind: "hire"` in `waresFor`).

### Wings, and who cleans them

A wing is bought on the same shelf from the second evening on, and is built for some days (`wings.ts`). `innWorld` has no
rooms of it, only what there is to know of each wing (`world.wings`), from the list `WINGS` in `rooms.ts`. `worldOf(world,
state)` is the inn as a state has it: the same as long as no wing is open, and else a bigger one, which is made once. `tick`
puts the new rooms into the state in the first step of the day on which a wing opens, and goes on in the bigger world. All
that keeps a world for longer than a state asks `worldOf` again: the view builds its scene anew, and what is between two
states is only drawn if both are of one world (`inOneWorld`). So rules never ask whether a room is built. A new wing is one
more entry in `WINGS`, with prices for its rooms, a wall for its keys, and somebody to clean it.

Who cleans a wing is hired by the day like Lyle (`hiring.ts`), from the evening before it opens on. They have an entry by
their id in `CONFIG.cleaners` and one in the state (`cleaners`), and make up the rooms of their wing by the same housework as
Sally (`cleaners.ts`, `housework.ts`), each as a `Worker` of their own pace. They come and go on the minute, so nothing about
them is drawn by chance. `staffIn` (`staff.ts`) is whoever of the staff is there now, for all that people are in the way of.

### Floors and stairs

A floor is an entry in `WINGS` too, that says which hallway it is `over` in place of the room whose wall it joins. It lies
`FLOORS_APART` tiles further down the same flat map, so a place has no third number, and what goes by how near two places are
finds nothing of another floor.

- **Stairs** (`stairs.ts`) are on the map twice, in the stairwell at each end, and are the same steps so far `apart`. They go up
  to the left. Their lower half is walked in the lower room and the upper half in the upper one: who gets past the middle goes
  on in the other (`acrossStairs`). Ways lead over them as through a door (`doors.ts`), and there is no door to open.
- **Whatever measures from one place to another** over stairs asks `farApart`, or `seenFrom` for where somebody is as seen from
  here. A new rule in which somebody follows somebody needs that.
- **They are drawn** (`src/render/stairs.ts`) from both ends: `asSeenOnStairs` moves whoever and whatever is on the half that is
  walked in the other room onto the same step in this one, before anything is drawn. `groundAt` says how high the floor is at a
  place, for all that stands or lies there.

### The kitchen

It is boarded up like a closed room until the inn owns it. `kitchen` in the state is null until then, and has the day it
opens on (`kitchen.ts`). `isClosed` and `isBoardedUp` know of it, so whatever goes by them does too.

- **Orders** (`breakfast.ts`): who falls asleep in the evening may want `breakfast` by a time, drawn from the step they fall
  asleep in. They are up before that, and stay in their room until they have it or give up on it.
  Once there is something for it on the menu, who is in their room in the afternoon may order supper for that evening. It is
  kept in the same field and goes the same way.
- **The recipes** (`config/recipes.ts`) are one table of all that is made there: at which piece, how it begins (by a tap, by
  holding E, or by what is put in), its steps with how long each takes and when it burns, for how many trays it is enough,
  what it costs and who loves it. Nothing asks for a meal by its name, but what draws it. A new one is a row there, a
  picture on the tray and on a slip (`dishDrawings.ts`), and what is seen as it is made.
- **The menu** (`config/menu.ts`, `menu.ts`): what is bought for the kitchen, on a tree of its own in the evening's shop. The
  state has as of which day each is there (`kitchen.menu`), which is missing in kitchens that have none.
  Each says how many more guests order with it.
- **Cooking** (`cooking.ts`): the state has only the step in which something was begun, or its next step (`stage`), and how
  far it is follows from the clock.
- **Trays** are loose things (`trays`), with what is on them and since when, which tells whether it is hot. Only those off
  their shelf are in the state. All others are on it: there are always as many as `CONFIG.breakfast.trays` in all, or
  two more once they are bought, so none can be lost or doubled. One on the pass under the lamp (`warmer.ts`) lies on a floor as any
  does, with the step since which it gets no colder (`warm`).
- **Serving** (`serving.ts`): a breakfast is as good as the worst of it. The guest keeps what it was like for their stars,
  and what it costs for their bill (`ate`).
- **Washing up** (`washingUp.ts`): a tray is among the `eaten` until the guest has finished, then lies used by their door, then
  is in the `sink`, and once that is worked on, back on the shelf.
  The note with the orders is worked out in `src/ui/hud/kitchen.ts`.

- **The chef** (`chef.ts`, `chefsWork.ts`): Auguste is hired by the day like Lyle (`hiring.ts`), and there is nothing of him
  in the state (`chef`) before that. He comes in at 5:40, works off the orders, washes up, has a coffee and goes home, at
  noon at the latest. What he does next is worked out from the state in each step while he is there (`chefTaskOf`), from what
  is ordered and what is on the cooker, the pass and in anybody's hands, so that he and players share all of it. Whatever
  he does goes by the rules for players, with his id in place of theirs. He knows the recipes only by their table
  (`config/recipes.ts`): what it is made on, its steps, and what it goes in beside. So a new one for breakfast needs
  nothing here. Supper he leaves to players.
- **The pass** (`pass.ts`) is the counter that he puts trays on when they are ready, each with a card of the room it is for
  (`for` on the tray). Whatever needs a piece of the kitchen asks for it by its kind.
- `?event=chef` begins a game as he comes in, with breakfast ordered (`chefMorning.ts`).

### The passage and the bar

The lobby's front door leads to a passage (`passage.ts`), with the doors of the kitchen and the bar in it. It is boarded up
until one of them is open. In a save nothing says so: places are kept by room, so whoever was in the kitchen is in it still.

`bar` in the state is missing until the inn owns it, and has the day it opens on (`bar.ts`), and what isn't as usual in it.

- **Guests** (`barVisits.ts`) who are up in their rooms with nothing to do come down between 5 and 10 PM, by the plans of who sits
  in the lobby. `bar` on a guest says what they have ordered, since when, and how many they have had. More come, and they wait
  longer, while a player is there. Nobody minds anything.
- **Making drinks** (`barWork.ts`) are jobs at the stations of `barStations.ts`. `pours` has how far each is. The tap runs for as
  long as it is held, and what is in the glass is settled as it is let go.
- **Glasses:** only those that are out of the rack are in the state. A player who leaves the bar leaves theirs in its sink.
- **Drink** (`barVisits.ts`): from the third on they go home as those do who come from a party (`tipsy`), and wake up `hungover`.
- **What interact does** there is in `barUse.ts`: a tap is for guests and glasses, holding on for what is behind the counter.
- **People from the town** (`townspeople.ts`) come in from the street, drink by the same rules and go home. They are in
  `bar.town` with random numbers of their own, and are no guests: `drinkers.ts` has all who sit in the bar, of both kinds. `word`
  is how far word has got round. The regulars are in `townRegulars.ts`, and who asks for a room becomes a guest in `arrivals.ts`.
- `firstBarNight` in `barTryOut.ts` begins a game as it opens, with `?event=bar`.

### Happiness

Each has a happiness (`happinessOf` in `stays.ts`), worked out from what the state keeps of what happened to
them, and the stars of their stay come from it. What moves it is one list there. Each payment keeps the stars
and the reasons for them. What a guest pays goes by their stars (`paysPercent` in `config/money.ts`, `amountFor` in
`money.ts`), and the payment keeps the full price besides, for the report to tell what was won or lost.

### The first day, its ending and the morning after

What goes wrong on the first day begins in `firstDay.ts`, by the times in `CONFIG.firstDay`. `disasters.ts` tells what is
going wrong now, from the state alone, and whether one more may begin: each waits for those before it to be dealt with,
up to a time, and at most two go on at once until the late afternoon. The power cut of a later day waits the same way. A new one goes in its list too, as the quiet of
the evening (`frenzy.ts`) comes once that is empty.
The first day has an ending of its own at 8 PM (`ending.ts`): `endingAt` tells the part of it that a state is in, by the
step, and by `visit`: since when somebody at the desk has the key of the room they reserved, or was told that it comes
(`visit.ts`). `stepEnding.ts` is what it does to the inn. Who comes in it (`visitor.ts`, `children.ts`) isn't in the state,
nor is how guests take it: `asSeen` in `uproar.ts` gives the state as it is drawn and heard, and
`lookingOut.ts` tells which guests look out, one after another, and where the picture stops for them.
The morning after (`morningAfter.ts`) follows from the step and from that key too: where the children sleep, worked out
from what stands in the inn, when they wake, and their way out. `stepMorning.ts` is what that does to the inn: the mess
they leave, the doors they go through, and what is paid for the room. Who brought them is in bed until then, which is
only drawn too: `withVisitorInBed` in `visitor.ts` adds them to the guests of the state that is drawn.
It has music of its own, in pieces that `scripts/make-morning-mood.mjs` makes: `leavingOf` tells how long it is until
the front door shuts behind the last of them, and `src/ui/morningMood.ts` lines the pieces up from that end. While it
is heard the snores of the game are silent, as it has its own. `src/render/morningScore.ts` knows when each of those
is, from `assets/music/snores.json`, which the script of the music writes down: the children breathe with them, the
one on the desk blows a bubble as he whistles, another one twitches with each note of the tune, and all but the
whistler open their eyes at the notes that nearly wake them.
Every later day has other music, by the clock alone: `recordAt` in `src/session/records.ts` tells which piece plays and
how far it is, or that it is hushed while all is black, and `src/ui/jukebox.ts` plays it. `scripts/make-riffs.mjs --game`
makes the pieces, out of `scripts/riffs`: what those over a slow break have in common is in `scripts/dust.mjs`.
Once they are gone players sigh (`sighOf`), and only then is the visit over.

### Bedtime and the report

From 8 PM on, and on the first day after that, players can go to bed (`bedtime.ts`). That opens the report on their day (`report.ts`), which is worked
out from the state and never kept. It is revealed bit by bit (`ceremony.ts`): who pays, their stars, and then the
money. How far it is follows from `reads`, the steps until it can be closed, and a press skips to its end. Once everybody who is there is in bed and has closed it, each `tick` runs many
steps of the night, by the same rules, until they get up at 6 AM.

Who is up at midnight falls asleep where they are (`isPastMidnight` in `bedtime.ts`), unless somebody has to be seen to in
the night, or had to within the last hour (`roused`). They are in bed for all rules, and `isOnFloor` in `onTheFloor.ts`
tells from their place that they aren't. The report comes a moment later for them, for them to be seen there, so `reads`
starts higher. Which guests find them is worked out from the step in which it happens, and kept with each of those
(`foundAsleep`).

## Two players: `src/shared/net/`, `src/shared/session/` and `src/session/`

- While two are there, guests call more often and lose patience sooner (`company.ts`). It goes by who is there in each
  step, so nothing jumps as one comes or goes.
- One player hosts: their window runs the rules and sends the states. The friend sends only inputs, moves at
  once by running the same `tick` ahead (`prediction.ts`), and is corrected by the host.
- The first state goes to the friend whole, and from then on only what is new in it since the last that was sent
  (`changes.ts`). The friend puts it together again and checks all of it, each time.
- A link that hears nothing for five seconds takes the other window for gone (`link.ts`). Building the inn can hold a window
  up for longer on a slow computer, so whatever builds it calls `stillHere` over and over, which the game passes on to the link.
- They meet by a room code or an invite link. PeerJS's public broker introduces them, and then they are
  linked directly. A build can name its own broker and relay: see `broker.ts`.
- All that arrives is checked before use: messages in `messages.ts`, states in `src/sim/check.ts`, with a file in
  `src/sim/check/` for each part of one.
- Both sides must have the same `VERSION` (`hello.ts`). It follows from the files of the rules (`rulesVersion.ts`), so
  nobody has to raise it.
- A friend who drops out is `away`, and can come back to their place.
- `?seat=1` and `?seat=2` play in two windows of one browser, without a network, for trying things out.

## Saving: `src/save/`

- A game saves itself every few seconds in the browser's `localStorage`: one game alone, and one with a
  friend, which both of them keep. A save code moves a game to another computer: it is
  the text of a save, with one character for each of the pieces that most lengthen it (`pieces.ts`), packed.
  Which character stands for which piece is frozen in `pieceList.ts`, as players have codes that go by it: nothing is
  added there, and what is new in the game is packed as it is.
  A file does so too: it holds the same text, and goes through the same checks (`file.ts`).
- Codes and files can come from anybody. So what is longer than an inn of 1000 rooms could make is refused before it is
  read, and a code is unpacked in small parts, as a short one can unpack to a thousand times its length.
- A save has a `SAVE_VERSION`, apart from the network's. Raise it when a save of the one before may not fit any
  more: such a save is refused as older, and not upgraded, as old saves needn't open yet. What can't be read is
  never overwritten without asking.
- A save keeps places by room (`byRoom.ts`): the room someone, some mud, or anything on a floor is in,
  and where in it from the room's top left corner. So a game goes on in the same spot of the same room after
  rooms have moved, with no upgrade.
  If a room has changed, whoever can't stand where they were is put on its nearest spot where they can, and mud
  no longer in its room, or under furniture, is dropped. Nothing else is moved.
- What is put away is left out of a save, which keeps save codes short: what a save doesn't have is where it belongs.
  So are bags and towels while there are none about, the laundry while it is as at first, shut doors, empty bins, the big can while it is empty, keys with the guest of their room or on
  the rack, and what is as usual for guests, mud and fixtures (`USUAL_GUEST` and so on). Guests, mud and payments are
  rows of values there, without the names of their fields: a guest's (`GUEST_ROW`) has all else and the meters at its
  end, and one of mud is counted from the one before. Cobwebs and floorboards are a list each, with a value for every
  one of the inn, in the order of their ids. How long a code gets has no limit to keep to, so nothing new needs
  packing for it. `test/save/longGames.test.ts` checks that games of ten days come back as they were.

## Drawing and words: `src/render/` and `src/ui/`

- `gameView.ts` draws the room its player is in, and every room an open door joins to it, smoothed between the
  last two states. The camera frames the room they are in and glides to the next as they walk in. A room behind
  a closed door isn't drawn. People are drawn where they are, but for who is in a bed or a seat, and who plunges a
  toilet or sees to the fire: they walk up to it, round what stands there (`from` in `workSpots.ts`). The mouse wheel and
  the keys I, O and P zoom, each player for themselves (`zoom.ts` in `src/session/`), and nothing of it is in the
  state. Shapes, textures and light are made in code: there are no model or image files.
- The inn starts run down. `condition.ts` says for each part of a room (its cobwebs, its floor, its walls, its
  furniture) whether that is worn or good, and `room.ts` draws it so: for now all is worn. What the inn looks like with
  a part mended is the good one, and tests build both. That is only looks, and nothing of it is in the state. Where
  cobwebs hang and which boards are loose is up to the rules: `disrepair.ts` in `src/sim/` works it out from the room as
  the world is built, so a room that moves or changes keeps some.
- The water of a flooded bathroom is one sheet that moves by the time alone (`flood.ts`), as high as the rules say it is
  deep, with what runs over the bowl and what runs out under two doors. All of it has one material, made at the start.
- Cobwebs are swept by holding E (`cobwebs.ts` in `src/sim/`), and each is back a day or two later, once no player is in
  its room. The state has only those that are swept or being swept. Broken floorboards are repaired
  the same way, but for good (`boards.ts`). Both are nearly everywhere, so they are chores
  (`isChore` in `jobs.ts`): they come after all other jobs, and never hide a tap. For that, `disrepair.ts` has each web
  and board reached from somewhere with nothing to tap. A room draws its webs as one mesh, and its boards as another with
  the good one for each: `patchwork.ts` hides those that aren't there.
- The view lowers its quality by itself where drawing is slow. With reduced motion, little moves by itself.
- What only livens the picture up follows from the state and the time, and nothing of it is kept in the state: the bell of
  the desk that shakes (`deskBell.ts`), coins (`coins.ts`), the glint on a made bed (`glint.ts`), curtains (`stirring.ts`),
  dust (`dust.ts`), drops off a wet coat (`dripping.ts`) and windows that dry (`drying.ts`). The bell and the glint compare
  a state with the last one that was drawn. The camera goes a little closer to who talks (`closeUp.ts`).
- What a player has in hand goes into or onto something, which glows in their own window for as long as they hold it, or
  else the door towards it, more faintly. `whereTo.ts` in `src/sim/` says what, by the rules that a tap beside it goes by,
  and nothing of it is in the state. `goals.ts` draws it, from outlines that `outline.ts` works out at the start.
- In a guest room that is to be made up, all that is left to do glows the same way, and so does the door to what isn't in
  view: `toDo.ts` in `src/sim/` lists it, by what keeps a room from being fully clean. It is fainter while something is in
  hand.
- React shows the menus and what is over the inn. It only reads the state, and answers go back as input. What is shown
  over the inn is worked out in `hud.ts`, with a file in `hud/` for each part of it.
- The plaque in the corner and the report on a day are brass signs drawn as SVG, from the same parts (`brass.tsx`). The
  report's grows with its list and is as large as the window lets it be: all on it is measured in one unit, `--u`.
  It is painted once as the page opens, too faint to be seen, or the game would stutter as it first comes.
- Every word is in `words/en.ts` and `words/es.ts`, and is asked for through `words.ts`. The language is the browser's, or `?locale=es`.
- What is heard of a game is worked out in `src/session/sounds.ts` and `src/session/sounds/`, and played by
  `gameAudio.ts`. Sounds are in `assets/sfx/`. All but the bell are made by `scripts/make-*.mjs`. The rain is one loop,
  as loud as the storm is strong, and louder in the street than inside, and so is the phone at the desk, for as long
  as it rings, and a mop, for as long as somebody in the room mops. The water of a flooded bathroom
  runs in a loop too, softer through walls and as it goes down, and gurgles as the last of it does. When it is dry there
  is air outdoors, with crickets at night and a bird's call now and then by day (`src/session/outdoors.ts`). All are
  silent while the game stands still.
  A door varies a little in pitch and loudness each time.
- The music of the first day is played note by note (`music.ts` and `score.ts` in `src/ui/`), from two files of notes and
  a score that `scripts/make-mountain-king.mjs` makes. How frantic the day is (`frenzyOf` in `frenzy.ts`) follows from
  the state, and says how fast it goes and how much of the band is heard.

## Running and testing

    npm run dev          the game, at http://localhost:5173/
    npm run test         unit tests (Vitest)
    npm run test:e2e     browser tests (Playwright, headless). Leave the computer alone meanwhile
                         :draws runs those that look at the picture alone, :undrawn the others
    npm run typecheck
    npm run build        into dist/
    npm run deploy       puts a build on the `deploy` branch, for the live site

- Most tests are of the rules, with two players in different rooms as well as one alone. `test/sim/story.test.ts`
  plays the whole story with every ending, and `test/sim/movedInn.test.ts` plays it in the inn moved by a few
  tiles, which must end the same. Browser tests check only what needs a browser: drawing, input, sound,
  saving and real links. `e2e/lobby.spec.ts` plays a little in two windows, which show the same of every step.
- With `?e2e`, a development build lets browser tests read the state. `?poses` shows everybody in every pose.
- `scripts/count/run.mjs` has a bot play whole games by the rules and prints the money of each evening, to balance the
  numbers in `CONFIG`. How to ask it is in `scripts/count/count.ts`. Asked for `saturday`, it prints a save code from the
  second morning, to try the days after the first.
- `scripts/perf-inn.mjs` measures how long frames take.
- `electron/main.js` opens the game in a desktop window, and `npm run build:electron` packages it.
