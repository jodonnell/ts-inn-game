# Bug hunt, night of 25 December 2026

Hunted in all of `src/` at commit 021e8939 (`middle-loop`). Nothing was fixed. One reader went through each area, and then a
second one got only the claims and tried to disprove them. All findings below were shown by a run. "By reading" is said where a part of one wasn't.

Nothing was found that loses a saved game, loses or doubles money, sheets or towels, or leaks in drawing.
The tests are at the end. Those of findings fail on purpose: put one in `test/hunt/` and run it with
`npm run test:related -- test/hunt/<file> --maxWorkers=4`.

## In a line each

Fixed since, on 2026-12-25: 1, 2 and 3. Gone since with the old first day: 9, 19, and what is said of the goose and of the
children.

1. A guest in a repaired Room 4 or 5 stays one night only, even if they came for two (medium)
2. A friend who drops out in a doorway holds up a guest, or Sally, with no way out (medium: rare, but costly)
3. In dry weather every new guest says that the road is under water and that they are soaked (medium: only words, but every day)
4. A friend who has gone to bed is seen standing beside it, wide awake (low to medium)
5. "Make up room" hangs on the door behind which the children still sleep (low, once a game)
6. The phone is heard for a moment in the black night (low)
7. Real states that the check refuses for a moment (low)
8. Everybody stands still for a twentieth of a second in each doorway (low, but at every door)
9. The front door shuts on a player who stands in it as the visitor comes in at 8 PM (low, very rare)
10. The wind blows the front door open for a friend who has left (low, once a game at most)
11. The sheets can be taken from under who brought the children, as they sleep (low, once a game)
12. In the shop, Enter or E on something too dear, reached with Tab, is Goodnight (low)
13. "Cleaning a room" can't be opened with a gamepad (low)
14. A shut door hides the mouse and the goose, though it turns see-through for people and mud (low)
15. The handset leaves the ear of who walks while on the phone (low)
16. A key and the handset are in the same hand (low)
17. Room 1 is lit while who brought the children sleeps there (very low, maybe liked as it is)
18. E right behind a guest doesn't shut the door (very low)
19. A guest who runs from the goose, or from the mouse, is moved a little by loading (very low)
20. A guest who is to get up again while they lie down leaps into bed first (very low)

None of these was disproved by the second reader, who made several of them smaller than they had been claimed. The readers themselves had
looked at and dropped about 120 suspicions before that: the main ones are at the end of the findings.

## Findings, worst first

### 1. A guest in a repaired Room 4 or 5 stays one night only, even if they came for two (medium)

**Gone since 2026-12-27:** these rooms are boarded up from the start, and no stay is cut short by the storm any more.

- **Where:** `src/sim/guests.ts:109-113` (`inspect`).
- **Player:** pays 150 and 250 for the repairs. From then on, whoever wants two nights and settles in there checks out the next morning
  and pays for one. Rooms 1 to 3 keep the same guest for two. It is so for the rest of the game.
- **Why:** the stay is cut to `max(closesOn, cameOn + 1)`. `closesOn` is always Saturday, and nothing asks whether the storm has already
  been in (`stormHit`), as `isClosing` does. The cut is right only for who settles in before the room closes.
- **Proof:** `sim-economy-nights.test.ts`: Rooms 2 and 3 pass, 4 and 5 fail. Two readers found it apart from each other. In a longer run
  with the storm and repairs by the game's own rules, all 4 guests who wanted two nights got one in Rooms 4 and 5, and two in Room 3.
- **How bad:** half of all new guests want two nights. Each loses the inn up to a night's price (50), unless the room is made up and given
  again the same day, and each makes a room more to make up. No screen says how long a guest came for, so nobody will notice why
  the repairs pay so badly. It also spoils what item 4.1 of the plan is to count.
- **Smallest fix:** give `inspect` the `stormHit` of the state, and ignore `closesOn` once the room is in it. Comparing days won't do: who
  settles in on Saturday before the storm gets in is to have one night, as decided.

### 2. A friend who drops out in a doorway holds up a guest, or Sally, with no way out (medium: rare, but costly)

- **Where:** `src/sim/strolling.ts:167` (`walkToGoal`), by `isInDoorway` in `src/sim/doors.ts`, which counts who is away.
- **Player:** a guest opens their door to check out, the friend walks into the doorway, and their connection is lost there. The guest goes
  through and waits to shut the door, for as long as the friend stands in it. They never pay, and the room stays theirs. Sally can be caught too: held at
  the front door she made up no room, and was still there at 3 AM. Loading the game doesn't help, nor does anything the other player
  can press. It ends if the friend, or somebody in their place, steps out, and on the first day with the evening's ending. From the
  second day on nothing else freed them in 4 days of play.
- **Why:** `away.ts` says that nobody waits for who is away, and a room that closes moves them out of its doorway, but this rule doesn't ask.
- **Proof:** `check-sim-guests-doorway.test.ts`: the friend walks in and is lost after 0.7 s; 0 payments by evening in place of 1.
- **How bad:** the friend must drop within the second or two that somebody goes through a door that they opened themselves.
- **Smallest fix:** if only players who are away are in the doorway, drop `through` and go on, leaving the door open. It worked in a
  trial; the existing tests weren't run with it.

### 3. In dry weather every new guest says that the road is under water and that they are soaked (medium: only words, but every day)

- **Where:** `src/sim/talking.ts:193-200` (`TODAY`, `asSaidBy`), with the words `needsRoomToday` in `src/ui/words/en.ts:67` and `es.ts:69`.
- **Player:** from Saturday on, whoever comes in begins with "The road's under water! I'm soaked to my underwear. I want the master bedroom!",
  in sunshine and dry. In Spanish too. Only who has got angry before anybody spoke to them says something else.
- **Why:** the line was written for the three of Friday's storm, and is given to all who came later than the first morning. The storm is over
  on Saturday at 4:30 AM. `quarrel.ts` already keeps to "nobody is wet on a day without rain".
- **Proof:** `check-ui-drySoaked.test.ts`: 4 of 4 guests on days 1 to 3, with `wet: false` and no storm.
- **Smallest fix:** a line of its own for who isn't `wet`. The words before c4de27f would fit: "Hello! I've come a long way today. Do you
  have a room for me?" `needsRoom` won't do, as it says "I'm soaked through" as well.

### 4. A friend who has gone to bed is seen standing beside it, wide awake (low to medium)

- **Where:** `src/render/offFeet.ts`. Nothing in `src/render/` reads a player's `inBed`.
- **Player:** with two playing, one goes to bed. The other sees them stand beside an empty bed, blinking and looking round, with "In bed" over
  their head if in the same room. It lasts until both are in bed or it is morning: some 6 minutes at most.
- **Why:** going to bed leaves a player's place alone, and lying down is only drawn for guests and for who sleeps on the floor.
- **Proof:** `check-render-people-proofs.test.ts`, "draws a friend who has gone to bed as they lie". No decision about it was found.
- **Smallest fix:** draw a player with `inBed` as those lie who sleep on the floor, in their bed. The state doesn't say who
  has which of the two beds, so that has to be thought of.

### 5. "Make up room" hangs on the door behind which the children still sleep (low, once a game)

- **Where:** `src/render/doorCards.ts`, the last line of `doorCardOf`.
- **Player:** on Saturday from 6 AM until the last of the children is out of the inn, Room 1 has the card on its door, also if it was made up
  perfectly on Friday. Inside, everybody is asleep and nothing is marked as to do. Only if somebody got that key on Friday.
- **Why:** the children have thrown things about, and who brought them is no guest in the state, so the room counts as empty and dirty. `toDoFor` leaves
  this case out, as was decided ("nothing there shows as left to do until all have gone"), but the card doesn't.
- **Proof:** `render-inn-morning.test.ts`, first test.
- **Smallest fix (not tried):** the same `isMorningAfter && isReserved` in `doorCardOf`. `isReserved` alone won't do, as it is so all of the first day.

### 6. The phone is heard for a moment in the black night (low)

- **Where:** `src/session/sounds.ts:296`.
- **Player:** goes to bed before about 9 PM on the second day or later. In the 4 seconds of black, the phone at the desk rings for 0.2 to 0.3
  seconds, fairly loud, and is cut off. Alone and with a friend.
- **Why:** guests call until 9 PM. All other sounds of the night are left out by `isNight`, but the loop of the phone is set before that.
- **Proof:** `online-nightRing.test.ts`: on 6 of 9 evenings. Nobody answered the phone all day there, which makes for more calls than usual.
- **Smallest fix:** `loop("ring", isSilent || isNight(state) ? 0 : ringIn(state))`.

### 7. Real states that the check refuses for a moment (low)

- **Where:** `src/sim/check/together.ts` (`areDoorsLeftOpen`, `isTalkRight`).
- **Player:** if the autosave falls on such a step, "not saved" shows for 5 seconds. The save before stays. If the page is closed right then, up
  to 5 seconds of play are lost. A friend online misses a picture.
- **Why, in three cases:**
  - Sally shuts a door that a player left open behind them (`doorLeft`): `stepMaid` runs after `stepLeftOpen`, so for one step the door is
    shut and still counts as left open. It happened in 3 of 3 runs, so it may be fairly common for who cleans beside her.
  - The goose bites a player who has answered a guest in the last 1.5 seconds: "Ouch" takes the place of the answer that the guest's reply is
    counted from (`bitten.ts`, `bitePlayer`). One step. The bots met it by themselves as well.
  - A player asks a singer to hush within 1.5 seconds of answering another guest: up to 28 steps in a row. Very rare, as it takes somebody
    who still complains at the desk between 1 and 3 AM. That start was built by the test.
- **Proof:** `check-save-refused.test.ts` (Sally and the singer), `save-refused.test.ts` (the goose, set down by the test).
- **Smallest fix (not tried):** `stepLeftOpen` after `stepMaid`, once the order of the rules between them is looked at. In `isTalkRight`, allow
  `talk.since <= said.since + replySteps` in place of only the very step.

### 8. Everybody stands still for a twentieth of a second in each doorway (low, but at every door)

- **Where:** `src/render/crowd.ts:287-296`, and `goTo` in `src/render/moving.ts`.
- **Player:** whoever walks from one room to another, themselves too, has their feet together for three pictures while they glide on, and then
  begins their stride anew. It is worked out from the numbers: nobody has looked at it in a browser, and it may hardly be seen.
- **Why:** how far somebody has walked is only measured within one room.
- **Proof:** `check-render-people-proofs.test.ts`, "has who walks through a doorway go on in their stride". With bots, 96 of 98 guests and Sally 42 of 42 times.
- **Smallest fix:** take a change of room of at most a tile for walking on, in both places. Tried in a copy, where it worked.

### 9. The front door shuts on a player who stands in it as the visitor comes in at 8 PM (low, very rare)

- **Where:** `src/sim/stepEnding.ts:188-192`.
- **Player:** walks out of the front door in the half second in which the visitor comes in on Friday evening, or stands in the open doorway then.
  They can't walk any way until they press E, which the hint offers.
- **Why:** every other rule that shuts a door asks `isInDoorway` first, and `flung` in the same file too. This one goes by the clock alone.
- **Proof:** `check-sim-events.test.ts`, second part, by walking alone.
- **Smallest fix:** don't shut it while somebody is in it.

### 10. The wind blows the front door open for a friend who has left (low, once a game at most)

- **Where:** `src/sim/wind.ts:117` (`isLobbyEmpty`).
- **Player:** a friend dropped out in the lobby on the first day. The wind bursts in while the host is upstairs, who misses the bang, and says
  the line about the door up there. The gusts go on, so it isn't all missed.
- **Why:** it counts who is away as somebody there to see it. `isDue` in `pileUp.ts` leaves them out. It was decided that the wind never blows with no
  player there.
- **Proof:** `check-sim-events.test.ts`, first part. With the friend away upstairs it doesn't blow.
- **Smallest fix:** `!away &&` in `isLobbyEmpty`.

### 11. The sheets can be taken from under who brought the children, as they sleep (low, once a game)

- **Where:** `src/sim/linen.ts:69` (`toStripIn`) as used in `interaction.ts`, and `goalsFor` in `src/sim/whereTo.ts`.
- **Player:** Room 1 was never made up on Friday. On Saturday between 6 and 8:10 AM, E at the bed gives the used sheets while he sleeps on.
  With clean sheets in hand that bed is shown as where they go, but can't be made yet.
- **Why:** the work on the bed is left out while somebody sleeps in it (`isSleptIn` in `jobs.ts`), but not the tap that strips it. It was decided that nobody
  can make that bed until he is up.
- **Proof:** `check-sim-things-strip.test.ts`. He pays in full all the same, and no sheet is lost. What is drawn was only read.
- **Smallest fix (not tried):** the same `isSleptIn` in both places.

### 12. In the shop, Enter or E on something too dear, reached with Tab, is Goodnight (low)

- **Where:** `src/ui/Shop.tsx`, `src/ui/Sign.tsx`, `pointAt` in `src/session/controls.ts`.
- **Player:** goes with Tab to something too dear, or that is theirs already, and presses Enter. The shop closes, and alone the night
  begins. Arrows, gamepad and mouse are fine.
- **Why:** Tab moves the focus, but the game's own mark stays on "Goodnight", and that is what Enter picks.
- **Proof:** `ui-shopTab.test.tsx`.
- **Smallest fix (not tried):** `tabIndex={-1}` on what can't be bought. The test sets the focus itself, so it would have to look at `tabIndex` then.

### 13. "Cleaning a room" can't be opened with a gamepad (low)

- **Where:** `src/ui/menuKeys.ts:18` (`FIELDS`), in the first menu and in the one over the game.
- **Player:** with only a gamepad, the longest help there is can't be reached. Tab with Enter and the mouse work.
- **Why:** `FIELDS` has buttons and inputs, but no `summary`.
- **Proof:** `check-ui-howToClean.test.tsx`: its first test fails, and its second shows that the fix works.
- **Smallest fix:** add `summary`. Not looked at: whether the opened text is in view in a small window.

### 14. A shut door hides the mouse and the goose, though it turns see-through for people and mud (low)

- **Where:** `src/render/innScene.ts` (`spotsToSee`).
- **Player:** chases the mouse in the hallway, and it is gone behind the door of Room 2 or 4 for up to 2 seconds. In 10 chases played by a
  program, a door hid it in 0 to 15% of the pictures. Walls and furniture hide it more often than that.
- **Why:** such doors are to be seen through while they hide someone or something on the floor. That was decided before there were animals.
- **Proof:** `check-render-inn-doors.test.ts`, for the door of Room 2.
- **Smallest fix (not tried):** add loose mice and the loose goose to `spotsToSee`.

### 15. The handset leaves the ear of who walks while on the phone (low)

- **Where:** `src/render/acting.ts:148` (`RUNS_SO` lacks "onPhone").
- **Player:** takes a call and walks a step or two, as one can. The arm swings as ever, with the handset at the hip.
- **Proof:** `check-render-people-proofs.test.ts`, "keeps the handset at the ear of who walks".
- **Smallest fix:** add "onPhone" there. Tried in a copy, where it worked. `test/render/acting.test.ts` has it in a list of poses that are dropped at once, which would change too.

### 16. A key and the handset are in the same hand (low)

- **Where:** `src/render/crowd.ts:324-328`, as "onPhone" has no `hand` in `src/render/doing.ts`.
- **Player:** takes a call from the lobby's side of the desk with a key in hand. Both are in the right hand, one in the other. From behind the desk it is right.
- **Proof:** `check-render-people-proofs.test.ts`, "leaves the hand with the handset free of a key". It happened at all 33 places tried on that side.
- **Smallest fix:** `hand: "right"` for "onPhone" in `doing.ts`. Tried in a copy, where it worked.

### 17. Room 1 is lit while who brought the children sleeps there (very low, maybe liked as it is)

- **Where:** `src/render/innLight.ts` (`showDark`), called from `innScene.ts` with the state as it is.
- **Player:** looks into Room 1 on Saturday before 8:10 AM: three lamps are on. The rooms of all other sleepers are dark.
- **Why:** it goes by the guests in the state, and he isn't one. His bed is drawn from `withVisitorInBed`.
- **Proof:** `render-inn-morning.test.ts`, second test. No decision about it was found: the light may help to see the children.
- **Smallest fix (not tried):** give `showDark` the state with him in bed.

### 18. E right behind a guest doesn't shut the door (very low)

- **Where:** `src/sim/strolling.ts` (`walkToGoal`).
- **Player:** presses E to shut a door just as a guest is through. Nothing happens, as the guest opens it again in the same step. They shut it
  themselves 0.4 to 0.9 seconds later. Who presses twice may open it again.
- **Why:** they open any shut door while they are still on their way to the spot beyond it, also once they are clear of it.
- **Proof:** `check-sim-things-doors.test.ts`, 8 of 8 times. The fix was tried there too.
- **Smallest fix:** who is through and clear of the doorway drops `through` and goes on.

### 19. A guest who runs from the goose, or from the mouse, is moved a little by loading (very low)

- **Where:** `src/save/byRoom.ts` (`standingSpot`), `src/sim/bitten.ts` (`refugeFrom`).
- **Player:** loads a game saved in the 4 seconds or so of Friday evening in which a bitten guest hides. They are half a tile further off.
- **Why:** they run along the grid of the mouse, which goes closer to furniture than a person can stand, and loading takes them for stuck.
- **It is most likely the open question of 3.2** in `docs/open-questions.md`, of games that didn't load back the same at 5:41 PM: it is the same
  kind of difference at the same time. That measurement itself wasn't run again. The loaded game is the very same again some 4 minutes of the clock later.
- **Proof:** `save-bitten.test.ts`, in 6 of 6 games.
- **Smallest fix, if any:** leave who is `bitten` or `panics` where they are, as is done for who is in bed.

### 20. A guest who is to get up again while they lie down leaps into bed first (very low)

- **Where:** `src/render/offFeet.ts:293-295` (`onTheWay`).
- **Player:** in one picture the guest is up to a tile and a half further, flat in bed, and then gets up. At the desk too.
- **Why:** getting up starts from how they lie in the end, not from how far they had got.
- **Proof:** `check-render-people-proofs.test.ts`, "has a guest who is to get up as they lie down do so from there", with a state made by hand. Bots met it 4 times in 18 days,
  never with a player to see it.
- **Smallest fix:** start from how far down they were. Tried in a copy, where it worked.

## Disproved, dropped or decided

Nobody has to look at these again. Most were dropped by the reader by reading alone, before anybody checked them.

- **A guest who complained at the desk for 14 hours:** the test's own bots kept talking to them, and their patience rightly stands still meanwhile.
- **Players moved by loading in the bot games:** the bots had been put into doorways of shut doors, where play never has them.
- **Two buying the same thing in one step, or on either side of 4 AM:** paid once.
- **Sally's pay for extras that are changed late in the evening:** her hours and her pay always agree.
- **What is in hands, in the laundry or on the floor as a room closes or opens again:** nothing lost or doubled.
- **Sally shut in a room that closes:** she holds it open. A player who is away is moved out.
- **Washer and dryer over a power cut, a night or the ending:** they go on rightly.
- **Two guests after one seat, room, desk spot or the coffee machine:** one at a time.
- **Friends who drop, reload, come back in another window, or a host who does:** place, token and news fit together.
- **Two windows on one save, a full or blocked storage:** the older window ends, and the last good save stays.
- **A friend who leaves and comes back all through the ending and the night:** 12 ways played, all right.
- **Nobody at the desk at 8 PM, or nobody who ever goes to bed:** the story goes on.
- **Goose or mouse where nobody gets at them:** both end by themselves.
- **Words missing in one language:** none; it wouldn't compile. No wrong plural or gender was found.
- **The report longer than its paper:** not with the most who check out on one day.
- **Leaks in drawing the inn:** none in five days of play: as many things, and as much time for a frame, on the last day as on the first.
- **"Copy link" in the desktop app** gives an address that opens nothing in a browser, by reading only. The plan still has that app to be checked.
- **People, pool of figures:** nobody missing, drawn twice or like another guest, and no figures piling up, in four days of two bot games.

## What was read, and what wasn't

| Area                             | Read in full                                                                                                                                                                                                                                                                                                                                                       | Not, or only in part      |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- |
| Rules: money, shop, Sally, rooms | tick, createGame, input, clock, days, bedtime, ceremony, report, money, shop, extras, repairs, reopening, openRooms, freeRooms, reserved, stormDamage, maid, housework, pickMeUp, coffee, cups, pot, grumbling, settle, stepPlayer, interaction, handling, press, away, shared, random, state, config                                                              |                           |
| Rules: guests                    | guests, guestState, arrivals, checkingOut, outings, routine, sitting, seats, phone, ringing, patience, personalities, purposes, talking, dialogue, meters, restless, waking, hangovers, intruding, passingBy, clues, kindWords, wishes, stays, faults, minding, leftOpen, shabbiness, bitten, quarrel, speech, hearing, firstGuest, opening, scene, beds, standing |                           |
| Rules: things and the inn        | litter, linen, towels, laundry, loose, makingUp, doors, keys, mud, cobwebs, boards, disrepair, floorBoards, walking, running, ways, reach, rooms, roomSizes, buildWorld, world, toilets, flood, fire, jobs, whereTo, toDo, strewing, strolling, wind, storm, power                                                                                                 |                           |
| Rules: what happens              | goose, panic, scurrying, mice, mouseOut, mouseSeen, surprise, pileUp, disasters, frenzy, firstDay, blackout, outage, lightning, lookingOut, ending, stepEnding, visit, visitor, children, morningAfter, morningPlan, stepMorning, uproar, singing                                                                                                                  |                           |
| Saving                           | all of `src/save/`, `src/sim/check.ts` and `check/`, token                                                                                                                                                                                                                                                                                                         |                           |
| Online and running               | all of `src/net/` and `src/session/`, newGame, main, showPoses, `electron/main.js`                                                                                                                                                                                                                                                                                 | the code of PeerJS        |
| Interface                        | all of `src/ui/`, `style.css`, `index.html`                                                                                                                                                                                                                                                                                                                        | `src/ui/fonts`            |
| Drawing                          | all 136 files of `src/render/`, by two readers                                                                                                                                                                                                                                                                                                                     | how three.js itself works |

Besides, two bots played six games of six days each at random, with everything in the shop bought and taken back, and rooms closed and
repaired. The state was checked on every third step, and saved and loaded on every 97th. Sheets and towels always added up, and no save
was refused. The bots don't walk like people: they are put beside what they use.

Not done: nothing was looked at in a real browser, and no sound was listened to. Drawing was run without a graphics card, so what is freed on
one was only read. No game went on for longer than six days. Two real windows weren't linked over a network.

## Tests

They need the helpers in `test/sim/`, as they are at 021e8939.

### `sim-economy-nights.test.ts`

```ts
import { expect, it } from "vitest"
import { innWorld as world } from "@/src/sim/rooms"
import { stateOf } from "@/src/sim/check"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { emptyInn } from "../sim/sallysDay"
import { HOUR } from "../sim/saturday"

/** Somebody who wants to stay for so many nights gets into a clean room on Monday noon. */
const nightsIn = (room: string, nights: number, day = 3) => {
  const inn = emptyInn(day, 12 * HOUR)
  const some = createGame(world, { seed: 1, players: ["ann"] }).guests.find(
    ({ wasHere }) => !wasHere,
  )!
  const guest: Guest = {
    ...some,
    ...{ id: "guest-1", cameLater: true, cameOn: day, checksOut: day + nights },
    ...{ alarm: (day + nights) * 24 * HOUR + 7 * HOUR, room, waited: 0 },
    ...{ plan: "inspect", place: world.guestRooms[room].guestDestination },
    ...{ wet: false, wasHere: undefined },
  }
  delete (guest as { wasHere?: unknown }).wasHere
  const start: GameState = {
    ...inn,
    guests: [guest],
    keys: { ...inn.keys, [room]: { kind: "guest", id: guest.id } },
    arrivals: { ...inn.arrivals, came: 1 },
    // The storm was there on Saturday, and it was repaired for Sunday.
    stormHit: { "room-4": 0, "room-5": 0 },
    reopensOn: { "room-4": 2, "room-5": 2 },
  }
  const next = tick(world, start, {})
  void stateOf
  expect(next.guests[0].plan).toBe("stay")
  return next.guests[0].checksOut - next.guests[0].cameOn
}

it.each(["room-2", "room-3", "room-4", "room-5"])(
  "somebody who wants two nights stays for two in %s, days after its repair",
  (room) => expect(nightsIn(room, 2)).toBe(2),
)
```

### `check-sim-guests-doorway.test.ts`

```ts
import { expect, it } from "vitest"
import { doorOf } from "@/src/sim/doors"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { roomAt } from "@/src/sim/world"
import { emptyInn } from "../sim/sallysDay"
import { DAY, fridayNight, HOUR, minutesOf } from "../sim/saturday"

const ROOM = "room-2"
const { hallwayEntrance, guestDestination } = world.guestRooms[ROOM]

/** How many have paid by evening, if Bob walks in as the guest of Room 2 opens their door to check out, and is lost. */
const paidOnceBobIs = (bob: PlayerInput) => {
  const inn = emptyInn(1, 9 * HOUR)
  const { doing: _, ...guest } = fridayNight(world).guests.find(
    ({ room }) => room === ROOM,
  )!
  void _
  let state: GameState = {
    ...inn,
    guests: [{ ...guest, plan: "bringKey", place: guestDestination }],
    keys: { ...inn.keys, [ROOM]: { kind: "guest", id: guest.id } },
    players: [...inn.players, { id: "bob", place: hallwayEntrance }],
  }
  const step = (input: PlayerInput) => {
    state = tick(world, state, { bob: input })
  }
  while (!state.doors[doorOf(world, ROOM)!.id]) step(NO_INPUT)
  while (roomAt(world, state.players[1].place) !== ROOM)
    step({ ...NO_INPUT, moveY: 1 })
  while (minutesOf(state) < DAY + 20 * HOUR) step(bob)
  return state.payments.length
}

it("lets a guest check out past whoever walks on through their door", () => {
  expect(paidOnceBobIs({ ...NO_INPUT, moveY: 1 })).toBe(1)
})

it.each(["briefly", "forGood"] as const)(
  "lets a guest check out though a friend was lost in their doorway %s",
  (away) => {
    expect(paidOnceBobIs({ ...NO_INPUT, away })).toBe(1)
  },
)
```

### `check-ui-drySoaked.test.ts`

```ts
import { expect, it } from "vitest"
import { stormStrengthAt } from "@/src/sim/storm"
import { playStepAt } from "@/src/sim/clock"
import { middleOf } from "@/src/sim/world"
import { innWorld as world } from "@/src/sim/rooms"
import { createWords } from "@/src/ui/words"
import {
  ALL_REPAIRED,
  DAY,
  HOUR,
  at,
  fridayNight,
  minutesOf,
  until,
} from "../sim/saturday"

it.each([
  [1, 1],
  [2, 1],
  [3, 2],
  [4, 3],
])(
  "seed %i, day %i: nobody who is dry says that they are soaked",
  (seed, day) => {
    const night = fridayNight(world, { seed })
    const place = middleOf(world.counter!.behind)
    // Only who is new: everybody of Friday has left, and the inn is all there
    const start = {
      ...at(night, day * DAY + 10 * HOUR),
      ...ALL_REPAIRED,
      guests: [],
      keys: Object.fromEntries(
        Object.keys(night.keys).map((room) => [room, "rack" as const]),
      ),
      arrivals: { day: day - 1, came: 0, due: [] },
      players: night.players.map((p) => ({ ...p, place })),
    }
    const states = until(world, start, ({ players: [ann] }) => !!ann.talk, {
      latest: day * DAY + 19 * HOUR,
    })
    const last = states.at(-1)!
    const { line, guest } = last.players[0].talk!
    const { wet, plan } = last.guests.find(({ id }) => id === guest)!
    console.log(seed, day, minutesOf(last) / HOUR, plan, wet, line)
    expect(stormStrengthAt(playStepAt(last))).toBe(0)
    expect(wet).toBe(false)
    const said = createWords("en").line(line, {
      bill: 0,
      wrong: null,
      room: "",
    })
    expect(said).not.toMatch(/soaked|under water/)
  },
  60_000,
)
```

### `render-inn-morning.test.ts`

```ts
import { appendFileSync, writeFileSync } from "node:fs"
import { expect, it } from "vitest"
import { Mesh, PointLight } from "three"
import { doorCardOf } from "@/src/render/doorCards"
import { createInnScene } from "@/src/render/innScene"
import { bedOf } from "@/src/sim/beds"
import { minutesAt, playStepAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isFullyClean } from "@/src/sim/faults"
import { NO_INPUT } from "@/src/sim/input"
import { leaderInBed } from "@/src/sim/morningAfter"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { toDoFor } from "@/src/sim/toDo"
import { withVisitorInBed } from "@/src/sim/visitor"

/*
 * The morning after the children came, played by the rules to 6:20 AM. The master bedroom
 * was made up in the evening. Who brought the children is asleep in it.
 */
const OUT = "/tmp/hunt.log"
const ROOM = "room-1"
const DOOR = "hallway/room-1"

const morning = (() => {
  let s: GameState = createGame(world, { seed: 1, players: ["ann"] })
  const minute = () => minutesAt(playStepAt(s), CONFIG)
  let isMade = false
  while (minute() < 1440 + 6 * 60 + 20 && s.step < 40_000) {
    if (
      !isMade &&
      minute() > 19 * 60 + 30 &&
      s.guests.every(({ room }) => room !== ROOM)
    ) {
      // A player has made up all of the room before anybody comes for it.
      isMade = true
      const bed = bedOf(world, ROOM)!
      const things = [ROOM, "room-1-bathroom"].flatMap(
        (r) => world.rooms[r].litter,
      )
      s = {
        ...s,
        fixtures: { ...s.fixtures, [bed.id]: { done: true, work: 0 } },
        litter: {
          ...s.litter,
          ...Object.fromEntries(
            things.map(({ id }) => [id, { kind: "putAway" as const }]),
          ),
        },
        bins: { ...s.bins, [ROOM]: 0 },
      }
      expect(isFullyClean(world, s, ROOM)).toBe(true)
    }
    const [me] = s.players
    const presses =
      (me.inBed !== undefined && me.reads === 0) || me.reads !== undefined
    s = tick(world, s, { ann: { ...NO_INPUT, interactPressed: presses } })
  }
  expect(isMade).toBe(true)
  const place = world.guestRooms[ROOM].hallwayEntrance
  return {
    ...s,
    players: [{ id: "ann", place }],
    doors: { ...s.doors, [DOOR]: true },
  }
})()

it("has no card to make up the room on the door behind which they still sleep", () => {
  writeFileSync(OUT, "")
  const inside = {
    ...morning.players[0],
    place: world.guestRooms[ROOM].interiorEntrance,
  }
  const { things, doors } = toDoFor(world, morning, inside, CONFIG)
  appendFileSync(
    OUT,
    JSON.stringify({
      sleepsIn: leaderInBed(world, morning, CONFIG)?.room,
      up: morning.players[0],
      toDo: things.length + doors.length,
      card: doorCardOf(world, morning, ROOM),
    }) + "\n",
  )
  expect(leaderInBed(world, morning, CONFIG)?.room).toBe(ROOM)
  // The rules show nothing as left to do there.
  expect([things, doors]).toEqual([[], []])
  expect(doorCardOf(world, morning, ROOM)).toBeNull()
})

it("is as dark in their room as in that of any guest who sleeps", () => {
  const inn = createInnScene(world)
  const lampsIn = (state: GameState) => {
    inn.show({ previous: state, current: state, alpha: 0 }, "ann")
    const { x, width } = world.rooms[ROOM].floors[0]
    const [from, to] = [x, x + width].map((each) => each / CONFIG.unitsPerTile)
    const lit: number[] = []
    inn.scene.traverse((each) => {
      const isIn =
        each instanceof PointLight &&
        each.position.x > from - 0.5 &&
        each.position.x < to + 0.5
      if (isIn && each.position.z < 14 && each.intensity > 0)
        lit.push(Number(each.intensity.toFixed(2)))
    })
    void Mesh
    return lit
  }
  const theirs = lampsIn(morning)
  // The very same, with them as the guest that they are drawn as
  const asGuest = lampsIn(withVisitorInBed(world, morning, CONFIG))
  appendFileSync(OUT, JSON.stringify({ theirs, asGuest }) + "\n")
  inn.dispose()
  expect(theirs).toEqual(asGuest)
})
```

### `check-render-inn-doors.test.ts`

```ts
import { afterAll, expect, it } from "vitest"
import { Mesh, type Object3D } from "three"
import { createInnScene } from "@/src/render/innScene"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { middleOf, type Place } from "@/src/sim/world"
import { isSeeThrough } from "../render/looking"

const inn = createInnScene(world)
afterAll(() => inn.dispose())
const game = createGame(world, { seed: 1, players: ["ann"] })
const door = world.rooms.hallway.doors.find(({ to }) => to.room === "room-2")!
const isThrough = (changes: Partial<GameState>) => {
  const ann = { id: "ann", place: world.guestRooms["room-5"].hallwayEntrance }
  const state: GameState = {
    ...game,
    playFrom: 0,
    step: 5000,
    guests: [],
    mud: [],
    players: [ann],
    ...changes,
  }
  inn.show({ previous: state, current: state, alpha: 0 }, "ann", true)
  const leaves: Object3D[] = []
  inn.scene.traverseVisible((each) => {
    if (each.name === `door ${door.id}`)
      leaves.push(each.getObjectByName("leaf")!)
  })
  expect(leaves).toHaveLength(1)
  expect(leaves[0]).toBeInstanceOf(Mesh)
  return isSeeThrough(leaves[0])
}
const behind: Place = middleOf(door)

it("is whole with nobody behind it, and seen through before a guest", () => {
  expect(isThrough({})).toBe(false)
  expect(isThrough({ guests: [{ ...game.guests[0], place: behind }] })).toBe(
    true,
  )
})
it("is seen through before a mouse", () => {
  const mice = {
    ...game.mice,
    "room-3": { place: behind, random: 1, sits: 100 },
  }
  expect(isThrough({ mice })).toBe(true)
})
it("is seen through before the goose", () => {
  expect(
    isThrough({ goose: { place: behind, does: "honks", since: 4990 } }),
  ).toBe(true)
})
```

### `check-render-people-proofs.test.ts`

```ts
import { expect, it } from "vitest"
import { Vector3, type SkinnedMesh } from "three"
import { createActor } from "@/src/render/acting"
import { deedOf } from "@/src/render/doing"
import { JOINTS } from "@/src/render/figures"
import { createInnScene } from "@/src/render/innScene"
import { poseAt } from "@/src/render/poses"
import { wayToBed } from "@/src/sim/beds"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { middleOf } from "@/src/sim/world"
import { emptyInn } from "../sim/sallysDay"
import { HOUR } from "../sim/saturday"

const inn = createInnScene(world)
const boneOf = (id: string, joint: (typeof JOINTS)[number]) => {
  const mesh = inn.scene.getObjectByName(id) as SkinnedMesh
  mesh.updateWorldMatrix(true, true)
  return mesh.skeleton.bones[JOINTS.indexOf(joint)]
}

it("draws a friend who has gone to bed as they lie", () => {
  const { "by-bed": x, "by-desk": place } = world.rooms["manager-room"].markers
  const game = emptyInn(1, 21 * HOUR)
  const before = {
    ...game,
    players: [
      { id: "ann", place },
      { id: "bob", place: x },
    ],
  }
  const current = tick(world, before, {
    bob: { ...NO_INPUT, interactPressed: true },
  })
  expect(current.players[1].inBed).toBe(1)
  inn.show({ previous: current, current, alpha: 0 }, "ann")
  expect(inn.scene.getObjectByName("bob")!.rotation.x).toBeLessThan(-1)
})

it("has who walks through a doorway go on in their stride", () => {
  const door = world.rooms.hallway.doors.find(({ to }) => to.room === "room-3")!
  const { x, y } = middleOf(door.doorway!)
  const game = emptyInn(1, 12 * HOUR)
  let state: GameState = {
    ...game,
    doors: { ...game.doors, [door.id]: true },
    players: [{ id: "ann", place: { x, y: y + CONFIG.unitsPerTile } }],
  }
  const apart: number[] = []
  for (let i = 0; i < 12; i += 1) {
    const current = tick(world, state, { ann: { ...NO_INPUT, moveY: -1 } })
    inn.show({ previous: state, current, alpha: 0.5 }, "ann")
    apart.push(
      Math.abs(boneOf("ann", "leftFoot").position.z) +
        Math.abs(boneOf("ann", "rightFoot").position.z),
    )
    state = current
  }
  // The first pictures are of getting going.
  expect(Math.min(...apart.slice(2))).toBeGreaterThan(0)
})

it("has a guest who is to get up as they lie down do so from there", () => {
  const start = createGame(world, { seed: 1, players: ["ann"] })
  const guest = start.guests.find(({ wasHere }) => wasHere)!
  const { interiorEntrance, guestDestination } = world.guestRooms[guest.room!]
  const { beside, down } = wayToBed(
    world,
    start.doors,
    guest.room!,
    guestDestination,
    CONFIG,
  )!
  const doings = [
    ...Array.from({ length: 20 }, () => "toBed" as const),
    "reading" as const,
    ...Array.from(
      { length: CONFIG.riseSteps - 1 },
      (_, i) => ({ rises: i + 1, from: "bed", then: "toBed" }) as const,
    ),
  ]
  const necks = doings.map((doing, i) => {
    const place = doing === "toBed" ? beside : down
    const guests: Guest[] = [{ ...guest, plan: "stay", place, doing }]
    const state: GameState = {
      ...start,
      step: 1000 + i,
      guests,
      players: [{ id: "ann", place: interiorEntrance }],
    }
    inn.show({ previous: state, current: state, alpha: 0 }, "ann")
    return boneOf(guest.id, "head").getWorldPosition(new Vector3())
  })
  const leaps = necks.slice(1).map((neck, i) => neck.distanceTo(necks[i]))
  expect(Math.max(...leaps)).toBeLessThan(0.4)
})

it("keeps the handset at the ear of who walks", () => {
  const { act } = createActor()
  const walks = {
    ...{ pose: "onPhone", carrying: null, isWalking: true, pace: 3.75 },
    ...{ beat: 0, job: null, reach: null },
  } as const
  const [, last] = [0, 1].map((seconds) =>
    act({ ...walks, walked: seconds * 3.75 }, seconds, false),
  )
  expect(last.arms.right).toEqual(
    poseAt("onPhone", { seconds: 1, isCalm: false }).arms.right,
  )
})

it("leaves the hand with the handset free of a key", () => {
  const { x, y } = middleOf(world.phone!)
  const game = emptyInn(1, 12 * HOUR)
  const talk = { guest: "gus", line: "asksForTowel", since: 0 } as const
  // From the lobby side
  const state = {
    ...game,
    players: [{ id: "ann", place: { x, y: y + CONFIG.unitsPerTile }, talk }],
  }
  expect(
    deedOf(world, state, { kind: "player", id: "ann" }, CONFIG),
  ).toMatchObject({ pose: "onPhone", hand: "right" })
})
```

### `online-nightRing.test.ts`

```ts
import { expect, it } from "vitest"
import { createEars } from "@/src/session/sounds"
import { interactionsOf } from "@/src/sim/interaction"
import { isNight } from "@/src/sim/bedtime"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { askedOf } from "@/src/sim/report"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { DAY, fridayNight, HOUR, minutesOf } from "../sim/saturday"

const clock = (state: GameState) => {
  const m = Math.floor(minutesOf(state)) % DAY
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`
}
const PRESS: PlayerInput = { ...NO_INPUT, interactPressed: true }

/** The player goes to bed by the rules, at the first chance from a time on. */
it("is silent for who sleeps through a call", () => {
  const heard: string[] = []
  for (const seed of [1, 2, 3]) {
    let evening = fridayNight(world, { seed })
    while (minutesOf(evening) < DAY + 20 * HOUR)
      evening = tick(world, evening, {})
    for (const after of [2, 20, 40]) {
      let state = evening
      while (minutesOf(state) < DAY + 20 * HOUR + after)
        state = tick(world, state, {})
      // Beside the bed, wherever a tap goes to it.
      const { walls: _, ...room } = world.rooms["manager-room"]
      void _
      const [me] = state.players
      const spot = room.furniture
        .filter(({ kind }) => kind === "bed")
        .flatMap(({ x, y, width, height }) =>
          [-1600, width / 2, width + 1600].flatMap((dx) =>
            [-1600, height / 2, height + 1600].map((dy) => ({
              x: Math.round(x + dx),
              y: Math.round(y + dy),
            })),
          ),
        )
        .find(
          (place) =>
            interactionsOf(world, state, { ...me, place }, CONFIG).tap?.kind ===
            "goToBed",
        )
      if (!spot) throw new Error("no spot by the bed")
      state = { ...state, players: [{ ...me, place: spot }] }
      state = tick(world, state, { ann: PRESS })
      state = tick(world, state, { ann: NO_INPUT })
      let ring = 0
      let steps = 0
      let loudest = 0
      let from = ""
      const flush = () => {
        if (steps > 0)
          heard.push(
            `seed ${seed}, in bed at 20:${after}: rings at ${from} for ${steps * 50} ms, as loud as ${loudest.toFixed(2)}`,
          )
        steps = 0
      }
      const ears = createEars({
        ...{ world, playerId: "ann", play() {}, hush() {} },
        loop: (name, loudness) => void (name === "ring" && (ring = loudness)),
      })
      let last = 0
      for (let i = 0; i < 4000 && !(last > 0 && !isNight(state)); i += 1) {
        const asked = askedOf(world, state, "ann")
        const choice = asked?.choices[0] ?? null
        state = tick(world, state, { ann: { ...NO_INPUT, choice } })
        const before = ring
        ears(state)
        if (isNight(state)) {
          last += 1
          if (ring > 0) {
            if (steps === 0) from = clock(state)
            steps += 1
            loudest = ring
          } else if (before > 0) flush()
        }
        if (ring === 0) steps = 0
      }
      expect(last).toBeGreaterThan(0)
    }
  }
  expect(heard).toEqual([])
}, 300_000)
```

### `check-save-refused.test.ts`

```ts
import { expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { doorOf } from "@/src/sim/doors"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as inn } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { toldTo } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { distance, roomAt } from "@/src/sim/world"
import { partyNight } from "../sim/party"
import { minutesOf } from "../sim/saturday"
import { emptyInn, withMess } from "../sim/sallysDay"

const ROOM = "room-3"
const spots = inn.guestRooms[ROOM]

it("hush: a singer is asked to hush right after an answer to somebody who complains", () => {
  const start = partyNight(inn, { players: ["ann"] })
  const other = start.guests.find(({ room }) => room === ROOM)!
  const {
    doing: _,
    craving: __,
    abed: ___,
    wasHere: ____,
    ...up
  } = other as Guest
  const make = (wrong: string): GameState => ({
    ...start,
    players: [
      {
        ...start.players[0],
        place: { x: inn.desk.x + 1600, y: inn.desk.y + 3200 },
      },
    ],
    guests: start.guests.map((g) =>
      g === other
        ? ({
            ...up,
            plan: "complain",
            wrong,
            waited: 0,
            place: { ...inn.desk },
            tired: { ...up.tired, isFalling: false, level: 20_000 },
          } as unknown as Guest)
        : g,
    ),
  })
  const base = ["dirty", "messy", "notClean", "mud", "bed", "bad", "taken"]
    .map(make)
    .find((s) => stateOf(s, inn))
  console.log(
    "HUSH base ok",
    base !== undefined,
    base?.guests.find(({ id }) => id === other.id)?.wrong,
  )
  if (!base) throw new Error("no base")
  let s = base
  const worst: number[] = []
  let hadBad = 0
  for (let i = 0; i < 1200; i += 1) {
    s = tick(inn, s, {})
    if (!stateOf(s, inn)) hadBad += 1
    const tap = interactionsOf(inn, s, s.players[0], CONFIG).tap?.kind
    const choice = toldTo(inn, s, "ann")?.choices[0]
    if (tap !== "hush" || !choice) continue
    let x = tick(inn, s, { ann: { ...NO_INPUT, choice } as PlayerInput })
    x = tick(inn, x, { ann: { ...NO_INPUT, interactPressed: true } })
    let bad = 0
    const first = JSON.stringify(x.players[0])
    for (let j = 0; j < 60; j += 1) {
      x = tick(inn, x, {})
      if (!stateOf(x, inn)) bad += 1
    }
    if (worst.length === 0)
      console.log("HUSH", choice, first, "refused for", bad)
    worst.push(bad)
  }
  console.log(
    "HUSH bad without a press",
    hadBad,
    "chances",
    worst.length,
    "worst",
    Math.max(...worst),
  )
  expect(Math.max(0, ...worst)).toBe(0)
}, 100_000)

it("sally: how long doorLeft was there before she shuts the door", () => {
  const day = CONFIG.maid.firstDay
  const OUT = Math.sign(spots.hallwayEntrance.y - spots.interiorEntrance.y) as
    -1 | 1
  const sleeper = createGame(inn, { seed: 1, players: ["ann"] }).guests.find(
    ({ room }) => room === ROOM,
  )!
  const {
    doing: _,
    craving: __,
    alarm: ___,
    abed: ____,
    busyUntil: _____,
    ...rest
  } = sleeper as Guest
  const now = day * 1440 + 9 * 60
  const start = withMess(emptyInn(day, 9 * 60), [ROOM])
  const door = doorOf(inn, ROOM)!.id
  const all: number[][] = []
  for (const later of [0, 5, 15]) {
    let s: GameState = {
      ...start,
      guests: [
        {
          ...rest,
          plan: "out",
          place: inn.wayOut!,
          purpose: "vacation",
          checksOut: day + 2,
          decided: day,
          busyUntil: day * 1440 + 19 * 60,
          tired: { ...rest.tired, isFalling: false, level: 20_000, at: now },
          restless: { ...rest.restless, at: now },
        } as Guest,
      ],
      keys: { ...start.keys, [ROOM]: { kind: "guest", id: sleeper.id } },
      players: [{ ...start.players[0], place: spots.interiorEntrance }],
    }
    const refused: number[] = []
    let sinceOpen = -1
    let set = 0
    while (minutesOf(s) < day * 1440 + 15 * 60) {
      if (sinceOpen < 0 && s.maid.here?.through?.to === ROOM && s.doors[door])
        sinceOpen = 0
      else if (sinceOpen >= 0) sinceOpen += 1
      const walks =
        sinceOpen >= later &&
        distance(s.players[0].place, spots.interiorEntrance) <
          4 * CONFIG.unitsPerTile
      s = tick(inn, s, { ann: walks ? { ...NO_INPUT, moveY: OUT } : NO_INPUT })
      if (typeof s.guests[0].doorLeft === "number" && s.doors[door]) set += 1
      if (!stateOf(s, inn)) {
        refused.push(s.step)
        console.log(
          "SALLY",
          later,
          "refused; doorLeft open for",
          set,
          "steps before; saved:",
          readSave(writeSave(s)).ok,
          "next ok",
          stateOf(tick(inn, s, {}), inn) !== null,
          "ann in",
          roomAt(inn, s.players[0].place),
        )
      }
    }
    all.push(refused)
  }
  console.log("SALLY", JSON.stringify(all))
  expect(all.flat()).toEqual([])
}, 200_000)

it("panic: who runs from the mouse is where they were after a load", () => {
  let s = createGame(inn, { seed: 1, players: ["ann"] })
  while (s.playFrom === null || minutesOf(s) < 7 * 60 + 30) s = tick(inn, s, {})
  const seen: Record<
    string,
    { steps: number; stuck: number; moved: number; most: number }
  > = {}
  s = {
    ...s,
    players: s.players.map((p) => ({ ...p, place: spots.hallwayEntrance })),
  }
  for (let i = 0; i < 2500; i += 1) {
    s = tick(inn, s, {})
    const g = s.guests.find(({ room }) => room === ROOM)
    if (!g) break
    const kind =
      typeof g.doing === "object" ? Object.keys(g.doing)[0] : String(g.doing)
    if (
      !["panics", "trembles", "calmsDown", "bursts", "flees"].includes(kind)
    ) {
      ;(seen[kind] ??= { steps: 0, stuck: 0, moved: 0, most: 0 }).steps += 1
      continue
    }
    const e = (seen[kind] ??= { steps: 0, stuck: 0, moved: 0, most: 0 })
    e.steps += 1
    if (isStuckIn(inn, s.doors, g.place, CONFIG)) e.stuck += 1
    const read = readSave(writeSave(s))
    if (!read.ok) throw new Error(read.problem)
    const far = distance(
      read.state.guests.find(({ id }) => id === g.id)!.place,
      g.place,
    )
    if (far > 0) {
      e.moved += 1
      e.most = Math.max(e.most, far)
    }
  }
  console.log("PANIC", minutesOf(s) / 60, JSON.stringify(seen))
  expect(Object.values(seen).every(({ moved }) => moved === 0)).toBe(true)
}, 100_000)
```

### `save-refused.test.ts`

```ts
import { expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { doorOf } from "@/src/sim/doors"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { innWorld as inn } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { toldTo } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { distance, roomAt } from "@/src/sim/world"
import { minutesOf } from "../sim/saturday"
import { emptyInn, withMess } from "../sim/sallysDay"

const ROOM = "room-3"
const spots = inn.guestRooms[ROOM]
const OUT = "/tmp/hunt.log"

it("can be saved as Sally shuts the door of a room behind a player who leaves it", () => {
  const day = CONFIG.maid.firstDay
  const sleeper = createGame(inn, { seed: 1, players: ["ann"] }).guests.find(
    ({ room }) => room === ROOM,
  )!
  const {
    doing: _,
    craving: __,
    alarm: ___,
    abed: ____,
    busyUntil: _____,
    ...rest
  } = sleeper as Guest
  const now = day * 1440 + 9 * 60
  const guest: Guest = {
    ...rest,
    plan: "out",
    place: inn.wayOut!,
    purpose: "vacation",
    ...{ checksOut: day + 2, decided: day, busyUntil: day * 1440 + 19 * 60 },
    tired: { ...rest.tired, isFalling: false, level: 20_000, at: now },
    restless: { ...rest.restless, at: now },
  }
  const start = withMess(emptyInn(day, 9 * 60), [ROOM])
  let state: GameState = {
    ...start,
    guests: [guest],
    keys: { ...start.keys, [ROOM]: { kind: "guest", id: guest.id } },
    players: [{ ...start.players[0], place: spots.interiorEntrance }],
  }
  expect(stateOf(state, inn)).not.toBeNull()
  const refused: number[] = []
  let leaves = false
  while (minutesOf(state) < day * 1440 + 13 * 60) {
    const { here } = state.maid
    // Ann, who is in the room, goes out as Sally comes in.
    if (here?.through?.to === ROOM && state.doors[doorOf(inn, ROOM)!.id])
      leaves = true
    const walks =
      leaves &&
      distance(state.players[0].place, spots.interiorEntrance) <
        4 * CONFIG.unitsPerTile
    const input: PlayerInput = walks ? { ...NO_INPUT, moveY: OUT } : NO_INPUT
    state = tick(inn, state, { ann: input })
    if (!stateOf(state, inn)) {
      refused.push(state.step)
      if (refused.length === 1)
        console.log(
          "refused",
          (minutesOf(state) % 1440) / 60,
          JSON.stringify({
            doorLeft: state.guests[0].doorLeft,
            step: state.step,
            door: state.doors[doorOf(inn, ROOM)!.id],
            sally: state.maid.here,
            ann: roomAt(inn, state.players[0].place),
            save: readSave(writeSave(state)),
          }),
        )
    }
  }
  console.log("refused steps", refused)
  expect(refused).toEqual([])
}, 120_000)

it("can be saved as the goose bites a player who has just answered a guest", () => {
  let state = createGame(inn, { seed: 1, players: ["ann"] })
  while (minutesOf(state) < 17 * 60 + 40) state = tick(inn, state, {})
  // Ann comes up to a guest at the desk, who asks.
  const waiting = state.guests.find(
    ({ plan, bitten }) => plan === "wait" && !bitten,
  )!
  const place = { x: inn.desk.x, y: inn.desk.y }
  state = {
    ...state,
    goose: "notYet",
    players: [
      { id: "ann", place: { x: waiting.place.x - 1200, y: waiting.place.y } },
    ],
  }
  void place
  for (let i = 0; i < 400 && !toldTo(inn, state, "ann")?.choices.length; i += 1)
    state = tick(
      inn,
      state,
      i % 5
        ? {}
        : { ann: { ...NO_INPUT, interactPressed: !state.players[0].talk } },
    )
  const told = toldTo(inn, state, "ann")!
  console.log(told)
  state = tick(inn, state, { ann: { ...NO_INPUT, choice: told.choices[0] } })
  for (let i = 0; i < 5; i += 1) state = tick(inn, state, {})
  // The goose is upon her within the second and a half until the reply.
  const at = state.players[0].place
  state = {
    ...state,
    goose: {
      place: { x: at.x, y: at.y + 6400 },
      does: "charges",
      since: state.step,
      after: { kind: "player", id: "ann" },
      to: at,
    },
  }
  const refused: number[] = []
  for (let i = 0; i < 40; i += 1) {
    const before = stateOf(state, inn) !== null
    state = tick(inn, state, {})
    if (!stateOf(state, inn)) {
      refused.push(state.step)
      console.log(
        "refused",
        before,
        state.step,
        JSON.stringify(state.players[0]),
      )
    }
  }
  expect(state.players[0].said ?? refused.length).toBeTruthy()
  expect(refused).toEqual([])
}, 120_000)
```

### `check-sim-events.test.ts`

```ts
import { beforeAll, describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { minutesAt, playStepAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { endingAt } from "@/src/sim/ending"
import { isInDoorway } from "@/src/sim/doors"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { toldTo } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { frontDoorOf } from "@/src/sim/visitor"
import { insideFrontDoor } from "@/src/sim/ways"
import { isStuckIn } from "@/src/sim/walking"
import { distance, roomAt } from "@/src/sim/world"
import { partyNight, singerOf } from "../sim/party"

const door = frontDoorOf(world)!
const minute = (s: GameState) => minutesAt(playStepAt(s), CONFIG)
const LOBBY_SPOT = { x: world.desk.x, y: world.desk.y + 3200 }
const put = (
  s: GameState,
  id: string,
  place: { x: number; y: number },
): GameState => ({
  ...s,
  players: s.players.map((p) => (p.id === id ? { ...p, place } : p)),
})

describe("wind", () => {
  let morning: GameState
  beforeAll(() => {
    let s = createGame(world, { seed: 3, players: ["ann", "bob"] })
    while (s.playFrom === null || minute(s) < 11 * 60 + 20)
      s = tick(world, s, {})
    morning = s
  }, 100_000)
  const cases = [
    ["lobby", "forGood"],
    ["lobby", "briefly"],
    ["upstairs", "forGood"],
  ] as const
  it.each(cases)(
    "host upstairs, friend away in %s, %s",
    (where, how) => {
      const up = world.guestRooms["room-3"].hallwayEntrance
      let s = put(
        put(morning, "ann", up),
        "bob",
        where === "lobby" ? LOBBY_SPOT : up,
      )
      const away: Inputs = { bob: { ...NO_INPUT, away: how } }
      let rose: number | null = null
      let said: unknown = null
      const fire = s.fire
      while (minute(s) < 14 * 60) {
        s = tick(world, s, away)
        if (s.wind && rose === null) rose = minute(s)
        const word = s.players[0].said
        if (word?.choice === "theDoor")
          said = { ...word, room: roomAt(world, s.players[0].place) }
      }
      console.log(
        "WIND",
        where,
        how,
        "rose",
        rose && rose / 60,
        "host said",
        said,
        "blown mud",
        s.mud.filter(({ id }) => id.endsWith("wind")).length,
        "fire",
        fire,
        s.fire,
        "door",
        s.doors[door.id],
      )
      // the host comes down now
      const down = put(s, "ann", { x: LOBBY_SPOT.x + 3200, y: LOBBY_SPOT.y })
      let t = down
      let saidThen = false
      for (let i = 0; i < 400; i += 1) {
        t = tick(world, t, away)
        if (t.players[0].said?.choice === "theDoor") saidThen = true
      }
      console.log(
        "WIND after host comes down: says it",
        saidThen,
        JSON.stringify(t.wind),
      )
      expect(s.wind).toBeNull()
    },
    100_000,
  )
})

describe("the front door in the ending", () => {
  it.each([0, 10, 20, 30, 40, 60])(
    "a player who walks into the doorway %i steps into comesIn",
    (after) => {
      let s = createGame(world, { seed: 3, players: ["ann"] })
      while (s.playFrom === null || minute(s) < 19 * 60 + 55)
        s = tick(world, s, {})
      s = put(s, "ann", insideFrontDoor(world)!)
      while (endingAt(s)?.part !== "comesIn") s = tick(world, s, {})
      for (let i = 0; i < after; i += 1) s = tick(world, s, {})
      const from = s.players[0].place
      // Straight at the door
      const middle = door.doorway!
      const move = {
        ...NO_INPUT,
        moveX: Math.sign(middle.x + middle.width / 2 - from.x) as -1 | 0 | 1,
        moveY: Math.sign(middle.y + middle.height / 2 - from.y) as -1 | 0 | 1,
      }
      let shutOn = -1
      let isOpenFor = 0
      for (let i = 0; i < 95 - after && shutOn < 0; i += 1) {
        const isIn = isInDoorway(door, s, CONFIG)
        s = tick(world, s, { ann: isIn ? NO_INPUT : move })
        if (s.doors[door.id]) isOpenFor += 1
        if (!s.doors[door.id] && isIn) shutOn = i
      }
      const at = s.players[0].place
      const isStuck = isStuckIn(world, s.doors, at, CONFIG)
      let t = s
      for (const m of [
        { moveX: 1 },
        { moveX: -1 },
        { moveY: 1 },
        { moveY: -1 },
      ] as const)
        for (let i = 0; i < 5; i += 1)
          t = tick(world, t, { ann: { ...NO_INPUT, ...m } })
      const frozen = distance(t.players[0].place, at) === 0
      const tap = interactionsOf(world, t, t.players[0], CONFIG).tap
      let u = tick(world, t, { ann: { ...NO_INPUT, interactPressed: true } })
      u = tick(world, u, { ann: { ...NO_INPUT, moveY: 1 } })
      u = tick(world, u, { ann: { ...NO_INPUT, moveY: -1, moveX: 1 } })
      console.log(
        "DOOR",
        after,
        "open for",
        isOpenFor,
        "shut on them at",
        shutOn,
        "stuck",
        isStuck,
        "frozen",
        frozen,
        "tap",
        JSON.stringify(tap),
        "after E moves",
        distance(u.players[0].place, at) > 0 || u.doors[door.id],
      )
      expect(isStuck && frozen).toBe(false)
    },
    100_000,
  )
})
```

### `check-sim-things-strip.test.ts`

```ts
import { expect, it } from "vitest"
import { bedOf } from "@/src/sim/beds"
import { minutesAt, playStepAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { leaderInBed } from "@/src/sim/morningAfter"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { whereItGoes } from "@/src/sim/whereTo"

const bed = bedOf(world, "room-1")!
const minute = (s: GameState) => minutesAt(playStepAt(s), CONFIG)

/** Saturday, 6:20 AM, played from the start by somebody who never sees to Room 1. */
const morning = () => {
  let s = createGame(world, { seed: 1, players: ["a"] })
  while (minute(s) < 30 * 60 + 20 && s.step < 40000) {
    const [me] = s.players
    const interactPressed =
      me.reads !== undefined || (me.inBed !== undefined && me.reads === 0)
    s = tick(world, s, { a: { ...NO_INPUT, interactPressed } })
  }
  const off = CONFIG.playerHalfSize + 1
  const place = { x: bed.x - off, y: bed.y + bed.height }
  expect(isStuckIn(world, s.doors, place, CONFIG)).toBe(false)
  return { ...s, players: [{ ...s.players[0], place }] }
}

it("leaves the sheets under who sleeps on them", () => {
  let s = morning()
  expect(leaderInBed(world, s, CONFIG)?.room).toBe("room-1")
  s = tick(world, s, { a: { ...NO_INPUT, interactPressed: true } }) as typeof s
  const got = { bed: s.fixtures[bed.id], linen: s.linen }
  while (minute(s) < 33 * 60 + 30)
    s = tick(world, s, { a: NO_INPUT }) as typeof s
  console.log(
    JSON.stringify({
      got,
      after9: s.fixtures[bed.id],
      payments: s.payments.at(-1),
    }),
  )
  expect(got.linen).toEqual({})
}, 120000)

it("doesn't lead clean sheets to a bed that can't be made yet", () => {
  const s = morning()
  const clean: GameState = {
    ...s,
    // Stripped on Friday, but not made
    fixtures: {
      ...s.fixtures,
      [bed.id]: { done: false, work: 0, linen: "none" },
    },
    linen: { "linen-1": { kind: "carried", by: "a", is: "clean" } },
  }
  const [me] = clean.players
  const can = interactionsOf(world, clean, me, CONFIG)
  console.log(JSON.stringify(can))
  expect(can.hold?.id).not.toBe(bed.id)
  expect(whereItGoes(world, clean, me, CONFIG).goals).toEqual([])
}, 120000)
```

### `ui-shopTab.test.tsx`

```tsx
// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import {
  createControls,
  type Action,
  type Controls,
} from "@/src/session/controls"
import { CONFIG } from "@/src/sim/config"
import { NO_EXTRAS } from "@/src/sim/extras"
import { askedOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import type { GameState, Player } from "@/src/sim/state"
import { GameHud } from "@/src/ui/GameHud"
import { createPictures } from "@/src/ui/pictures"
import { createWords, type Locale } from "@/src/ui/words"
import { gameWith, IN_HALLWAY, pictureOf } from "../ui/inn"

const { price } = CONFIG.shop.runningShoes

let down: Action[]
let controls: Controls
beforeEach(() => {
  down = []
  controls = createControls([
    {
      held: () => new Set(),
      takePressed: () => down.splice(0),
      release() {},
      dispose() {},
    },
  ])
})

/** Ann is in the shop, with so much money. */
const game = (money: number, change: Partial<Player> = {}): GameState => ({
  ...gameWith({
    ann: { place: IN_HALLWAY, inBed: 0, page: "shop", reads: 0, ...change },
  }),
  payments: [
    {
      ...{ guest: "pat", room: "room-1", stars: 4 },
      ...{ amount: money, fullPrice: money },
      ...{ reasons: [], paidAt: 0 },
    },
  ],
})

const mount = async (state: GameState, locale: Locale = "en") => {
  const pictures = createPictures()
  const playing = { world: innWorld, playerId: "ann", pictures, controls }
  const menu = { role: "host", onLeave: null, onOpen: vi.fn() } as const
  render(<GameHud words={createWords(locale)} playing={{ ...playing, menu }} />)
  /** The game's next step, and what it has for the player to do. */
  const show = async (state: GameState) =>
    act(async () => {
      pictures.show(pictureOf(state))
      return controls.takeInput(askedOf(innWorld, state, "ann")).choice
    })
  await show(state)
  return { show }
}
const dialog = () => screen.getByRole("dialog")
const shoes = () => screen.getByRole("button", { name: /^Running shoes/ })
const leave = () => screen.getByRole("button", { name: "Goodnight" })
const key = (name: string) => () => fireEvent.keyDown(window, { key: name })

describe("something in the shop that is too dear, reached with Tab", () => {
  it.each<[string, () => unknown]>([
    ["Enter", key("Enter")],
    ["E", () => down.push("interact")],
  ])("isn't Goodnight to who presses %s on it", async (_, press) => {
    const { show } = await mount(game(price - 30))
    await act(async () => shoes().focus())
    await show(game(price - 30))
    expect(document.activeElement).toBe(shoes())
    press()
    expect(await show(game(price - 30))).toBeNull()
  })

  it("isn't Goodnight either once it is theirs", async () => {
    const state = game(2 * price, { owns: ["runningShoes"] })
    const { show } = await mount(state)
    await act(async () => shoes().focus())
    key("Enter")()
    expect(await show(state)).toBeNull()
  })
})
```

### `check-ui-howToClean.test.tsx`

```tsx
// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest"
import { act, cleanup, render } from "@testing-library/react"
import { createControls, type Action } from "@/src/session/controls"
import { GameMenu } from "@/src/ui/GameMenu"
import { createWords } from "@/src/ui/words"

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const opens = async () => {
  let down: Action[] = []
  const controls = createControls([
    {
      held: () => new Set(),
      takePressed: () => down.splice(0),
      release() {},
      dispose() {},
    },
  ])
  const menu = { role: "alone", onLeave() {}, onOpen() {} } as const
  const words = createWords("en")
  render(
    <GameMenu
      {...{ words, controls, menu }}
      isLost={false}
      onClose={() => {}}
    />,
  )
  const summary = document.querySelector("summary")!
  const pause = () => act(() => new Promise((done) => setTimeout(done, 50)))
  for (let i = 0; i < 6 && document.activeElement !== summary; i += 1) {
    down = ["down"]
    await pause()
    await pause()
  }
  if (document.activeElement !== summary) return false
  down = ["interact"]
  await pause()
  return document.querySelector("details")!.open
}

it("opens how to clean a room with a gamepad, in the menu over the game", async () => {
  expect(await opens()).toBe(true)
})

it("would do so with summary among the fields", async () => {
  const real = Element.prototype.querySelectorAll
  vi.spyOn(Element.prototype, "querySelectorAll").mockImplementation(function (
    this: Element,
    query: string,
  ) {
    return real.call(
      this,
      query === "button:not(:disabled), input" ? `${query}, summary` : query,
    )
  } as never)
  expect(await opens()).toBe(true)
})
```

### `check-sim-things-doors.test.ts`

```ts
import { expect, it, vi } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { isInDoorway, isTouching } from "@/src/sim/doors"
import { NO_INPUT } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { roomAt } from "@/src/sim/world"

const fix = vi.hoisted(() => ({ on: false }))
vi.mock("@/src/sim/strolling", async (load) => {
  const real = await load<typeof import("@/src/sim/strolling")>()
  const walkToGoal: typeof real.walkToGoal = (w, around, who, goal, config) => {
    const { place, through } = who
    const door =
      through &&
      w.rooms[through.from].doors.find(({ to }) => to.room === through.to)!
    const isClear =
      fix.on &&
      door &&
      !around.doors[door.id] &&
      roomAt(w, place) === through.to &&
      !isTouching(door, place, config)
    return real.walkToGoal(
      w,
      around,
      isClear ? { place, through: undefined } : who,
      goal,
      config,
    )
  }
  return { ...real, walkToGoal }
})

const doorOfThrough = ({ from, to }: NonNullable<Guest["through"]>) =>
  world.rooms[from].doors.find((d) => d.to.room === to)!
const E = { ...NO_INPUT, interactPressed: true }

/** Each time a guest is just clear of a door, with a player there who can shut it. */
const moments = () => {
  const found: { s: GameState; door: string; guest: string }[] = []
  let s = createGame(world, { seed: 1, players: ["a"] })
  const seen = new Set<string>()
  while (s.step < 6000) {
    for (const g of s.guests) {
      if (!g.through) continue
      const door = doorOfThrough(g.through)
      const key = `${g.id} ${door.id}`
      if (seen.has(key) || !s.doors[door.id] || isInDoorway(door, s, CONFIG))
        continue
      if (roomAt(world, g.place) !== g.through.to) continue
      // Behind them, on the side they came from
      const back = world.rooms[g.through.to].doors.find(
        ({ id }) => id === door.id,
      )!.to
      const place = world.rooms[back.room].markers[back.marker]
      if (isStuckIn(world, s.doors, place, CONFIG)) continue
      const at = { ...s, players: [{ ...s.players[0], place }] }
      const { tap } = interactionsOf(world, at, at.players[0], CONFIG)
      if (tap?.kind !== "door" || tap.door !== door.id || tap.opens) continue
      seen.add(key)
      found.push({ s: at, door: door.id, guest: g.id })
    }
    s = tick(world, s, { a: NO_INPUT })
  }
  return found
}

const run = (from: GameState, door: string, presses: number[]) => {
  let s = from
  let line = ""
  for (let i = 0; i < 40; i++) {
    s = tick(world, s, { a: presses.includes(i) ? E : NO_INPUT })
    line += s.doors[door] ? "O" : "-"
  }
  return line
}

it("shuts at once when pressed right behind a guest", () => {
  fix.on = false
  const all = moments()
  for (const on of [false, true]) {
    fix.on = on
    for (const { s, door, guest } of all)
      console.log(
        `${on ? "FIXED" : "NOW"} ${guest} ${door}\n none  ${run(s, door, [])}\n once  ${run(s, door, [0])}\n twice ${run(s, door, [0, 13])}`,
      )
  }
  expect(all.length).toBeGreaterThan(0)
  fix.on = false
  const now = all.map(({ s, door }) => run(s, door, [0])[0])
  fix.on = true
  expect(all.map(({ s, door }) => run(s, door, [0])[0])).toEqual(
    all.map(() => "-"),
  )
  expect(now).toEqual(all.map(() => "-"))
}, 120000)
```

### `save-bitten.test.ts`

```ts
import { expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { innWorld as inn } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { distance } from "@/src/sim/world"
import { minutesOf } from "../sim/saturday"

const reloaded = (state: GameState): GameState => {
  const read = readSave(writeSave(state))
  if (!read.ok) throw new Error(read.problem)
  return read.state
}
/** As JSON, with the fields of all in the same order, which says nothing. */
const plain = (data: unknown): string =>
  JSON.stringify(data, (_, each: unknown) =>
    typeof each === "object" && each !== null && !Array.isArray(each)
      ? Object.fromEntries(
          Object.entries(each).toSorted(([a], [b]) => (a < b ? -1 : 1)),
        )
      : each,
  )
const clock = (s: GameState) => {
  const m = Math.floor(minutesOf(s))
  return `${Math.floor(m / 60)}:${m % 60}`
}

it.each([1, 2, 3, 4, 5, 6])(
  "a guest who hides from the goose is where they were, seed %i",
  (seed) => {
    let state = createGame(inn, { seed, players: ["ann"] })
    let last: GameState | null = null
    let count = 0
    while (minutesOf(state) < 19 * 60) {
      state = tick(inn, state, {})
      if (minutesOf(state) < 17 * 60 || !state.guests.some((g) => g.bitten))
        continue
      const back = reloaded(state)
      if (
        JSON.stringify(back.guests.map((g) => g.place)) !==
        JSON.stringify(state.guests.map((g) => g.place))
      ) {
        count += 1
        if (
          distance(
            back.guests.find((g) => g.bitten)!.place,
            state.guests.find((g) => g.bitten)!.place,
          ) > 1000
        )
          last ??= state
      }
    }
    if (!last) return console.log(seed, "never")
    const from = last
    const back = reloaded(from)
    const moved = from.guests.flatMap((g, i) =>
      distance(g.place, back.guests[i].place)
        ? [
            {
              id: g.id,
              plan: g.plan,
              bitten: g.bitten,
              from: g.place,
              to: back.guests[i].place,
            },
          ]
        : [],
    )
    let [one, two] = [from, back]
    const others: string[] = []
    const same = () => plain(one) === plain(two)
    let rejoined: string | null = null
    while (minutesOf(one) < 22 * 60) {
      one = tick(inn, one, {})
      two = tick(inn, two, {})
      const is = same()
      if (is && !rejoined) rejoined = clock(one)
      if (!is && rejoined) {
        others.push(clock(one))
        rejoined = null
      }
    }
    const guestsDiffer = one.guests.flatMap((g, i) =>
      Object.keys(g)
        .filter(
          (k) => plain((g as any)[k]) !== plain((two.guests[i] as any)?.[k]),
        )
        .map((k) => `${g.id}.${k}`),
    )
    const keys = Object.keys(one).filter(
      (k) =>
        plain(one[k as keyof GameState]) !== plain(two[k as keyof GameState]),
    )
    console.log(
      seed,
      "steps",
      count,
      "first",
      clock(from),
      JSON.stringify(moved),
      "same again",
      rejoined,
      others.slice(0, 5),
      "end differs in",
      keys,
      guestsDiffer,
    )
    expect(moved).toEqual([])
  },
  120_000,
)
```

### The bots: `fuzz.ts`, played by `fuzz1.test.ts`

### `fuzz.ts`

```ts
import { CONFIG } from "@/src/sim/config"
import { interactionsOf, canAct } from "@/src/sim/interaction"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { stateOf } from "@/src/sim/check"
import { askedOf } from "@/src/sim/report"
import { tick } from "@/src/sim/tick"
import { roomAt, type Place } from "@/src/sim/world"
import { isClosed } from "@/src/sim/openRooms"
import { isLookingOn } from "@/src/sim/ending"
import { isHeldUp } from "@/src/sim/stepEnding"
import { readSave, writeSave } from "@/src/save/format"
import { minutesAt, playStepAt } from "@/src/sim/clock"
import { FITS, FLOOR } from "../sim/bots"

export const when = (s: GameState) => {
  const m = Math.floor(minutesAt(playStepAt(s), CONFIG))
  return `day ${Math.floor(m / 1440)} ${Math.floor((m % 1440) / 60)}:${String(m % 60).padStart(2, "0")} step ${s.step}`
}
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const CELLS: Place[] = FLOOR.cells.filter((_, i) => FITS[i]).map(({ at }) => at)

export const diff = (
  a: any,
  b: any,
  path = "",
  out: string[] = [],
): string[] => {
  if (Object.is(a, b) || out.length > 12) return out
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) {
    out.push(`${path}: ${JSON.stringify(a)} -> ${JSON.stringify(b)}`)
    return out
  }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)]))
    diff(a[k], b[k], `${path}.${k}`, out)
  return out
}
export const linenLaw = (s: GameState) => {
  const L = s.laundry
  const m = [L.washer, L.dryer]
  const sheets =
    L.sheets +
    Object.keys(s.linen).length +
    m.reduce((n, l) => n + (l?.sheets ?? 0), 0) +
    Object.values(world.guestRooms).length * 0 +
    Object.keys(world.guestRooms)
      .flatMap((r) => world.rooms[r].fixtures)
      .filter(({ id }) => s.fixtures[id].linen !== "none").length
  const own = Object.keys(world.guestRooms).flatMap((r) =>
    world.rooms[r].litter.filter(({ kind }) => kind === "towels"),
  )
  const towels =
    L.towels +
    Object.values(s.towels).reduce((n, t) => n + t.count, 0) +
    m.reduce((n, l) => n + (l?.towels ?? 0), 0) +
    Object.values(L.lent).reduce((n, c) => n + c, 0) +
    own.filter(({ id }) => s.litter[id].kind !== "inWash").length
  return `sheets ${sheets} towels ${towels}`
}
const WEIGHT: Record<string, number> = {
  talk: 10,
  takeKey: 8,
  "hold:web": 0.2,
  "hold:board": 0.2,
  putDown: 0.3,
  "hold:bed": 6,
  stripBed: 6,
  washLinen: 5,
  takeWash: 5,
  dryLinen: 5,
  takeDry: 5,
  answerPhone: 10,
  giveTowel: 10,
  leaveTowel: 10,
  door: 0.7,
  hangTowels: 5,
  takeUsedTowels: 5,
  serveCoffee: 10,
  greet: 0.3,
}
const totals = (s: GameState) => {
  const L = s.laundry as any
  const load = (kind: string) =>
    ["washer", "dryer"].reduce((n, m) => n + (L[m]?.[kind] ?? 0), 0)
  return {
    shelf: { sheets: L.sheets, towels: L.towels },
    sheetsIn: load("sheets"),
    towelsIn: load("towels"),
  }
}

type Bot = { until: number; input: PlayerInput; hold: number }
export const play = (
  seed: number,
  players: string[],
  days: number,
  log: (s: string) => void,
  hook?: (before: GameState, next: GameState) => void,
) => {
  const draw = rng(seed * 7919)
  const pick = <T>(a: readonly T[]): T => a[Math.floor(draw() * a.length)]
  let state = createGame(world, { seed, players })
  if (process.env.HUNT_RICH)
    state = {
      ...state,
      payments: [
        {
          guest: "rich",
          room: "room-1",
          amount: 5000,
          fullPrice: 5000,
          stars: 4,
          reasons: [],
          paidAt: 0,
        },
      ] as any,
    }
  let law = linenLaw(state)
  const bots: Record<string, Bot> = Object.fromEntries(
    players.map((p) => [p, { until: 0, input: NO_INPUT, hold: 0 }]),
  )
  const awayUntil: Record<string, [number, "briefly" | "forGood"]> = {}
  const still = new Map<string, { key: string; since: number; told: boolean }>()
  const seen = new Set<string>()
  const once = (k: string, s: string) => {
    if (!seen.has(k)) {
      seen.add(k)
      log(`seed ${seed} ${when(state)}: ${s}`)
    }
  }
  const taps: Record<string, number> = {}
  const end = () => minutesAt(playStepAt(state), CONFIG) >= days * 1440
  let n = 0
  while (!end()) {
    n += 1
    const minute = minutesAt(playStepAt(state), CONFIG) % 1440
    const inputs: Record<string, PlayerInput> = {}
    for (const p of players) {
      const b = bots[p]
      if (awayUntil[p]) {
        if (state.step >= awayUntil[p][0]) delete awayUntil[p]
        else {
          inputs[p] = { ...NO_INPUT, away: awayUntil[p][1] }
          continue
        }
      } else if (players.length > 1 && p !== players[0] && draw() < 1 / 6000)
        awayUntil[p] = [
          state.step + 200 + Math.floor(draw() * 6000),
          draw() < 0.5 ? "briefly" : "forGood",
        ]
      const me = state.players.find(({ id }) => id === p)!
      const asked = askedOf(world, state, p)
      if (asked && asked.choices.length > 0) {
        if (draw() < 0.05) {
          const good = asked.choices.filter((c) =>
            /offer|ready|clean|give|bring|yes|will/i.test(c),
          )
          inputs[p] = {
            ...NO_INPUT,
            choice:
              good.length && draw() < 0.7 ? pick(good) : pick(asked.choices),
          }
        } else inputs[p] = NO_INPUT
        continue
      }
      if (
        me.inBed !== undefined ||
        !canAct(state, me) ||
        isLookingOn(state, CONFIG) ||
        isHeldUp(state, CONFIG)
      ) {
        inputs[p] = NO_INPUT
        continue
      }
      if (state.step >= b.until) {
        const options: { at: Place; kind: string; hold: boolean }[] = []
        const tries = 60
        for (let i = 0; i < tries; i++) {
          const at = pick(CELLS)
          if (isClosed(world, state, roomAt(world, at))) continue
          const can = interactionsOf(world, state, { ...me, place: at }, CONFIG)
          if (can.tap) options.push({ at, kind: can.tap.kind, hold: false })
          if (can.hold)
            options.push({ at, kind: `hold:${can.hold.type}`, hold: true })
        }
        const kinds = [...new Set(options.map((o) => o.kind))].filter(
          (k) => k !== "goToBed" || draw() < 0.3,
        )
        const all = kinds.reduce((n, k) => n + (WEIGHT[k] ?? 1), 0)
        let at = draw() * all
        const kind = kinds.find((k) => (at -= WEIGHT[k] ?? 1) <= 0) ?? null
        const goal = kind ? pick(options.filter((o) => o.kind === kind)) : null
        if (goal && draw() < 0.9 && !me.talk) {
          taps[goal.kind] = (taps[goal.kind] ?? 0) + 1
          state = {
            ...state,
            players: state.players.map((x) =>
              x.id === p ? { ...x, place: goal.at } : x,
            ),
          }
          b.hold = goal.hold ? 20 + Math.floor(draw() * 160) : 0
          b.input = goal.hold
            ? { ...NO_INPUT, interactPressed: true, interactHeld: true }
            : { ...NO_INPUT, interactPressed: true }
          b.until = state.step + b.hold + 5 + Math.floor(draw() * 40)
        } else {
          b.hold = 0
          b.input = {
            ...NO_INPUT,
            moveX: pick([-1, 0, 1] as const),
            moveY: pick([-1, 0, 1] as const),
            ...(draw() < 0.4 && { runs: true as const }),
          }
          b.until = state.step + 10 + Math.floor(draw() * 60)
        }
        inputs[p] = b.input
        b.input = b.hold
          ? { ...NO_INPUT, interactHeld: true }
          : { ...b.input, interactPressed: false }
      } else inputs[p] = b.input
    }
    const before = state
    try {
      state = tick(world, before, inputs)
    } catch (e) {
      log(
        `seed ${seed} ${when(before)} THROW ${(e as Error).stack?.slice(0, 600)}`,
      )
      return state
    }
    if (n % 3 === 0 && stateOf(state, world) !== state) {
      once("refused", `REFUSED by stateOf; inputs ${JSON.stringify(inputs)}`)
      const f = `${process.env.HUNT_OUT}/refused-${seed}.json`
      if (!seen.has(f)) {
        seen.add(f)
        require_fs().writeFileSync(f, JSON.stringify({ before, inputs, state }))
      }
    }
    const now = linenLaw(state)
    if (now !== law) {
      log(
        `seed ${seed} ${when(state)}: LINEN ${law} -> ${now} closed ${before.closedRooms}->${state.closedRooms} in ${JSON.stringify(inputs)}`,
      )
      law = now
    }
    if (n % 97 === 0) {
      const back = readSave(writeSave(state))
      if (!back.ok) once(`save-${back.problem}`, `SAVE ${back.problem}`)
      else {
        const d = diff(state, back.state)
        if (d.length)
          once(
            `rt-${d[0].replace(/\d+/g, "#").slice(0, 60)}`,
            `ROUNDTRIP ${d.slice(0, 4).join(" | ")}`,
          )
      }
    }
    for (const g of state.guests as any[]) {
      const key = `${g.plan}|${g.doing}|${g.place.x},${g.place.y}`
      const s = still.get(g.id)
      if (!s || s.key !== key)
        still.set(g.id, { key, since: state.step, told: false })
      else if (!s.told && state.step - s.since > 18000 * 0.6) {
        s.told = true
        log(
          `seed ${seed} ${when(state)}: STILL ${g.id} ${key} room ${g.room} checksOut ${g.checksOut} out ${JSON.stringify(g.out)}`,
        )
      }
    }
    hook?.(before, state)
  }
  log(
    `seed ${seed} done ${when(state)} closed ${state.closedRooms} reopens ${JSON.stringify(state.reopensOn)} owns ${state.innOwns} extras ${JSON.stringify(state.extras)} money ${JSON.stringify(state.spent)} paid ${state.payments.length} laundry ${JSON.stringify(totals(state))}`,
  )
  log(`   taps ${JSON.stringify(taps)}`)
  return state
}
import fs from "node:fs"
const require_fs = () => fs
```

### `fuzz1.test.ts`

```ts
import fs from "node:fs"
import { it } from "vitest"
import { play } from "./fuzz"
const OUT = "/tmp/hunt.log"
it.each([1, 4])(
  "bots seed %i",
  (seed) => {
    const log = (s: string) => fs.appendFileSync(`${OUT}/fuzz.log`, s + "\n")
    const t = Date.now()
    play(
      seed,
      seed % 2 ? ["ann", "bob"] : ["ann"],
      Number(process.env.HUNT_DAYS ?? 3),
      log,
    )
    log(`seed ${seed} took ${Date.now() - t} ms`)
  },
  300000,
)
```
