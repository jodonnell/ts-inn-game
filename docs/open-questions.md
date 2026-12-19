# Open Questions

## Current Questions

- Is day 1 meant to cover a full inn day, or a smaller playable slice such as the early morning through breakfast?
- Should the player be able to turn the walk-in away outright, or should the game strongly steer them into making room somehow?
- How much manual leak response or room triage should the player do before it starts to feel like busywork?
- How much cleanup from muddy footprints or tracked-in water should be manual before it starts to feel repetitive?
- Is the leaking room fully unusable, temporarily salvageable, or sellable at reduced quality?
- What is the first real interruption after the walk-in and leak decision is resolved?
- What stats or outcomes matter at the end of day 1: profit, reputation, guest satisfaction, staff morale, or something else?
- How hands-on is the manager throughout the game versus later delegation to staff?

## Things We Have Effectively Chosen

- The vertical slice should also be day 1 of the full game.
- Day 1 is allowed to be abnormally bad as long as the escalation is readable.
- The opening begins on a black screen with a bell ringing at 5:32 AM.
- The day is Friday the 13th.
- A storm hit overnight and is still going when the game opens.
- The manager wakes in a bedroom connected directly to the front desk area.
- One employee has called in sick before the player reaches the desk.
- One employee has quit by text with no notice before the player reaches the desk.
- The first guest interaction is a walk-in check-in.
- The first task should not be interrupted.
- The first meaningful choice is tied to room assignment under bad conditions.
- The nicest room has a leak, so the best room on paper may not be sellable.
- The storm can create muddy footprints and tracked-in water as an immediate cleanup problem.

## Multiplayer Core Plan

- (0.2) Should `AGENTS.md` list `npm run typecheck` with the checks to run after every change? Default: left as it is; the do-plan skill runs it.
- (1.3) Should players be able to get into the guest room bathrooms? The doorway is exactly as wide as a player, so nobody fits through, in the old game too. Default: left as it is. Widening it is a small change in `src/sim/rooms.ts`; worth deciding when you play 2.5.
- (1.9) Should guests block players? In the old game they do, but with guests walking about on their own, one could pin a player in place. Default: players and guests walk through each other, as players do.
- (1.6) When E could both clean and do something else (mud beside a door or a guest), how should it tell them apart? Default: a quick tap opens or talks when you let go, and holding for a quarter of a second cleans. Where only one is possible, E acts at once. Judge the feel when you play 2.5.
- (1.6) What happens to a half-done job nobody is working on? The old game loses it slowly while you stand beside it, and all at once when you walk away. Default: it always goes slowly, so a friend can pick up where you left off.
- (3.3) If a player's input is lost online while E is waiting to be a tap or a hold, should that count as letting go? Default: yes, so at worst they go through a door they had just pressed E beside.
- (2.3) Should the prompt still say "Return Room 1 key first" at another key's hook? E now skips a hook that would do nothing, so it can use the door or hook beside it. Default: no such hint. **Settled 2026-12-18: prompts are gone.**
- (1.9) Should a guest who is turned away be seen walking out? Default: they vanish at once, as in the old game.
- (2.5) If a friend starts talking to a guest just before your own press, your E goes to whatever else is in reach, which beside a door means going through it. Default: left as it is. It can't happen at the desk.
- (2.5) The leak takes one person 8 seconds to contain, but the guest leaves after 3 in the room, as in the old game. So you must start before they arrive, or share it. Sharing is tight: two make it with about 0.2 seconds to spare, and only if one is already inside room 2 when the other takes the key. Default: left as it is. A more patient guest or a quicker leak would ease it. Judge it when you play.
- (2.5) When several guests are at the desk, they stand in a row to its left. Is that the right look? The game still has one guest.
- (2.5) If a friend finishes the mud beside a door just before you press E on it, your press opens the door. Should holding E beside a door never open it, for example by opening doors only on release? Default: left as it is.
- (2.5) Should a guest who comes back to complain be able to keep room 2 if its leak is contained by then? Default: no, as in the old game.
- (2.5) Nothing ever unmakes a bed, so nobody needs to make one. Should guests leave beds unmade? Default: no, as in the old game.
- (2.5) Keys go by their position, so WASD keeps its shape on any keyboard layout. On a layout like Dvorak, the key that acts as E types something else. Should prompts show the player's own key? Default: no, prompts say E. **Settled 2026-12-18: prompts are gone.**
- (2.5) Is the 3D view zoomed in enough? Default: each room fits whole in a 16:9 window, which makes people fairly small. Closer up, the hallway would scroll. **Answered 2026-12-18: 25% closer, as tried side by side. The view follows the player where a room doesn't fit.**
- (2.5) The wardrobe hides part of the bedroom door from the new camera. Should it move? Default: it stays, as in the old game.
- (2.5) When a guest asks for a room, "I'll see what I can do" is already marked, so tapping E twice accepts them. Should nothing be marked at first? Default: the first answer is marked.
- (2.5) In a small window the conversation covers the lower part of the room, and can hide the player's feet. Should the view move up meanwhile? Default: no.
- (5.1) In Spanish, "llavero" for the key rack reads more like a key ring. Change it to "tablero de llaves"? Default: left as in the old game.
- (2.5) Nobody has heard the new game's sounds yet. Are the bell and the drip loud enough, and is a drip every 0.8 seconds annoying? Default: the old game's files, volumes and pace.
- (2.5) Browsers block sound until a key or a click. The bell still rings if that comes within 10 seconds, and is skipped after that. Someone with only a gamepad probably hears nothing until they press a key or click. Default: left so until there is a menu to click through. **Settled 2026-12-19 for playing alone: the game starts with a press of Play. Windows with `?seat=` still wait for a press.**
- (2.5) In the old game, E at the desk bell rang it. The new game has no such thing. Bring it back? Default: no.
- (2.5) Player 2's own walking shows about 0.12 seconds after a key press, and player 1's after 0.04. Is that fine until 3.4, which is there to remove it? Default: yes.
- (2.5) When two players press E for the same key at once, one gets it, and the other's press can start a conversation with the guest beside the rack. Should a press that came too late do nothing? Default: left as it is.
- (2.5) Two players start a tile apart, so one's prompt can cover the other's head at first. Further apart? Default: left as it is. **Settled 2026-12-18: prompts are gone.**
- (3.6) Should player 1 be told when player 2 has gone? Default for now: no, player 2 just stands still.
- (graphics 2.3) At midday the lamps are almost off, with white bulbs. Should they go fully dark, or stay lit? Default: almost off.
- (graphics 1.10) The picture is drawn at up to 1.75 times the window's size instead of 2, which saves time and looks the same in close-ups. Too soft on your screen? Default: 1.75.
- (graphics 1.10) A computer whose screen is set to 30 fps to save battery shows the plainest graphics for about 5 seconds, once, while the game finds out that less doesn't help. Default: fine.
- (graphics 2.4) Are the colours right: green panels and rose stripes in the hallway, blue panels and herringbone in the bedrooms, sea-green paint in the bathrooms? Default: as they are. All are easy to change in `src/render/panelling.ts` and `patterns.ts`. **Answered 2026-12-18: yes, happy with them.**
- (graphics 1.5) Is the teal runner in the hallway too bold? Default: it stays. Its colours are in `src/render/rugs.ts`. **Answered 2026-12-18: no, keep it.**
- (graphics 1.7) Is a yellow raincoat right for the first guest? It was greyish blue. Default: yellow, easy to pick out from the navy and red players. **Answered 2026-12-18: yes.**
- (graphics 4.3) A guest talking to someone often has their back to the camera, so relief or a slump shows only in how they stand. Should guests turn partly towards the camera while talking? Default: no, they face the player.
- (graphics 4.2) When two players work on one leak and the first in the list joins or stops, the bucket jumps from one to the other. Should the rules record who brought it? Default: not yet.
- (core 2.3) The "press E" prompts go, on request (2026-12-18). Nothing then shows which thing E will use when two are in reach. Would a faint glow on it help? Default: no glow.
- (opening 1) Should every game have the same storm? Default: yes. It is worked out from the step and a fixed number in `src/sim/config.ts`, as games keep no seed of their own that stays the same.
- (opening 1) Nobody has listened to the thunder yet. Is it too loud, or too much like noise? Default: near thunder at 0.7 of full loudness and far at 0.45, in `src/ui/sounds.ts`.
- (opening 1) Is the faint rain over the dark ground around the rooms welcome, or distracting? Default: it stays, as it shows the storm at first glance.
- (opening 1) The storm lasts until 10:30 AM, about 3 minutes of play. Longer? Default: as it is.
- (opening 2) Should the bell sound duller through the bedroom door? Default: no, it is as loud as at the desk.
- (opening 2) With one player, the daybed is just the manager's sofa. Fine? Default: yes, it is always there.
- (opening 2) A game of more than four players would have some start at the same spot. Default: fine, as players walk through each other.
- (opening 2) Should guests or players be kept out of the manager's room? Default: guests never go there, and both players can at any time.
- (opening 2) Players now reach the key rack from the manager's door, on the far side of it from room 2. Sharing the leak from there just fails, where it just worked from room 1's side, as in the (2.5) question above. Default: left as it is. Ease the leak or the guest's patience?
- (opening 3) The opening scene takes 19.5 seconds, 6.5 of them for the two texts. Too long or too short? Default: as it is. The times are in `scene` in `src/sim/config.ts`.
- (opening 3) In co-op the scene is skipped only once both have pressed E, and nothing yet shows that the other has asked. Show it? Default: not until item 4 draws over the scene. **Settled 2026-12-19: both windows say so, in a corner.**
- (opening 3) Skipping cuts off the bell and the thunder at once, and during the flash its light too, from one picture to the next. Should they fade? Default: they are cut off. **Settled 2026-12-19: they fade in a third of a second.**
- (opening 3) Only E, or its gamepad button, skips the scene. Escape or a click too? Default: no. **Settled 2026-12-19: there is a dim "Skip" button to click too, once a key or the mouse is used. Escape does nothing.**
- (opening 3) If the browser blocks sound, a bell of the scene can still ring up to 10 seconds late, out of time with the rest, as bells could before. Default: left for item 4 and the menu, which get a key or a click first. **Settled 2026-12-19 for playing alone, by Play. It can still happen with `?seat=`.**
- (opening 4) What is the game called? The start screen says "Inn Game", as the packaged app does, in both languages. The browser tab still says "Game Name". Default: so until there is a name.
- (opening 4) Browsers don't count a gamepad button as a press that allows sound. Someone who starts with one hears nothing until they press a key or click. Default: left so. The packaged app could allow sound from the start.
- (opening 4) Is the opening heard in Safari? Nobody has tried it. Sound is asked for within the press that starts the game, as Safari may need. Default: try it before sharing a link.
- (opening 4) Should windows with `?seat=` ask for Play too? Default: no, they start at once, as a reload should bring a player straight back. The lobby (core 3.5) replaces them.
- (opening 4) Only the keyboard and the mouse bring up the "Skip" button. On a gamepad, the button that would skip does so at once. Default: fine.
- (opening 5) Is the dark room dark enough, or too dark on your screen? Default: the bed, daybed and door can just be made out. The colours are `UNLIT` in `src/render/storm.ts`.
- (opening 5) All lamps come on together as they get up, as if by one switch. Should the bedside lamp come first? Default: together.
- (opening 6) Everyone sleeps in what they wear by day, shoes and all. Nightclothes would have to change out of sight, and they get up in full view. Default: so for now; the quilt hides it until they sit up.
- (opening 6) The quilt draws itself up behind the manager as they step away, so the bed is made when play begins. Default: so, as an unmade bed is a job.
- (opening 6) What does the manager shout in Spanish? Default: "¡Un momento!", which is more usual there than "¡Un minuto!".
- (opening 6) The first player is the manager, and only they shout. A third and fourth player stand in the dark room. Default: fine until there are more than two.
- (opening 6) The mustard cushion of the daybed now lies at its north end in play too, to lay a head on. Default: it stays there.
- (opening 7) Who are the two, and is their tone right? Default: Nora, who is sick, and Hugo, who quits. Neither name is used for anything else. The words are in `src/ui/words.ts`.
- (opening 7) Nobody has listened to the phone's buzz yet. Too loud, or too faint on small speakers? Default: 0.4 of full loudness, in `src/ui/sounds.ts`.
- (opening 7) The first text comes while "One minute!" still shows, for 1.1 seconds. Should it wait? Default: no, so that there is time to read both.
- (opening 7) The phone stays on the nightstand in play and does nothing. Should the texts be readable there later? Default: no.
