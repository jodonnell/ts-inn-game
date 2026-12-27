# Multiplayer core plan

Rebuild the rules of the game around several players, then put them online. The room layout, dialogue, story
and design docs stay. The structure, networking and parts of the drawing come from Hue And Me
(`/Users/jacobodonnell/programming/hue-and-me/main`), copied in small reviewed pieces with their tests.

The graphics plan (`graphics-upgrade-plan.md`) carries on after this one.

## Choices made

| Choice                | Assumed                                                           |
| --------------------- | ----------------------------------------------------------------- |
| Kind of multiplayer   | Online co-op. One player hosts, a friend joins with a room code   |
| How many              | Two at first. The rules take any number; the networking takes two |
| Playing alone         | Always possible: a game with nobody else in it                    |
| Who the second one is | A co-manager with the same powers, dressed differently            |
| Work together         | Two people on one job finish it twice as fast                     |
| Bumping into others   | Players walk through each other, so nobody blocks a doorway       |
| Talking to a guest    | One player at a time; the other keeps playing, and time goes on   |
| Losing a connection   | The host plays on, and the friend can come back (changed in 3.6)  |
| Joining               | From the lobby before starting, or back into a game you were in   |

This replaces the dedicated server in `ARCHITECTURE.md`. The connection sits behind one interface, so
Steam's networking or a server could be added later. Until then it relies on PeerJS's free public service
to introduce players, and some strict networks may need a paid relay.

`concept.md` is about "the one person holding the operation together". With two, the pressure comes from
being needed in more places at once than you have people.

## How it works

    src/sim/      rules and numbers: plain data in, plain data out
    src/net/      connection, messages, room codes
    src/save/     saves
    src/session/  host loop, guest loop, solo play, input
    src/render/   three.js, reads the state and draws it
    src/ui/       React: menus, lobby, dialogue, clock, progress

- **Folder rules are enforced by lint,** as in Hue And Me. `sim` imports nothing else: no three.js, React,
  browser or network, no `Math.random` and no clock.
- **One game state,** plain data that can be sent, saved and compared. bitECS goes: it gives little with a
  handful of people, and its global arrays are awkward to send or run twice in one test.
- **Everyone and everything has a room.** Each player, guest and fixture says which map it's in, and every
  room exists from the start. There is no "active room" in the rules; each screen draws the room its own
  player is in.
- **Nothing is "the player".** A key is held by the rack, or by the id of a player or guest. What someone is
  near, doing or saying belongs to that person.
- **Fixed steps of 20 a second,** whole-number positions, smoothed when drawn. The host runs the rules. The
  guest sends its keys, moves itself at once, and is corrected by the host.
- **Words stay out of the state.** It holds dialogue ids, so each player reads their own language.

### Shared shapes for stage 1

- **`World`** is what never changes: each room's size, walls, doors, markers and starting fixtures. It's
  written by hand as plain TypeScript data in `src/sim/`, not read from Tiled files, which mostly held the
  flat tile art. It is passed beside the state, never put in it, so it's never sent or saved.
- **`GameState`** is everything that changes. Plain JSON: lists and records keyed by string ids, no classes,
  `Map`, `undefined` or cycles. `tick(world, state, inputs, config)` returns a new state and leaves the
  old one alone, sharing what didn't change.
- **Places** are `{ map, x, y }` in whole units, 100 to a map pixel. At 20 steps a second a player's 120 px a
  second is 600 units a step, and a guest's 80 is 400.
- **Inputs** are one per player per step: a direction (-1, 0 or 1 each way), whether E was just pressed,
  whether it's held, and a dialogue choice (added in 1.8). Anything malformed counts as no input.
- **Time** is counted in steps, never in seconds read from a clock.

## Rules for every item

- Strict TDD, as in `AGENTS.md`, including for code copied from Hue And Me.
- One small PR per item. Hue And Me is read-only.
- Every rule is tested with two players in **different** rooms, as well as one alone.
- The host checks every action. No key, payment or job may ever be doubled or lost.
- Numbers live in one config file. Speeds, reach and job times match today's unless an item says so.
- The old game stays playable until 5.1.
- **Done means:** prettier, lint, type-check, unit tests, build and browser tests all pass.

## Stage 0: get ready

- [x] 0.1 **Finish the browser test fix.** All three were out-of-date or racy tests, not new bugs. They did
      show that at normal speed, mud blocks talking to the returned guest until it's scrubbed, which 1.5
      fixes. The old tests run at 120 steps a second and the game at 60, which hid it.
- [x] 0.2 **Checks that cover everything.** Quote the file patterns in `package.json`, which skip nested
      folders, and type-check `src/`.
- [x] 0.3 **Set the old game aside.** Move it to `src/old/`, changing only import paths. The new one starts
      with `?new`. (Since stage 3 it starts by itself, and the old one with `?old`.)
- [x] 0.4 **The new folders,** React, and the lint rules between folders, with Hue And Me's test of them.

## Stage 1: the rules, with no screen

- [x] 1.1 **Rooms as data.** Walls, doors, markers and fixtures of every room, written in one readable file
      with today's layout, and checked for doors that lead nowhere and the like.
- [x] 1.2 **State and step.** The game state, the seeded random numbers, and one `tick(state, inputs)`.
- [x] 1.3 **Walking,** with today's speed and walls, for any number of players.
- [x] 1.4 **Doors.** A player goes through alone; the other stays where they are.
- [x] 1.5 **One answer to "what does E do?"** Worked out per player after they move, and used by both the
      action and the prompt. A tap talks, takes a key or opens a door. Holding cleans. So mud can no
      longer block talking.
- [x] 1.6 **Jobs.** Cleaning mud and beds, and containing the leak. Letting go loses progress slowly, as now.
      Where E could both tap and clean, a quick tap acts on release and holding a quarter of a second cleans.
- [x] 1.7 **Keys.** One each. Two players reaching for the same key: one gets it.
- [x] 1.8 **Dialogue.** The branches and outcomes once, with English and Spanish supplying only the words.
- [x] 1.9 **Guests.** A general system in place of `openingGuest.ts`: each guest has needs, a room and a plan
      (wait, walk, inspect, stay, complain, leave). A room is judged by its own fixtures, not by its
      name. Mud follows any wet guest. Tested with two guests at once, though the game still has one.
- [x] 1.10 **The clock and the opening:** 5:32 AM on Friday the 13th, the bell, the waiting guest.
- [x] 1.11 **The whole story as tests:** room 1; room 2 leaking, then moved; room 2 contained; turned away.
      Each played alone, and by two players sharing the work.

## Stage 2: playable on one computer

- [x] 2.1 **The game loop and controls,** keyboard and gamepad, with up walking up the screen.
- [x] 2.2 **A simple 3D view:** plain floors, boxes and figures from the diagonal camera, each state of a
      fixture told apart. This is 1.1 and 1.2 of the graphics plan.
- [x] 2.3 **Prompts, dialogue, clock and progress** in React.
- [x] 2.4 **Sounds:** bell and drip, heard by whoever is in the room. Test that the bell rings once when
      states are skipped, and not again after loading or rejoining (now `sceneRings` in `src/sim/scene.ts`).
- [x] 2.5 **Two tabs as two players,** with `?seat=1` and `?seat=2`, as Hue And Me does for testing.

      **Stop here and play.** Judge the camera, controls and how two people share the inn.

## Stage 3: online

> Played and approved after 2.5, apart from the looks. The main rounds of `graphics-upgrade-plan.md` come
> first, then this.

- [x] 3.1 **The connection:** the transport interface, its in-memory fake for tests, PeerJS, room codes.

      **From 3.1, for the next items:** `createPeerTransport({ code })` in `src/net/peers.ts` is used just
      like the windows' transport. Both tell their status (connecting, open, or failed and why) to a
      second listener. After "failed", or to change the code, make a new transport; `close()` gives up.
      Tests use `test/net/fakeNetwork.ts`, which can delay, cut and close links and take the broker away.

      - 3.2: what a message holds arrives unchecked. A message over 256 KB is not sent, only
        warned about, as Chromium can't and PeerJS would close the link. What isn't JSON is dropped.
      - 3.3: a slow link has no measure yet of what is still waiting to be sent. The heartbeat uses plain
        timers, which a hidden tab or minimised app may slow down; silence of 5 of them ends a link.
      - 3.5: the code in an invite link comes after `#`, so web servers never see it. Opening one in a
        page that already shows the game doesn't reload it; listen for `hashchange`. For a new room, on
        `codeTaken`, try again with a new `createCode()`. Say each `Problem` in words. Turn away a third
        player with a close reason of its own, as after "gone" a guest tries again. Reload a page the
        browser kept, as seats do.
      - 3.6: a guest tries for a minute or more to come back, also when the host left on purpose.
        A host who crashed and opens the same room again may hear `codeTaken`, as the broker can hold the
        code for a while (about a minute). Try that code again for longer than that, not a new one.
      - 5.2: in the packaged app, `inviteLink` needs the web address of the game, as `app://dist` is no
        use to a friend. `electron/main.js` prints the page's console, where the browser itself may
        write a room's id when the broker can't be reached. Nothing there blocks connecting: it sets no
        content security policy, and `app://` counts as secure. It still has to be tried.
      - Maybe later, from Hue And Me: the connection report for players (`diagnostics.ts`,
        `attemptRecorder.ts`, `connectionReport.ts`, `scrub.ts`).

      A build can name its own broker and relay: `VITE_PEER_HOST`, `_PORT`, `_PATH`, `_SECURE` and `_KEY`,
      and `VITE_ICE_SERVERS`, a JSON list of `RTCIceServer`. See `src/net/broker.ts`.

- [x] 3.2 **Messages.** Versioned, and everything received is checked before use.

      **From 3.2, for the next items:** each side says hello with `VERSION` (`src/net/hello.ts`), and
      nothing else is read until both agree. Raise it when the game changes; `version.test.ts` reminds
      you. `stateOf` in `src/sim/check.ts` checks a whole state. A new field of the state fails the type
      check there, and every story test, until it is listed.

      - 3.4: inputs are numbered from 1 on each link, and the host drops repeats. States don't say yet
        which input they include: the input queue would have to keep the numbers.
      - 3.5: only a window that said hello with the same version takes player 2's place, or replaces who
        has it. One that links and says nothing is left waiting, and never turned away. The status
        `otherVersion` goes once either window reloads, as the link stays open.
      - 4.1: loading can use `stateOf` too. It refuses fields it doesn't know, so an older save must be
        brought up to date first. It only says whether a state is right, not what is wrong.

- [x] 3.3 **The host's loop:** runs the rules, sends the state, keeps going in a hidden tab. A new game's
      very first state must reach the guest, or they never hear the bell. A state older than the last
      is dropped.

      **From 3.3, for the next items:** with `keepsGoing`, the loop is woken by a worker's timer instead
      of frames, and drawing still brings it up to date first. Each input from window 2 does so too, as
      a hidden Chrome window on a Mac can get its timers a quarter of a second late. New states aren't
      sent while more than 2 KB still waits (`Connection.waiting`), so the guest can miss some.
      `test/session/online.test.ts` plays two windows over a slow or narrow network.

      - 3.4: only states are left out on a narrow link, never inputs. A stall of up to a second no longer
        ends a hold, but walking stops after a quarter of a second. Window 2 still pauses while hidden.
      - 3.5: the words for `lost` still ask to keep both windows in view, which only window 2 needs now.
      - 3.6: the host's game also goes on, hidden or not, after the friend has gone.

- [x] 3.4 **The guest's loop:** moves itself at once and is corrected. Going through a door is the new case
      Hue And Me never had, so test it with delay and lost time.

      **From 2.5, for stage 3:** keep `Transport` and `Connection` (3.1 adds PeerJS behind them, passing on
      why a link closed, so a window that was replaced never reconnects), the input queue, the loop and
      the timeline. 3.2 must check states too, and strip `isLate` from what the guest sends. 3.3 replaces
      the host's `requestAnimationFrame` loop, and should settle that a half-second stall in the guest's
      window ends a hold. 3.4 needs numbered inputs, and states that say which input they include. 3.6 must
      free a guest whose talking player has gone.

      **From 3.4, for the next items:** `src/session/prediction.ts` runs the real `tick` on the last state
      with the inputs it hasn't used yet, and takes only the player's own place from that. So any new
      rule that moves a player is predicted too. Doors are gone through at once; if the host says no, the
      player is put back, but only when that press itself has its answer. Each state says which inputs it
      has `used`, and how far the host walked `ahead` of late ones, which then aren't walked again.

      - 3.5: pictures of window 2 have an `ownAlpha`, as its own player is ahead of everyone else, and an
        `ownWay`, by which the figure walks and turns while it is being put right.
      - 3.6: a window that comes back makes a new guest game, which counts its inputs from 1 again. The
        host forgets the old numbers when the link closes.
      - 3.7: in window 2, `getState` gives the player's own place as shown, up to a round trip before
        window 1 has it. Wait for window 1 where it matters.

- [x] 3.5 **Menu and lobby:** play alone, host, join by code or link, names, ready. It grows from
      `src/ui/StartScreen.tsx`, which has only "Play" so far, and windows with a seat skip it.

      **From 3.5, for the next items:** `src/session/room.ts` is a room for two computers, from its
      opening to the game. `menu.ts` is every screen before a game and what leads from one to the next,
      and React only shows it. Seats and rooms share the game itself, in `together.ts`.

      - 3.6: a friend's window makes up a token, kept for as long as the window is there, and says it as
        it joins. It gets its place back with it, in the middle of a game too. After a lost link the place
        is kept for that token alone for a minute (`KEPT_MS`), and then goes to whoever has the code. A
        link now closes as `gone`, which may come back, or for good: `replaced`, `full`, or `left` when a
        player pressed Leave. The host's game still goes on without the friend, and the host isn't told.
        A host who reloads is back at the menu, and their room is gone: the friend tries for a while, is
        told that the connection was lost, and can go to the menu. A player can't leave a running game
        except by closing or reloading the page.
      - 3.7: `e2e/lobby.spec.ts` has two pages meet, play and come back over real WebRTC. Its
        `__newGameTestBroker`, only read with `?e2e`, keeps them on this computer.
      - 4.2: what the browser keeps goes through `src/session/memory.ts`, which does without storage.

- [x] 3.6 **Dropping out and coming back.** Whoever left keeps their place and their key. If the host leaves,
      the game ends for both until it's hosted again.

      **From 3.6, for the next items:** a player whose window is gone is `away` in the state: see
      `src/sim/away.ts`. Only window 1 says so, with `away` in their input. They stand still, end their
      conversation at once, and aren't waited for to skip the scene. They keep their key for a minute
      (`KEPT_MS` in `together.ts`), and then it goes back on the rack, or at once when they press Leave:
      a guest who comes back from room 2 could never be moved otherwise.

      - What the host is told of the friend is `news` in the room's view. The code and the link are in it.
      - A friend who closes the page hands their token on to the next window of that browser
        (`Memory.handOn`), also to one that was open beside it and was refused (`dropToken`). After
        a crash it's lost, and another window has to wait out the minute.
      - A host who closes or reloads the page ends the game, and the friend hears it at once. Only
        a crash or a lost network has them try to get back, for two minutes at most.
      - Escape opens the menu over a game (`GameMenu.tsx`), but not in the scene or a conversation. The
        keys then reach the game through `gate.ts`, which shuts. Alone, the game stands still.
      - 3.7: `lobby.spec.ts` has a friend come back with their key, and a host who leaves and one who
        crashes. A test can tell by `players[1].away` that window 1 has noticed.
      - 4.1: in a saved game, whoever isn't there yet when it is loaded should be `away`. The first step
        does that if their input says so, as in `createHostGame` after a link has closed.
      - 4.2: the menu says that the game isn't saved (`paused` in `words.ts`), and so do the words for a
        host who leaves and a game that was lost. They change with saving.

- [x] 3.7 **Browser tests with two pages,** playing the whole story together.

      **From 3.7, for the next items:** `e2e/story.spec.ts` plays the story once, from the bell to the last
      mud, with a friend who drops out in the middle. It takes 1.7 minutes, nearly as long as the
      story does. What two pages need to meet is in `e2e/helpers/friends.ts`.

      - Both pages keep every state they show. At the end, those of the same step must be the same, but for
        where player 2 is. The list of who held the keys and of what was paid must be exactly right too.
      - A change to the story changes this test. Its other endings are only in `test/sim/story.test.ts`.
      - In tests, walk right up to things with `walkUpTo` before pressing E. `walkTo` stops at the edge of
        reach, where window 1 can still have player 2 a little further back, so the press does nothing.
      - `cleanMud` is for one player in a room: if another takes the patch they walk to, they wait for ever.
      - 4.2: a game that is continued can be checked in the same way, against the states from before.

      **Stop here and play with a friend,** on two different home networks. Hue And Me's graphics
      play-test only covered one computer, so don't assume this part works.

## Stage 4: saving

- [x] 4.1 **Save and load** the whole state, with a version number and checks on loading.

      **From 4.1, for the next items:** `writeSave(state)` in `src/save/format.ts` gives a text, and
      `readSave(text)` the state, or the `problem` with it: `tooLong`, `notASave`, `newer` or `damaged`. It
      never throws. `SAVE_VERSION` is apart from the network's `VERSION`, and only rises with an upgrade in
      `UPGRADES`, which makes a save of one version into one of the next. `test/save/version.test.ts`
      reminds you when one of these changes: the fields of the state, the guests' plans and lines, what
      blocks the way in the rooms, where guests wait, and the numbers it lists. It doesn't notice other
      limits in `check.ts`, or a new check there of how things fit together: think of older saves yourself
      then. Until 4.2 is out there are none to upgrade, so it is enough to put what is new in the test.

      - 4.2: `from` starts a saved game, in `createLocalGame` and `createHostGame`. Alone, everybody
        else in it is away for good, and their key goes back on the rack. A host's player 2 is away until
        somebody is let in, and keeps their key for a minute.
      - 4.2: who is in the saved game isn't checked there. `createHostGame` needs `p1` and `p2`, so a game
        begun alone has no place for a friend yet, and a friend who hosts from their copy would play `p1`,
        the other one's manager. The names of the players aren't in a save either.
      - 4.2: a game can be saved in any step, also in the scene or a conversation. It then goes on from
        there, and the scene or the conversation isn't shown from its start.
      - 4.2: a game saved in the quarter of a second in which E could still be a tap or a hold does the tap
        on loading, as E is up then. Nothing is doubled or lost by it.
      - 4.2: say each problem in words. A save that was cut off is `notASave`, as it is no JSON any more. So
        never save over anything that couldn't be read, whatever the problem.
      - If a wall or furniture moves, an upgrade must move whoever was saved in its place, or they are stuck.
        A save edited by hand can put somebody in a wall too: nothing fails, but they can't walk.

- [x] 4.2 **Autosave and continue,** by the host, with a copy for the friend so either can host next time.

      **From 4.2a, for 4.2b:** a game alone saves itself and can be gone on with. `src/save/storage.ts`
      keeps the saves in the browser, `createSaves("alone", ["p1"])` for now. `"together"`, with `p1` and
      `p2`, is there for games with a friend, and nothing uses it yet. `src/session/autosave.ts` saves any
      `Game` every 5 seconds, and as the page hides or the game ends. `menu.ts` ties them together.

      - A save whose players aren't exactly the ones given counts as `damaged`. So swap the two in the
        friend's copy before `keep`.
      - `keep` never replaces what can't be read, unless `giveUp()` was called after reading it. It then
        puts that aside under `…/unreadable`, where only the last one is kept and nothing reads it yet.
      - It also refuses a game that it couldn't read again, and text that isn't what this window last read
        or wrote: another window saved that. So `read` right before going on with a save. `isTaken` tells,
        and `createAutosave` then calls `onTaken`, to end the game there. A host has the same risk.
      - `isSaved` is right from the start: true after Continue, or else from the first step that runs.
      - In `menu.ts`, `isSaved` is false with a friend. The menu over the game says nothing of saving there
        (`goesOn`), and `endsForBoth`, `gameLost` and `gameOver` still say that the game is over.
      - `AnewScreen` in `StartScreen.tsx` asks before a save is replaced, and could ask a host too.
      - Of two windows with the same save, the one that saves last goes on. The other goes back to the menu,
        which says so (`wentOn`). A page the browser kept (back and forward) reloads if it has a game.

      **From 4.2b, for the next items:** a game with a friend is saved by both, under `"together"`. The host
      saves it as one alone. The friend saves the host's states (`watchHost`), never their own predicted
      place, after `swapPlayers` in `src/save/swap.ts`. So in every save "you" are `p1`.

      - Each game with a friend has an id from its start, `game` in the save and in the `room` message. By
        it a friend's window knows its own game again. If another one is saved there, the menu asks
        (`replace`) as they arrive. The host sees them as not ready yet, and a running game goes on.
      - A save also has the `window` that wrote it. So Continue and Start anew make a game this
        window's at once, by saving it again as it is, and any other window ends its own.
      - `keep` leaves a later state of the same game alone, and says that this one isn't kept, unless
        `giveUp()` was called. The `room` message says how far the host's game is (`at`), so the menu asks a
        friend whose copy is further on (`replace` with `theirs`) before it calls that.
      - After another window has gone on with a game with a friend, the old one goes to the friend screen and
        says `wentOn` there, as that has its Continue.
      - If both play in one browser, as in most browser tests, only the host's window saves. The friend's
        knows by `memory.isHostedHere`. `openElsewhere` in `e2e/helpers/friends.ts` gives a second browser.
      - A new field of the state that names a player fails `test/save/swap.test.ts` until it is swapped, as
        long as the story there fills it. One that goes by the players' order doesn't: the reminder in
        `test/save/version.test.ts` asks about it.
      - 4.3: `writeSave` can take the `game` along, so that a moved game is still known as the same one. Leave
        out `window`. A save alone and one with a friend differ only in their players.

- [x] 4.3 **Save codes,** to move a game between computers.

      **From 4.3, for the next items:** a code is `INN1-` and the text of a save, packed (`src/save/code.ts`). It
      goes through `readSave`, so an upgrade in `UPGRADES` brings old codes up to date as well. Raise the number
      after `INN` only if they are packed in another way; the game before then says that a code is newer.

      - 5.2: the packaged app has its own saves, apart from any browser's. A code is the way from one to the
        other. Try there that the clipboard works.

## Stage 5: switch over

- [x] 5.1 **The new game becomes the game.** Every browser test scenario has a match in the new one. Then
      remove `src/old/`, bitECS, PixiJS, the Tiled maps and the sheets they used.

      **From 5.1, for 5.2:** `npm run prepare:electron-assets` copies `assets/` into `dist/assets/`, and
      `files` packs it once more. Vite has put the sounds in the build already, so neither may be needed.

- [ ] 5.2 **The desktop app.** Check the packaged Electron build, online play included.
- [x] 5.3 **Docs.** Rewrite `ARCHITECTURE.md`, and close or update `tech-debt.org`.

Then the graphics plan, from its item 1.3.

## Riskiest parts

| Part                | Risk                                          | If it goes wrong                              |
| ------------------- | --------------------------------------------- | --------------------------------------------- |
| 1.9 Guests          | Built too general for one guest               | Only what today's story and a second one need |
| 2.5 Two players     | One guest isn't enough work for two           | Bring guests and jobs forward before stage 3  |
| 3.4 Doors           | The guest flickers between rooms when it lags | Wait for the host before changing room        |
| 3.6 Strict networks | Some pairs can't connect                      | Add a paid relay; Hue And Me has the setting  |
| Whole plan          | A long time with no new gameplay              | Playable at stage 2; stop and play there      |
