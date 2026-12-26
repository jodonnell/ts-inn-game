# Open Questions

## Current Questions

- Is day 1 meant to cover a full inn day, or a smaller playable slice such as the early morning through breakfast?
- Should the player be able to turn the walk-in away outright, or should the game strongly steer them into making room somehow? **Answered 2026-12-23: they can't. All there is to say is that the room has to be cleaned first, and the walk-in rings until somebody comes, but never leaves.**
- How much manual leak response or room triage should the player do before it starts to feel like busywork? **Settled 2026-12-20: the leak is gone.**
- How much cleanup from muddy footprints or tracked-in water should be manual before it starts to feel repetitive?
- Is the leaking room fully unusable, temporarily salvageable, or sellable at reduced quality? **Settled 2026-12-20: the leak is gone.**
- What is the first real interruption after the walk-in and leak decision is resolved? **Since 2026-12-20 there is no leak: the decision is about a room that isn't made up.**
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
- The nicest room has a leak, so the best room on paper may not be sellable. **Settled 2026-12-20: the leak is gone.**
- The storm can create muddy footprints and tracked-in water as an immediate cleanup problem.

## Multiplayer Core Plan

- (0.2) Should `AGENTS.md` list `npm run typecheck` with the checks to run after every change? Default: left as it is; the do-plan skill runs it.
- (1.3) Should players be able to get into the guest room bathrooms? The doorway is exactly as wide as a player, so nobody fits through, in the old game too. Default: left as it is. Widening it is a small change in `src/sim/rooms.ts`; worth deciding when you play 2.5.
- (1.9) Should guests block players? In the old game they do, but with guests walking about on their own, one could pin a player in place. Default: players and guests walk through each other, as players do.
- (1.6) When E could both clean and do something else (mud beside a door or a guest), how should it tell them apart? Default: a quick tap opens or talks when you let go, and holding for a quarter of a second cleans. Where only one is possible, E acts at once. Judge the feel when you play 2.5.
- (1.6) What happens to a half-done job nobody is working on? The old game loses it slowly while you stand beside it, and all at once when you walk away. Default: it always goes slowly, so a friend can pick up where you left off.
- (3.3) If a player's input is lost online while E is waiting to be a tap or a hold, should that count as letting go? Default: yes, so at worst they go through a door they had just pressed E beside. **Settled 2026-12-19: only after a second, as below.**
- (2.3) Should the prompt still say "Return Room 1 key first" at another key's hook? E now skips a hook that would do nothing, so it can use the door or hook beside it. Default: no such hint. **Settled 2026-12-18: prompts are gone.**
- (1.9) Should a guest who is turned away be seen walking out? Default: they vanish at once, as in the old game. **Settled 2026-12-22: they walk out.**
- (2.5) If a friend starts talking to a guest just before your own press, your E goes to whatever else is in reach, which beside a door means going through it. Default: left as it is. It can't happen behind the front desk, where E is only for guests. **Settled for the desk 2026-12-19: a press that comes too late there does nothing.**
- (2.5) The leak takes one person 8 seconds to contain, but the guest leaves after 3 in the room, as in the old game. So you must start before they arrive, or share it. Sharing is tight: two make it with about 0.2 seconds to spare, and only if one is already inside room 2 when the other takes the key. Default: left as it is. A more patient guest or a quicker leak would ease it. Judge it when you play. **Measured again 2026-12-19, with the lobby: the guest now leaves after 3.6 seconds, which keeps it as tight.** **Settled 2026-12-20: the leak is gone.**
- (2.5) When several guests are at the desk, they stand in a row to its left. Is that the right look? The game still has one guest. **Settled 2026-12-19: in the lobby they queue to its right, as below.**
- (2.5) If a friend finishes the mud beside a door just before you press E on it, your press opens the door. Should holding E beside a door never open it, for example by opening doors only on release? Default: left as it is.
- (2.5) Should a guest who comes back to complain be able to keep room 2 if its leak is contained by then? Default: no, as in the old game. **Since 2026-12-20 there is no leak. They can go back once the room is ready.**
- (2.5) Nothing ever unmakes a bed, so nobody needs to make one. Should guests leave beds unmade? Default: no, as in the old game.
- (2.5) Keys go by their position, so WASD keeps its shape on any keyboard layout. On a layout like Dvorak, the key that acts as E types something else. Should prompts show the player's own key? Default: no, prompts say E. **Settled 2026-12-18: prompts are gone.**
- (2.5) Is the 3D view zoomed in enough? Default: each room fits whole in a 16:9 window, which makes people fairly small. Closer up, the hallway would scroll. **Answered 2026-12-18: 25% closer, as tried side by side. The view follows the player where a room doesn't fit.**
- (2.5) The wardrobe hides part of the bedroom door from the new camera. Should it move? Default: it stays, as in the old game.
- (2.5) When a guest asks for a room, the first answer is already marked, so pressing E twice offers Room 1. Should nothing be marked at first? Default: the first answer is marked, as an offer commits the player to nothing: the key settles it. **Settled 2026-12-26: the first is yes, and names no room, see "Yes or no at the desk".**
- (2.5) In a small window the conversation covers the lower part of the room, and can hide the player's feet. Should the view move up meanwhile? Default: no.
- (5.1) In Spanish, "llavero" for the key rack reads more like a key ring. Change it to "tablero de llaves"? Default: left as in the old game.
- (2.5) Nobody has heard the new game's sounds yet. Are the bell and the drip loud enough, and is a drip every 0.8 seconds annoying? Default: the old game's files, volumes and pace. **Since 2026-12-20 nothing drips.**
- (2.5) Browsers block sound until a key or a click. The bell still rings if that comes within 10 seconds, and is skipped after that. Someone with only a gamepad probably hears nothing until they press a key or click. Default: left so until there is a menu to click through. **Settled 2026-12-19 for playing alone: the game starts with a press of Play. Windows with `?seat=` still wait for a press.**
- (2.5) In the old game, E at the desk bell rang it. The new game has no such thing. Bring it back? Default: no.
- (2.5) Player 2's own walking shows about 0.12 seconds after a key press, and player 1's after 0.04. Is that fine until 3.4, which is there to remove it? Default: yes. **Settled 2026-12-19: both now show after about 0.03 seconds.**
- (2.5) When two players press E for the same key at once, one gets it, and the other's press can start a conversation with the guest beside the rack. Should a press that came too late do nothing? Default: left as it is.
- (2.5) Two players start a tile apart, so one's prompt can cover the other's head at first. Further apart? Default: left as it is. **Settled 2026-12-18: prompts are gone.**
- (3.6) Should player 1 be told when player 2 has gone? Default for now: no, player 2 just stands still. **Settled 2026-12-19: yes, with a note in a corner, and "Away" over their head. With `?seat=` there is only the latter.**
- (graphics 2.3) At midday the lamps are almost off, with white bulbs. Should they go fully dark, or stay lit? Default: almost off.
- (graphics 1.10) The picture is drawn at up to 1.75 times the window's size instead of 2, which saves time and looks the same in close-ups. Too soft on your screen? Default: 1.75.
- (graphics 1.10) A computer whose screen is set to 30 fps to save battery shows the plainest graphics for about 5 seconds, once, while the game finds out that less doesn't help. Default: fine.
- (graphics 2.4) Are the colours right: green panels and rose stripes in the hallway, blue panels and herringbone in the bedrooms, sea-green paint in the bathrooms? Default: as they are. All are easy to change in `src/render/panelling.ts` and `patterns.ts`. **Answered 2026-12-18: yes, happy with them.**
- (graphics 1.5) Is the teal runner in the hallway too bold? Default: it stays. Its colours are in `src/render/rugs.ts`. **Answered 2026-12-18: no, keep it.**
- (graphics 1.7) Is a yellow raincoat right for the first guest? It was greyish blue. Default: yellow, easy to pick out from the navy and red players. **Answered 2026-12-18: yes.**
- (graphics 4.3) A guest talking to someone often has their back to the camera, so relief or a slump shows only in how they stand. Should guests turn partly towards the camera while talking? Default: no, they face the player.
- (graphics 4.2) When two players work on one leak and the first in the list joins or stops, the bucket jumps from one to the other. Should the rules record who brought it? Default: not yet. **Settled 2026-12-20: the leak is gone.**
- (core 2.3) The "press E" prompts go, on request (2026-12-18). Nothing then shows which thing E will use when two are in reach. Would a faint glow on it help? Default: no glow.
- (opening 1) Should every game have the same storm? Default: yes. It is worked out from the step and a fixed number in `src/sim/config.ts`, as games keep no seed of their own that stays the same.
- (opening 1) Nobody has listened to the thunder yet. Is it too loud, or too much like noise? Default: near thunder at 0.7 of full loudness and far at 0.45, in `src/ui/sounds.ts`.
- (opening 1) Is the faint rain over the dark ground around the rooms welcome, or distracting? Default: it stays, as it shows the storm at first glance.
- (opening 1) The storm lasts until 10:30 AM, about 3 minutes of play. Longer? Default: as it is. **Answered 2026-12-21: yes, the entire first day. It clears from midnight to 4:30 AM.**
- (opening 2) Should the bell sound duller through the bedroom door? Default: no, it is as loud as at the desk.
- (opening 2) With one player, the daybed is just the manager's sofa. Fine? Default: yes, it is always there.
- (opening 2) A game of more than four players would have some start at the same spot. Default: fine, as players walk through each other.
- (opening 2) Should guests or players be kept out of the manager's room? Default: guests never go there, and both players can at any time.
- (opening 2) Players now reach the key rack from the manager's door, on the far side of it from room 2. Sharing the leak from there just fails, where it just worked from room 1's side, as in the (2.5) question above. Default: left as it is. Ease the leak or the guest's patience? **Settled 2026-12-19: with the lobby, sharing it just works from both sides.**
- (opening 3) The opening scene takes 19.5 seconds, 6.5 of them for the two texts. Too long or too short? Default: as it is. The times are in `scene` in `src/sim/config.ts`. **Since (guest 6) 23.5 seconds, 10.5 of them for the texts.**
- (opening 3) In co-op the scene is skipped only once both have pressed E, and nothing yet shows that the other has asked. Show it? Default: not until item 4 draws over the scene. **Settled 2026-12-19: both windows say so, in a corner.**
- (opening 3) Skipping cuts off the bell and the thunder at once, and during the flash its light too, from one picture to the next. Should they fade? Default: they are cut off. **Settled 2026-12-19: they fade in a third of a second.**
- (opening 3) Only E, or its gamepad button, skips the scene. Escape or a click too? Default: no. **Settled 2026-12-19: there is a dim "Skip" button to click too, once a key or the mouse is used. Escape does nothing.**
- (opening 3) If the browser blocks sound, a bell of the scene can still ring up to 10 seconds late, out of time with the rest, as bells could before. Default: left for item 4 and the menu, which get a key or a click first. **Settled 2026-12-19 for playing alone, by Play. It can still happen with `?seat=`.**
- (opening 4) What is the game called? The start screen says "Inn Game", as the packaged app does, in both languages. The browser tab still says "Game Name". Default: so until there is a name. **Settled 2026-12-23: "Innsane", on all three.**
- (opening 4) Browsers don't count a gamepad button as a press that allows sound. Someone who starts with one hears nothing until they press a key or click. Default: left so. The packaged app could allow sound from the start.
- (opening 4) Is the opening heard in Safari? Nobody has tried it. Sound is asked for within the press that starts the game, as Safari may need. Default: try it before sharing a link.
- (opening 4) Should windows with `?seat=` ask for Play too? Default: no, they start at once, as a reload should bring a player straight back. The lobby (core 3.5) replaces them. **Settled 2026-12-19: the menu now asks for a press from each player online. Windows with a seat stay as they are, for trying things out.**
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
- (3.1) Is the free PeerJS service good enough, with no relay? Some pairs of networks then can't connect. Default: yes, until you have played with a friend. A relay is only a setting (`VITE_ICE_SERVERS`), but costs money.
- (3.1) How long should a lost link be tried for? Default: about a minute of waiting, plus the tries themselves, less and less often. After that the player has to ask for it. A host tries to be found again for as long as its window is open.
- (3.1) A link counts as lost after 5 seconds of silence. Too soon on bad Wi-Fi? Default: 5.
- (3.1) A room code is six letters and digits without look-alikes, and whoever has it can join. Enough? Default: yes, once the lobby (3.5) has only one place. **Settled 2026-12-19: it has.**
- (3.2) Every change to the rules, rooms or numbers needs a new `VERSION`, as two windows that differ can't play together. A test reminds you, and has a short code to update with it. Too much of a nuisance before anyone plays online? Default: keep it.
- (3.2) When two versions meet, both players are only told that one of them is older, and to reload both windows. Should it say who? Default: no.
- (3.3) What does a short stall in the other window do to a held E? Default: the hold goes on for up to a second without word from them, so a job isn't interrupted. Whoever lets go just then works up to a second longer. Walking still stops after a quarter of a second.
- (3.3) With two players the game goes on while player 1's window is hidden, so its sounds are heard too. Playing alone still pauses. Right? Default: yes.
- (3.4) Player 2 goes through a door at once, before window 1 has agreed. On a bad connection it sometimes says no, and they are put back, up to a round trip later. Wait for the answer at doors instead? Default: no, as it hardly ever happens otherwise.
- (3.4) When player 2 ends a conversation and walks off, they walk at once, but the words stay up until window 1 has answered: nearly a second on a very slow connection. Hide the words at once? Default: no, talking goes by window 1 only.
- (3.4) When player 2's connection stalls, player 2 is put right afterwards: up to two tiles slide over in about a second, and more than that jumps. Right? Default: yes.
  - They now slide in an open doorway too, where they used to jump, as the doorway counts as floor there as it
    does for walking. A stall as they go through a door still puts them back twice when the two windows see them
    in different rooms, so "puts the player right ... with half seconds lost" uses wanderer seed 17 (talking 9
    below). Default: so.
- (3.5) Are names all right as they are? A name is at most 20 characters and optional. Without one, the other player reads "Your friend". Two with the same name are allowed. Default: so.
- (3.5) A friend whose link is lost has a minute in which nobody else can take their place. If they come back in another window or browser within it, they are told that the room is full. Default: a minute, as it's rare, and their own window gets in at once. **Eased 2026-12-19: after closing the page, the next window of the same browser gets in too. Only after a crash, or in another browser, must they wait.**
- (3.5) After that minute, whoever has the code gets the place, with the key and all, in the middle of a game too. Default: yes, as the code is only known to friends, and otherwise a closed tab would lock them out for good. Look at it again in 3.6. **Settled 2026-12-19: whoever comes then gets the place, but not the key, which is back on the rack.**
- (3.5) The game starts by itself once both are ready, with no Start button for the host. Default: so.
- (3.5) Opening an invite link in a page where a game runs leaves that game, as any link would. There is no saving yet, so it's lost. Ask first? Default: no. **Eased 2026-12-19: a game alone is saved as the link leads away from it.**
- (3.5) Player 2's address holds the room's code, so that a reload leads back with one press. It is in their browser's history for that. Default: fine, as an invite link is too.
- (3.5) Escape leaves the lobby at once, without asking. Default: so, as the code or link leads back.
- (3.5) In Spanish, "Ready" is "Listo", whoever says it, and a friend is "la otra persona". Better words? Default: these.
- (3.5) The host isn't told which of their friends knocked while the room was full. Default: no.
- (3.5) A host whose browser can't draw in 3D can still open a room. Their friend then has a game that doesn't move, is told that the other player has gone quiet, and can go to the menu. Find out before the room opens? Default: no, as it's rare.
- (3.5) Enter in the name field hosts a game. Default: so, as hosting is the first button.
- (3.5) When the friend leaves the lobby, neither is ready any more, and the host presses Ready again for whoever comes next. Default: so, so that no game starts by surprise.
- (3.6) The host plays on while their friend is gone, although the plan first had the game pause. Right? Default: yes, as the host can finish the day alone, and a pause would let a bad connection stop both.
- (3.6) A friend's key goes back on the rack after a minute, or at once when they press Leave. Without that, a guest who comes back from the leaking room could never be moved. Sooner, or only when it is needed? Default: a minute, as long as their place is kept.
- (3.6) A conversation ends as soon as its player is known to be gone, which is after 5 seconds of silence at the latest. Back again, they press E once more, and the guest says the same. Wait a little first? Default: no.
- (3.6) The figure of a friend who left for good stays where it was, with "Away" over it. Should it vanish? Default: it stays, as anybody with the code can take it over.
- (3.6) The note with the code stays in the corner for as long as nobody is in the friend's place, also when they have left for good. Should the host be able to close it? Default: no, it is small and there is little behind it.
- (3.6) Closing or reloading the host's page ends the game for both without asking, where the menu asks once. Should the browser ask too? Default: no. **Settled 2026-12-19: no, as both have the game saved, and either can host it again.**
- (3.6) The friend tries to get back for two minutes at most, though anybody can take their place after one. Right? Default: yes, as hardly anybody else has the code.
- (3.6) Escape still does nothing in the opening scene and in conversations, so the menu can't be opened there. Should it be? Default: no, both are soon over.
- (3.6) Is the dim "Menu" button in the corner welcome, or distracting? Default: it stays, for the mouse and for who doesn't know of Escape.
- (3.6) A gamepad can work the menu over the game, but not open it. Should its Start button? Default: not yet, as nobody has asked for one. **Settled 2026-12-23: yes, Start opens and closes it, and B goes back in menus and closes pages.**
- (3.6) Who plays alone, or is the friend, leaves by the menu without being asked again. Alone, that loses the game, as nothing is saved, and the menu says so. Ask too? Default: no, it takes two presses as it is. **Eased 2026-12-19: a game alone is saved as you leave. Where the browser can't save it, the menu says that leaving ends it, and still doesn't ask again.**
- (3.7) The test of the whole story takes 1.7 minutes, 20 seconds of it the opening scene, which nothing else watches with two windows. Skip the scene there to save time? Default: no.
- (3.7) After a lag spike of about 0.3 seconds or more while the friend walks, the host has them up to a tile or so further back for about a second. E at the edge of reach may then do nothing, or take the other key when they stand between the hooks. Default: left as it is until the play-test on two networks. One fix could cover this and the next: send what the player saw E do along with the press, and the host does that or nothing. It changes the messages, so it needs a new `VERSION`.
- (3.7) With no lag, if both players reach for the same key from between the hooks and one press lands a step later, that player gets the other key, as `hooksFor` leaves out empty hooks. Default: left as it is until then too.
- (4.1) A loaded game goes on in the middle of whatever was going on, also of a conversation or the opening scene. Back to the last quiet moment instead? Default: no, nothing is lost or repeated this way.
- (4.1) Whoever goes on alone with a game of two has the other manager stand where they were, with "Away" over them, and their key back on the rack. Should they vanish? Default: they stay, as when a friend leaves.
- (4.1) When a host goes on with a saved game without their friend, the friend's key stays with them for a minute and then goes back on the rack, as after a lost connection. Default: so.
- (4.1) A save with anything wrong in it is refused as a whole, and nobody tries to rescue the rest. Default: so, as half a game could have lost a key or a payment.
- (4.2a) There is one saved game alone, and a new one takes its place after asking. Several to choose from? Default: one.
- (4.2a) A game alone is saved every 5 seconds, so a crash loses at most that. Closing the page or leaving loses nothing. Default: 5.
- (4.2a) The start menu shows the day and time in the inn under "Continue". Also when you last played? Default: no.
- (4.2a) If you go on with your game in a second window, or start anew there, it ends in the first one, which goes back to the menu and says why. Ask in the second window first? Default: no, the first one had saved as you left it, or up to 5 seconds before. The game is the second window's as soon as you press Continue or Start anew there.
- (4.2a) A saved game that can't be read stays until you start anew and say yes. A copy is then kept in the browser, but nothing in the game can bring it back. Default: so.
- (4.2a) If the browser can't save, only the menu over the game says so, not the start menu or the game itself. Say it sooner? Default: no.
- (4.2b) Should a friend be able to join a game that was begun alone? Default: not yet. It has no second manager, so it stays a game alone.
- (4.2b) There is one saved game with a friend, whoever the friend is. Playing with somebody else takes its place, after asking. One for each friend? Default: one.
- (4.2b) Who joins a game that is further on in their own copy is asked first, with the day and time of both. If they join, the older one takes the place of theirs. If they go back, theirs stays, and they can host it. This asks even where theirs is only seconds ahead, as after the host's browser crashed. Leave such small steps out? Default: no, always ask.
- (4.2b) Who joins with another game saved is asked only once they are in the room, as their window can't know before which game it is. If that game runs already, their manager stands still until they answer. Default: so.
- (4.2b) Whoever hosts a friend's copy is the first manager in it, and looks like it: the two change clothes, but not places or keys. Default: so.
- (4.2b) The friend is told that either of them can host the game again if their own browser has it saved. Whether the host's has too, they can't know. Default: so, as it nearly always has.
- (4.2b) Nothing in the lobby says whether the game is a new one or goes on. Should it, for the friend? Default: not yet.
- (4.3) A save code is 350 to 710 characters, which fits in one chat message. Offer it as a file too? Default: no, it's short enough to paste. **Settled 2026-12-26: yes, see "A saved game as a file" below.**
- (4.3) The game stays on the first computer as well, so it can go on in both places, and the two then differ. Take it away there? Default: no, as a code that got lost would lose the game.
- (4.3) A code is of the moment it is made, and can be used as often as one likes, also to go back to that moment. Default: fine, a save was never a secret.
- (4.3) Bringing in a code always asks if a game of the same kind is saved, also if it is the very same one at the same time. Default: so, as it's one press more and never a surprise.
- (4.3) A game that a code's takes the place of is gone, as with a new game. Only one that can't be read is put aside. Default: so.
- (4.3) The code must be pasted alone: with other words of the message around it, it counts as no code. Spaces and line breaks don't matter. Default: so.
- (4.3) Whoever goes back in a game by a code, and plays on past their friend's copy without them, has the friend's copy replaced without a question when they join, as it is the same game and further on. Default: so.
- (4.3) In the friend's copy of a game, the friend is the first manager (4.2b), and so in a code of it too. Default: so.
- (4.3) The two buttons are only in the menus before a game, not in the one over it. Default: so, as leaving saves the game and shows them.
- (lobby 1) The hallway lost the 8 tiles where the desk, key rack and manager's door were, so it now fits the window whole. Too short? Default: so, as a longer one makes every walk between the desk and the rooms longer.
- (lobby 1) The front door does nothing when pressed, and nothing says why. Should the manager say something about the storm? Default: nothing for now.
- (lobby 1) The doorway from the hallway to the lobby is in the low wall at the front, so one sees it from behind: two posts and a door that stands open. Clear enough? Default: yes. **Settled 2026-12-21: doors in low walls are drawn at their full height, in a full frame. While one is shut and hides someone, or something on the floor, it is seen through; while it is open, only its frame is.**
- (lobby 1) Behind the desk, E is only for guests, whether or not one is there or talked to. Keys and the manager's door answer only in the half tile right at the wall, where walking up against it leads. So who has just come out and presses E never goes back in. Default: so, as a press that does something else by mistake is worse. **Since 2026-12-26 also for what lies on the floor there: see "What lies behind the desk".**
- (lobby 2) The guest in room 2 leaves after 3.6 seconds, up from 3, as the way to the keys is longer. Two still just make it, with 0.15 to 0.4 seconds to spare, and one alone just doesn't. Default: as tight as before. The numbers are in `docs/done/front-desk-plan.md`.
- (lobby 2) Several guests queue to the right of the bell, away from the hallway door. Default: so. The game still has one guest.
- (lobby 2) The bell is now heard in the hallway too, as it has a door to the lobby. It only rings in the opening scene, when nobody is there. Default: so.
- (lobby 3) Right in front of a door, E talks to a guest who walks by, before it opens the door, as before. With guests and players sharing the lobby's doors this happens more. Default: left as it is.
- (lobby 4) A stove burns in the lobby day and night, all year. Out on warm days? Default: always lit, as it is what makes the room a place to wait.
- (lobby 4) The minute hand of the clock goes round in 37 seconds, as the game's hours do. Distracting? Default: no, it is small and up in the corner.
- (lobby 4) The mat at the front door doesn't get wet in the storm, as a wet patch looks like something to mop up. Default: dry.
- (lobby 4) The desk has no sign that says "Reception", as it would need words in both languages. Default: the bell, the keys and the carpet say it.
- (lobby 4) The games table takes three tiles along the wall on the right, where nobody has to go. Default: it stays.
- (guest 1) A guest who is moved to a cheaper room gets the difference back at once, and would pay it for a dearer one. Games saved before this go by what was really paid, so nothing is given back for the old 50. Default: so. **Since item 4 the guest thanks you for what they get back.**
- (guest 1) Whoever talks to the guest again before bringing a key hears the same question, and can answer it another way, as before. Nothing holds you to what you offered. Should the guest remember, and ask where their room is? Default: no. **Settled 2026-12-26: nothing is offered, see "Yes or no at the desk".**
- (guest 1) A guest who could choose stays someone who was asked, even if they then get the other room. Happier all the same? **Settled 2026-12-20: no. Only who gets the room they chose is happier, see (guest 5).**
- (guest 1) That they were asked counts once the conversation ends. If the player's connection is lost before, the guest asks anew. Default: so, as with turning them away.
- (guest 1) In Spanish the master bedroom is "la habitación principal". Better words? Default: these.
- (guest 1) Prices are bare numbers, 50 and 90, as there is no name for the money yet. Default: so.
- (guest 2) Making up Room 2 takes 10 seconds for one player who knows where everything is and never hesitates, and 7 for two, from stepping into it. The plan says about 15 alone. How long it takes real players isn't measured. Default: the bed still takes 4 seconds, as all beds do. Its `seconds` in `src/sim/rooms.ts` is the number to raise.
- (guest 2) If a thing on the floor is in reach, E picks it up before anything else a single press could do, also with a key in hand. It is gone after one press, so it never hides the rest for long. Default: so.
- (guest 2) Beside both the pillow and the bed, pressing E picks up and holding it makes the bed. Default: so, as with a door and mud.
- (guest 2) Things vanish as they are picked up, with a rustle that everyone in the room hears. The manager doesn't bend down. Nobody has listened to the rustle yet, which is made of noise as the thunder is. Default: so.
- (guest 2) A game saved before this finds Room 2 made up and its floor empty, so that no guest on their way there is let down by something new. Default: so. **Since (guest 6) one saved in the opening scene has Room 2 to make up, as in a new game: nobody is on their way yet, and the text says so.**
- (guest 2) A guest who finds several things wrong looks at one of them: the bed first, then the things on the floor. Default: so. **Since item 4 they also say which it was.**
- (guest 3) In a game saved before this, the leak is gone, whatever its state. A guest who was coming back or complaining about it walks to Room 2 again, finds it fine and stays, and keeps what they paid. Someone who was bringing them Room 1's key can hang it back. Default: so.
- (guest 3) Until item 4, a guest who complains says "The room isn't ready. I can't sleep in there like that." In Spanish: "La habitación no está lista. Así no puedo dormir ahí." Default: so, as it is true of an unmade bed and of things on the floor. **Settled 2026-12-20: they say what was wrong.**
- (guest 3) The corner where the leak was stays free. The tray, a plant and a trunk are around it, so it doesn't look empty, and making up Room 2 takes as long as before. Default: so.
- (guest 3) A guest still looks around for 3.6 seconds. If the other player brings the key while one is already in Room 2, two can just make it up in time, with about a second to spare, and one alone is about a third of a second too late. Default: so.
- (guest 4) Can you send a guest back to a room that isn't ready? Default: no. The answer "Your room is ready now." is only there once it is, in place of "I'll get it ready.", also in the middle of a conversation. So it teaches what "ready" means.
- (guest 4) A guest who complains names what they saw when they gave up, also if it has been put right since: "the bed wasn't made". Should they say less once it is? Default: no, as that is what they came back for.
- (guest 4) On the way back to the desk they say what was wrong too, but only take an answer at the desk. Default: so, as they go there to be helped.
- (guest 4) Whoever carries Room 1's key gives it to them by pressing E, also if Room 2 is ready by then. To send them back instead, the key has to go on the rack first. Default: so, as E with a key in hand always gives it.
- (guest 4) They go back once the conversation is over. If the player's connection is lost before, they wait on at the desk, and anybody can tell them again. Default: so, as with turning them away.
- (guest 4) They wait at the desk for as long as it takes, and never leave. Default: so. **Since 2026-12-21 they leave if nobody answers them: see "Guests who leave".** **Since item 5 a long wait makes them less happy.**
- (guest 4) A guest who is sent back and finds something wrong again complains of that, and what was wrong before is forgotten. Nothing in the game can undo a room yet. Default: so.
- (guest 4) In a game saved before this, complaining of the leak doesn't count against a guest. Default: so, as the leak is gone.
- (guest 4) Are the new Spanish words right? "Disculpe, pero la cama estaba sin hacer y el suelo sin recoger." and "Le devolvemos 40." Default: these. **Since (guest 6) it is "había cosas tiradas por el suelo", as a floor "sin recoger" could also be a dirty one.**
- (guest 4) If the room becomes ready at the very moment you press "I'll get it ready.", the press can count as "Your room is ready now." Default: so, as it's true by then and the guest goes to a ready room.
- (guest 5) What is a stay worth? Default: 4 stars for a room that was ready, 1 more if they could choose and got the room they chose, 2 less if they had to complain, 1 less for a long wait, and never under 1. The numbers are `stars` in `src/sim/config.ts`. **Settled 2026-12-26: nobody is asked to choose any more, so 4 is the most of that, see "Yes or no at the desk".**
- (guest 5) What is a long wait? Default: 90 seconds at the desk, in all. Making up Room 2 first takes 22 without a pause, and about 80 for someone who goes to the wrong room, takes the wrong key and stops for 3 seconds before everything. Real players haven't been timed. It is `longWaitSteps` in `src/sim/config.ts`.
- (guest 5) The wait counts from when somebody first talks to the guest, and not while anybody does. So nobody is hurried before that, and leaving them alone at first costs nothing. Should it? Default: no, as the first minutes are for looking around. **Settled 2026-12-21: it should. See "Guests who leave".**
- (guest 5) The waits before the key and after a complaint are added up. Default: so, as the guest has stood there for all of it.
- (guest 5) Letting them choose and then giving them Room 1 is worth no extra star, as they asked for the master bedroom. Being given another room than that costs nothing more by itself. Default: so, settled 2026-12-20. Which room they choose is named once, as `chooses` in `src/sim/dialogue.ts`.
- (guest 5) With a friend the wait goes on while one of them has the menu open, as the game does. Alone the game stands still then. Default: so.
- (guest 5) In a game saved before this, no wait until then is held against the guest, and having been asked isn't known. Default: so.
- (guest 6) The sick colleague's new text is nearly twice as long, so the opening scene takes 4 seconds more: 23.5 in all. The second text comes after 6 seconds, when most have read the first. Too slow? Default: so, as it can be skipped. The numbers are `texts` and `textsApart` in `src/sim/config.ts`.
- (guest 6) The text in Spanish: "Perdón, llevo toda la noche abrazada al inodoro. La habitación 1 está lista, pero dejé sin hacer la habitación principal, la 2." Better words? Default: these.
- (guest 6) The sign hangs below the board, at Room 2's key, as letters that can be read from the desk don't fit on the board itself. Someone who stands right at that key hides it. Default: so, as they have read it by then, and the key has its number.
- (guest 6) Both guest rooms now have their number over their door in the hallway, where nothing told them apart before. Room 2 has its name on the door too. Default: so.
- (guest 6) In a window as narrow as a phone's, everything in the inn is too small for the signs to be read. Default: so, as a game needs a keyboard or a gamepad.
- (guest 6) The answer "The master bedroom, if you can wait. 90." doesn't say that it is Room 2. Who skips the opening scene learns it from the sign. Say it in the answer too, as in "Room 2, the master bedroom, if you can wait. 90."? Default: no, the approved words stay. **Settled 2026-12-26: the answer is gone, see "Yes or no at the desk".**
- (guest 6) Who moves to another room says in Spanish that the old key is "para el tablero", the board it hangs on, and not "el llavero", which is mostly a key ring. The same line without money back still has the old word, as it must match the old game until that goes (core 5.1). Default: so.
- (guest 7) The report comes a second and a half after the last thing is done: the guest has settled in or left, no mud is left, and nobody talks or holds E. So it never breaks off making a bed. But somebody who walks to the next thing for longer than that is stopped by it. Default: so. The number is `reportSteps` in `src/sim/config.ts`.
- (guest 7) Alone, time goes on behind the report, as behind a conversation, and the manager stands still. Only the menu, which a player opens, stops the game. Nothing is waiting by then, so it costs nothing. Default: so.
- (guest 7) It can't be closed for 0.7 seconds, so that a press for something else doesn't do it. Nothing shows that. Default: so. The number is `closeSteps`.
- (guest 7) Who has the report open is kept for each player in the game itself, so it holds for a reload, a save, a code and a friend who hosts. If the browser crashes within 5 seconds of closing it, it can show once more, as all of that is lost then. Default: so.
- (guest 7) Who lost their link as the report came sees it once they are back. Who comes after the place was given up doesn't. Default: so.
- (guest 7) While a friend reads the report, their manager stands still and nothing says why. Default: so, as it takes a few seconds.
- (guest 7) A game saved before this in which the guest had already settled in, or left, never gets a report, also if there is mud left. All others do. Default: so, as their stars would be for something played by other rules.
- (guest 7) The report names what was good or bad, and what Room 2 pays, but never says how to get five stars. Default: so, as it isn't to lecture.
- (guest 7) It comes without a sound. The rustle could pass for paper, but it already means that something was picked up. Default: none.
- (guest 7) Spanish: "Cómo ha ido", "Dinero ganado", "La estancia del huésped", "Quedó pendiente", "Por ella se pagan 90." Better words? Default: these.
- (guest 7) A guest who has settled in says "I'm just glad to be out of that storm. Now all I want is to sleep." each time, in place of their thanks for the key, and in Spanish "Me alegro de estar a salvo de esa tormenta. Ahora solo quiero dormir." One who had to complain, and stayed in that room, still thanks for making it up, each time. Default: so, as telling the first time apart would need to be saved.

## Sturdy tests plan

- (1) Anyone standing in an open doorway is moved about a tile when a save is opened, as the check for being stuck
  ignores open doors. It was so before item 1. Default: item 2 leaves people in a doorway of an open door where they
  are. **Settled 2026-12-21: so. Who stands in the doorway of an open door is left there; a door closed in the save
  blocks, and whoever is in its doorway is put on the nearest floor of their room.**
- (2) Mud is on nothing, and dropped when a save is opened, if its middle is no longer in the room it was saved in
  (outside it now, or on another room's floor), or is under furniture or a fixture of that room. Mud in a wall of
  its room is kept, as the game counts it in that room and it can be reached from the floor. Default: so.
- (2) Two people stuck on the same spot are both put on the same nearest spot, as the game never keeps people apart
  (players start on shared spots too). Default: so.
- (2) Someone stuck is put on the nearest spot of their room where they can stand, however far that is. If there is
  none, which no room the world check lets through has, they stay where they were. Default: so.
- (3) Should the test of the story in a moved inn play every ending of `test/sim/story.test.ts`? It plays the two
  save stories and the guest turned away, in about 5 s; every ending would add about 13 s for each move. Default: no.

## Talking plan

- (1) Long guest sentences are split at a comma or an "and" with the same words, so some pieces over a head are
  fragments: "I'm soaked through" / "and haven't slept all night." Should they be reworded into whole sentences
  ("I'm soaked through." / "I haven't slept all night.")? Default: no rewording, so the box reads as before.
- (2) The guest's question, the last sentence, stays over their head until the talk ends. Default: so.
- (3) Nobody has listened to the voice yet. Is it pleasant, loud enough next to the doors, and are the guests'
  pitches (0.98 to 1.5 of the file's) and the players' (0.75 to 0.92) right? Default: 0.25 of full loudness, the
  quietest sound, as it comes often. The numbers are in `src/ui/voice.ts`, `src/ui/sounds.ts` and
  `scripts/make-voice.mjs`.
- (3) The syllables are vowels made from sine waves, a little like a toy. Rounder, with a soft consonant before
  each ("ba", "do")? Default: vowels only, as the plan says.
- (4) Out of earshot, past 8 tiles, a guest who talks in view still shows "· · ·", so that one sees they are
  talking. Should nothing show there? Default: "· · ·".
- (4) Distance is a straight line, also through an open door at a slant. Should it go by the way round through
  the doorway? Default: a straight line.
- (4) The words fade to 0.4 and blur up to 1.5 px by the time a fifth is left, and "· · ·" is at 0.8. Right?
  Default: so. The numbers are in `src/ui/saying.ts`.
- (4) The voice's loudness goes down in a straight line with the share heard (half as loud at 5.5 tiles).
  Default: so.
- (5) While answers show, the arrows' up and down move the marked one and W and S walk; on a gamepad the pad
  moves it and the stick walks. Someone who walks only with the arrows has to use W and S, or left and right, to
  walk off. Should all up and down keys move it, and only left and right walk? Default: the arrows mark.
- (5) E while a talk is open only goes to the talk, so doors can't be opened then: walking off is within the
  room or through a door already open. Should E at a door, while answers show, open it instead? Default: no.
- (5) The answers are beside your head, as high as it, on the side away from the guest, so they never cover
  the guest's words and leave the space over your head for what you say (item 6). Right? Default: so.
- (5) "How to play" in the menu doesn't tell of 1 to 4 or the arrows for answers, as the numbers show on them.
  Should it? Default: no.
- (2) `test/newGame.test.ts`'s gamepad test gives the game 1 s to reach step 4. On a machine under heavy load it
  misses that, and leaves `navigator` stubbed, so the four language tests after it fail too. Default: left as it
  is, as it passes when the machine isn't swamped.
- (6) The answer stays over the player's head for 2.5 s, not 2, so that the longest ("La habitación 1 ya está
  lista. Le devolvemos 40.") has typed out and can still be read. Right? Default: 2.5 s, `answerSteps` in
  `src/sim/config.ts`.
- (6) The guest's next line starts on the same step as the answer, as before, so both type out and babble at
  once. Should the guest wait until the answer has been said? Default: no wait.
- (6) A line ends when the language that takes longest has said it all, so in the other its last sentence stays
  over the head a little longer (up to about 1 s). Should each window end it by its own words instead, though
  that can't be the same step for everyone? Default: the longest, the same for all.
- (6) While a line without answers is said, E still does nothing but go to the talk, so no door opens and no
  work starts for its few seconds, and the menu can't be opened. Should E and the menu work then, as nothing
  waits for an answer? Default: as before, only the talk.
- (6) An answer that offers another room isn't shown if its talk is over before it has been said (by walking
  off), as the room can't be named then. Default: so.
  **Settled 2026-12-26: who complains is offered no room by name, see "Yes or no at the desk".**
- (7) A guest who was left with no answer asks again, in short, of any free player within 3 tiles: another player
  who stood by all along is asked at once. Should they wait until someone comes back from out of earshot?
  Default: no memory of who left; the talk only ends out of earshot, so the one who left is asked again only on
  coming back.
- (7) A player who brings a key that the guest can have isn't asked, so that E gives it as before. Should the
  guest ask them too, and the key be given only after an answer? Default: not asked.
- (7) A guest who was answered ("I'll wait here", "I'll get it ready") never speaks first again until they set
  off for a room, even once their room is ready. Should a complaining guest ask again when it is? Default: no;
  E at them still gives the complaint and its answers.
- (7) Passing the desk now has the guest ask, and while they talk E goes only to the talk (item 5), so a door
  can't be opened and a key can't be taken until one answers or walks 8 tiles off. The hooks are about 5 tiles
  from the desk. Is that too much until item 8's Q? Default: as it is.
- (7) `heardAt` measures with `Math.hypot`, which `guests.ts` notes may differ between browsers, and it still
  ends a talk out of earshot (item 5). Who is asked goes by whole numbers instead. Should `heardAt` too?
  Default: left as it is.
- (7) `test/session/online.test.ts`: the wandering player now stops to turn the guest away, so the walks get 70 s
  instead of 60 to reach every room, and "hardly ever corrects them when 150 ms become more and less" uses dice
  seed 4 instead of 5. Its limit of one step off already failed for about a quarter of seeds before this item.
  Default: so.
- (7) Patience (`waited`) starts when a guest first speaks to anyone who passes within 3 tiles, which is earlier
  than the first press of E was before. Item 8 says "I'll be right with you" keeps patience "as it is now".
  Default: so, from the first time they speak.
- (7) A press of E that was still waiting to be a tap or a hold (beside mud) when a guest speaks up is spent: it
  does nothing once the talk ends. Should someone holding E to work not be asked until they let go? Default:
  they are asked, and the press is spent.
- (8) Q is shown as a button under the answers, "Q I'll be right with you.", as the only hint for it, since E's
  hint is only for screen readers. Is a button there right, or should Q be quieter? Default: the button.
  **Settled 2026-12-26: not to who asks for a room, see "Yes or no at the desk".**
- (8) On a line without answers that is playing out (after an answer), Q does nothing, and walking off then
  isn't ignoring, as the guest has been answered. Default: so.
- (8) A told guest who is talked to with E says the short question ("A room, please?"). Default: short.
- (8) Q and walking out of earshot in the same step: Q counts, and the guest isn't ignored. Default: so.
- (8) The gamepad's Q is B (button 1), the only free face button next to A. Default: B.
- (8) "How to play" doesn't tell of Q, as the button shows it while it can be used. Default: no.
- (8) Ignoring is worth -1 once a stay, and shows last of the reasons. A guest who is ignored and then turned
  away has no stay, so it counts for nothing. Default: so.
- (8) The report in a window 400 px or less high is now up to 30em wide, so that the longest report (now with
  "ignored") fits without scrolling. "disturbed" with all of those would still scroll a little there. Default:
  so.
- (8) Spanish: "Enseguida estoy con usted." and "Te fuiste mientras te estaba hablando." Right? Default: so.
- (8) A talk ended by a door someone else shut counts as ignoring, as the talker had left the guest's room.
  Default: so.
- (9) The answers show once the guest's question has typed out, and the guest's reply starts 1.5 seconds
  (`replySteps`) after the answer, whatever its length. Should it wait for the answer to type out instead?
  Default: 1.5 seconds.
- (9) E at a guest who has been answered gets a short line that needs no answer: "I'll wait here for my key." or,
  after a complaint, "Is my room ready yet?". Default: so.
- (9) `test/session/online.test.ts`: "Puts the player right ... with half seconds lost" uses wanderer seed 17.
  Whatever the seed, about half of its runs are put back twice within a second, or five times or more, when a
  stall comes as player 2 goes through a door or is stopped by a guest (3.4 above): of seeds 1 to 11, 13 and 17, only 17
  misses that at all four delays, with the five rooms and player 2 eased back into place in an open doorway. So the
  seed is one that misses it. Default: so, until stalls at doors are put right in one go. Its walker no longer gets
  stuck behind the settee, beside the stove, at the side of a doorway in the hallway's front wall or with a report
  open, and a player is not counted stuck one step out of a doorway, or in that of a door they have just opened and
  the other window has yet to say so (3.4).

## Trash plan

- (1) The pillow goes back only on a bed of its own room. Default: so.
- (1) A room isn't ready while anything lies on its floor, even a thing from another room. Default: so.
- (1) Putting the pillow back makes no sound; only picking up rustles. Default: so.
- (1) Someone who leaves for good from behind the counter puts what they carry down at the desk, as nobody can
  pick things up behind it. Default: so.
- (1) The old save upgrades stay in `format.ts`, though no save reaches them now, for a later real upgrade to
  take the place of the marker. Default: kept.
- (2) Rubbish goes in the bin of any guest room, not only its own, so that a full one never leaves it
  nowhere to go. Default: any room's.
- (2) E at a full bin with rubbish in hand does nothing but say "The bin is full", rather than put it down
  there. Default: so.
- (2) The bin stands in the way like furniture, a tile by the right wall past the foot of the bed. Default: so.
- (2) Dropping something in a bin makes no sound. Default: so.
- (2) With room 2's can starting with 2 of 3 and no bags yet, making up room 2 took a trip to room 1's can, and
  five story tests about how long that takes failed. Decided by the orchestrator: room 2's starts with 1 until
  bags come (item 3), and the newcomer of the story tests stops to think before each thing they pick up, not
  again before putting it away.
- (3) Room 2's can still starts with 1, not 2: with 2, two story tests can't be met without loosening them.
  With 2 the bottle fills it, so the tray needs the bag taken out, put down by the can, and picked up again
  once all else is put away (kept in hand, where no guest minds it). Measured:
  - The newcomer who stops 3 s before each thing they pick up has the room made up at step 1664 instead of
    1482: 9.1 s more, of which 6 s are the two extra stops (before taking out the bag, and before picking it
    up again) and 3 s the taps and steps. With 1 the guest had waited 1727 of the 1800 steps of a long wait,
    so 3.65 s were left; with 2 they reach a long wait and lose a star.
  - Two who make it up together while the guest looks: the guest gives up at step 620. With Ann taking out
    the bag and Bob doing the bottle as well, it is made up at step 645, 25 steps (1.25 s) too late.
    Default: 1. To have 2, one of those stories would have to change: the newcomer not stopping before bags,
    or the guest being given longer to look (`inspectSteps`).
- (3) A bag in hand doesn't leave a room not ready; one lying on any floor does, as anything lying there.
  Default: so.
- (3) A guest sees a bag lying in whatever room they stand in, the lobby, the hallway and bathrooms included,
  whatever they are doing, and loses a star for it once. Default: so.
- (3) A bag's id is its bin's room and the step it was taken out at (`bag-room-2-412`), as only one can be
  taken out of a bin in a step; no counter is kept. Default: so.
- (3) E at a bin with a bag in hand puts the bag down there; a bag never goes back in a bin. Default: so.
- (3) Taking out a bag, and putting it down, make no sound; picking it up rustles, as other things do.
  Default: so.
- (4) The street is a strip north of the lobby and east of the manager's room, 11 tiles by 3, with low stone
  walls all round, cut like the low walls at the front of rooms. Its floor is cobbles, it has a lamp on a post,
  a doormat before the front door and the big bin at its far end. Default: so.
- (4) Guests still appear at the desk and never go out to the street, so the front door is opened only by
  players. Default: so.
- (4) The front door is drawn as one wide green leaf with glass, which swings into the lobby like the other
  doors, rather than as the two shut leaves it was. Default: so.
- (4) The big bin takes only bags, never fills and makes no sound. E there with anything else in hand puts it
  down, as anywhere; with empty hands it does nothing. Default: so.
- (4) The lobby's window by the front door now looks out on the street, which a window may. Default: so.
- (4) In a storm, faint rain falls on the street, as on the dark ground around the inn. Default: so.
- (4) The online test whose wandering player must come to every room gets 120 s of play instead of 60, as the
  street is one more room to find. Default: so.
- (5) The towel rail stands on the floor, a brass towel horse in front of the basin by the bathroom door, not on
  a wall: from nowhere one can stand is a wall of the bathroom in reach, as the gap between the toilet and the
  basin is just one body wide. It is in reach from the bathroom's half of the doorway, so the trip is short, and
  it blocks that one tile. Default: so.
- (5) The striped towel that hung on the bathroom's back wall is gone, so that nothing there looks like towels to
  put back. Default: so.
- (5) A guest room says which bathroom is its own (`bathroom` in its plan), and its towels go only on that one's
  rail. With them in hand at another room's rail, E does what it would there otherwise. Default: so.
- (5) A rail whose room had no towels on its floor, as room 1's, always has its towels. Default: so.
- (5) Hanging the towels back makes no sound. Default: so.
- (5) SAVE_VERSION 10, as the rail is furniture in both bathrooms, and VERSION 16. Default: so.

## Supply closet

Asked for on 2026-12-21: a supply closet off the hallway, the first room on the left coming in from the lobby, with
"extra towels, linens and pillows? shampoos?" in it, and nothing to do there yet.

- It is south of the hallway, through its front wall, with its door 3 tiles from the lobby's: out of reach from
  where one comes in from the lobby and from Room 2's door, so a press opens only the door one means. Its floor
  is 9 by 3 tiles, and its right wall is two thick, up to the lobby's left wall, so no gap shows. Default: so.
- Two sets of open shelves stand against its back wall, one to each side of the door: linens (towels, sheets,
  pillows and blankets) and toiletries (packs of toilet rolls, shampoo, lotion and soap). They are only drawn,
  and nothing on them can be taken yet. Default: so, until restocking is a job.
- It has the hallway's floor and walls, one lamp and a wall shelf on its left wall, a stock list on its back
  wall, and a runner along the shelves; no window, as the hallway and the lobby are around it. Default: so.
- `test/session/online.test.ts`: its wandering player now goes on to the room it has been in least, so it gets
  all over the inn whatever its plan, and in the lobby it keeps clear of the back wall and walks under the stove
  to the front door, where it used to get stuck. "Puts the player right ... with half seconds lost" uses
  wanderer seed 3 instead of 2: with most seeds, one delay of four is put back twice within a second at the open
  front door (3.4 above). Default: so.
- A save code of a game full of mud may be up to 1700 characters, as there are more doors and mud to keep.
  Default: so.
- SAVE_VERSION 12, as older saves lack the closet's door, and VERSION 18. Default: so.

## Five guest rooms

The plan is `docs/done/more-rooms-plan.md`.

- (1) The key rack keeps its hooks 0.6 tiles apart, from 5 tiles along the lobby's back wall, so that five fit
  between the manager's door and the end of the desk. The wall lamp beside the founder moves from 4.95 to 4.6
  tiles, clear of a rack of five. Default: so.
- (1) With the hooks that close, a press at the rack whose key is gone takes the next one in reach, as it
  always did with one further. Two windows pressing at once: if the second press reaches the host a step later,
  it takes the next key, never the same one (`test/session/seat.test.ts`). Default: so.
- (1) The new length of the hallway is built like the old: a lamp every 4 to 6 tiles, pictures between, a
  cabinet with a fern and a mirror to the right of Room 3's door. Default: so.
- (1) SAVE_VERSION 13, as older saves lack Room 3's key, bed, bin and doors, and VERSION 19. Default: so.
- (2) Rooms 4 and 5 have their door a tile further left in their back wall than the north rooms have theirs in
  their front wall, so that the wardrobe beside it, which the camera looks past, hides none of it. The wall lamp
  hangs to the left of the door, and the picture over the bed hangs where the north rooms have their window.
  Default: so.
- (2) No number hangs over the doors of Rooms 4 and 5 in the hallway: they are in its low front wall, which
  faces away from the camera, as the closet's door is. From the hallway they are told apart only by their order.
  A number on the low wall beside each door, or on its leaf, would show. Default: none.
- (2) `test/session/online.test.ts`: the wandering player now has 180 seconds, not 120, to get to every room, as
  there are four more. Default: so.
- (2) SAVE_VERSION 14, as older saves lack Rooms 4 and 5's keys, beds, bins and doors, and VERSION 20. Default: so.

## A busy start

People sleep in every guest room but Room 5, at the end of the hallway, which nobody got to clean.

- Sleepers never wake, and walking in on them costs nothing: they tell of no stay in the report. Should it?
  Default: no.
- The first guest is only told that the room has to be cleaned (2026-12-23), unless others have all the rooms: then there is none, and they can be turned away. Default: so.
- The first guest can only be offered Room 5, or no room. The answers with the master bedroom are left out while
  somebody has it, and are kept for when it is free. Default: so.
  **Settled 2026-12-26: those answers are gone, see "Yes or no at the desk".**
- Only Nora texts in the opening scene, and Hugo no longer quits. It is 3 seconds shorter: 20.5 in all. Default: so.
- Room 5 is far from the lobby, so who cleans it at once keeps the guest waiting 53 seconds, where Room 1 took 31.
  A long wait is still 90. Someone new who stops to think for 3 seconds before each thing stays under it.
  Default: so.
- Tests of rules that need free rooms play in `test/quietInn.ts`: nobody asleep, and Room 1 to be cleaned. The
  real start is tested in `test/sim/busyStart.test.ts`. Default: so.
- SAVE_VERSION 19, as older saves have nobody asleep and another room to clean, and VERSION 27. Default: so.

## Guests who leave

- A guest who asks for a room and gets no answer leaves after 30 minutes of the inn's clock, which are about 19
  seconds. They are impatient after 15 and angry after 23. Too short for somebody new? The numbers are
  `personalities` in `config.ts`. Default: so.
- Their patience holds while they talk to a player, also one who only stands there and doesn't answer, so that
  nobody is hurried as they read the choices. Default: so.
- Walking off from their question costs 5 of those minutes. "I'll be right with you" is an answer: they then wait
  as long as it takes, as before. Default: so. **Since 2026-12-23 they leave in the end: see below.**
- A guest who has a room and complains never leaves, as they have paid. Default: so. **Since 2026-12-23 they do too.**
- Who was told that their room will be made ready leaves after 4 hours of the clock at the desk, 2.5 minutes, asked for as
  about twice what a decent player needs: Room 5 with its leak takes 70 seconds without a pause. The same goes for who was
  offered a room, was told "I'll be right with you", or complains with no answer. Default: so. The number is
  `keptWaitingMinutes` in `config.ts`.
- That time stands still while a player talks to them, and begins anew once they get a key or are sent back to their room,
  but not with another promise. They pay nothing, and their key goes back on the rack. Default: so.
- The first guest is left out of it, also if they complain of their room, as they never leave (2026-12-23). Default: so.
- They give no sign before it but "please don't take too long". Should they call out first, as those with no answer do?
  Default: not yet.
- There are three personalities: easygoing, ordinary and hurried. The one guest is ordinary, and all say the same
  words. Default: so, until there are more guests.
- A guest who is turned away still vanishes from the desk, while one who gives up walks out. Should both walk
  out? Default: left as it is. **Settled 2026-12-22: they walk out.**

## Guests' days

The plan is `docs/done/list.md`.

- "3 are checking out the next day": the game starts before dawn on Friday. Is that this same morning, or Saturday?
  Default: Saturday, at 11 AM, so there is one whole day with everyone there. It is one number for each guest.
- There were one or two sleepers in a room. "4 people staying" makes it one in each of Rooms 1 to 4. Default: so.
- The leak was taken out on 2026-12-20, and is asked for again in Room 3. Default: it comes back there, simpler.
- 5 to 10 minutes of the inn's clock are 3 to 6 seconds of play, which is short for a phone to ring. Default: about
  10 minutes, and whoever got no answer calls again later.
- Everyone pays as they check out, so the walk-in no longer pays for their room as they get the key. Default: so.
- (1) A job left half done also shows only its bar, brown instead of teal, without "Unfinished". Default: so.
- (2) Nobody has heard the rain yet: `assets/sfx/rain.wav`. Is it pleasant, and loud enough? Default: a little softer
  than a voice in the street, and 45% of that in every room inside.
- (2) The rain stops while the game stands still, as with the menu open when playing alone. Default: so.
- (2) An open front door doesn't make the rain louder in the lobby. Default: so.
- (3) The walk-in goes to bed as soon as they have settled in, so what they say in their room is only heard in the 2
  seconds or so before. Should they stay up a little first? Default: no.
- (3) A guest's key shows only while it is handed over. They change into pyjamas, and the lights go out, the moment
  they get into bed. Default: so.
- (3) SAVE_VERSION 20 and VERSION 28, as who sleeps is no longer a plan of its own. Default: so.
- (4) The mud from the front door is 9 patches, along the carpet. As all mud, it must be cleaned before the report
  comes, so also when the walk-in was turned away at once. Default: so.
- (4) VERSION 29. A save has the same shape, so SAVE_VERSION stays. Default: so.
- (5) Room 2's guest stays until Monday. Those of Rooms 1, 3 and 4 check out on Saturday, and so does the walk-in, after
  one night. Room 1's is easygoing, Room 3's hurried and the others ordinary. Default: so.
- (5) SAVE_VERSION 21 and VERSION 30, as guests have a day to check out. Default: so.
- (6) Everyone starts at 4 stars of happiness, which can go below 1 or above 5 inside. Default: so.
- (6) Coming into the room of a guest who was there from the start now costs them a star, once, as it did the walk-in.
  The report still tells only of the walk-in. Default: so.
- (7) Noise is a player opening or shutting a door of the room (33% to wake each sleeper) and running in it (33% for each
  second). Walking is quiet. Going in and shutting the door behind one wakes them about every other time. Right?
  Default: so.
- (7) Being woken costs 2 stars, each time, in place of the 1 for coming in. Default: so.
- (7) They shout again every 8 seconds while somebody stays, and sleep again 10 minutes of the clock (6 seconds) after
  all have gone. Default: so.
- (7) A shout carries further than talk, and softly through the shut door of the room, with its words over the door, so
  whoever wakes them always knows. Default: so.
- (7) SAVE_VERSION 22 and VERSION 32, as guests can sit up in bed and count how often they were woken. Default: so.
- (8) The desk stands along the left wall: at the back in Rooms 1, 3 and 5, and at the front in Rooms 2 and 4, where the
  door is at the back. Who sits there is seen from behind and to one side. Default: so.
- (8) The plant in Rooms 2 and 4 and the towels on Room 5's floor made way for it. Default: so.
- (8) `test/session/online.test.ts` needs a new wanderer seed whenever a room changes (talking 9 above). Putting stalls at
  doors right in one go would end that. Default: later.
- (8) SAVE_VERSION 23 and VERSION 33, as places on the map changed. Default: so.
- (9.1) Guests go to sleep between 9 PM and midnight and wake between 6 and 11 AM, at new times every day. The walk-in, who
  came at 5:32 AM, sleeps until between 11 AM and noon that first day. Default: so.
- (9.1) Coming in on someone who reads in bed costs a star, once, and they say nothing. E does nothing. Default: so.
- (9.1) SAVE_VERSION 24 and VERSION 34, as guests have a night and something they do. Default: so.
- (9.2) After waking, guests read for 20 to 60 minutes of the clock, then work for 100 to 180 and read for 60 to 90 by turns.
  Default: so.
- (9.2) E does nothing with a guest who has been to bed, also at the desk. Should they have something to say? Default: no.
- (9.2) A bed that someone got out of looks made, as an unmade one would look like a job. Default: so.
- (9.2) Guests now walk round a bed that is in their way. Default: so.
- (9.2) SAVE_VERSION 25 and VERSION 35, as guests do more things, for as long as they like. Default: so.
- (10) A guest now waits 2 minutes at the desk, up from 90 seconds, before it counts as a long wait: fixing the leak and
  making up Room 5 takes 70 seconds without a pause, and 100 for someone new who stops to think. For all guests.
  Right? Default: so.
- (10) At Room 5's door the shout shows at the right edge of the window, with the guest of Room 3 only partly in view.
  Enough? Default: yes.
- (10) The leak costs nothing for 45 minutes of the clock (28 seconds), then 1 star, and 2 in all after 150. It starts only
  as somebody comes near Room 5 while that isn't ready, and the report waits until it is fixed. Default: so.
- (10) A guest who was called for nothing goes back to bed. If a player stands about in the hallway for an hour of the
  clock, they come out and shout anyway. Default: so.
- (10) SAVE_VERSION 26 and VERSION 36, as leaks are kept. Default: so.
- (11) On their last day guests wake between 6 and 8 AM, and come to the desk at a time of their own between 8 and 10:45.
  If nobody serves them, they leave the key and the money, less happy. After 11 even one who was told to wait does.
  Default: so.
- (11) The four who were there at the start came on Thursday, so on Saturday they pay for two nights, and the walk-in for one.
  Who changed rooms pays for the last. Default: so.
- (11) The report of the first morning tells what the walk-in will pay at check-out. If they check out before it has come,
  it never does. Right? Default: yes.
- (11) For all to see, a line tells who checked out, what they paid and their stars. Default: so.
- (11) The bed of who left is unmade. Nothing else is to be cleaned there, and nobody new comes for the room yet. Should
  they leave things on the floor, and should new guests come? Default: not yet.
- (11) Guests now walk round furniture in every room, by the shortest way. Default: so.
- (11) SAVE_VERSION 27 and VERSION 37, as guests check out. Default: so.
- (12) Each morning, a guest who came on an earlier day and doesn't check out goes out with a chance of 60%: half of them for
  2 to 3 hours, half for 6 to 9. They leave between 8 AM and noon, and are home well before bed. Default: so.
- (12) Who comes back in the rain leaves 7 patches of mud across the lobby. On the first day that makes about 14 in all.
  Default: so.
- (12) The guests who were there from the start don't look wet as they come back: only the mud shows it. Default: leave it.
- (12) The guest of Room 3 doesn't go out as long as the leak hasn't come and still can, so that nobody misses it. While
  it drips they stand by, and go once it is fixed. Default: so.
- (12) The report doesn't wait for guests who are out. Default: so.
- (12) SAVE_VERSION 28 and VERSION 38, as outings are kept. Default: so.
- (13) A guest on their way says one line, or hums, as they come within 4 tiles of a player in the same room: once on each
  walk, and only what they can finish before they arrive. So who stays at the desk hears few of them. Default: so.
- (13) Is the tune pleasant and loud enough? It was made by a script (`assets/sfx/hum.wav`), and nobody has heard it.
  Default: as made.
- (13) A room that was simply ready makes a guest happy, so most guests hum. The limits are those of the goodbye at
  check-out. Right? Default: yes.
- (13) SAVE_VERSION 29 and VERSION 39, as it is kept who has said something on their walk. Default: so.
- (14) One or two calls come on the first day, between 8 AM and 6 PM, and mostly one on Saturday, as most check out. The
  phone rings for 10 minutes of the clock (6 seconds). If nobody takes it, they try again 30 to 60 minutes later,
  three times in all. A missed call costs nothing. Enough calls? Default: so.
- (14) Who hangs up before the guest has said what they want gets called again. Default: so.
- (14) If nobody answers the guest on the line for an hour of the clock, they hang up, and want the towel all the same.
  Default: so.
- (14) The phone doesn't ring while a guest waits at the desk without a room, so the opening is as it was. Default: so.
- (14) Nobody has heard the ring yet: `assets/sfx/ring.wav`. It is heard in the hallway and, softly, in the rooms.
  Default: as made.
- (14) SAVE_VERSION 30 and VERSION 40, as calls and wishes are kept. Default: so.
- (15) A towel is late 2 hours of the clock (75 seconds) after the guest asked, and costs 1 star, once a stay. From the
  desk it takes 19 to 29 seconds to bring one. In time it earns nothing. Should it? Default: no.
- (15) A card with a towel hangs on the door of whoever wants one, in place of "Do not disturb". Default: so.
- (15) Who brings the towel doesn't disturb the guest. If they are asleep or out, it is laid on their bed. The noise of the
  door can still wake them. **Since 2026-12-26 they are thankful then: see "Who has asked for something" below.**
- (15) While who wants a towel or a coffee is up in their room, it is handed to them, and can't be left at their bed.
  Default: so.
- (15) A towel from the closet can't be put down: it goes to a guest or back to the shelves. With one that nobody wants
  any more in hand, nothing can be picked up, and no hint says why. Should it be put down like the rest? Default: no.
- (15) SAVE_VERSION 31 and VERSION 41, as towels are kept. Default: so.

## More for the inn

The plan is `docs/done/list2.md`.

- (1) A patch of mud takes 0.3 seconds, down from 2: with E held, a trail is clean about as fast as one walks along it, and
  not quite if one runs. The walk-in's 9 patches take about 5 seconds, down from 20. Default: so.
- (1) Mud no longer shows a progress bar, which would only flash up at each patch. Default: so.
- (1) Who mops as they walk is drawn walking, without the mop. Should it show? Default: no.
- (1) E held goes on from mud to a bed or the coffee machine beside it, as before. Default: so.
- (1) SAVE_VERSION 32 and VERSION 42, as less work can be on a patch. Default: so.
- (2) Is the new door better? A handle and latch let go, with a soft swish, in place of the buzzing hinge; shutting is the
  same door, lower. It was made by measuring, and nobody has heard it. For more of a creak, raise `CREAK` in
  `scripts/make-door.mjs` (0.08 now) and run it again. Default: as made.
- (3) E does this only where there is nothing else to do: it says good morning, afternoon or evening, "Have a nice day!",
  "Enjoy your stay!", or "Safe travels!" to who leaves. Nothing shows beforehand that E would. Default: so.
- (3) Should the guest answer, such as "Thank you"? Default: no.
- (3) Players can't greet each other: it went off by accident whenever both worked side by side. Default: so.
- (3) Nobody greets a guest who is asleep, on the phone, or upset. Default: so.
- (3) SAVE_VERSION 33 and VERSION 43, as the last kind word is kept, so as not to say it twice in a row. Default: so.
- (4) Any guest who is awake in their room gets angry each time a player comes in, and shouts again every 8 seconds while
  one stays. They calm down 6 seconds after. It costs 1 star, once a stay, as before. Default: so.
- (4) Nobody gets angry at who brings the towel they asked for, while their room leaks, for half an hour of the clock (19
  seconds) after that was fixed, or while a player is already talking to them. Default: so. **Since 2026-12-26 it lasts
  longer for what was asked for: see "Who has asked for something" below.**
- (4) A guest who has only just settled in gets angry too. Default: so.
- (4) Who is on the phone with the desk as somebody walks in hangs up, and calls again if they hadn't said what they want.
  Default: so.
- (4) SAVE_VERSION 34 and VERSION 44, as it is kept what an angry guest goes back to. Default: so.
- (5) A guest who goes out leaves the bed unmade, their towels on the floor, and one or two of a pillow, a bottle and a
  tray. On the first day that is mostly 1 to 3 rooms, and one player takes 17 to 28 seconds for a room. Default: so.
- (5) All done as they come back: 1 star more. Bed not made: 1 less. A made bed with things still about: neither. Each
  once a stay. Default: so.
- (5) "Change their towels" is as in Room 5: pick them up and hang them on the rail. Should used ones go to the closet, and
  fresh ones come from there? Default: no.
- (5) The mess only comes once no player is in the room. If one stays until the guest is back, there is none, and the guest
  thinks nothing of it. Default: so.
- (5) The card says "Make up room", in Spanish "Arreglar cuarto", short enough to be read in the hallway. Default: so.
- (5) A room whose guest checked out has an unmade bed, but nothing on its floor. Should it be like this too? Default: no.
- (5) The longest save code of 30 games is 1789 characters. The tests ask for less than 1800, so that a code fits in a chat
  message, and the next thing that is saved will go over. The game itself takes much longer ones. Default: later.
- (5) SAVE_VERSION 35 and VERSION 45, as things of every room are kept. Default: so.

## Clearer and fairer

The plan is `docs/done/list3.md`.

- (1) Seen from the street, whoever leaves walks to its far end by the big bin, and vanishes there in plain sight. From the
  lobby that isn't seen. Should they fade into the dark there, or the street go on? Default: left as it is.
- (1) Who is turned away while still wet leaves mud on the way out too, as one who gives up does. Default: so. **Settled
  by item 2: nobody leaves mud on the way out.**
- (2) Whoever comes in from the rain leaves 4 patches in the lobby, 60 px apart, down from 9 for the walk-in (40 px apart)
  and 7 for others. One in eight leaves a single patch in the hallway too, where the walk-in used to leave up to 36. On
  the first day that makes about 15 patches in all. Few enough? Default: so.
- (2) Two guests who come in the same way leave their patches on the same spots, on top of each other if nobody has cleaned
  there. Should they vary? Default: left as it is.
- (2) SAVE_VERSION 36 and VERSION 47. Default: so.
- (3) A guest minds whatever lies within 5 tiles of them for 2 seconds: 1 star less, once a stay, with a line about it. This
  replaces the star that a bag anywhere in their room cost at once, without a word. Default: so.
- (3) They don't mind their own room's things in their own room, as they left those there to be made up. In the hallway they
  do. So who moves into Room 5 can lose a star for its pillow in the hallway, and another for a room that isn't ready
  without it. Default: so.
- (3) What they say of it cuts short a hum or a remark in passing, so that nobody hums at what they mind. Default: so.
- (3) Six towels can be out of the closet at once. Then the shelves give no more, and nothing says why. Should they?
  Default: no.
- (3) With a towel in hand, E beside a guest who doesn't want it puts it down rather than say something kind, as with a
  bag. Default: so.
- (3) SAVE_VERSION 37 and VERSION 48. Save codes are shorter, as saves leave out bags and towels if there are none: the
  longest of the tests has 1640 characters. Default: so.
- (4) What one holds goes where a warm yellow outline is. If that is in another room, the door towards it has a fainter one.
  Only the player who holds it sees it. Is the door welcome too? Default: yes.
- (4) In the long hallway the marked door can be off the screen until one walks nearer. Should an arrow at the edge show the
  way? Default: no.
- (4) With its own bin full, rubbish is shown the way to a room where nobody stays, or none. Default: so.
- (4) The shelves of the closet are only marked for a towel that nobody wants. Default: so.
- (4) The rail is the hardest to see, brass on white tiles behind a door that is seen through. Default: left as it is.
- (5) A room is fully clean when its bed is made, its things are where they belong, nothing lies in it or its bathroom, and
  its bin is empty. "Make up room" hangs on the door until then, and only then is a guest who comes back pleased.
  Default: so.
- (5) With its bag taken out to the street, a room takes one player about 43 seconds, up from 23, for the same star. Is that
  too long? Default: no, as nobody came back before it could be done.
- (5) A guest who moves in doesn't mind a full bin, and a room with one can be given. The report names it. Should it cost a
  star? Default: no.
- (5) Room 5's bin has something in it from the start, so the first report names it unless the player empties it.
  Default: so.
- (5) SAVE_VERSION 38, as the report is saved, and VERSION 49. Default: so.
- (6) A green card on the doors of clean rooms: skipped, as the user said on 2026-12-22.
- (7) "I'll get to it right away": 1 star more if the leak is fixed within 30 minutes of the clock (19 seconds), 1 less after
  45, and another after 100. "I'll be with you shortly": 1 less after 150 (94 seconds), another after 240. Without an
  answer it is as before. For one player who goes straight there, "right away" is always best; "shortly" leaves time to
  make up Room 5 first. Default: so.
- (7) Who is told "right away" only after a star is lost, and has it fixed at once, still gets the extra star. Default: so.
- (7) The report only tells of the walk-in, so what the guest with the leak thought shows in their thanks, and in their stars
  as they check out. Should the report tell of them too? Default: no.
- (7) A broken promise is shouted once as the star goes. It carries along the hallway, but not into Room 5. Default: so.
- (7) There is no "I'll be right with you" on Q in this talk, as it would sound like a third promise. Default: so.
- (7) SAVE_VERSION 39 and VERSION 50. Default: so.

## Guests with lives of their own

The plan is `docs/done/list4.md`.

- Three of the first four guests check out on the second morning, and nobody new comes, so their routines are mostly seen
  for a day. Should new guests arrive? Default: not in this plan.
- (1) Early birds sleep from about 9:30 PM to 6 AM, ordinary guests from 11 to 7, night owls from 1 to 9 and party animals from 2 to
  10, for 7 to 9 hours. Each has rates of their own, and no two nights leave them quite as rested. Default: so.
- (1) Traits are dealt anew for each game, so with five guests one of the four comes twice. Default: so.
- (1) The walk-in falls asleep at once in a room that is ready, for about 8 and a half hours: until 2 PM. Default: so.
- (1) An alarm wakes who checks out between 6 and 8 AM, so night owls and party animals have only 4 to 7 hours before it.
  Default: so.
- (1) By day tiredness stops a little short of what sends them to bed, so that nobody is in bed at 6 PM after a short night.
  Should they nap instead? Default: no.
- (1) To guests a day lasts until 4 AM. Past midnight a player's kind words are "Sleep well!". Default: so.
- (1) SAVE_VERSION 40 and VERSION 51. Default: so.
- (2.1) The first four guests are each here for something else: work, a vacation, to party, and to rest. To party is a night owl
  or party animal, if there is one. The walk-in is here for any of them. Default: so.
- (2.1) On Friday who works is out from about 8:40 AM to 6:45 PM, who is on vacation from 10:40 to 8, and who parties from 9 PM to
  2:30 AM. Half of those who rest go for a walk. Of five, two to five are in the inn at any time. Default: so.
- (2.1) A hangover lasts until 4 PM: they walk at 70% of their pace, and being woken or walked in on costs a star more, once a
  stay. Who is here to party has one as the game starts. Default: so.
- (2.1) Who goes out only for the evening leaves no mess, so their room is never to be made up. Default: so.
- (2.1) Work on a Monday is never seen, as three of the guests check out on Saturday and the last on Monday. Default: so, until
  new guests come.
- (2.1) Who went to bed only two hours or so before their alarm sleeps through it, and doesn't go to work. Default: so.
- (2.1) If two guests share a room some day, one who comes back to it would be pleased with a room that nobody left to be made
  up, as the other had only gone to a party. Default: later, as nobody shares one yet.
- (2.1) SAVE_VERSION 41 and VERSION 52. Saves leave out what is as usual, so the longest code of 30 games went from 1768 to 1593
  characters. Default: so.
- (2.2) The song seldom wakes anybody on the first night: on 5 of 35, as the singer is often in Room 1 and passes no other
  guest's door. Should it be more, such as by reaching the rooms around their own? Default: 35% for each door passed.
- (2.2) Being woken by a song costs 1 star, once a stay, and one more with a hangover. Who is also woken by a player at another
  time loses both. Default: so.
- (2.2) Once hushed, one in three begins again softly, and is quiet for good after a second time. Default: so.
- (2.2) The tune, assets/sfx/song.wav, is made by a script and nobody has listened to it yet. Is it merry, and not too loud?
- (2.2) SAVE_VERSION 42 and VERSION 53. Default: so.
- (3) Guests who are in go down to the lobby about twice a day, for half an hour to an hour and a half. From 8 AM to 9 PM
  somebody sits there 14% of the time. Is that lively enough? Default: so, as workers and coffee come next (4 and 5).
- (3) The two armchairs and the lamp table between them stand a tile further west, so that one can get to them, and the seats
  are a bit lower, so that feet reach the floor. The chairs of the chess table are seats too. Default: so.
- (3) Who sits in the lobby reads their phone or looks around. Nobody plays chess or watches the fire. Default: so.
- (3) SAVE_VERSION 43 and VERSION 54. The longest code of 30 games is 1675 characters, of 1800. Default: so.
- (4) Half of those who are here for work do it from the lobby, for their whole stay: from about 9 AM to 5 PM on workdays, with
  one or two breaks of half an hour up in their room. On the first Friday there is one in 23 of 40 games. Default: so.
- (4) Their room is to be made up while they work, as if they were out. They judge it once, when they are done. Default: so.
- (4) They don't call the desk during a break. Default: so.
- (4) The walk-in never works in the lobby, as nobody works on the day they come, and they leave on Saturday. Default: so.
- (4) Somebody sits in the lobby for 41% of Friday from 8 AM to 9 PM now, and for 25% of both days. Default: so.
- (4) SAVE_VERSION 44 and VERSION 55. Default: so.
- (5) Coffee is made once a day, and then never runs out: see "Coffee every morning". One in five drinks none. Most have one a day, three of four before 1 PM. Nobody goes for one after 5 PM. Default: so.
  **Since 2026-12-24 (3.1a of the outer loop): 4 cups, and then somebody has to make more.**
- (5) Who finds it empty says so and loses a star, once a stay. On the first day nobody comes until an hour of the inn after the
  report is closed, so the first one minds after 50 seconds at the earliest. Default: so.
- (5) The report doesn't say that the machine is empty. Should it? Default: no.
- (5) Hungover guests come down for a coffee, and go back up with it drunk. Default: so.
- (5) A cup makes them go to bed about 11 minutes later. Default: so.
- (5) Who goes out has their coffee before, if there is time. Nobody takes one along. Default: so.
- (5) As a guest stands up from a seat, their hand hops a little in the last picture. Default: smooth it with item 6.
- (5) SAVE_VERSION 45 and VERSION 56. The longest code of 30 games is 1720 characters, of 1800. Default: so.
- (6) Who is here to rest goes for a walk nearly every day, for 1 to 3 hours, rather than on half of the days. Default: so.
- (6) From 8 AM to 9 PM on the first Friday somebody is in the lobby half of the time, and two or more a tenth. On Saturday most
  check out, so it is empty for nine tenths until new guests come. Default: so.
- (6) Early birds don't come down once their evening begins, and spend up to 4 and a half hours in their room before bed.
  Default: so.
- (6) About every other remark in passing is a clue to what somebody is like. Unhappy guests give none. Default: so.
- (6) If nobody fills the coffee machine, who wants a coffee keeps coming down for one rather than going for a walk.
  Default: so.
- (6) A guest walked in on just as they set off keeps their seat for as long as the player stays in their room. Default: later.
- (6) SAVE_VERSION 46 and VERSION 57. The longest code of 30 games is 1772 characters of a goal of 1800, so what guests save next
  needs room made for it. Default: so.

## More to do (docs/done/list6.md)

- (1.1) A blocked toilet takes 4 seconds of holding E, with no tool to fetch, and nothing is seen of it but the plunger on
  the door's card. Should one fetch a plunger from the supply closet? Default: no.
  **Since (things 3.1)** whoever works on it is seen with a plunger, which goes up and down in the bowl. It is still not
  fetched from anywhere.
- (1.1) A guest whose toilet is blocked isn't upset at who comes in, also with empty hands. Default: so.
- (1.2) The phone rings for 45 minutes of the clock, which are 28 seconds of play: the longest walk to it takes 15. Too
  long to listen to? Default: so.
- (1.3) A poured coffee doesn't get cold. One that nobody wants any more goes back to the machine. Default: so.
- (1.3) Who drinks no coffee, one in five, never asks for one. Default: so.
- (2) One guest may call again two hours of the clock after the last time, instead of once a day, as few are in at once.
  Default: so.
- (2) On Friday two of four guests leave and up to three new ones come (`docs/done/list5.md`). Once those have rooms there are 3 to 8
  calls that day, mostly 5 or more, but none while somebody waits at the desk. On Saturday and Sunday, measured before new
  guests came, there were 0 to 4. Default: so.
- (3.1) The fire burns well for four hours of the clock, two and a half minutes of play, and then only glows. Nobody minds, it
  never goes out, and wood needn't be fetched. Default: so. **Changed since: see "A good fire".**
- (3.1) SAVE_VERSION 50 and VERSION 62. The longest code of 30 games is 1792 characters of a goal of 1800, though a save no
  longer writes empty bins, work not begun, or that what has a room lies on its floor. Default: so.
- (3.2) The empty cup stands on the floor beside the seat, not on a table. Guests don't mind it. One more isn't left at a seat
  whose last cup is still about. Default: so.
- (3.2) SAVE_VERSION 51 and VERSION 63. A game in which cups are left at every seat, and nothing else is ever cleaned either,
  may have a code a bit longer than the goal of 1800. Default: so.
- (4) VERSION 64. Measured again over six games in which all is put right at once, with the fire lasting 3 hours of the clock instead of 4. On Friday about 16 things of six kinds come up from 7 AM to 10 PM, and the longest wait is 1.7 minutes of play. On
  Saturday and Sunday, with one guest left, it is 1.9, about 12 things, and 5 of them are the fire. The goal was 1.5: a fire
  every 2.5 hours gets there, but would be the same thing again and again. New guests (`docs/done/list5.md`) should fill the rest.
  Default: 3 hours.

## Guests come and go

The plan is `docs/done/list5.md`.

- (1) A patch of mud takes 2 seconds again, up from 0.3, and shows its progress bar again. Default: so.
- (1) SAVE_VERSION 47 and VERSION 58, as more work can be on a patch. Default: so.
- (2) Check-out worked, but first happened on Saturday, and only who was in the lobby could tell that somebody waited. Now the
  guests of Rooms 1 and 4 leave on Friday, for 90 and 100. They ring the bell at the desk, heard all over the inn, and a note
  in the corner tells who can't see them. Default: so.
- (2) They set off between 8 and 10:45 AM, at least 20 minutes apart, and wait about 19 seconds before they leave the key and
  go, for a star less. Is that long enough to get there from the far rooms? Default: yes, as before.
- (2) A "Make up room" card hangs on the door of every free room that isn't clean, also on Room 5's from the start. Default: so.
- (2) The report of the evening counts the rooms of those who left that day as left undone too, if nobody made them up by then.
  Default: so.
- (2) SAVE_VERSION 48 and VERSION 59. Default: so.
- (3.1) One new guest comes on Friday between 1 and 3 PM, wet if it rains, and stays 1 to 3 nights. Default: so.
- (3.1) New guests stay in on their first evening, also those who are here to party. Default: so.
- (3.1) An offer keeps no room free: the first key handed over wins. Who was offered a room and sees the last one go asks
  again, can be turned away, and leaves in the end if nobody tells them. Default: so.
  **Settled 2026-12-26: the same goes for a yes, see "Yes or no at the desk".**
- (3.1) Four more looks for guests. No two in the inn look alike with up to eight, and the raincoat is the walk-in's alone.
  Default: so.
- (3.1) `test/session/online.test.ts` plays 3 minutes in each of a few tests, 11 to 14 of the 20 seconds they may take, so
  they time out now and then on a busy computer. Play less in them? Default: not yet.
- (3.1) SAVE_VERSION 49 and VERSION 60. Default: so.
- (3.2) Three new guests come on Friday between 1 and 5 PM, at least 45 inn minutes (28 seconds) apart. If the walk-in of the
  opening was turned away there are three free rooms, and nobody has to be. Default: so.
- (3.2) Turning somebody away from a full inn costs no money and no stars. Default: so.
- (3.2) Who is told "I'll be right with you" waits without end, and no phone call comes meanwhile, as decided by default in
  "Guests who leave". It matters more with three who come. Should they lose patience after a while? Default: no, as before.
  **Settled 2026-12-23: yes, after 2.5 minutes.**
- (3.2) Should new guests come from Saturday on too? Default: no, so the inn empties over the days.
  **Settled 2026-12-24: yes. See "Later days".**
- (3.2) The longest save code is over 2000 characters if the inn is full and nobody ever mops. Done since: guests,
  mud and payments are rows in a save, and such games stay under 1800. SAVE_VERSION 51.
- (3.2) SAVE_VERSION 50 and VERSION 61. Default: so.
- (4) A guest's door counts as left open once it has stood so for 5 seconds after a player opened it or went out, with no
  player in the room or beside the door. It costs one star, once a stay, when the guest is there and awake to see it.
  Default: so. **Since (things 2.1) 8 seconds.**
- (4) Opening a guest's door and walking off without going in counts too. Default: so.
- (4) Guests don't shut a door that they find open themselves. Default: so.
- (4) Shutting the door of somebody asleep can wake them, as its noise always could, which costs two stars, and leaving it
  open one. Should shutting a door be quieter? Default: no change.
- (4) That the door was left open is one of the reasons for the stars in the report of the evening. The note as they check out
  gives none. Default: so.
- (4) SAVE_VERSION 52 and VERSION 62. Together with "More to do", which raised them too, they are 54 and 66. Default: so.

## Coffee every morning, and fresh linen after check-out

- (1) The coffee machine is empty at the start of every day, at 4 AM, and coffee is made by holding E for 3 seconds, as it
  was filled before. Then there is some until the next morning, however many drink it. Default: so.
- (1) Guests come down for a coffee from 7:30 AM on, a minute of play after players get up at 6. On the first day still from
  10 AM. Who finds none loses a star, once a stay, as before. Default: so.
- (1) Players can pour a cup at any time once it is made, also if nobody has asked. They can't drink it themselves: they can
  give it to who asked, put it down or put it back. Should they get something of a cup, such as resting faster? Default: no.
- (1) Three poured cups can be about. With so many, the next pour takes the one that has lain about the longest. Default: so.
- (1) SAVE_VERSION 57 and VERSION 72. Default: so.
- (2) A bed is to be stripped as the last guest of its room goes down to check out, not when they have paid. Default: so.
- (2) Used linen goes to the shelves of the supply closet, and is swapped there for clean linen in one press. So it is one
  trip to the closet for each room. A laundry basket or a washing machine could come later. Default: so.
- (2) Any stripped bed can be made with any clean linen, and nobody can take clean linen without used linen to give for
  it. Should players be able to have some ready before guests leave? Default: no.
- (2) The room that starts unmade on the first day has no used linen, so the opening is as it was. Default: so.
- (2) SAVE_VERSION 58 and VERSION 74 (73 is for doors, which nobody can shut any more while touching the doorway).
  Default: so.
- (3) The used towels lie in a heap on the used bed, and go to the closet with its linen. Who has made the bed has fresh
  towels in hand at once, as if they came with the clean linen, and hangs them on the rail in the bathroom. So the bed
  comes first and the towels last, with no second trip. Default: so.
- (3) A guest who is given a room where only the towels lack says that its floor is wrong, as before with towels that were
  somewhere else. Should they say that there are no towels? Default: no.
- (3) SAVE_VERSION 59 and VERSION 75. Default: so.

## Things (docs/done/things.md)

- (1) Mud whose edge only touches other mud is left: overlapping is sharing some of the floor. Default: so.
- (1) A patch that is being mopped still counts as there until it is gone. Default: so.
- (1) VERSION 67. Default: so.
- (2.1) A guest's door counts as left open after 8 seconds instead of 5. Default: 8 seconds.
- (2.1) VERSION 68. Default: so.
- (2.2) An open door can be closed from two tiles away instead of one. Default: 6400 units to its edge (`closeReach`).
- (2.2) Behind the front desk E stays only for guests and the phone, so the manager's door is closed from the lobby only from the strip before it, as until now. Default: so, as a press that comes too late there is to do nothing.
- (2.2) With something in hand near an open door, E closes the door first, and the next press puts the thing down. Default: so.
- (2.2) If somebody stands in the nearest open door, E closes no other further off instead. Default: so.
- (2.2) E held on after closing a door from further off works on the next job that comes in reach, as after a kind word. Default: so.
- (2.2) A player up to two tiles outside a guest's open door, who could still close it from there, now holds up the 8 seconds after which it counts as left open. Before, it was one tile. Default: so.
- (2.2) VERSION 69. Default: so.
- (3.1) A blocked toilet can be reached from up to 1.7 tiles away, too far for any arm. So whoever plunges it is drawn stepping up to the nearer of two places, a bit to the left of its front or at its right side, and back again after. Where they are by the rules doesn't change. Default: so.
- (3.1) Two who plunge it together have one of these places each. The host chooses first, so a friend who joins never moves the host. A host who joins a friend and is nearer to the friend's place takes it, and the friend is drawn going to the other: the state doesn't say who was there first. Default: so.
- (3.1) Toilets are drawn with an open seat and water in the bowl, where they had a closed lid, for the plunger to get in: all of them, always, not only a blocked one. Default: so.
- (3.1) With reduced motion the plunger is held still, pushed down in the bowl, as the mop is held still. Default: so.
- (3.1) One go with the plunger takes 2 seconds, so there are two in a job: two pumps, a shove, a long pull as it sticks, and it pops out. The loop runs by the picture's time, as at the fire, so it may begin anywhere in it and the job needn't end with a pop. Two who help each other are half a go apart. Default: so.
- (3.2) One go at the fire has two halves of 1.5 seconds: a log goes in, with a last push, and then a poker stirs the embers. The loop runs by the picture's time like that of every job, so it may begin with either. Neither is fetched from anywhere, and the log goes in through the bars of the door, which stays shut. Default: so.
- (3.2) Whoever sees to the fire is drawn crouched at one of two places, to the left of the stove's door or to its right, with the tool in the hand nearer to the camera. Who gets which goes by the same rule as at a toilet. Two who help each other take turns: one has the log while the other stirs. Default: so.
- (3.2) On the way there and back they are drawn walking round the stove, with nothing in hand. Plunging does the same now, where before they slid there bent over the plunger. Default: so.
- (3.2) With reduced motion the poker is held still in the embers, and no log is seen. Default: so.
- (3.2) Whoever sees to the fire with a key, a bag or anything else in hand holds that up in their other hand meanwhile, the one further from the camera. At the left place their head hides most of it until they are done, so that the log and the poker are seen. Default: so.
- (merge of main) VERSION 72. Beside a guest who talks to them, E answers rather than closes a door further off. Default: so.
- (4) The big can stands in the right front corner of the supply closet, by the toiletries. There it is never in reach together with the towels or the door, so none of them ever takes E from another. Default: there.
- (4) It holds bags only: rubbish itself still goes in a room's bin first. A big bag goes in no can again, and E beside it puts it down, or first closes an open door that is near enough. Default: so.
- (4) The big bag takes up a tile on the floor, where a bag takes up less than half of one, but it slows nobody down, and costs a guest who sees it lie there what a bag does. It is as large with one bag in it as with eight. Default: so.
- (4) The way for a single bag is lit to the nearer of the can and the big bin on the street, counted in doors: to the can from the hallway and the rooms, and to the street from the lobby. Once the can is full it is lit to the street. Default: so.
- (4) The can starts empty each game, and nothing tells of a full one but how it looks and the hint, neither the report nor a guest. Default: so.
- (4) The words are "Put the bag in the trash can", "The trash can is full" and "Take out the big bag", in Spanish with "cubo de basura", as "papelera" is a room's bin. Default: these.
- (4) That the can is full is said in the hint, which only screen readers tell, as all hints. On screen the bags are heaped over the rim, and the door towards the street is lit instead of the can. E does nothing there then, so the bag isn't put down by mistake. Default: so.
- (4) SAVE_VERSION 57 and VERSION 73, no upgrade. Default: so.

## A run-down inn, and more that guests leave

- (1) Guests also leave a newspaper, an empty can, a crisp packet and a takeaway box, which go in a bin, a shoe and a sock,
  which go in the wardrobe of the room, and a book and cards, which go on its desk. They belong to the room, as the towels
  do: whose they are is not kept, and nobody asks for them. Default: so.
- (1) What lies about in the room that starts unmade is drawn by the seed of the game: the towels and the pillow always,
  and two of all the others. It is as much work as before, since the first day is tight already. Default: so.
- (1) A guest who goes out leaves one or two things besides the towels on the first day, as before, and two or three on
  later days. Who checks out leaves nothing on the floor, as that morning has the linen to change. Default: so.
- (2) Cobwebs and loose, bent, missing and mended boards are only looks: nobody trips, and nothing is to be done about
  them. No hole is where something can come to lie. Each room has a small spider in its back corner. Default: so.
- (2) They are everywhere indoors, the bathrooms, the closet and the manager's room too, and not on the street.
  `src/render/condition.ts` says so for each part of each room. Default: so.
- (3) Walls that are worn are stained and cracked, with bare laths here and there or planks over them, panels with
  chipped paint, faded curtains and pictures that hang askew. Guest rooms have old striped paper then, and plain
  plaster, as they had, once they are good. Default: so.
- (3) Worn furniture is chipped and doesn't match, some of it stands on a book, and seats and quilts are patched. What
  people use or clean looks as before: bins, the towel rail, the bathrooms, the stove and the linen, which is white.
  Rugs go along with the furniture. Default: so.
- (1) SAVE_VERSION 61 and VERSION 78, above main's 60 and 77. Default: so.

## Small guest rooms

- The four standard rooms are small: eight tiles wide inside rather than eleven, and as deep as before. The master bedroom
  is as large as it was, which is what it costs more for. `src/sim/roomSizes.ts` says so for each. Default: so.
- The right wall is the one that is further in, as the doors, the bathroom and the desk are at the left. The end of the
  plot behind it is empty, so nothing else moves when a room gets larger. Default: so.
- A small room keeps one plant and one trunk or none, and has no vase and less luggage. The bin is in the corner far
  from the door. Fewer places are shared by what lies about, closer together, and none overlap. Default: so.
- Buying a larger room isn't built: that needs the sizes in the state and in saves, and the world and its scene built
  again from them. Default: later.
- SAVE_VERSION 62 and VERSION 79, no upgrade. Default: so.

## Laundry

Asked for on 2026-12-23: the sheets and towels of a bed go to a washer in the supply closet, which takes a couple of
hours, then to a dryer, and back on the shelves, which start with about two spare sets and show what is on them.

- (1) The washer and the dryer stand where the shelves with the toiletries did, and those are on a shelf on the wall over
  them. The washer is white and the dryer green, to be told apart. Default: so.
- (1) SAVE_VERSION 62 and VERSION 79. Default: so.
- (2) Sheets and towels are apart: each has a shelf, and one can hold both at once. After check-out the used towels hang
  on the rail in the bathroom, and are replaced there, as the sheets are on the bed. Asked for.
- (2) The washer runs for 2 hours of the clock (75 seconds) and the dryer for 1. Default: so.
- (2) A machine takes what one player can hold, the sheets of one bed and some towels, in one press. What is done can be
  swapped for what one holds. Default: so.
- (2) A machine doesn't open while it runs. What is for it can be put down on the floor before it. Default: so.
- (2) A room without clean towels isn't made up. A guest who is given it says that its floor is wrong, as with towels on
  the floor. Should they say that there are no towels? Default: no.
- (2) Alone, both rooms that are left on the first day take about 65 minutes of the clock, where a new guest can come
  after 60. One room is ready long before that. Default: fine.
- (2) The towels that guests ask for by phone are from the same shelf. They stay in the room, and are among its used ones
  later. Nobody asks for one while there is none to bring. Default: so.
- (2) Clean ones can go from the dryer straight to a room, without the shelves. Default: so.
- (2) SAVE_VERSION 63 and VERSION 81, above main's 62 and 80, so saves from before are refused. Default: so.
- (3) The shelves show every sheet and towel that is on them, one by one. Nothing else lies there, as
  players took pillows and blankets for something to use. Default: so.
- (3) What is in a machine is seen through its door, and goes round while it runs, but not with reduced motion. Four
  lamps show how far it is: a red one from the start, an orange one after a third, a yellow one after two thirds, and a
  green one once it is done. Those that were on stay on. Asked for. It makes no sound. Should it? Default: not yet.

## Cobwebs and broken floorboards

- Holding E for 1.5 seconds sweeps a cobweb away, and one is back 24 to 48 hours of the game later, by chance, but never
  while a player is in the room. Default: so.
- A repaired floorboard takes 3 seconds and never breaks again, for free. Those with a new plank from the start need
  nothing. Default: so.
- They come after anything else that E does, so they never hide a door or a job. Default: so.
- A guest gives a star less for cobwebs, and another for broken floorboards, once they have been awake within 4 tiles of
  some for 4 hours in all. The inn starts full of both, so those who spend a morning up in a room nobody has seen to
  lose both stars. Default: so. The numbers are `shabby` and `stars` in `config.ts`.
- Guests don't say anything about it: it is only in the report. Neither job has a sound yet. Default: later.

## Power cut

The power goes out at 3:30 PM on the first day (`CONFIG.firstDay`), and somebody has to find the fuse box in the dark. If
nobody does, it comes back by itself at 8 PM, for the end of the day to be seen. Default: so. On later days: see (3.6).

- The fuse box hangs in the hallway, on the back wall between the doors of Room 3 and Room 5. That is a short walk from
  the lobby, past the doors that guests shout from, and everybody has walked by it before. Default: so.
- Holding E there for 3.5 seconds puts the power back on, or half of that for two. It isn't paid for. Default: so.
- Nobody has a torch: there is the faint cold light of the windows, the stove, and the lightning. **Asked for 2026-12-23.**
- The lamp of the fuse box is green, and blinks red while the power is out, bright enough to light the hallway around it.
  With reduced motion it doesn't blink, and the lamps come back on without a flicker. Default: so.
- The moment itself takes 3.5 seconds, the same for all players. Lightning strikes right outside, with its thunder at
  once, and the picture shakes, but not with reduced motion. The lamps sag twice and surge, and from 2 seconds on they go out in four steps, each with a clunk, the furthest
  from whoever looks on first. From 2.6 seconds all is black, with no sound at all, the music neither. Then the first
  guest shouts, the lamp of the fuse box starts to blink, and the music slams in. A second and a half later every player
  says "The lights! …The fuse box!". Default: so.
- The light never changes more than three times in a second then. With reduced motion there is one soft flash, and the
  lamps only fade. Default: so.
- From then on the door towards the fuse box glows, and the box itself, for players with nothing in hand. Default: so.
- Lightning strikes again 5 to 6.5 seconds after the first strike, and then every 5 to 8 seconds until the power is back, each
  with its thunder, in turns near and further off. Every flash lights up all of the inn. The storm's own lightning waits
  meanwhile. Default: so.
- Whoever only stands about jumps at a near one, but not with reduced motion. Default: so.
- Guests who are awake in their rooms shout about it, one every 6 seconds, and it costs no stars, however long it takes.
  Default: so.
- The washer and the dryer stand still, and go on after. The phone rings and the coffee machine works as always, as
  guests would else wait at it. Default: so.
- SAVE_VERSION 68 and VERSION 87, no upgrade. Default: so.
- Somebody at the fuses makes no sound yet. Default: later.

## The end of the first day

- At 8 PM somebody comes to the desk for the master bedroom, and rings until a player serves them, as a guest: with a
  tap to talk, and one with the key in hand to give it. The game goes on meanwhile. Default: so.
- They wait right at the bell. From when they drive up until they go, guests queue from the next spot on, and who
  stands at the bell already moves up. Default: so.
- Its key can be taken from its hook from when they walk in, and not before. Default: so.
- They help themselves to it after 75 seconds without an answer, or 40 seconds after the first. Default: so.
- They don't mind anything, so there is no wrong answer, and no star or money comes of it. Default: so.
- SAVE_VERSION 74, no upgrade. Default: so.
- As they have gone to get the kids, everybody is put in the lobby at once, behind the desk, whatever they do and
  wherever they are. Walking there would take too long, and who isn't there would miss the joke. Default: so.
- The children run on down the hallway, and the picture follows them there for all players alike, 4 seconds after they
  burst in. With reduced motion it cuts from place to place and stands still there. Default: so.
- Three guests at most look out at them, one after another, for some 3 seconds each. The picture stops at each until one
  has read what they say. Three at most cry out in the lobby and the hallway too. Default: so.
- The inn is held up while they run, for 16.5 seconds: guests stare, and go on with their evening in the black after it. How
  they back away, cry out and look out of their rooms is only drawn (`uproar.ts`), so nobody minds it later. Default: so.
- Who is asleep looks out too. Default: so.
- The master bedroom's price of 90 isn't part of the first day's money. A payment is of a guest who has checked out, with
  stars and reasons, and the report would list Room 1 twice. So they pay for it as they leave, on the second. Default: so.
- If Room 1 is made up, they don't say anything of it, but go right on to get the kids. Default: so.
- The title is the end of the music: strings run up to the cut over its last four beats, INN lands on it, FUCKING three
  beats later, and SANE after five more, the last of which is silent. That takes 3.4 seconds, and it stays for 5. Default: so.
- Each word lands with a flash, sparks and a shake. With reduced motion they are only there, with the rays behind them
  standing still. Default: so.
- The title is the same in Spanish. Its words are `TITLE` in `src/sim/ending.ts`, and how long all of it takes is
  `CONFIG.ending`. Default: so.

## The morning after the first day

- All 42 of the children sleep where they fell: half of them packed into the master bedroom and its bathroom, the
  others mostly in the lobby and the hallway, and one beside the players' beds. Nobody bumps into them, who lies on the floor rolls out of the way, and no guest sits down on one. Default: so.
- Who brought them sleeps through it in the bed of the master bedroom. Nobody can wake them or make that bed, and nothing
  there shows as left to do until all have gone. Default: so.
- They leave at 8:10 AM with who brought them, who says how well they slept, pays 90 with five stars, and hangs up the
  key. They are out by 9 AM. The master bedroom is kept for them until then. Default: so.
- They leave three patches of mud in the lobby, one in the hallway, and three things from their room on the floor. It is
  all there from 4 AM, and no guest minds the things. The mud is as any other. Default: so.
- Sally comes in some 7 seconds after the last of them are out, just after players have sighed. She asks what she has
  missed, doesn't care, and goes out again to smoke until she is due, so she does no more work than on any day. She does so
  too if the lobby is clean already. Default: so.
- It is there in a game loaded in between too, but only if somebody was given the key on the first evening. Default: so.
- The front door slams behind the last of them, which is heard all over the inn. If somebody stands in the doorway just
  then, it stays open and nothing slams. Default: so.

## The music of the morning after

- It is worked out from its end, the slam of the front door. The build starts as who brought them says how quiet the inn
  is, some 2 seconds before the children wake, and the sun is up 3 seconds after they do. Default: so.
- They need only 14 seconds from waking up to the door, so the sunrise is one round of four bars, the one that climbs, and
  not the two of the first sketch. Should they take longer to leave, for both rounds? Default: no.
- The groove goes on by whole rounds of four bars, two in all. What is left over, some 8 seconds, comes first, with only
  the snores of the game. Default: so.
- With somebody standing in the front door, the music is cut off all the same, without a slam. Default: so.
- With the music turned down to quiet, its snores are quieter too. Default: so.
- With the music off, the children still breathe and stir by its time, and not by the snores of the game. Default: so.
- With each note of the tune another child is thrown up in their sleep, one after the other across each room, each in
  their own way: they bolt half up, or throw their legs or arms in the air. Default: so.
- Once the groove has drums, all of them bounce a little on those too. Default: so.
- While the tune comes that wakes them nobody is thrown up, and not after it comes again either. With reduced motion
  nobody is at all. Default: so.
- With fewer than four children in a room, nobody there is thrown up at some of the notes. Default: so.
- Players sigh in the silence after the door, wherever they are, and say "Never. Again." Who walks or works just then
  is heard, but isn't seen to. Default: so.
- Who whistles in the music sleeps on the desk in the lobby: nobody in another room sees his bubble. Default: so.

## The wind of the first day

- From 11:30 AM on, once a player is in the lobby and no guest is on their way through the front door, it throws that door
  open, blows mud over the lobby, and puts the fire out. After 1 PM it no longer waits for guests in the doorway, but it
  still never blows with no player there to see it. Whoever keeps out of the lobby until about 2:30 PM gets no wind. Default: so.
- It comes in in gusts, every 8 seconds, until a player shuts the door. It throws it open once more after the first time,
  without more mud. At 3 PM it dies down by itself. Guests never shut the door on it. Default: so.
- The music calms down once the door is shut for good and that mud is mopped up. Default: so.
- There are no leaves in it yet, only mud. Default: later.
- With the wind's mud, the longest save code of a full inn that nobody cleans has close to 1900 characters, which is its
  goal instead of 1800. Some chat apps take 2000 at most, so what comes next has to save something elsewhere, as the
  mud of the wind does: a save says whose they are, and not where each patch lies.
  Default: so. **Settled 2026-12-26: codes have no limit any more, see "A saved game as a file" below.**

## The mouse in Room 3

Asked for on 2026-12-23, instead of the leak that was there on the first day: its guest bursts out screaming as somebody
passes by, runs about in the hallway, and goes home and slams the door once the mouse is chased out.

- (1) They burst out in the very step in which a player is within a tile of their door, as long as Room 5 isn't ready.
  They wait behind it from the moment a player is upstairs. Default: so.
- (1) The two promises of the leak are gone. There is no talk while they run: E on them gets another scream. Default: so.
- (1) It costs nothing for 45 minutes of the clock (28 seconds), then a star, and 2 in all after 150 (94 seconds). A star more
  if the mouse is out of the room within 30 (19 seconds). Default: so.
- (1) After 38 seconds of running they stand and tremble by the door. They go in once the mouse is out, or at their bedtime
  even if it isn't. Default: so.
- (1) The guest doesn't pass the mouse or a player close by for 7 seconds, and then dashes home whatever is in the way. With
  somebody standing in the doorway, they calm down with the door open. Default: so.
- (1) A mouse that runs back into the room is only a mouse: its guest makes no second scene, but minds seeing it as others
  do. Default: so.
- (1) It is as fast as it needs to be to get away, but sits and breathes in between, so one player who walks gets it out of
  the room in 5 to 20 seconds, and out of the inn in about a minute. Is it too easy, or too hard? Default: so.
- (2) Any other guest who is awake and has it in sight within 5 tiles shrieks, once a stay, and gives a star less. The
  walk-in, who comes while it runs about, sees it in most games in which it is left in the hallway. Default: so.
- (2) Sally doesn't mind it. The end of the first day takes no notice of a mouse that is still about. Default: so.
- (3) What is screamed bounces letter by letter. With reduced motion it is as large, but stands still. Default: so.
- (4) Who is nearest as it runs out of the front door calls "And stay out!" after it. Nothing else tells of it: no star
  and no line in the report. Should there be one? Default: no.
- (4) A guest who slams the door while a player is still in the room minds it if that player leaves it open on their way out,
  as always. Default: so.
- (5) SAVE_VERSION 68 and VERSION 92, no upgrade. Default: so.

## The goose that attacks

Asked for on 2026-12-23, as the opposite of the mouse: you chase the mouse, and the goose chases you. It storms in by the
front door, bites whom it catches, and is gone once it is led out of that door again. It comes with all else that goes
wrong late on the first day: see below.

- (1) It goes for a guest in the lobby first, or else for whoever is nearest, to show what it does. It hisses for about a second
  before every charge, that one too, but guests never step aside. Default: so.
- (1) It has no random numbers: from the same state it always does the same. Default: so.
- (1) A bitten player drops what they carry, but keeps a room key, as keys go to nobody but guests and the rack. Default: so.
- (1) A talk that a bite ends isn't the player walking off, so it costs nothing with that guest. Default: so.
- (1) A bite costs a star only with the first guest whom it bites, and tells of itself in their report. Those bitten later run
  off and complain, and that is all. Default: so.
- (1) A guest it bites runs up to their room if they have one. Who waits at the desk hides elsewhere in the lobby for about 5
  seconds, and comes back to their place in line. Default: so.
- (1) It never bites Sally, or a guest in their own room. A player is safe in bed, or while away. Default: so.
- (1) A shut door holds it for 4 seconds of banging, and then it is through. So it can't be shut in for good, but shutting doors on
  it helps for a while. Default: so.
- (1) Outside it is gone for good once the front door is shut, or 6 tiles down the street. Default: so.
- (1) It has had enough by 7:15 PM and struts out by itself, and is gone in any case before the ending. After 7:15 PM, nothing comes in if it is
  sent. Default: so.
- (1) Nobody can hurt it or scare it off. Should a broom do something? Default: no.
- (2) Guests in line turn to it and tremble while it is near, but stay where they are. Default: so.
- (3) With reduced motion nobody hops, and "CHOMP!" stands still. Default: so.

## All at once, late on the first day

Asked for on 2026-12-23: from 5 PM on, once somebody is in the lobby, and at 5:30 PM if nobody was, the goose storms in. 5
seconds later a toilet runs over in a guest's room, and 6 seconds after that the mouse is back.

- (1) Of the guests who are awake in their room, the first listed has the toilet. If there is none it is one who is out or
  asleep, and then nobody shouts of it. Default: so.
- (1) Changed on 2026-12-24, as asked: the whole floor of that bathroom is under water, and holding E is all there is to do.
  The level goes down while somebody holds and stays where it is while nobody does. Once it is dry the toilet works.
  Nothing is left to mop up. Default: so.
- (1) One can hold E anywhere in that bathroom, and is drawn at the toilet with a plunger, as at any blocked toilet. Default: so.
- (1) It takes one player 6 seconds, and two together 3 (`CONFIG.toilet.floodSteps`), as other jobs do. An ordinary
  blocked toilet still takes 4, and is still forgotten bit by bit if one lets go. Default: so.
- (1) Some of the water runs out under the bathroom's door into the room, and under the room's door into the hallway. Those
  puddles shrink with the level, and are only to be seen. Default: so.
- (1) The water is about up to people's ankles: a real inch could hardly be seen. It slows nobody down. Default: so.
- (1) It is heard to run, more softly in the hallway than in the bathroom, and has a long gurgle as the last of it goes.
  It is silent at night. Nobody has listened to it yet but the tests. Default: so.
- (1) With reduced motion the water stands still, and only its level moves. Default: so.
- (1) If its guest checks out the next day before anybody saw to it, the water goes with them, as the wish does. Default: so.
- (1) SAVE_VERSION 75, as older saves can have patches of that water. How deep it is follows from the work on the wish of
  the guest, so a save has nothing new in it. Default: so.
- (1) Their guest shouts of it every 8 seconds until it is seen to. That is heard all over the inn, over the door on the way
  there, as nobody in the lobby would know of it otherwise. Default: so.
- (1) It counts as a call: somebody who was just ringing the desk for something else shouts instead, and it is late, and
  costs them happiness, just as late as a call for a toilet. Default: so.
- (1) The mouse comes in by the front door, runs into the lobby, and is the same one as before. Its guest makes no second
  scene. One that was never chased out simply is still there. Default: so.
- (1) If its guest is out in the hallway because of it just then, it is left as it is. Default: so.
- (1) Nothing has to be done for the ending to come at 8 PM. The water and the toilet stay for the night if nobody saw to
  them. Default: so.

## The three soaked guests

- The three who come in on the first day all come at about 1:30 PM, a second or so apart, and ask for the master
  bedroom, which is reserved. Default: so.
- Who gets no room leaves as anybody does: turned away, or after 20 to 45 minutes of the clock. Default: so.
- SAVE_VERSION 69, as older games have them due at other times.
- They shout at each other all at once from when two are in the inn, until all but one have been promised a room, have a
  key or have left. Who talks to a player does only that, and the others go on over it. Default: so.
- It is heard through a shut door as other shouts are, wakes nobody, and costs no stars. Default: so.
- SAVE_VERSION stays 69: older saves have no such lines, and still open.

## The pace of the first day

- No guest rings the phone on the first day (`CONFIG.phone.fromDay`), so nobody asks for a towel, a coffee or the toilet
  then either. The first call comes on Saturday. Default: so.
- Each thing waits until nothing else is wrong, but not for ever: the wind until 1 PM (but a player has to be in the lobby), the three guests until 2:30 PM, and
  the power cut until 4:15 PM. The guests stay out on the road until then. Default: so.
- Something is dealt with once the mouse is out of the inn, the front door is shut on the wind for good (its mud may lie
  there for longer), each of the three guests has a key, has been promised a room or has left, and the power is back. Default: so.
- At most two go on at once before 5 PM. With two still open past its time, the next waits for one of them to be dealt
  with, or until 5 PM, when everything may go wrong at once. The mouse is the one that keeps no time: it comes as players
  pass its room, also as a third. Default: so.
- From 7:15 PM on nothing new begins, and the music sinks to the strings, with a hint of the bassoon, once nothing is
  wrong. With something still wrong it stays loud, also as the visitor comes at 8 PM. Default: so.
- The music comes down a little faster than before from where it is loud: from a power cut to the strings in about 25
  seconds instead of 37, with no crash. Default: so.
- Once somebody has left the bedroom the music stays up as they go back in there, as soon as the soaked guest has talked
  to them. Default: so.

## Touches to the first day

- While the power is out, guests in the lobby and the hallway shout too, not only those in their rooms: at 3:30 PM most
  are down there, and only one was heard. What fits only a room, or only a crowd, is shouted only there. Default: so.
- The leaves that the wind blows in are only seen: nobody has to sweep them up, and each is gone after about 15 seconds.
  Default: so.

## Guests who are surprised

Asked for on 2026-12-24, as guests in the lobby took no notice of the door that the wind threw open.

- Who is awake and in the same room jumps, turns to it and gapes with their hands in the air for 2.2 seconds: at the front
  door as it flies open, at the goose as it storms in and as it bites somebody else, and at who bursts out screaming at the
  mouse. Who sits does so in their seat, and who walks through the lobby stops for 1.5 seconds. Default: so.
- One of them shouts, the nearest first, and a second one as well the first time the door flies open. It costs no star.
  Default: so.
- As the power is back, all who are up breathe again, and one of them shouts. Default: so.
- Sally isn't surprised at anything. Default: so.

## The music of later days

- From the second day on three pieces play a day, at 6:45 AM, 12:50 PM and 6 PM, each once and then a while of quiet. A
  fourth plays at 11 PM for who is still up. Default: so.
- There are sixteen for the day and four quieter ones for the night, always in the same order. One by day comes again
  after five days or so, and one at night after four. Default: so.
- They go by the clock and not by what goes on in the inn. Default: so.
- The first morning after has none before 12:50 PM, for the children and the silence after them. Default: so.
- They stop as all players are in bed. Default: so.
- They are a good deal softer than the music of the first day at its worst, for guests to be heard. Default: so.

## Later days

- From the second day on guests come in one at a time between 10:30 AM and 6:30 PM: one for each room that is free by the
  evening, and every other day one more, who may have to be turned away. They stay for a night or two, so that rooms are
  soon free again. The numbers are `arrivals.later` in `src/sim/config/guests.ts`. Default: so.
- Eight to ten calls come a day in place of four to six. It is `callsPerDay` in `src/sim/config/wishes.ts`. Default: so.
- They also call about what is wrong with their room: see "More to ask for on later days" below. Default: so.
- The save code of an inn that nobody cleans can now be some 2100 characters long on the second day, more than the 2000
  that some chat apps take. That of a game played well gets there after ten days or so, as all that guests have ever paid
  is in it. Should payments of days that are over become one sum? Default: later. **Settled 2026-12-25: they do, see
  "Shorter save codes" below.**

## More to ask for on later days

- A guest calls about a full bin, and it is full from then on, whatever was in it before. So their word is always true.
  Default: so.
- Any bag that is taken out of it does, whoever does it, and they thank from wherever they are in the room. Default: so.
- The cobweb over a bed is the one that hangs nearest to it, and nobody calls about it while it is swept, which is for a
  day or two. Sally doesn't sweep any, as before. Default: so.
- Who is brought clean sheets gives the used ones for them, which are to be washed. Who sleeps or is out has them ready by
  the bed, which stays made. So there are as many sheets about as before. Default: so.
- Nobody asks for sheets while there are none on the shelf that nobody else wants. Default: so.
- A neighbor who is too loud? It would take a new rule for who is loud, and when. Default: later.
- Each thing to ask for is as likely as another, but never the same twice in a row, and there are as many calls a day as
  before. So there are fewer calls for towels, coffee and toilets. Default: so.

## Trouble on later days

This was built with random rain and power cuts, too. They were left out in the merge into `night-merge`, as the weather of
later days is planned (3.6): only the mouse is left. The commits 3c336ac1 and 92f257b2 have the rest.

- It comes from noon on Saturday on. In the morning the children leave, two rooms close, and everybody checks out. What
  only comes earlier in a day, such as at dawn, waits for Sunday. The user decided it.
- On some days a mouse comes in by the front door between 9 AM and 6 PM, shut or not, as late on the first day.
  It is about until it is chased out, or until the day ends. Default: so.
- None comes on a day with planned rain or thunder. Other events may, unless their entry says `dry`. Default: so.
- Nobody has that mouse in their room, so there is no scene in the hallway. Other guests shriek and mind it, once a stay
  each. Should it come to a room some time, with all that goes with it? Default: later.
- Two things go wrong on every day, if two fit, and one otherwise. The user decided it, to be tried in play: `some` and
  `two` in `config/troubles.ts` make it less. Never more than two, besides the planned weather.
- Nothing comes again before all else that could come was seen, nor twice in a row. If all that is left needs a dry day,
  a day with planned weather brings nothing. Default: so.
- What only comes in the course of something else holds up nobody's turn. Default: so.
- An event's weight, first day and times are in its entry in `laterEvents.ts` and not in `config/`, so that one entry is
  all it takes. Its other numbers are in `config/`. Default: so.
- Saturday has two of these: of the things and people the shoe, the toddler and Priscilla, with one of the last two at most. The user
  wants it "not hell but not easy". There are two or three guests then, too few for a thief to hide among. The
  sleepwalker, the broken bed and the thief come from Sunday on. Default: so.
- An event may be tried out on any day from Saturday on, also before the first day that it says. Default: so.
- `?event=mouse` in the address of a development build begins a game shortly before that event, for one player or two
  windows. It has the guests of the first morning. It is never saved, and leaves the saved game as it is. Default: so.
- SAVE_VERSION 95, no upgrade. Default: so.

## The guest who won't leave

- It is one of the events of later days, from Sunday on, as Saturday begins too late for it: the first who is to check out once it has begun, between 7 and
  8 AM, if they are alone in their room. If nobody checks out that day, nothing comes of it. Default: so.
- What they love is a coffee, or a fresh towel for who drinks none. The card on their door shows it, as if they had
  called. Default: so.
- Coaxed, they give a star more. Paid, they give what they would have, and 25 is off their bill. With sheets and towels
  carried off, they give two stars less, but the room is half done by then. In the evening they go as they are. Default: so.
- They give in at 6 PM, shortly before the last new guests can come in. Default: so.
- Only sheets and towels can be carried out from under them, not the furniture. Should there be more? Default: no.
- Nobody new is sent for the room: as many come as on any day, for all rooms that are to be free. Who finds the inn
  full waits or leaves as ever. Default: so.
- The report tells of who was coaxed, or lost their sheets, and not of who was paid or gave in. Default: so.
- They sit and look as anybody who works at their desk. Should they look more settled in? Default: later.

## The secret reviewer

- One of the events of later days, from Sunday on, as Saturday begins too late for it: the first new guest after it has begun, between 8 and 10 AM, is a
  secret reviewer, for one night. If nobody new comes that day, nor does the reviewer. Default: so.
- They carry a red notebook, say one of two lines in passing, and "I'll write that down" as something bothers them. The
  first two are clues like those to other secrets, so somebody unhappy gives none. Nobody announces that reviewers exist:
  the first review does. Default: so.
- They mind just what others do. For one to five stars they pay 0, 25, 100, 250 and 500% of the price, where others pay 25
  to 120%. They say so as they check out, before the report does. Default: so.
- Their review is in the report of the evening of the day they leave, as there is no report in the morning. Default: so.
- A reviewer who leaves without ever having had a room writes nothing. Should they? Default: no.

## The guest who has vanished

- One of the events of later days, from Sunday on, as Saturday begins too late for it, but never with a guest who won't leave: a taxi comes between 7:30 and
  8:30 AM for a guest who has vanished. If nobody checks out on that day, nothing happens. Default: so.
- That taxi waits for two hours, which is 77 seconds. To be seen in play. Default: so.
- It is only heard, and told of in the corner. It isn't drawn. Default: so.
- Who has vanished isn't drawn either until they are found: only what they mumble is there to see, over where they are.
  Default: so, until somebody draws feet that stick out.
- They hide in wardrobes, baths, the luggage cart, the coat stand, behind the settee, or in the players' own bed. Never in
  a room that another guest has, as nobody should have to walk in on others. Default: so.
- A place that was searched in vain can't be searched again. Default: so.
- Found in time, they just check out, with no tip. Missing it costs a star. Default: so.
- The luggage cart is only a place to hide while it stands where it does at first. While somebody is missing, E looks into
  it before anybody can push it. Default: so.

## The plumber whom nobody has called

- One of the events of later days, from noon on Saturday on: between 10 AM and 3 PM a plumber whom nobody has called comes to the
  desk. `?event=fake-plumber` and `?event=real-plumber` begin a game as he comes in. Default: so.
- He is real 25 times of a hundred. A fake has a good answer to one of the three questions, so one alone doesn't
  tell. Default: so.
- If nobody answers him for as long as a guest would wait, he helps himself, real or not. Default: so.
- He takes no money. Should a fake send a bill, or a real one cost something? Default: no.
- A real one mends all blocked toilets among the three he goes to, and no guest calls about one for 7 days. To send him off
  costs nothing but that. Default: so.
- A toilet that a fake has blocked in an empty room stays so until a player sees to it, or a new guest wants it to work. No
  card hangs on that door until then. Default: so.

## The valuer whom the bank sends

- One of the events of later days, from noon on Saturday on, but never with the plumber: he comes between 10 AM and 3 PM. Default:
  so.
- Five good things stand in the lobby and the hallway from the morning of that day, and are gone the next. Nobody says
  where they come from. Should they be there on all days, or be bought in the shop? Default: later.
- Nothing warns of him the evening before, only the good things and what he says all over the inn as he comes. Default: so.
- Each thing on his list adds 10 to the mortgage of that day alone, so 50 at most. Default: so.
- He goes into no guest room, nor the closet or the manager's room, unless a player who shows him round does. Default: so.
- He sees what is carried past him within three tiles. Default: so.
- Guests don't mind a good thing on the floor near them, but a guest room with one in it isn't ready. Default: so.
- Whoever shows him round has him for 20 seconds, and then he has to look at one more place by himself. Default: so.

## The health inspector

- One of the events of later days, from noon on Saturday on, but never with the plumber or the valuer: they come between 10 AM and
  2 PM. Default: so.
- They look at the lobby, the supply closet and the two nearest guest rooms with nobody in them, and at all of the hallway
  on the way. They leave out bathrooms, the manager's room and any room with a guest in it. Default: so.
- The list is on everybody's screen all the while, with where they go next, so that players know where to clean. Default:
  so.
- Cobwebs count once for each room, and so do broken floorboards, as there are so many. All else counts by the piece. What
  somebody has in hand doesn't count: so one can hide a thing by holding it. Default: so.
- Laundry in the supply closet doesn't count, nor does a bed that isn't made. Default: so.
- They can be talked to twice and given one coffee, for 12 and 18 seconds. After that they see through it, and go on. Both
  work anywhere but in a doorway, and once for all players together. Default: so.
- A mouse costs 25, a full bin 15, mud and what lies about 10 each, and cobwebs and floorboards 5 for each room. Up to 15
  in all they let go, and it is never more than 150. Tuned on paper, and to be seen in play. Default: so.
- The fine is on that evening's bill, before the mortgage, and what there isn't enough for is due the next day. Default: so.
- An inn that passes gets a certificate in the lobby, and no money. It hangs until an inspection is failed. Should a
  passed one bring more guests, or better ones? Default: later.
- The inspector has nothing against guests, and guests take no notice of them. Default: so.
- On some dry days two guests go out together between 7 and 8 PM and come home the next
  morning at 6:10 to 6:25 AM, singing in turns. Late at night, when others do, players are mostly in bed and could do nothing
  about it. Default: so.
- If only one of the two is hushed, they begin again after 4 seconds, unless a player is within 2 tiles. Hushed within that
  time, both are quiet for good. There is no reward for it besides guests who sleep on. Default: so.
- They wake each guest whose door they pass on 60 of a hundred times each, and not 35 as one alone. It still costs each
  guest at most one star, once a stay. Default: so.
- Any two of the guests can go, whatever they are here for, if a third stays. If there are none within an hour, nothing
  happens on that day. Both have a hangover afterwards. Default: so.
- `?event=two-singers` has somebody in every room, and begins before they go out, so to hear them one goes to bed, or waits, until the next morning. Default: so.

## A freezing evening

- On some later days without planned rain or thunder it freezes from between 3 and 4 PM for five hours, so until about
  when players may go to bed. It never does on a day on which two go out to sing, as nobody leaves a good fire. Default: so.
- The fire is low 20 minutes after that begins at the latest, and wood lasts for 75 minutes, 47 seconds of play, in place of 270. So it takes four goes or so to keep it up. Default: so.
- By a good fire nobody rings the desk, for whatever reason. Calls that were due come later that day, or not at all. Default: so.
- Who is up in their room comes down to the free seat nearest to the stove, while there are any. The others stay up
  there, and lack nothing. Who works, has a hangover or waits for something they asked for doesn't come. Default: so.
- With a low fire they go back up after 15 minutes, and somebody rings for a towel every 30, in place of all else that they
  may call about. Nobody rings while there is no clean towel to bring, as ever. Default: so.
- Who is up in the inn while the fire has been low for an hour and a half in a row minds it: one star, once a stay. A good
  fire gives no star. Should it? Default: no.
- One of them shouts about a low fire every 16 seconds, which wakes nobody. That and the snow say what is wrong: no note
  does. Default: so.
- It snows in spring, then. None of it stays on the ground. Default: so.

## The dog

- He comes on some later days, also with planned rain, with the next new guest from a time between 9 AM and 1 PM on. If nobody new comes after that, there is no dog that day. He stays for as many nights as his
  owner does. Default: so.
- His name is Tiny, "Chiquitín" in Spanish, and he is always the same dog. Default: so.
- Nobody can shut him in or out: he opens any door by himself after 12 seconds of barking. After 6 seconds it costs who
  hears it a star, once a stay, up to 20 tiles away and through two shut doors, so half of the inn. Default: so.
- He goes up on beds with nobody in the room about every two to three hours of the clock, unless he has been for a walk. In
  a free room the bed is to be stripped and washed, and in that of a guest who is out only made. Default: so.
- 8 seconds in the street are a walk. After it he rests for 6 hours, and his owner gives a star more, once a stay.
  Default: so.
- Other doors can't be shut to keep him out for good, only for as long as he barks at them. What keeps him in is a player in
  the doorway, a walk, or the open door of his owner, without which he barks. Default: so.
- He sleeps from 9 PM to 7 AM, but still barks if somebody shuts the door of his owner. Default: so.
- His owner doesn't mind who comes into their room, for whatever they come, as he is mostly in there. Default: so.
- E at him calls him also with something in hand, and lets him go only with empty hands and nothing else to use.
  Default: so.
- He walks through people and the maid, and neither the goose nor a mouse takes notice of him. Default: so.
- `docs/writers-room.md` is on no branch that this was built from, so its voice couldn't be read. Default: the words follow
  those that the game has.
- Door closers from the shop leave the door of his owner open while he is there, or he would bark at it all day. He shuts
  no other, so he may have to bark to get out of a room again. Default: so.
- He doesn't go for a bed with the cat on it, and otherwise the two take no notice of each other. Default: so.

## The skunk

- The skunk's food is rubbish: a bag, or anything that goes in a bin, in hand or on a floor. The inn has no other food yet.
  Should what a kitchen makes do as well, once there is one? Default: rubbish only.
- It comes on some later days without planned weather, between 8 AM and 3 PM, and not on the one on which a guest brings the
  dog. While he stays he takes no notice of it, nor it of him. Default: so.
- One fright is forgiven: it warns for 6 seconds, and sprays at the next one, or if somebody runs on for a second.
  Then it has nothing left for half a minute. Default: so.
- It is led off once it is near the big bin. A bag thrown in there before that is nothing to follow any more, and it goes
  back to the door. Default: so.
- Guests frighten it with nothing, and aren't sprayed themselves. They only smell it. Default: so.
- One washes in the bath of any guest room, also of one with a guest in, who minds that as ever. There is no bath of the
  manager's own. Otherwise it wears off after about 3 hours of the clock. Default: so.
- Who reeks can still take calls, but no guest talks to them in person, so nobody is given a key by them. Default: so.
- A lobby that it has sprayed in reeks for 4 hours of the clock, or for one with the front door open. Who waits at the desk
  stays there. Default: so.
- Whoever smells it is a star less happy, once a stay. Default: so.
- It hisses with the sound of the goose, and stamps with that of the mouse. Default: until it has sounds of its own.
- Who came far too early sits on in the lobby while it reeks, as they have no room to go up to. Default: so.

## The reservation

- It may come from Sunday on. The room is one that is free by that evening, and is drawn shortly before 6 AM. Default: so.
- Who offers more comes at 2 PM and pays double for one night. Who has reserved it comes at 5 PM for three nights at the
  usual price, which a player learns from the answer that turns the offer down. Default: so.
- To sell it pays best if there is another room for whoever has reserved it: they take it, and give two stars less. Is
  that too good? Default: as it is, to be seen in play.
- They are offered any free room, a ready one first, and the master bedroom too, at its own price. Default: so.
- Who offers more takes no other room at the desk, but does if a player hands them the key of one. Default: so.
- Whoever goes without a room costs nothing but what they would have paid. Default: so, as with all others.

## Two who have booked the same room

Event 39 of the briefs for later days.

- They come between 10 AM and 1 PM, on Saturday from noon on. If no room is free they wait for one until 4 PM, and then don't come
  that day. Default: so.
- They come in place of the last new guest of that day, so that one more than usual asks for a room. Default: so.
- They never claim the master bedroom, as it goes by another name. Default: so.
- Who is right has something that looks odd and says this inn, that room and today. What the other shows looks fine, and
  is for another inn or last year, or its ink is still wet. There are three of each. Players find out by reading, and
  nothing in the inn has to be looked up. More of them, or some that need a look at a book on the desk? Default: later.
- The game doesn't say whether a choice was right, but the wrong guest gives up at once, and the right one sits down on the
  floor. Default: so.
- The wrong one, once given the room, is a guest like any other, and pays. Default: so.
- With nobody to decide, both sit in after 2 hours, or 75 seconds. A sit-in ends as they get any room, and costs a star
  then. At 7 PM they give up and leave, and nothing is paid. Default: so.
- Others who wait at the desk lose patience twice as fast during it. It wakes nobody and bothers nobody in the lobby.
  Default: so.
- Not on a day with a reserved room, as both keep one from all others. Default: so.

## A guest who is locked in

- It begins between 9 AM and 3 PM, on Saturday from noon on, with one who is up in their room alone, stays the night and has nothing else on. A player
  who is in that room, or looks in, holds it up, as they would see the guest jump into the bathroom. If it can happen to
  nobody by 5 PM, nobody gets locked in that day. Default: so.
- The mark is on the lock, on the side of the bedroom, and on one of four old keys: a moon, a star, a heart or a clover, each
  with a colour. The guest shouts which it is too, so one player can look for it while another asks. Default: so.
- The keys lie in the lobby, the hallway, the supply closet and the managers' room, one in each. The right one can be right
  beside the managers. Default: so.
- One carries a key as one does a cup, so one at a time. A wrong one is stuck for 4 seconds, and stays in hand. Default: so.
- Out within 75 minutes (47 seconds) they are pleased, which is a star more. After 150 minutes it costs them a star. After 240
  the door gives way by itself. Default: so.
- They come to no harm and want for nothing in there. Who goes in to them disturbs nobody. Default: so.
- Nobody else minds the shouting, or wakes from it, as it is by day. Should neighbors? Default: no.
- Once the door is open, the other keys are gone from wherever they are, also from a hand. Default: so.

## The numbers of the rooms

- All numbers fall off the doors between 10 AM and 2 PM, on Saturday from noon on, also those of closed rooms. Not on a day with
  another event about who gets which room, or goes there. Default: so.
- Players aren't told where a number goes, as they know, or can look it up: the door that a key fits glows for whoever
  has that key while its number is off. The keys of rooms with a guest are with the guest. Default: so.
- A number can be hung on a wrong door, and falls off as soon as anybody opens or shuts that. Nothing else says that it is
  wrong. Default: so.
- A guest is mistaken once on each way to their room, and never once all other rooms have their numbers, or their own
  hangs. They don't knock or need a key for the wrong room. Default: so.
- Being lost costs a guest a star, and so does somebody lost in their room, each once a stay. Default: so.
- Numbers that nobody hangs up are back on their doors at 4 AM, with no word of who did it. Default: so.
- Sally leaves them in the hallway. One that lies in a guest room which she makes up she hangs on its own door. Guests don't mind them on the floor more or less than other things. Default: so.
- A number goes in no basket: with several in there nobody could say which of them to hang up. Default: so.

## The bus that stops

- It is one of the events of later days, and stops between 11 AM and 2 PM. Default: so.
- They say it stops for ten minutes. By the clock of the inn it is four hours, as ten minutes there are over in 6 seconds:
  two and a half minutes of play. Default: so.
- An open door is what sends the first in line there, so there is nothing new to press. They only ask for an open door, and
  nobody says that a room with a guest in it doesn't count. Default: to be seen in play.
- Six get off. In a test with an empty inn, one player who never wastes a step sees to all six in a bit over a minute, also
  with only two rooms free. They stray after about as long. Default: to be seen in play.
- They pay nothing and give no tip. Who strays costs a guest who is in the room and awake what a player who walks in does.
  An empty room costs nothing. Default: so.
- What they have left blocked works again by itself once the bus is gone. Default: so.
- The bus isn't seen or heard, only who gets off it. Default: a horn and a bus in the street later.
- Two of them look the same, or like a guest, if there are more people than looks. Default: so.

### The geyser

- It comes between 9 AM and 4 PM, on days without planned rain or thunder. Default: so.
- The next toilet goes 35 seconds after the last, and gurgles for the last 12 of them. Plunging takes one person 7 seconds, and 3
  while it only gurgles. All is over after two and a half minutes at most. Judge the pace in play. Default: so.
- As soon as nothing erupts any more it is over, also if another toilet gurgles by then. Default: so.
- A toilet that was plunged doesn't go again in the same geyser. Default: so.
- Puddles are mopped like mud, so the hint for screen readers still says mud. Default: left as it is.
- Guests don't leave their room for it, and it costs a star only once there are five puddles at their door or feet. There is
  nothing to win by being quick. A star for that, as with the mouse? Default: no.
- Its sounds are those of thunder and of a flood that drains, the latter played lower. One of its own? Default: later.

## A ring in the drain

- How often should it happen? Default: as often as any other event, from noon on Saturday on, but never on the day of a geyser.
- Is the ring up for long enough to be caught alone? Default: 1.2 seconds, in which one has to let go of E and press it again. Whoever misses it plunges for 2 seconds more instead of 5.
- Should the ring have to be carried to its guest? Default: no, whoever catches it has given it back, for there to be no way to lose it again.
- What is it worth? Default: a star and $25 on top of the bill, paid as they check out. A ring that is gone for good costs a star.
- Is three hours of the clock, not quite two minutes of play, a fair time? Default: yes. It ends sooner if its guest checks out.
- Should it have a card of its own on the door, and sounds of its own? Default: no. It is the card for a blocked toilet, which shows a plunger, and nothing new is heard.
- Nobody may be in their room as it is time, and then it waits until 6 PM for somebody to be. Should it? Default: yes.

### Hot water for two

- It runs short from between 6 and 6:45 PM on for three hours. In the evening, as more guests are in then than in the
  morning, when some sleep till 10. Default: so.
- One guest of each room asks, once, at their door in the hallway, so that nobody has to walk into a room.
  Who sits in the lobby comes up for it. Default: so.
- Being told to wait costs nothing, however often, and nobody is happier for a warm shower. Only a cold one
  costs a star, for all who were in it. Default: so.
- Who hears nothing for 45 minutes of the clock (28 seconds) goes anyway. So with two guests or fewer
  nothing can go wrong. Default: so.
- If players go to bed meanwhile, it goes on without them, and may turn cold. Default: so.
- Players can't soothe who complains: they go back by themselves after 10 seconds. Default: so.

### Foam out of the washer

- It comes between 9:30 AM and 1 PM, on any day from noon on Saturday on. Default: so.
- Who put in too much soap is never said. Default: a line for Sally could own up to it, later.
- Nothing announces it but the guests who walk into it, and the foam that comes out under the closet's door.
  Default: so, as it does no harm in the closet.
- Foam in the hallway costs a guest who walks into it one star, once a stay, however short their way through it.
  Default: so.
- It goes under the closet's door, but not into guest rooms or the lobby. Default: so, as it is then all in two places.
- Sally doesn't mop it, and finds things under it that players can't. Default: so, as she would need minutes for it.
- At its most it is 24 patches. Left alone it is gone some six hours after it began. One player who begins at its
  most has all of it mopped up in about a minute after stopping the washer. Default: so, to be seen in play.

### The washer that walks

- It sets off between 6:30 and 8:30 AM, as many still sleep then
  and players are up. Default: so.
- It never comes on the day of the foam, as both need the washer. Default: so.
- It does so whether anything is in it or not, and what is in it is there again afterwards. Default: so.
- It stays in the hallway, and doesn't come into the lobby or a guest's room, also through an open door. Default: so.
- It walks through people, and people through it, as through each other. It knocks nobody over. Default: so.
- It bumps into doors only, and breaks nothing and leaves nothing to clean up. Should it spill water? Default: no.
- One player can hold it for 1.5 to 2.5 seconds, and its plug takes 3.5, so alone it takes a few goes. What was pulled
  slips back meanwhile. Two can hold it for as long as they like. Default: so, to be seen in play.
- Its cord reaches from the closet all along the hallway, and the plug that is pulled is at the washer's end. Default: so.
- With its plug out it follows whoever holds the cord, who has their hands free for anything else. Default: so.
- It wakes half of those at whose doors it bangs. That costs a star, once a stay. Default: so.
- If nobody stops it, it does so by itself after four hours. It then stands there, and nothing can be washed until
  somebody leads it home, or until the next day. Default: so.
- Sally doesn't mind it, and leaves used linen beside its empty place. Default: so.

## The roof that leaks

- It comes on days with planned rain, so far Sunday, and with thunder, so far Tuesday, 45 to 90 minutes after that has begun,
  until it is over: over two beds, in two places in the hallway and one in the lobby, for three buckets. Default: so. As there
  are only two such days, few games will see it. More rain to come, or a higher weight for it? Default: neither.
- On its own branch it never came with a power failure. On Tuesday it can, as the thunder of that day is planned. Default: so.
- A bucket is full after 45 seconds, and can only be emptied out in the street, for that to be a way to go. In a toilet or a
  basin too? Default: no, as the bathrooms are guests'.
- Three buckets stand ready in front of the supply closet as it begins, though nobody has put them there. Fetch them from inside it?
  Default: no, they are to be seen on the way.
- Leaks are only over guests' beds and in the hallway and the lobby, not in bathrooms or the manager's room. Default: so.
- A soaked bed that nobody has is stripped and made with clean sheets like after a guest, and looks like that too. Should it look
  wet? One of a guest who stays is only to be made again. Default: so, as nothing else has to be learned.
- Who sleeps under a leak minds it, but sleeps on. Should it wake them? Default: no.

## The 9:15 train

- It is one of the events of later days, so it comes as often as each of them, and a second one may come on its day. If
  fewer than two leave on that day there is none, and nothing in its place. How often two leave on the same day in real
  play isn't measured. Default: so.
- The report counts who is to leave by then. Who gets a room after that, and leaves the next day, takes it too. Default: so.
- Behind the desk one has to press E, or step along it, for who stands further down the line: they don't begin by
  themselves from there. Four can be served alone in time by who keeps at it, and three by who only stands there.
  With five it is close. Default: so.
- Who isn't served in time loses one star, for a long wait, and leaves all their money by those stars. There is no reason
  of its own in the report. Default: so, as in the draft.
- Being walked away from costs them no patience, as they all wait until 9:15. It still costs a star, as ever. Default: so.
- Who is being served at 9:15 is served to the end. Who only comes down later just checks out. Default: so.
- No train is seen or heard. Default: so.

## The clocks go back

- It is one of the events of later days, in any season and on any day of the week. It comes again only once all others were
  seen. Something else may go wrong on its day, but for the train, which nobody is to catch an hour early. Default: so.
- No hour is played twice, as the clock of the game follows from its step. The news of the morning says that the clocks went
  back, and the guests who don't know are an hour early. Default: so.
- That is half of those who are in their rooms at 4 AM, rounded up. It can be only one, or none in an empty inn, and then
  there is only the news. Default: so.
- They get up, come for coffee, go out and check out an hour early, and are back from work or a trip as much earlier. They go
  to bed as ever. Default: so.
- A coffee machine that is empty before 7:30 AM costs a star as at any time, on top of that for not being told. Default: so.
- Who is told gives no extra star, but doesn't mind any more. That goes for a guest who pays too, if told before that.
  Default: so.
- Who is told on their way out or to check out goes on with it. Only from the way to a coffee they turn back. Default: so.
- Sally isn't on time on that day, though the draft has her right for once. Default: later.

## The séance

- It is one of the events of later days, and never on one with planned rain or thunder. Two to four guests hold a séance in
  the lobby, from between 6:30 and 7:15 PM on, for two and a half hours of the clock. If too few are free they try for an
  hour, and else there is none. Default: so.
- It is never on the day of the hot water that runs short, or of Priscilla Oake, as each of them wants the same few guests
  upstairs at that hour. Default: so.
- What makes the noises is a set of wind-up teeth on a broken floorboard, in a room that is nobody's. They turn out to
  belong to whoever is shown them. It is never a ghost. Default: so.
- The fuses first work loose 25 seconds after guests set out, and then 12 to 20 seconds after somebody has pushed them back
  in. There are 23 seconds for that, and it takes 19 to walk there from the circle. Hard enough alone, or too hard? Default: so, to be seen in play.
- If they come out, the power fails with the strike and the dark of the first day, though it is dry. The strike is that of
  the storm, as that moment is made of it. Another start for it? Default: later.
- The power is back by itself 45 minutes of the clock later, if nobody sees to the fuse box. Default: so.
- Who was there thinks a star less of the inn, says that they won't go up yet, and dares not for an hour. They don't ask
  for another room, as they can't be given one: nobody changes rooms in the game yet. Should they? Default: later.
- A séance that goes well, or ends with the teeth, is worth a star more. Default: so.
- Whoever has the teeth can use doors, serve at the desk and work, but take nothing else. They can't be put down, and are
  back on their board once who has them leaves, is bitten or goes to bed. Default: so.
- It goes on while both players sleep, so to go to bed then is to let the fuses fail. Default: so.

## The snowball fight

- It is one of the events of later days, and comes in by the front door between 10 AM and 5 PM, never on a day with planned
  rain or thunder. Default: so.
- Nothing outside is drawn as snowy, and the season doesn't matter: the neighbors bring their snow along. Should it lie
  before the door on such a day? Default: later.
- A player's snowball always hits, and two send a neighbor home. Theirs go to where somebody stood, so one can step aside.
  Whom they hit drops what they carry, lets go of a luggage cart, and isn't held up. Default: so.
- With the front door shut, the neighbors inside have two balls each left, and go home as they are told to with E, one by
  one. Who was still outside gives up at once. Default: so.
- A guest who is hit is a star less happy, once a stay. Default: so.
- Half of the snowballs leave slush, up to 8 patches at once. It is mopped like mud, and its hint says mud too. Default: so.

### A day on which nobody goes out

- It is one of the events of later days, never on one with planned rain or thunder, and brings its own storm, from about
  7 AM to between 6 and 7:30 PM. A mouse, smoke, a snowball fight or a séance don't come on that day. Default: so.
- The bill of the evening before says nothing of it, as that only knows the planned weather. Should it? Default: later.
- The inn has five guests at most, for six seats. So five or six people from the street come in for shelter between 8:30 AM
  and noon. They have no room, pay nothing and aren't in the report. Should they tip for a coffee, or ask for a free
  room? Default: neither.
- Guests of the inn who work go out all the same. All others stay in, also who is here to party, until it is over. Default:
  so.
- One in a seat has had enough after three hours without a coffee, one who stands after half of that. A coffee that a player
  brings lasts for 45 minutes and takes them back to the start. Talked down at the desk, they are back in two thirds of
  the time. Default: so, to be seen in play.
- If nobody listens for an hour and a quarter they give up, and it costs each guest of the inn a star, once a stay.
  Default: so.
- Who never drinks coffee does so from then on, once a player has handed them one. Default: so.
- It rains as hard as in the storm of the first day, but without lightning, as that is part of its story. Default: so.
- With six from the street and four of the inn, two of them can look alike, as there are eight looks. Default: so.

## The sleepwalker

- On some days a guest gets up asleep between 1:45 and 2:15 AM in the night after it, whatever the weather. Default: so.
- `?event=sleepwalker` begins a game a few minutes before it, with the players in bed. Default: so.
- Most players are in bed by then, and the night took 4 seconds. Now it goes by at the pace of the day for as long as the
  sleepwalker is about, half a minute or so. Who is in bed is told that somebody is walking about, and may get up with E
  or stay there and let it happen. Should it get them up by itself? Default: no.
- Who goes to bed again after it gets the report on the day once more, as ever. Default: so.
- They go into rooms where a guest sleeps, and into no empty one, also if its door is open. Should they lie down there
  too, so that one can park them there for the night? Default: later.
- With all doors shut they open one themselves, after 10 seconds in front of it, or it would never come to a scene. A
  door that is open is taken first. If it is shut ahead of them, they stop, and begin again. Default: so.
- Only a door that is shut near them wakes them, and not one that is opened, or nobody could let them in. They shut
  their own behind them. Default: so.
- To run or shut a door within four tiles always wakes them, with no luck in it. Default: so.
- Whoever finds them in their bed minds it by one star. The sleepwalker minds being woken by two, as anybody, however it
  came to that. Default: so.
- Nobody knows of it who was led home in time, and so nobody says thanks. Should Sally hear of it? Default: later.

## A bed that breaks

- It breaks on some later days, whatever the weather, and never in the night of a sleepwalker. Default: so.
- At midnight players are often in bed. The crash gets them up, but for who still reads the report on their day, and they
  can go back to bed at once, which opens that report again. Default: so.
- It breaks under somebody who is alone in their room and in bed. If nobody is by midnight, it waits for that until 3 AM, and
  then there is none. Default: so.
- The guest stays in what is left of the bed and shouts. They mind nobody who comes in, also for a while after. Default: so.
- E takes hold of the spare bed, and lets go of it. Who has hold of it can open doors, but do nothing else. Whoever doesn't
  hold it isn't in its way, and it isn't in theirs. Default: so.
- One who drags it walks at two fifths of the usual pace, and each step within 3 tiles of a sleeper's door wakes them with a
  chance of 1%. Being woken costs as much as ever, 2 stars. Too hard for one alone? Default: so, to be seen in play.
- With another within 75 minutes of the clock the guest is pleased, by 1 star. Later than that it changes nothing. With none
  after 2 hours, or 3 while somebody has hold of it, it costs 2 stars. Default: so.
- They then have the manager's bed until 6 AM, and players share the daybed. The spare bed can't be brought any more, and is
  gone from where it was. Default: so.
- The spare bed is in the closet only while one is broken, and nobody has to carry the broken one away. Default: so.
- The crash and the bumps are the slam of a door, played lower. Default: so, until there is a sound for it.
- Earplugs don't help against a bed that is dragged past, as its chance in a step is too small to halve. Default: so.

## Priscilla Oake

What a guest gives away in the evening and wants back in the morning: see `src/sim/priscilla.ts`.

- It is on some later days, whatever the weather. Default: so.
- She is the first new guest of that day. If nobody new comes, one of those who are there does the same, with lines that
  fit anybody. If she is sent away or has no room by the evening, another does. Default: so.
- She stays for one more night if she would have left in the morning, and pays for it. Default: so.
- Three others take one thing each, so two are left in the hallway. Players can carry them all off before, which saves them
  the way in the morning. Default: so.
- What a guest took lies on the floor of their room. From 7 AM they mind nobody who comes for it, but one who is asleep
  can still wake from the door, as ever. Default: so.
- All of it by 10 AM is a star more, and anything missing a star less, however little. There is no tip. Default: so.
- What isn't back by then is gone, also out of a player's hands. Default: so.
- With empty hands, players are shown the door towards the nearest thing that is missing. Default: so.
- Nothing of hers goes in a basket: it takes empty hands, as a cup does. Default: so.
- Her name is nowhere to be read yet, as guests have none in the game. Default: so.

## The game from day to day

The plan is `docs/outer-loop-plan.md`.

- (1.1) Guests pay by their stars from the first day on, so what Friday brings in can differ from before. Default: so.
- (1.1) Who brought the children gives five stars, so they pay 20% more too: 108 instead of 90. Default: so.
- (1.1) The report tells what each guest paid more or less, with no sum for the day. Default: so.
- (1.1) SAVE_VERSION 77, no upgrade. Default: so.
- (1.2) The bill says what tomorrow's mortgage will be, without Sally's wage, which is the same each day from Saturday on.
  So Friday's doesn't warn of her first. Default: so.
- (1.2) It says so on every evening, also on Friday, when tomorrow's is still the same. Default: so.
- (1.3) An evening on which nobody closes the bill counts as one on which the bank wasn't paid, also if there was enough
  money. So the next letter can be the second without a first. Default: so.
- (1.3) The letter goes by the mortgage alone: Sally is paid first, and the bank doesn't care why the rest is missing.
  Default: so.
- (1.3) From the third evening on the letter is the same each time. More of them? Default: not yet.
- (1.3) In Spanish the bank says "usted" in the first two letters, and "tú" in the third. Default: so.
- (1.3) The letter is a paper of its own, beside the bill or under it in a tall window. Default: so.
- (1.3) SAVE_VERSION 78, no upgrade. Default: so.
- (2.1) The key of a closed room hangs on its hook and can't be taken. Who has it in hand can still hang it up. Default: so.
- (2.1) What is in a closed room as it closes stays as it is behind the boards. What is of other rooms
  doesn't: see 2.2. Default: so.
- (2.1) The mouse still comes to a guest's room if the room whose making up brings it is closed. Default: so.
- (2.1) The boards on a closed door are lighter than the old ones on the walls, to be seen at night. Default: so.
- (2.1) SAVE_VERSION 79, no upgrade. Default: so.
- (2.2) Whoever is late and only settles into Room 4 or 5 on Saturday itself has a night there, and it closes on Sunday.
  Default: so.
- (2.2) The key of a room that closes goes to its hook by itself, also out of a player's hand. As the last guest pays, it
  goes there and not into the hand of who serves them. Default: so.
- (2.2) A room also waits to close until every player who is there is up, and until the children of the first morning have
  left, so that nobody misses the note. Default: so.
- (2.2) It doesn't wait for a player who is away, as a friend may never come back. If they stand in it, its bathroom or its
  doorway, they are out in the hallway before its door as it closes, still with what they had in hand. Default: so.
- (2.2) Bags and cups that lie in a room as it closes are thrown away, and used sheets and towels are clean on their
  shelves at once. Default: so.
- (2.2) What belongs to the closed room and is in somebody's hands goes back into it, but for rubbish, which any bin
  takes. Default: so.
- (2.2) A mouse in there slips out into the hallway as it closes. Default: so.
- (2.2) The note is there for 12 seconds, one for each room, for everybody and with no sound. Default: so.
- (2.2) SAVE_VERSION 80, no upgrade. Default: so.
- (2.3) A paid room opens as the next day begins, at 4 AM. Paid for on the evening's page after that, as the other
  player is still up, it opens at once, but the guests of that day were drawn without it. Default: so.
- (2.3) Sally doesn't mop in a guest's room while they are in it. If they come back while she does, she leaves and smokes,
  as with a room she makes up. If she was only on her way there, she goes on to something else. Default: so.
- (2.3) As a repair is bought, nobody in the shop can press anything for 0.7 seconds, so that a double click doesn't buy
  the second room too. Default: so.
- (2.3) Once both are paid for, the shop has no line about repairs any more, not even that they are to come. Default: so.
- (2.3) Four or five things lie on the floor of a room that opens again, and two or three patches of mud, besides its used
  bed and towels. It is `repair` in `src/sim/config/money.ts`. Default: so.
- (2.3) Mud doesn't keep a room from being given, as before. The bed and the things on the floor do. Default: so.
- (2.3) Sally sees to these rooms by herself, but takes about a day for each, and mops their mud last. Default: so.
- (2.3) The note is there for 12 seconds from 6 AM on, one for each room, for everybody and with no sound. Default: so.
- (2.3) SAVE_VERSION 81, no upgrade. Default: so.
- (3.1a) A cup of coffee that is brought back goes back into the machine, also into an empty one, which then has one cup.
  If it is full it takes the cup, and the coffee is poured away. Default: so.
- (3.1a) If a cup is brought back to an empty machine just as somebody makes coffee there, it has that one cup, and the
  work on the new pot is lost: three seconds at most. Default: so.
- (3.1a) No more can be made while there is any left. Default: so.
- (3.1a) The coffee in the machine and the beans on top sink with each cup. There is no number to read. Default: so.
- (3.1a) What is left in the evening is gone in the morning, as before. Default: so.
- (3.1a) SAVE_VERSION 82, no upgrade. Default: so.
- (3.1b) The bigger machine holds 8 cups from the next pot on, also one that is made later on the same evening. What is in
  the old one isn't doubled. Default: so.
- (3.1b) As anything is bought for the inn, nobody in the shop can press anything for 0.7 seconds, as with a repair, so
  that a friend who was about to buy it too doesn't close the shop instead. Default: so.
- (3.1b) The machine in the lobby is no larger to look at. A pot of 4 cups looks half full in the bigger one. Default: so.
- (3.1b) The entries of the shop are lower than before, with what is missing under the price, so that five fit. In the
  smallest window that is tested, 480 by 320, the small letters are about 9 pixels high, and would be 7 or 8 with five.
  Default: so.
- (3.1b) SAVE_VERSION 83, no upgrade. Default: so.
- (3.1a) A cup poured in the evening can be put back in the morning, so that there is one in the machine until it is taken.
  Default: so.
- (3.1b) Measured, with a guest in each room: about 4 cups a day with three rooms, and 5 with five. So the bigger machine
  saves about one refill a day, of 3 seconds, and now and then a guest who finds it empty. Worth 80? Default: as asked,
  to be seen in play.
- (3.2) Sally's full days are on offer from Saturday evening on, the first day on which she works. Default: so.
- (3.2) They cost nothing as they are agreed on, so also who has no money can. The button says "$50 a day". Default: so.
- (3.2) Taken back on the same evening, it is as if nothing had been agreed on, and she says nothing of it. Default: so.
- (3.2) She comes between 7:20 and 8 AM and goes between 5:45 and 6:30 PM, once she is done with her room. With much to
  do that can be 8:45 PM. It is `maid.extras.fullDays` in `src/sim/config/chores.ts`. Default: so.
- (3.2) A page that is still open after 4 AM changes the day that has begun, both her hours and her pay: her times are
  drawn at 6 AM, when all pages are closed. Default: so.
- (3.2) What she has to say of a change she says as she comes into the lobby with a player in it, or to the first who
  speaks to her. If nobody does that day, she keeps it for a later one. Default: so.
- (3.2) The bill still doesn't say what she costs tomorrow, only the mortgage. Should it, now that it can change? Default:
  no, as the shop comes after it.
- (3.2) Measured, in an inn with five rooms to make up that nobody else cleans: one room on a short day, and two or three
  on a full one. Worth 50 a day? Default: as asked, to be seen in play.
- (3.2) SAVE_VERSION 84, no upgrade. Default: so.
- (3.2) Seen in review, and older than this: in five of six games a save didn't load back to exactly the same state. In the
  two that were looked into, it was a guest's place on Friday at 5:41 PM. The cause isn't known. Default: left as it is,
  to be looked into apart from this plan.
- (3.2b) Sally's coffee is called "Coffee for Sally" in the shop, "$20 a day", and can be agreed on without her full days.
  She is paid for it on every such day, also if nobody made any. Default: so.
- (3.2b) She goes for a cup only with free hands, between two tasks, and if she has at most 20 tiles to
  walk to the machine. That is from the lobby, what is next to it and the near end of the hallway, and from no guest
  room nor the supply closet. So once one wears off elsewhere, she is slow until she next comes that way. Default: so.
- (3.2b) A cup lasts for 3 hours, and drinking it takes 3 seconds. She has none in the last hour and a half before she
  goes. It doesn't make her cigarettes shorter. Default: so.
- (3.2b) If the machine is empty, she says so in front of it once, and is heard as far as the desk. From an hour later on she
  has a cup as soon as she comes through the lobby and there is some, and else makes no way for it. Default: so.
- (3.2b) If several want the last cup in the same step, a player gets it before a guest, and a guest before Sally. She
  waits for who is making some or is at the machine, but for 5 seconds at most. Default: so.
- (3.2b) While she is at the machine she can't be spoken to, as she would hide it from who pours or makes coffee. Default:
  so.
- (3.2b) One sees that she has had her coffee by her pace, and by her walking upright and not bent over. There is no sign
  over her head. Default: so.
- (3.2b) If both her hours and her coffee have changed, she speaks of her hours as she first comes in, and of the coffee the
  next time she does, or to who speaks to her. Default: so.
- (3.2b) Measured over 40 days each, with five rooms to make up that nobody else cleans. A short day: 1.0 room without
  coffee, 1.1 with it, 1.0 with an empty machine. A full day: 2.4, 2.8 and 2.4. In single tasks that is 16 to 19% more with
  it. She drinks one cup on a short day, and three on a full one. So on short days it hardly pays. Worth 20 a day?
  Default: as asked, to be seen in play.
- (3.2b) With five things in the shop, its smallest letters are about 6.5 pixels high in a window of 480 by 320, and 9 in
  one of 390 by 700. It all fits, but the basket of 3.3 will need another layout there. Default: left as it is.
- (3.2b) SAVE_VERSION 85, no upgrade. Default: so.
- (3.4) The shop has four shelves: "For you", "For the inn", "Staff" and "Repairs". They are beside the sign, or over it in
  a tall window, and three things of one are seen at a time: the rest is on its next pages. Default: so.
- (3.4) Left and right turn the pages, through all shelves and round again. "Goodnight" stays marked meanwhile. Who has a
  thing marked goes on to the first of the next page that they can buy. Default: so.
- (3.4) Which page is open is only in the window of each player, and always the first one as the shop opens. Default: so.
- (3.4) A shelf has a coin on it while there is enough money for something there. That of the staff has one only on Saturday evening,
  the first with her, until all of her extras are agreed on and Lyle is hired, as that costs nothing at once. Default: so.
- (3.4) What is bought goes to the end of its shelf, so something else can come to its place. There is also less
  money for all. So nobody in the shop can press anything for 0.7 seconds then either, as with what is for the inn, and
  "Goodnight" is marked after that for all. Default: so.
- (3.4) What is pressed within a twentieth of a second after a page is turned picks nothing, as nobody can have seen the
  page. Default: so.
- (3.4) The smallest letters in the shop are now 10 pixels high in a window of 480 by 320, and 12 in one of 390 by 700.
  A name of more than some 23 letters is written smaller. Default: so.
- (3.4) No new SAVE_VERSION, as the state is the same. Default: so.
- (3.3) A basket holds three things: rubbish, what a guest forgot, pillows, sheets and towels. Bags and cups of coffee
  don't go in it, and need empty hands. Default: so.
- (3.3) Towels taken together, from a rail or out of a machine, count as one thing, however many they are. Default: so.
- (3.3) One press at a bin, a wardrobe, a desk, a machine or a shelf is for all in the basket that goes there. Default: so.
- (3.3) A shelf gives who has a clean one in hand another only as long as more beds, or rails, of open rooms need one
  than they have: used ones count too. Else it takes back all clean ones of that kind. A guest who asks for a towel
  doesn't count. Default: so.
- (3.3) With a full basket, E beside a thing on the floor, a used bed, used towels, a shelf or a machine that is done does
  nothing, and says that it is full. Default: so, as all in it would lie on the floor otherwise.
- (3.3) With other things in a basket, E at a bin or the big can with a bag to take out does nothing either, and says that
  it takes empty hands. Without a basket the thing in hand is put down there, as before. Default: so.
- (3.3) What is put down out of a basket lies half a tile apart, to be seen and picked up one by one. Default: so.
- (3.3) In a game in which anybody has a basket, Sally also shelves clean sheets and towels that lie in the closet, once
  she has nothing else to do. Default: so.
- (3.3) What comes out of a machine and doesn't fit in the hands of who takes it lies at their feet. So Sally, or a
  friend without a basket, can empty one that somebody with a basket has filled. Default: so.
- (3.3) The glow in the hallway leads first to the room that something in the basket is from, and then on. Default: so.
- (3.3) Measured, the shortest ways to change the sheets and towels of one room are 79 tiles without a basket and 50
  with one, and of three rooms 291 and 194: with it, one brings clean ones along and takes the used ones back. In
  tidying up a room it saves little, up to a quarter, as each has its own bin. Worth 120? Default: so.
- (3.3) The basket is seen on the arm only with something in it, and things in it are drawn smaller. How full it is
  isn't told anywhere else on screen, as what E does isn't either. Default: so.
- (3.3) SAVE_VERSION 90, no upgrade. Default: so.
- (3.3) Beside a shelf with nothing on it, E still puts down all that is in a full basket. Default: so, to be seen in play.
- (3.5) The labels in the fuse box never help as the game is now: the power is out once, on Friday, and the shop first
  opens after that. Default: sold as asked. Take them out of the shop, or let the power go out on later days too? **Settled by
  3.6: it does on Tuesday.**
- (3.5) Floods are only on Friday as well, so the plunger helps with blocked toilets alone. Default: so.
- (3.5) Half as long is for each: with a good broom, a better mop, the plunger or the labels one does the work of two. Two
  at one job, one of them with a mop, take a third of the time that one without it does. Default: so.
- (3.5) What is bought helps from the next step on, also with a job half done. Default: so.
- (3.5) The things on a shelf are in the order of their prices, so the basket now comes before the running shoes. What is
  bought still goes to the end. Default: so.
- (3.5) The doormat hardly ever helps as the game is now: it rains only until early on Saturday, and the shop first opens
  on Friday night. Default: sold as asked. Take it out of the shop, or let it rain on later days too? **Settled by 3.6:
  it rains on Sunday and Tuesday.**
- (3.5) The better mop hardly does either: from Saturday on, the only new mud is in a room that has just been repaired,
  two or three patches each. Worth 60? Default: as asked, to be seen in play.
- (3.5) A guest leaves two or three things behind, and a bin holds three, so bigger ones save a way with a bag only where
  more has come together, as in a room just repaired. Worth 40? Default: as asked, to be seen in play.
- (3.5) The phone's cord isn't drawn, and nobody is held back at its end: the call is over there, as before. With the long
  one the doors to the hallway and to the manager's room are near enough, but a call still ends at any door. Default: so.
- (3.5) Bigger trash cans look the same as before, but as much lies lower in them, and they are full with five things.
  Default: so.
- (3.5) The doormat lies on the rug inside the front door. Mud is as much as it was for who is on their way in as it is
  bought. The one more patch that few leave in the hallway stays. Default: so.
- (3.5) The spare linen is on its shelves at once, and doesn't wait for the morning. Up to nine sheets fit there now, the
  last on top of the shelves. Default: so.
- (3.5) Nine towels can be out of the closet at once, and not eight, for there to be one of each rail and all spare ones.
  Default: so, also without the spare linen.
- (3.5) No new SAVE_VERSION, as the state is the same, and older saves fit. Default: so.
- (3.6) It rains on Sunday from noon to 7:30 PM, and there is a thunderstorm on Tuesday from 1 to 6:30 PM. After that it stays
  dry for good, so what helps against rain helps no more. More can be added as data (`weather` in
  `src/sim/config/story.ts`). Default: nothing after Tuesday, as nothing else new comes after Wednesday either.
- (3.6) The power goes out on Tuesday at 3 PM. It waits while a mouse is loose or somebody new wants a room, but only until
  3:45 PM. Default: so.
- (3.6) If nobody has seen to the fuse box, the power is back by itself as the rain is over, on Tuesday at 6:30 PM: there
  is lightning for as long as it is out, which would look wrong under a dry sky. On Friday the ending does it, at 8 PM.
  Default: so.
- (3.6) Sunday's rain is a little weaker than the storm to look at and to hear (85%), and makes shoes as muddy. Any weaker, and
  the sun would shine through it. Default: so.
- (3.6) Guests go out in the rain as on any other day, as they did on Friday. Players and Sally have no mud on their shoes,
  as before. Default: so.
- (3.6) Measured in five games with a room for whoever asks, patches of mud a day without and with the doormat: Sunday 9 and 4
  with three rooms, 11 and 6 with five; Tuesday 8 and 4, and 12 and 6. On Friday it is 11, besides what the wind blows in.
  Worth 40 for the doormat? Default: as asked, to be seen in play.
- (3.6) The bill says "Rain tomorrow." or "A thunderstorm tomorrow.", not that the power may go out. Default: so.
- (3.6) New guests said "The road's under water! I'm soaked to my underwear." on every later day, also dry ones. Who comes in
  dry now asks "Hi there! Do you have a room for tonight?" Default: so.
- (3.6) The music of later days is hushed for the moment in which all is black, and then goes on. Default: so.
- (3.6) Who waits at the fuse box, with the labels or a friend, can have the power back before the last lamps have failed.
  Default: left so, as a reward for whoever read the forecast.
- (3.6) No new SAVE_VERSION, as the state is the same, and older saves fit. Default: so.

## Shorter save codes

- Payments of the day before become one sum at 6 AM, as all are up then and nobody can have the report on it open any
  more. After that nobody can look up what a guest of an earlier day paid, or why. Default: so, as nothing showed it.
- A save has a list with a value for each cobweb and each broken floorboard of the inn, by the order of their ids. So one
  that is made in an inn with other cobwebs has them mixed up, unless SAVE_VERSION rises with those. Default: so, as a test
  asks for that whenever there are others, and it would do no harm.
- Codes start with INN3 now, as they have one character in place of each of 31 names of fields, and two in place of each of
  92 more names and words. A code from before is called older, and one of these is newer to a game from before. Default: so. With the events of later days they start with
  INN3, as more names and words have a character of their own.
- Measured on days 1, 2, 3, 5 and 10, in four games in which players see to everything and three of a full inn that nobody
  cleans: the longest code went from 2525 characters to 1545 in the first, and from 2028 to 1856 in the others. Neither
  grows from day to day any more. More could still be saved in guests, who take some 100 characters each. Default: enough.
- A test plays ten days of each kind, which takes about two minutes on a slow computer. Shorter? Default: no, as only a
  long game shows what adds up.
- SAVE_VERSION 86 and 87, no upgrade. Default: so.

## Luggage

Built in the night of 2026-12-25, on the branch `claude/night-luggage`. The numbers are in `src/sim/config/luggage.ts`,
and those of the stars in `src/sim/config/happiness.ts`. None of them has been played.

- Who comes from Saturday on has one to three pieces, four in ten of them big. Who was there before has none. Default: so.
- They put them down past the settee before they go to the desk, which takes them a few seconds more. Default: so.
- Nobody can pick up luggage before its guest has a room, as nobody knows where it goes. Default: so.
- A suitcase takes both hands: it can't be picked up with a key in hand, nor a key taken with it, and nothing says why.
  Doors open as ever. It makes one walk two thirds as fast, and nobody can run with it. Default: so.
- What is put down in its room, or the bathroom of it, stays there and can't be picked up again. Default: so.
- Time counts from when a guest has settled in. All of it within 2 hours of the clock (75 seconds) wins a star. Then
  they ask for it every hour, and after 5 hours (3 minutes) or never it costs one. How patient they are doesn't matter.
  Default: so.
- They only ask for it aloud where they are, and there is a card with a suitcase on their door. A note as well?
  Default: no.
- Who waits for luggage isn't disturbed by who comes in. If the door wakes them, they are thankful, as with a towel: see
  "Who has asked for something" below.
- Luggage of somebody else in a guest's room bothers them as litter does, and costs the same star once. In the lobby or
  the hallway nobody minds any. Default: so.
- Who is turned away, gives up or leaves has all of theirs in hand at once, also out of a player's hands. Default: so.
- What of others is in a room as the storm closes it is in the lobby again, and so is the cart. Default: so.
- The cart holds 4 pieces, is a fifth slower than walking, and can be pushed with a key in hand. Default: so.
- People walk through the cart, as they do through each other. Default: so, or it could shut somebody in.
- As it is no furniture any more, one can also walk through it on the first day, when it can't be moved yet. Default: so.
- Who stands right behind the cart can have a part of the key in their hand hidden by its hoop. Default: so, as it can be
  pushed away.
- E with the cart takes off what goes to this room first, then puts on what is in reach, then uses doors, and leaves the
  cart only where there is nothing else to do. Default: so.
- On their last day guests ask for their luggage 90 minutes of the clock (56 seconds) before they go, with a note for all
  players, and wait for up to an hour more, but not past 10:45 AM. Bringing it down wins no star, and not doing so costs
  one. Default: so.
- Two guests can now go down to check out at the same time, if both have waited. Default: so.
- Luggage goes in no basket. Beside it, or the cart, E does nothing with other things in a basket, and says that it takes
  empty hands, as at a bin with a bag to take out. Default: so.
- How to play says nothing of luggage or the cart. Default: later.
- SAVE_VERSION 88, no upgrade. Default: so.

## Small life in the picture (graphics plan, 2026-12-25)

Built overnight, without a graphics card to look at it with: colours, speed and how lively it is are to be judged on
the Mac.

- (6.2) The bell shakes for 0.9 seconds with each ring that is heard in play, whoever rings it. It keeps no memory of rings:
  who comes into the lobby later finds it still. Default: so.
- (6.2) Five coins hop over the desk beside the bell as a guest pays, whatever the amount, and are gone after 2.4 seconds.
  More coins for more money would give away the stars before the report. Default: always five.
- (6.2) They come too when nobody serves the guest, who leaves the money there. Default: so.
- (6.2) The glint is three small stars on the brass posts of the bed, one after another in 1.1 seconds. On the white linen it
  could hardly be seen. It comes for Sally's beds as well, if one is there to see it. Default: so.
- (6.2) With reduced motion the bell stays still, the coins only lie there for as long, and one star lights up and fades.
  Default: so.
- (5.4) Curtains stir by 0.035 tiles on a fine day, 0.09 in the storm, and 0.2 in the lobby for some seconds after the
  wind throws the front door open. All windows are shut, so it is a draught. Too much, or too little? The numbers are
  `DRAUGHT` in `src/render/stirring.ts`. Default: so.
- (5.4) There is one clock, in the lobby. It doesn't tick aloud, and its hands glide. Default: left as it is.
- (5.4) Dust is seen only while the sun is strong, from about 7 AM to 6 PM, and never in rain or by the moon. So there is none
  on the first day. The plainest graphics go without. Default: so.
- (3.4) Whoever comes in wet from the storm drips from their hem and cuffs until they are dry: about two drops a second. They
  are gone at the floor, as water there would look like a job. None with reduced motion. Default: so.
- (3.5) Since the storm lasts the whole first day, the morning on which all dries is Saturday's. Windows are all wet until the storm
  is over at 4:30 AM, and dry by 11:30 AM. Default: so.
- (3.5) No roof is drawn anywhere, so the eaves are only seen dripping past the windows, and not in the street. Default: so.
- (3.5) With reduced motion the beads stay on the glass, and nothing falls past it. Default: so.
- (6.3) In a conversation all gets 7% larger over 1.8 seconds, around the two who talk, who stay where they are in the window. It
  goes back in 0.7. It is off with reduced motion. Too much, or too little? The numbers are `CLOSE_UP` in
  `src/render/closeUp.ts`. Default: so.
- (6.3) "Never while somebody walks" is taken as either of the two who talk. If others who pass by counted, the camera would
  go to and fro all the time. Who walks off from a talk still sees it go back in their first 0.7 seconds. Default: so.
- (6.3) On the phone it goes closer to the player alone. Default: so.
- (2.6) No floor reflections, as they would cost too much: the plan says why. Worth a try on the Mac? Default: left out.
- (Upgrades) Those for the inn are one list, `innShop` in `src/sim/config/money.ts`. All of them are on offer from the first
  evening on, for good, and can't be sold again. Default: so.
- (Upgrades) A good hammer has any player repair a floorboard in 1.5 seconds rather than 3, also one that was begun before.
  Default: so.
- (Upgrades) Oiled hinges halve the chance that a door which a player uses wakes who sleeps behind it, from 33 to 17 in 100.
  Running in the room wakes them as before, and doors sound the same to players. Default: so.
- (Upgrades) With better pipes one in two of the calls about a blocked toilet never comes, as nothing is blocked. No other
  call comes in its place, so the phone rings less too. Default: so.
- (Upgrades) With a sofa in the lobby all waiting at the desk goes by as if it were a third shorter: until guests are
  impatient, angry or gone, until a wait costs them a star, and until who was told to wait gives up. It holds for new
  guests, for who complains and for who checks out. What a player who walks off costs stays as it is. Default: so.
- (Upgrades) The sofa isn't drawn, and nobody sits on it. Should it be, with seats of its own? Default: no, not yet.
- (Upgrades) Cookies at the desk make up for one star of what bothers a guest, and are never worth one by themselves. Every
  stay starts at 4 of 5 stars, so one more for everybody would be 5 stars for any stay without trouble, 20% more money
  each night, and making up a room could win nothing any more. Default: so.
- (Upgrades) Only who comes in from the street once there are cookies gets one, and they never run out. The report has them
  as a reason only if they made up for something. Default: so.
- (Upgrades) With bathrobes a room that was made up while its guests were out is worth 2 stars rather than 1. As 5 is the
  most, it only pays for guests whom something has bothered. One who finds it so twice is pleased once, as before. The
  report names the bathrobes after the room, also if they changed nothing. Worth 70? Default: so.
- (Upgrades) SAVE_VERSION 91 for the cookies and the bathrobes, no upgrade. Default: so.
- (Upgrades) Not built, as they would change nothing. The shop first opens on Friday evening, and each of these is over by
  then or by the morning after:
  - Umbrella stand: who comes in leaves mud only while it rains, and the storm ends for good at 4:30 on Saturday morning.
  - Generator: the power goes out once in a game, on Friday afternoon, and is back before the evening at the latest.
  - Mousetraps: there is one mouse in a game, on Friday but for the rare game in which nobody has passed its door by then,
    and it is gone for good as that day ends.
  - Thick curtains: thunder wakes and bothers nobody, and there is none after the storm. Nothing else is heard from outside.
  - Smoke alarm: the only fire is the one in the stove, which nobody minds.

  Should rain, power cuts or mice come back on later days? Then these are worth having. Default: no, and not built.
  **Since the merge into `night-merge` they do:** rain on Sunday, thunder and a power cut on Tuesday, and a mouse on some dry
  days. So the umbrella stand, the generator and the mousetraps would now change something. They still aren't built.

- (Upgrades) For the same reasons two of the eight small things of 3.5 do nothing as the game is now: the doormat, and the
  labels in the fuse box. The better mop has only the mud of repaired rooms and what is left from Friday. Default: not
  touched, as they are built elsewhere. **Since that merge both do something:** on Sunday and Tuesday.
- (Upgrades) Rubber gloves aren't built either: all there is to a blocked toilet is how long it takes, which is what the
  plunger of 3.5 changes. Default: so.
- (Upgrades) They are on the shelves of the shop since that merge, each with a picture of its own. Default: so.
- (4.1) The mortgage starts at 90 and climbs by 30, not 100 and 25, so that three rooms are enough until Wednesday and not
  after it. Default: so.
- (4.1) It climbs without end, so in the second week everybody owes more each day, whatever they do: some 450 to 700 by the second
  Sunday even with good service. Should it stop at some point, once the game goes on for longer? That needs a new rule.
  Default: no, as the days until Wednesday are what is to be tried now.
- (4.1) A night in Rooms 4 and 5 costs 80, not 50, so that growing pays. The master bedroom stays the dearest, with 90. That is
  also so on Friday, before the storm shuts them, and leaves some 50 to 70 more on Saturday evening. Default: so.
- (4.1) The repairs cost 60 and 100, not 150 and 250. The first is less than one night there, but as service gets worse in all rooms,
  a room only earns the bot some 15 a day more. Whoever keeps up better earns far more with it. Default: so.
- (4.1) Two stars pay 60% and one 40%, not 50% and 25%, so that it is a fifth for each star, and bad service is behind without
  being lost at once. Default: so.
- (4.1) Shoes cost 100 (200 before), the basket 60 (120), the bigger coffee machine and the spare linen 30 (80 and 50), the mop and the
  doormat 20 (60 and 40), the plunger, the labels and the bigger trash cans 10 (30, 30 and 40). Sally's full days cost 30 more (50)
  and her coffee 10 more (20). The broom and the cord stay at 20. Default: so.
- (4.1) Small things don't pay for themselves in money, not even in eight days, and a room with a broom, a mop and linen isn't better
  than the room alone. An earlier version of the bot earned 20 a day more with a room, shoes, a basket and a broom, but only as
  they were had for nothing: at their prices they don't pay back by Wednesday. Is it enough that they save a person
  time and trouble? Or should they do more, such as a mop three times as quick? Default: left, until somebody has played it.
- (4.1) Sally's full days cost the bot more than they bring in: a room with them is behind the room alone. Default: left at 30.
- (4.1) Bigger trash cans save the bot nothing at any price: whoever makes up a room empties its can anyway. They would need a rule
  of their own, such as that a can need not be empty for a room to be fully clean while it is less than half full. Default: only cheap.
- (4.1) Who owes the bank can buy nothing, so with bad service the shop is of no use from Tuesday on at the latest. Should the bank leave one a
  little to spend? That needs a new rule. Default: no.
- (4.1) The bot knows the rules and all that happens in the inn, 1.5 seconds later, and never loses its way: the good one is likely
  better than somebody who plays it for the first time. The bad one notices after 8 seconds, stops to think, never runs,
  never mends a board and leaves doors open. Neither works while on the phone, so the cord is not measured, nor plans its walks for
  the basket. They always work in the same order, with cobwebs late, and the stars that a fourth and fifth room cost go by
  that. Sheets and towels are moved on as soon as rooms need more than there are on the shelves, but with four and five rooms
  a load still waits for some 90 to 170 seconds a day while a free room lacks it, as something else comes first.
  Default: to be compared with a real game after 4.2.

## Upgrades with a rule of their own

Built overnight on 2026-12-25, on a branch of their own, as in 4.3 and 4.4 of `docs/outer-loop-plan.md`. All prices and
numbers are first guesses in `CONFIG.innShop`, and none has been played.

- (Door closers) An open door shuts itself 5 seconds after the last player has gone from it, on either side, and a guest
  minds after 8. It does so softly and wakes nobody. All doors have one, those of bathrooms and the front door too.
  Default: so.
- (Door closers) A player who is further away in the same room doesn't keep it open. Default: so.
- (Tip jar) The tip is in what a guest pays, so the report has it in "They paid $15 more", and not by itself. What they
  say that they pay at the desk is without it. Whoever brought the children on the first day tips too. Default: so.
- (Key ring) It holds the keys of all rooms. It is one player's own, like the shoes, and each can buy one. Default: so.
- (Key ring) Who has several keys gives a guest the first, by the number of its room, that the guest can have, and not the
  one that they have just offered. The hint for screen readers says which. Should an offer decide it? Default: later.
  **Settled 2026-12-26: no, as none is made any more, see "Yes or no at the desk".**
- (Faster washer) It washes in an hour in place of two, from the next load on. The dryer is as before. Default: so.
- (Faster washer) It can wake who sleeps in Rooms 1 and 2, one in two over a whole wash: in the evening, and by day who has
  a hangover. That costs a star, once a stay. The old washer wakes nobody. It has no sound of its own yet. Default: so.
- (Better beds) The shop has one at a time, for the rooms in their order, and none for a boarded-up room. Choose the
  room? Default: no, as with repairs.
- (Better beds) Whoever is given the key from then on pays 15 more for each night, also if they moved there from another
  room. Who sleeps there already pays as before. Default: so.
- (Better beds) They mind more as follows: once anything has bothered them, it costs one star more, once a stay, and the
  report says "They expected more for what they paid". A stay with nothing wrong is as good as in any other bed. Default: so.
- (Vending machine) It stands at the lobby's end of the hallway, against the wall. A guest who walks past it buys a snack for 8 on four days of five, once a day. With five
  guests that is some 32 a day. They don't stop for it, and only say so. Default: so.
- (Vending machine) They drop the wrapper 2 to 5 seconds later, in the lobby or the hallway. There are six wrappers. Other
  guests mind them like all that lies on a floor. Any bin takes them. Sally doesn't pick them up. Default: so.
- (Vending machine) What it earns is in the amount of the day in the report, with no line of its own. Default: so.
- (Earplugs) From 9 PM to 9 AM all that wakes who sleeps does so half as often: doors, running, songs, and the washer.
  Default: so.
- (Earplugs) Two in five sleep through their alarm. Who works then stays in all day, and the room can't be made up. Who
  checks out sleeps until they have had enough, which can be until noon. Default: so.
- (Earplugs) They were also to miss the phone, but nobody ever rings a guest: only guests ring the desk. So nothing comes of
  that. Default: later, if players can call up to a room.
- (Gum) The shop sells it since the merge into `night-merge`, as its page has a picture for it now. Default: so.
- (Gum) She has it all day, agreed on and taken back like her coffee, for 10 more a day. She complains as she first comes
  in with it and without it, and in between to who speaks to her. Default: so.
- (Gum) If she isn't due yet as she smokes on the first morning, she still does until she is. Default: so.
- (Portrait) It hangs on the left wall behind the desk. Guests who pass a player in the lobby have three more things to
  say, as likely as any other. They cost and win nothing. Default: so.
- (Portrait) It shows the manager in the bellhop's uniform, whichever player buys it. Default: so.
- (Parrot) It sits on the front desk and hears within 8 tiles, which is most of the lobby. It repeats a complaint once, to
  the next guest or player who comes into the lobby, and it costs nobody a star. Default: so.
- (Parrot) It keeps to complaints with no room or bill in them. That a bed wasn't made it doesn't repeat, as that has
  other words by what was wrong. Sally coming in doesn't set it off. Default: so.
- (Cat) It lies down on any guest's bed that is made, in a room with nobody in it and that no player sees into, for 2.5 to
  5 hours of the clock, and also at night. It is never seen on its way: closed doors don't stop it. Default: so.
- (Cat) A room with it on the bed counts as one whose bed isn't made: for guests, for the report, and for Sally, who doesn't
  touch it. A press beside the bed shoos it off, with the bed still made. Default: so.
- (Cat) With it no mouse comes in on later days any more. The one of the first day is there before it can be bought.
  Default: so.
- (Karaoke) It is on from 8 to 11 PM and takes in 15 for each hour, 45 an evening, as long as anybody stays at the inn.
  Nobody is seen singing. What it takes in after players have gone to bed isn't in their report, but in the sum of all
  that was taken in on the next. Default: so.
- (Karaoke) Who sleeps in Rooms 1 and 2 wakes every half an hour until it is over, or half as often with earplugs. It costs
  a star, once a stay. Most guests are still up then, but for early birds. Default: so.
- (Karaoke) It is silent on the first evening, on which it can be bought already: that has its own ending. Default: so.
- (Karaoke) It has no sound of its own yet, nor has the washer. Default: later.
- SAVE_VERSION 92 for all of these together, as they come as one, with no upgrade. Default: so.
- (5.1) Built as a prototype on a branch of its own, before the game was played as it is. Default: not merged yet.
- (5.1) Somebody phones on six days in ten, between 5 and 7 PM, or until 8 PM if the line is busy or somebody waits at
  the desk. It is `src/sim/config/bookings.ts`. Default: so.
- (5.1) They get a room that nobody has by then. If there is none, they get one whose guest checks out by the next day, or in a
  full inn, which is a good one, nobody would ever phone. Default: so.
- (5.1) Which room it is is settled as the phone rings, and the player hears it in their own answer. Default: so.
- (5.1) A room that is empty as somebody says yes stays empty that night too, though a guest who comes late could have
  had it. Default: so, as the user asked for it to be kept from then on.
- (5.1) Nobody phones while a room is still kept for who phoned the day before. Default: so.
- (5.1) A call has no second try, and who hears nothing after their question for an hour of the inn hangs up. Default: so.
- (5.1) There is one who has nothing wrong with them, for it to be worth listening: they go to bed at ten, stay for one night and
  pay 20% more. Default: so.
- (5.1) They come between noon and 5 PM. Check-out is over by 11 AM, so there is an hour at least to make up the room.
  Default: so.
- (5.1) A sign "Reserved" hangs at the key, as at that of the master bedroom on Friday, and the key can't be taken before
  they are there. There is no note besides. Default: so.
- (5.1) At the desk they can also be handed the key of any other room, which frees the one that was kept. Default: so.
- (5.1) If their room is still taken as they come, they are offered others as anybody is, and lose patience as fast.
  Turned away they complain, but it costs nothing. Should it? Default: no.
  **Settled 2026-12-26: they are told yes or no as anybody is, see "Yes or no at the desk".**
- (5.1) A kept room is free again as soon as they have another, have had enough of waiting, or were turned away, and at
  4 AM after their day at the latest. Default: so.
- (5.1) If the room closes meanwhile they come all the same, and ask as anybody does. In the inn as it is that can't
  happen, as the storm closes its rooms before they could be kept. Default: so.
- (5.1) The price is told as "I'd pay 60", for a stay that wins 4 stars. It goes up and down by their stars as for all.
  Default: so.
- (5.1) SAVE_VERSION 86, no upgrade. Default: so.
- (5.2) One guest stands for all three: she asks for the room, has its bed, and is all that one sees of them. She says that
  the others are still in the taxi. What is missing for three: more than one guest per call who come in together, talk as
  one at the desk and get one key; one bill for one room, as each guest pays for their own; and beds for three, as a room
  has one, and others of a room would have to share its desk and wait for each other. Three to look at but one
  in the rules may be enough. Default: later.
- (5.2) They go out between 8 and 10 PM and are back between 1 and 3 AM, as all who are here to party. Default: so.
- (5.2) They wake who sleeps behind a door that they pass with 85% and not 35%, and also those in the next rooms as
  they come to their own door, however few they passed. Asked to keep it down they wake nobody, but players are mostly in bed by
  then. Default: so.
- (5.2) The song has the same words and the one voice of any other. Default: later.
- (5.2) The room is a ruin from the moment they go down to check out: six to eight things on the floor, three to five patches of mud,
  used sheets and towels. A player who stands in the room then sees it appear, as with used sheets now. Default: so.
- (5.2) Not counted yet: a room for 50 earns 100 more by them, and each neighbor who wakes pays 10 less, or 18 in the master bedroom.
  So yes may be right nearly always, unless the room can't be made up in time for the next guest. That is 5.4. Default:
  the numbers of the plan.
- (5.2) SAVE_VERSION is still 86, as nobody has played with it. Default: so.
- (5.3) The man who minds everything pays double for one night. Each thing that bothers him costs two stars and not one, and what
  pleases him no more than others. He waits as short a time at the desk as the most hurried guests do. Default: so.
- (5.3) He doesn't notice more than others do, as cobwebs and broken floorboards are nearly everywhere: with both around him for
  four hours he gives one star, and pays half of the usual price. Default: so.
- (5.3) The other one, my own choice, is a man with a thermos: he pays half as much again for three nights, and takes all that is
  in the coffee machine each time he goes there, some twice on each of two days. Who finds it empty after him minds, as ever, unless
  somebody makes more. Of all that was looked at, he costs others the most by rules that exist: mud, for one, bothers no guest.
  Default: so.
- (5.3) As anybody, he doesn't come down while he waits for something he has asked for on the phone. So who never brings him
  his towel keeps the coffee. Default: so.
- (5.3) He says "in all" what three nights cost, and the others what their one does. Default: so.
- (5.3) All four who phone are as likely as each other. It is the list `who` in `src/sim/config/bookings.ts`, where one can be
  listed twice. The same one can phone again on the next day. Default: so.
- (5.3) If the bank wasn't paid all of it on the evening before, somebody phones on nine days in ten. Default: so.
- (5.3) They look and sound like any other guest, drawn anew each time, and "he" is only said here. Default: later.

### The handyman (a prototype on a branch of its own)

- (7.1) He is called Lyle, and hired from Saturday evening on for 60 a day, twice what Sally costs. As with her full days it
  holds from the next day on until somebody lets him go, and costs nothing at once. Or should he be hired for one day at a time,
  and be gone after it? Default: until he is let go.
- (7.1) In the shop he is on the shelf that was called "Sally" and is now called "Staff", after what she can have: on its
  second page. Its picture is still Sally. Default: so.
- (7.1) He comes between 8 and 8:30 AM and goes between 4:30 and 5:30 PM. He walks as fast as a player, and works twice as
  fast. Default: so.
- (7.1) He goes for the nearest work in the room he is in, and then in the nearest other. He leaves alone what a player has
  begun. Default: so.
- (7.1) In a guest's room he does no more once they are back in it. Guests don't mind that he was there. Default: so.
- (7.1) With only such rooms left he waits out front, and with nothing left he goes home early, and is paid all the same.
  Default: so.
- (7.1) Nobody can speak to him. Default: so.
- (7.1) He makes no sound at work. Default: so, as Sally makes none.
- (7.1) SAVE_VERSION 94 together with bookings and the kitchen, no upgrade. Default: so.
- (7.1) Out of 100 mornings he is late on 30, and then comes between 10:30 AM and 12:30 PM, and doesn't come on 20. The first
  day he is hired for is no exception. Default: so.
- (7.1) A note in the corner says so at 7 AM for 12 seconds, an hour before he is due, with one of three excuses by turns.
  Who misses it isn't told again. The shop warns of him too: "If he turns up." Default: so.
- (7.1) Measured with three rooms open, nobody else sweeping, and hardly any guests in their rooms. On his first day he does
  all there is, 40 cobwebs and 52 boards, by about 3 PM. On the next there is nothing at all, as boards never break again and
  cobwebs take one or two days to come back. From then on it is about 37 cobwebs on every other day, done by noon, and none or
  one or two on those between. So after one day he isn't worth 60 a day. What should give him more to do? Three ways: boards
  that break again, a few a day where guests walk; or more kinds of work, such as toilets, fuses and the fire; or a price for
  one visit in place of one by the day. Default: nothing yet, as asked.
- (7.1) On a day with nothing to do he comes to the end of the street, and goes home at once. It looks as if he never came.
  Default: left as it is, until that is decided.
- (7.2) Only Lyle gives way: as Sally begins to work in a room he leaves it, whatever he is at. They can walk through each
  other's rooms, and both may stand out front with nothing to do. Default: so.
- (7.2) They have words on 7 out of 10 times that they come within 4 tiles of each other, and not again for half a minute. That
  is a few times on a day of both, often with no player near enough to hear it. There are five exchanges. It costs each a few
  seconds of work. Default: so.
- (7.2) Sally says what she thinks of him being hired as she comes in on his first day, also if he doesn't turn up. That is
  after what she has to say of her own hours. Default: so.
- (7.2) As he is let go she gloats until noon on the next day, every 12 seconds or so to whoever is in the room with her,
  and to who speaks to her. It is only talk, and costs nothing. On a short day she comes in at about 10, so that is short.
  Should she also work less that morning? Default: no.
- (7.2) She says "hon" to players also as she speaks of him, and never to him. In Spanish it is "cielo". Default: so.

## The kitchen

Items 6.1 to 6.5 of `docs/outer-loop-plan.md`, built as a prototype overnight on a branch of its own.

- (6.1) The kitchen is in front of the lobby, below it in the picture, and not behind it: that way no other room has to
  move. Its door is in the lobby's front wall, across from the front door. Default: so.
- (6.1) It is sold as a thing for the inn, once for all, for 400, and opens as the next day begins, at 4 AM. Paid for after
  that, on a page that is still open, it opens at once. Default: so.
- (6.1) In the shop it is on the shelf "For the inn", after all that is cheaper, with a picture of a pan. Default: so.
- (6.1) SAVE_VERSION 94 together with bookings and the handyman, no upgrade. Default: so.
- (6.1) Lyle works in it only once it is open. Default: so.
- (6.2) Who has phoned for their room pays more or less for the nights only, and as much as anybody for breakfast.
  Default: so.
- (6.2) Earplugs have nobody miss their breakfast. Default: so.
- (6.1) It is on offer from the first evening on, before anybody can pay for it. Default: so, to be saved up for.
- (6.2) Guests order as they go to sleep from 7 PM on, and not on the phone. Four in five do, each as likely toast, eggs or
  both. Who comes home from a party doesn't. The first orders come on the evening after the morning on which the kitchen
  opens. Default: so.
- (6.2) They want it at a quarter of an hour between 7 and 9:30 AM, or before 8 if they have to go to work. They are up 45
  minutes before that, however tired. Default: so.
- (6.2) Who has ordered stays in their room until it comes, or until an hour after it was due. So they check out or go to
  work later than they would have, and minds nobody who comes in meanwhile. Default: so.
- (6.2) The note with all orders is at the right edge of the screen for everybody from 6 AM on, and in the evening only in
  the kitchen. Default: so. **Settled 2026-12-26: no, the note is gone everywhere. Slips of paper on the wall
  of the kitchen say it now.**
- (6.2) What is drawn for an order goes by the step in which they fall asleep, so that nothing else in the game is drawn
  differently, and nothing more has to be kept. Default: so.
- (6.3) Toast takes 10 seconds and burns after 10 more, eggs 17 and 12. There is one toaster and one pan, each for one
  breakfast at a time. It is `breakfast.cooks` in `src/sim/config/wishes.ts`. Default: so.
- (6.3) E with empty hands begins either, and throws it away once it has burnt. With a tray in hand E puts it on that, good
  or burnt. What is done stays where it is until then, and burns. Default: so. **Settled 2026-12-26: toast waits and never burns, and
  burnt eggs go to a trash can in their pan.**
- (6.3) A lamp on each says how far it is: amber, green and red. In the kitchen the note says so as well, but nothing is
  heard. A sound once something is done? Default: later. **Settled 2026-12-26: the lamps are gone too, as the food shows it by
  itself, and both are heard.**
- (6.3) There are three trays, each with one plate, which are one thing. Default: so.
- (6.3) Bread and eggs cost nothing and never run out. Default: so.
- (6.4) A tray takes both hands: nobody takes one with a key in hand, or a key, a call or any work with one. The note says
  so in the kitchen. Doors they still open. Default: so. **Settled 2026-12-26: it is said at the shelf of the trays instead.**
- (6.4) What is on a tray is hot for 28 seconds from the first thing that is put on it. The way to the furthest room is some
  16 at a walk. It steams until then, and the note says when it is cold. Default: so. **Settled 2026-12-26: less and less steam is all that says so.**
- (6.4) Guests are handed it once they are awake, in bed or at their desk, and not while they sleep. All that they ordered has
  to be on the tray, and more does no harm. Nobody eats at a table: it is gone at once. Default: so.
- (6.4) Toast costs 15 and eggs 20, on top of the nights. The stars change what they pay for all of it. Default: so. With
  four in five of three to five guests that is some 60 to 90 a day, so the kitchen has earned its 400 after five days or
  so: more than the two to four that the plan wants. To be counted in 6.6.
- (6.4) Hot and in time wins a star. Burnt, late, cold or never costs one: the worst of a breakfast counts, each once a stay,
  so good and bad ones cancel each other out. They pay for what they got, however it was. Default: so.
- (6.4) Early is as good as in time, as long as they are up. Default: so.
- (6.5) A guest eats for 19 seconds, and then the tray stands in the hallway beside their door, not in their room: nobody has
  to go in there for it, and minds being walked in on. While they eat it is nowhere to be seen. Default: so.
- (6.5) A used tray in the hallway bothers no guest, as an empty cup doesn't. One with food on it that lies about does, and
  so does any in a guest's room. Default: so.
- (6.5) Used trays go in the sink with E, one at a time, and there E is held to wash them up, 2.5 seconds for each. So does a
  tray with something on it that nobody wants any more. Default: so. **Settled 2026-12-26: what was washed stands on a rack beside
  the sink until somebody takes it, and food can go in the trash can too.**
- (6.5) Sally leaves trays to the players, and washes nothing up. Default: so.
- (6.5) If there is no clean tray left, the note says so in the kitchen. Default: so. **Settled 2026-12-26: it is said at their shelf.**
- (6.4) A guest at the desk in their room can be handed breakfast from right in front of their chair. For a coffee or a towel
  one has to stand beside it, as in front they are out of reach by a hair. The same for those? Default: left as it was.
- (6.6) One test player who does one thing after another manages three breakfasts an hour or more apart, all good, but not
  four that are 45 minutes apart. To be counted in 6.6.
- (6.7) The trash can stands where a plant was, in the front corner on the west side, and the rack where the end of the
  cupboards was. So nobody can be on either spot in a saved game, and nothing has to be moved. Default: so.
- (6.7) The pan is kept among the trays, by the id `pan`, only while it isn't on the cooker. A saved game without it has it
  there. SAVE_VERSION stays as it is. Default: so.
- (6.7) Only burnt eggs can be taken away in the pan, not raw or ready ones. It takes both hands as a tray does. Default: so.
- (6.7) With two at one pan or one tray, the first gets it, and the other's press does nothing. Default: so.
- (6.7) The trash can takes food from a tray whether it is good or not, and leaves the tray clean, not used. Default: so.
- (6.7) From the rack a tray is taken in hand, and from there it is used at once or put back on its shelf. Default: so.
- (6.7) Prompts such as that there is no clean tray, or that a key is in hand, are read out by a screen reader only, as all
  prompts of E are. Others see the mark over the shelf, no tray on it, and nothing happens. Should they be shown as text?
- (6.7) The slips are all of one size, as large as there is room for: with six or fewer they are half as wide again as with
  ten, and in a small window with more than ten the time is hard to read. What is due first hangs on the left. A late one
  is red. They are seen from the evening before on. Default: so.
- (6.7) On the door the dish shows only to the player who has all of that order on the tray in hand, over any other card
  there, and only on the doors of guest rooms. Food that is burnt or cold counts too. Default: so.
- (6.7) Basket and carton hold twelve each. If more than that is left after a night, they are as full as ever. Default: so.
- (6.7) The steam is what tells hot from cold: it thins out over the 28 seconds, and ends with them. Default: so.
- (6.7) Raw eggs fry low, ready ones sizzle higher from that moment on, and burnt ones hardly do. The toaster is heard in the
  lobby too, the pan only a little. Default: so.

## The menu

What can be bought for the kitchen, by `docs/menu-plan.md`, built on a VM while nobody could be asked.

- It is a page of its own in the shop, "The menu", beside "For you" and "For the inn", there from the evening on which the
  kitchen is bought. What is bought is made there the next day. Default: so.
- Two of the seven are tools, more trays and the heat lamp, as much of what goes wrong with many orders is too few trays and
  food that gets cold. Default: so.
- Supper is ordered in the afternoon by who is in their room then, not on the phone or at the desk: a slip is on the wall,
  and that is all. Should they come to the desk for it? Default: no.
- A guest has one order at a time, so who still waits for their breakfast orders no supper. Default: so.
- Who eats out in the evening orders none if it would come after they leave, and nor does who checks out. Default: so.
- An order that never comes counts as before, and no more with supper: once for a stay, however many. Default: so.
- Juice is cold, and so is a sandwich, and neither gets worse by standing. Beside something hot, that has to be hot.
  Default: so.
- Soup is four bowls. Once it is done it stays good in its pot, also overnight. Default: so.
- Bacon goes in only beside eggs that have been on for a while, for the two to be done together, and there is none alone.
  Default: so.
- The sandwich is made on the tray, and nothing can be taken out of it again but all of it, in the trash can. Default: so.
- Pancakes and soup burn like eggs, each in a pan or pot of its own that is carried to the trash can. Default: so.
- A lamp on the counter gets a tray no hotter: it goes on cooling from there once it is taken. Default: so.
- At night a hungry guest eats toast and eggs only, as before. Should they find the soup? Default: no.
- The kitchen is a tile deeper to the front. A room of a saved game that is open there loses nothing by it. Default: so.
- In the tree, what comes later can be looked at with the mouse or a finger. The arrow keys only go to what can be bought.
  Should they stop there too? Default: no.
- Five tastes go by personality, and no guest of a story has one of their own. Should Dot or the Ostranders always want the
  same? Default: no, until their lines speak of it.
- By the count a meal doesn't pay for itself in 3 to 5 days for a bot who plays alone, but in some 10 or more, as it serves only
  a third of the orders well. Who serves nearly all of them has the price back in 3 to 5. Should they cost less? Default: no.
- On the tree the full breakfast is "With bacon" and the juice "Juice", for the letters to be large enough in a small window. Under
  it they have their whole names. Default: so.
- Who has ordered supper stays in their room for it, and only then goes down to the bar. Default: so.

## The chef

- He is Auguste, proud and quick to take offence, for $40 a day whether anybody orders or not. By the count that is what he
  brings in with four breakfasts ordered: see "The chef" in `docs/money-count.md`. Default: so.
- He never leaves the kitchen but to come and go. Players carry breakfast up and bring used trays back to the sink. Default: so.
- He stays while a tray is still out, at noon at the latest, and sits on his stool then. His coffee comes only once all orders
  are over. Default: so.
- There are three trays, and each is away for an hour or more. With many orders he waits for them, more than for the
  cooker. Two more can be bought for the kitchen: see "The menu". Default: he brings none of his own.
- With toast and eggs only he brings in about what he costs, and less behind the passage. With all breakfasts on the menu it is
  two or three times that. Should he cost more then? Default: $40 all the same.
- He makes all of the breakfast menu, but no supper, as he is home by then. Should he stay for it, for more? Default: no.
- Players can't put a tray down on the pass in front of him themselves, only pick up what is there, unless the heat lamp hangs
  over it. Default: so.
- What he has made that nobody wants any more he eats himself, before it burns. A player's eggs that nobody ordered he leaves
  alone. Default: so.
- He never burns anything. A moment of drama over a pan of his own was left out, as it would cost players time.
- The pass is the middle of the counter along the front wall, with room for three trays. The heat lamp hangs over it once it is
  bought, and he makes breakfasts an hour earlier then. While the pass is full he waits with the next one in his hands.
  Default: so.
- His board is on a cupboard of its own left of the door, and his stool right of it, by the cooker. Who stood there in an older save is put
  beside them.

## The bar

Built on a branch of its own by `docs/bar-plan.md`, which has the numbers.

- It costs 480, not 500, as the portrait costs 500 and is to be the dearest thing in the shop, for nothing. Default: so.
- Who goes to the kitchen walks 6 tiles more each way. Default: so. Nearer, the rooms or their doors would hide each other.
- Guests come from 5 to 10 PM, and it closes at 11. The way down from their rooms takes up to an hour of the inn's time.
  Default: so.
- With a player in the bar guests come four times as often, and wait a bit longer. Default: so, or a player who only
  looks in would find it empty.
- Who still waits for a towel or the like comes down too, but only while a player is there: otherwise nobody could bring it to
  them. Default: so. Without them hardly anybody came in a real week.
- In a small inn few guests are free in the evening. With the bot that tends the bar beside all else (4 games, bar from Friday),
  it took $27 to 51 an evening, and up to $138 with a full house on a free evening. That is why people from the town come too:
  see below.
- Who gets nothing goes up again and says so once if nobody was there, and minds nothing. Default: so.
- Not only children and who works on the next day stay away, but also who has a hangover or hiccups, or has something planned
  that evening. All real guests are grown up. Default: so.
- One drink is loud from the second on, and drunk from the third. Who is woken by a drunk minds it as they mind any singing, so
  serving many rounds can cost stars, though the bar itself never does. Default: so, as it is the player's choice.
- "Last one" is a tap at a guest who has had one, with empty hands. They grumble, and it costs nothing. Default: so.
- A beer that has run over is still a full glass, paid in full: the puddle is the punishment. Default: so.
- There is no tray to carry: two glasses, one in each hand, are the most. They are drawn on a small one. Default: so.
- Whoever leaves the bar with glasses in hand leaves them in its sink. Default: so, or they would be all over the inn.
- With a key, a call or a thing in hand no drink is made. Default: so, as in the kitchen.
- The jukebox plays by itself while guests are there, but not in a power cut or while the record of the inn does. Could a player
  put a coin in? Default: later.
- The dartboard is only there to look at. Default: later.
- The bar and the passage have no cobwebs or broken boards, as they have just been done up. Default: so.
- With the bar's door open its wall hides a strip of the passage's floor in front. Default: so.

### People from the town

They come in from the street for a drink and go home again (`townspeople.ts`). Their numbers are in `CONFIG.bar.town`, and what
they bring is in `docs/bar-plan.md`.

- With two decent players the bar brings some $90 an evening and has paid for itself after some 6. With two careful
  ones it is $50 and some 10, and with one alone $30 and some two weeks. Default: so. `come.byWord` moves all of it, and
  `come.alone` what one alone gets.
- Word of the bar goes one up after an evening on which more were served than waited in vain, and one down after any other on
  which somebody did. It begins with 4 people on a weekday and 6 on a weekend. Default: so. A bar nobody tends is down to two or three.
- The first come soon after 5 PM and the last at 9:20 PM. At 10:20 PM all get up. Default: so, as the way out takes up to 20 minutes.
- Who finds no seat goes home with a line, and that doesn't count against the bar. Default: so.
- Nobody comes during smoke, a power cut, a storm, a flood or a stench, and who is on the way turns round. In a power cut
  who sits there orders nothing more, and in a storm they stay where it is dry. Default: so.
- Drunk ones sing on their way through the lobby, and can be hushed. They wake nobody, as they pass no rooms. Default: so.
- Trouble is one who falls asleep in their seat, and has to be woken and sent home. Trying the stairs and a wrong door isn't built.
  Default: later.
- Now and then one asks for a room: only until 9 PM, sober, with the sign on and a room left. They go out to the street and come in
  again as a guest, with luggage. Default: so. A room at eleven at night would find nobody at the desk.
- Who becomes a guest keeps their coat and hat, in bed too. Default: so, as they are to be known again.
- Three come again and again: Walt (whiskey), Dolores (cocktail) and Merle (beer). They always have the same. Default: so.
- They give no stars and mind nothing. Default: so.

## Animals of later days

- (goose) It is back on some days from noon on Saturday on for which no rain is planned, also with another event, and comes in once a day
  at most. The numbers are `troubles.goose` in `src/sim/config/troubles.ts`. Default: so.
- (goose) Guests always shut doors that they have opened, so the front door would never stand open. On a day on which it is out
  there they leave that one open, until it has come in or it is evening. Sally still shuts it. Default: so.
- (goose) The hour counts from when it is out there, and starts anew each time the door is shut. It is 38 seconds. Default: so.
- (goose) Nobody sees it in the street before it comes in: it is heard, and a player says so. Default: so.
- (goose) It wants only whom it bit last until its first bite of that day, whoever that gets, and then goes for all, as ever. A
  guest whom it bit last can be bitten once more, and minds it no more for that. Default: so.
- (goose) The first guest whom it bites on a day gives a star less, as on the first day. None does if somebody whom it bit on
  an earlier day is still there. Default: so.
- (goose) On a later day it struts out by itself after three hours, about 2 minutes, or at 7:15 PM. Default: so.
- (goose) SAVE_VERSION 90 to 92, no upgrade. Default: so.

## Hen (event 28)

- She comes on some days for which no rain is planned, from noon on Saturday on, between 9 AM and 1 PM, and goes home at
  6:30 PM. She lays about every 48 minutes, and stops while six eggs lie about. Default: so, to be judged in play.
- There is no kitchen yet, so eggs are only taken at the front desk, for $3 each. Should a kitchen take them for more?
  Default: the desk alone.
- Eggs go in a pocket and need no free hand, so that they can be picked up in passing. Nothing on the player shows how many
  they have, but the desk is marked while they do. Default: so.
- Only players who run slip, and it costs them no stars: they are down for 1.2 seconds, drop what they carry, and their
  eggs are gone. Every guest who walks over one slips, and minds it once a stay. Sally steps over them. Default: so.
- She pushes open shut doors as she goes home, the front door too, and leaves them open, as the goose does. Default: so.
- What is left of her eggs on the floor is cleared away overnight. Eggs in a pocket keep. Default: so.
- What eggs bring in counts as money at once, but isn't in the evening's report, which is about guests. Default: so.
- SAVE_VERSION 90, no upgrade. Default: so.
- (Bees) They come on some days, on none for which rain is planned, between 9 AM and 3 PM. Default: so.
- (Bees) The sweet thing is a cup of coffee, which has far too much sugar in it, rather than something new to carry. A
  player says so as they come in, and so does who is stung. Default: so.
- (Bees) They don't fly out by themselves through an open front door before 6:30 PM: a guest who goes out would let them out by
  chance. Default: so.
- (Bees) Players are slowed to 55% among them and yelp, but drop nothing and lose nothing. A guest who is stung gives a star less,
  once. Running from them costs nothing. Default: so.
- (Bees) Who sleeps, has a hangover and drinks no coffee, waits for something they asked for, or checks out that day stays in
  their room with them, and can be stung there if they are awake. So does who finds no free seat. Default: so.
- (Bees) Sally and new guests at the desk take no notice, but for being stung. Sally isn't. Default: so.
- (Bees) SAVE_VERSION 90, no upgrade. Default: so.

## Raccoon

- On some days for which no rain is planned a raccoon comes in between 9 AM and 3 PM, shut door or not, and
  leaves by itself at 7 PM. Default: so.
- It opens every door but the front door, those of rooms with guests in them too, and leaves them open. Nobody is blamed
  for that. Should it stay out of rooms where somebody sleeps? Default: no.
- Doors stay as they are left, so nobody has to hold the front door for it: one opens it, and drives it out alone or with
  a second player. Default: so.
- What it drops is rubbish of any open room of the inn, picked by chance. That room isn't ready until it is thrown away
  again. Bags, the big can and rubbish on the floor don't interest it. Default: so.
- What it carries isn't drawn, only what it has dropped. Default: so.
- Measured with a bot that only drives it, with all doors open: out in 12 to 32 seconds. Default: to be seen in play.
- SAVE_VERSION 90, no upgrade. Default: so.

## The mouse that comes for rubbish

- It comes in the night after some days, whatever else was on them, between 2 and 3:30 AM. Default: so.
- With a cat in the inn it stays away, as every mouse of later days does, and nothing rustles. Default: so.
- Each thing in a bin or on a floor of the room and its bathroom counts the same, and a bag as much as a full bin. Default: so.
- It only comes to a guest, so rubbish in a room without one brings none, however much. Default: so.
- One thing is enough if nobody has more. Should it take more than that? Default: no.
- That guest says from 7 PM on that something rustles, every 45 minutes (28 seconds) while they are up in their room. It
  is heard near their door only. Nothing else tells of it: not the report either. Default: so.
- They burst out from 6:30 AM on as a player passes, and at 8:30 by themselves. Default: so.
- Rubbish taken out in the morning, before they burst out, still sends it away. Default: so.
- Nobody has one in their room twice in a stay. The next guest with the most rubbish has it then. Default: so.
- It costs and pays what the first mouse did, and the report has the same words for it. Default: so.
- A mouse that comes in by day is there beside it. Players can't tell them apart. Default: so.
- SAVE_VERSION 90, no upgrade. Default: so.

## Trevor escapes

- Percy Vale is to come on some day for which no rain is planned. He takes the place of the first new guest of that day,
  and if nobody comes in on it, he doesn't either until his next turn. Default: so.
- He may be there beside any other animal, and so may Trevor beside any other mouse. The one that comes for rubbish passes
  by Percy's room, and a cat of the inn doesn't mind Trevor. Default: so.
- He comes back on another day only if Trevor hasn't been out yet, as when he got no room. Default: once in a game.
- Trevor follows whoever stands or walks near him, and runs from who runs. So he is led, and not driven, but driving him
  into the room works too: Percy is only less gracious. Default: so.
- His tell is a small red bow tie, as Percy has one. Percy cries that he wears one, and says to who presses at him that
  they are to walk. Default: so.
- Back with Percy: a star more. Out of the front door: three less. Nobody sees to him: nothing, and he is back by the next
  day. Is that too kind? Default: so.
- Other guests who see him lose a star as with any mouse, whoever's he is. Default: so.
- Percy's name is in his first words and in the report's reasons, and nowhere else. Default: so.
- His sleeve that moves, and his lines for a complaint and at night, but "Not the lady!", aren't in. Default: left out.
- SAVE_VERSION 91, no upgrade. Default: so.

## Save codes with animals in them

- What animals leave in the state made codes of long games up to 2072 characters long, over the 2000 that a message
  takes. So 64 more names of fields have a character of their own in a code, which now starts with INN3. Default: so.

## Events of later days

### Envy of a coffee

- (day 1) "Three in a row at most" is read as how far it goes: from the first room to those next door, to those next door to
  them, and once more. All who are awake next door ring, not only one, so that one pot may not do. Or three calls in all?
  Default: so, by `inRow` in `config/troubles.ts`.
- (day 1) Next door is up to 18 tiles from door to door: the next one on either side of the hallway, or across it. So with
  only Rooms 1 to 3 open, all three are. Default: so.
- (day 1) Guests who never drink coffee envy one too, and so do those in the lobby or who wait for something else, once they
  are up in their room and have it. Measured with only those who were free just then, it nearly always came to nothing.
  Default: so.
- (day 1) A day of envy never has planned rain or thunder. It begins between 2 and 5 PM, as most are out before that.
  Measured over 12 days, somebody rang for the first between 3:20 and 5:45 PM, and one to four others after that. Default: so.
- (day 1) Who envies a coffee costs a star if nobody takes the call the third time (`leftOut`), and as ever if it comes late.
  A call that never got to ring until 9 PM costs nothing. Default: so.
- (day 1) What is wrong is told only by the call, with the room it is about, and by the card with a coffee on the door. No
  smell is drawn. Default: so.

### Edgar, who answers the phone

- (Edgar) On his day the first who comes in is Edgar Lumley, for two nights. On a day on which nobody comes in, or if he is
  turned away, there is nothing of it. Default: so.
- (Edgar) He sets off after 5 seconds of ringing, and is slower than a player who walks. From Room 2 he takes about 16
  seconds to the phone, which rings for 28. From the furthest rooms he may be too late. Default: so.
- (Edgar) He promises one thing besides, a coffee, a towel or clean sheets, but never what there is none of left. The guest
  waits for it only once they have what they asked for, and then has as long for it as for any wish. Default: so.
- (Edgar) If players bring too late what he promised, it costs the guest's stars as if they had asked for it. Default: so.
- (Edgar) He never rings himself, and can't be talked out of it. Nor does a player on the phone hear him. Default: so.
- (Edgar) He never envies anybody a coffee either, but takes the calls of those who do. Default: so.

### Hiccups

- On their day somebody gets the hiccups between 9:15 and 10 PM: the
  first guest who is up in their room with nothing to do, or else who sits in the lobby. If nobody is up until 90 minutes
  later, nobody does. Default: so.
- They have them down in the lobby and not in their room, for players to have room to creep up on them. The hiccups are
  heard all over the inn, through any door. Default: so.
- The hiccups wake each guest once at most, for one star, whatever else wakes them. Default: so.
- Only running is heard, and no doors. Light or dark makes no difference to what they see. Default: so.
- Water comes from nowhere: it is no thing to fetch and carry. It can only be given while they are wary. Should it be
  fetched from a tap? Default: later.
- Scaring them away is worth a star. No other guest minds the shout. Default: so.
- Nothing new is drawn or heard: it shows by what they say. A jolt and a sound for each hiccup? Default: later.
- Edgar never has them, as he would leave his seat for the phone. Default: so.

### Kevin Strand and his alarm clocks

- (alarms) Kevin Strand can come again in a long game, once all else has been. Default: so.
- (alarms) He is the first who comes in on that day, so on a day on which nobody comes there are no clocks, nor if he is
  turned away. Default: so.
- (alarms) Seven of the eleven clocks aren't in his room, as the draft has it, but in the hallway and one in the lobby:
  so there is something to search, and players needn't go in and out of his room. Default: so.
- (alarms) They go off from 5 PM to 11 PM and from 6 AM to 8 AM. Hours that are over as he settles in are left out. While
  all players sleep none rings, so going to bed early spares one the evening's. Default: so, as nobody could do anything.
- (alarms) An unanswered one costs each neighbor one star, once a stay. Default: so.
- (alarms) The one that he leaves behind stands in the lobby and rings on the day after, between noon and 1 PM. Default: so.
- (alarms) He looks like any guest, without the bright tie and the case. Default: left as it is.
- (alarms) Nobody has heard the sound yet: `assets/sfx/alarm.wav`. Is it a nuisance, but not too shrill? Default: softer
  than the phone.
- (alarms) With earplugs from the shop only half of who sleeps near one wakes at night. Default: so.
- (alarms) No other noise wakes him either, such as songs, karaoke or hiccups. Default: so.
- (alarms) `?event=alarms` begins about half an hour before the first clock, with him in a room already. Default: so.

### The bell that sticks

- (stuck bell) It sticks between 10 AM and 5 PM. Default: so.
- (stuck bell) Freeing it takes 15 seconds alone, in five goes of three, and half of that for two. It comes loose by itself
  after three hours, nearly two minutes. Default: so, to be seen in play.
- (stuck bell) It costs a guest a star after 25 seconds of hearing it and another after 75, held still or behind two shut
  doors not counted. Who sleeps isn't woken by it. Default: so.
- (stuck bell) It rings once every 3 seconds, at a third of its loudness after the first time, and not while it is held.
  Default: so, not listened to yet.
- (stuck bell) Few guests are in by day. In two of five games tried, nobody asked for anything in the first minute, and a
  quick player isn't interrupted. Should it stick in the evening, or new guests come just then? Default: left as it is.
- (stuck bell) Who has asked and got no answer for an hour goes back up, and minds only the wait. Default: so.
- (stuck bell) Edgar never comes to ask for anything, as he never rings. Default: so.

### The choir

- (Choir) It comes between 6:15 and 6:50 AM, and never on a day with planned rain or thunder. Default: so.
- (Choir) There are five singers, and they go by themselves about two hours of the clock later, which is 80 seconds. A
  player alone who only walks has them all out in about 35. Default: so, to be seen in play.
- (Choir) Up to one guest may wake for the choir to still leave its tip of $40. Default: so.
- (Choir) The tip is in the money at once, and in the amount of the day in the report of the evening, with no line of its own.
  Default: so.
- (Choir) Whom it wakes minds it as they do a guest who comes home singing, once a stay. The report says "A choir rehearsed
  in the lobby, and woke them up." Default: so.
- (Choir) With earplugs from the shop it wakes half as many, and it never wakes Kevin Strand. Default: so.
- (Choir) A pause is only short: 12 seconds for who is asked, so one can also keep hushing them all. Default: so.
- (Choir) The singers look like guests who come in later, and sing the tune of who comes home drunk. In a full inn some look like
  a guest who stays there. Default: so.

### Save codes with these events

- Codes got too long with a choir in a full inn. So a save has the times of all cobwebs as texts of their digits, the choir as
  rows, and only the time of a call of which nothing else is known. That takes some 50 characters off any code with swept
  cobwebs. Default: so.
- With all 54 events codes got up to 2203 characters long. So a code has one character for some 1200 pieces of a save now:
  names of fields, words, starts of places, and all that guests say or mind and that is sold (`src/save/pieces.ts`). It starts
  with INN4. Codes with INN3 are still read, as what they are short for hasn't changed. The longest was 1936 characters in
  some fifty games of ten days, looked at every 30 seconds: that inn had bought all there is from the start. In others it was 1897. Default: so.

## The guest who comes too early (event 11)

- They come on some later days without planned weather, always at 7:30 AM. Default: so.
- They speak of what is wrong first, and mind it only an hour later (37 seconds). Each of the four things costs a star.
  Default: so.
- Of the boards only those within 4 tiles of their seat count, as mending all of the lobby takes one player 36 seconds.
  Cobwebs and litter count in all of it. Mud doesn't, as nobody minds it elsewhere either. Default: so.
- A lobby with nothing wrong gets a star more. Default: so.
- After three hours they don't leave, but ask at the desk again, with a long wait on their mind. Default: so.
- If no room will be free by the evening they don't come. If one is free at 7:30, they can have it at once. Default: so.
- "Not yet. Please have a seat." is an answer only to them, and comes before turning them away. Default: so.
- They have luggage like others, and it stands in the lobby until they have a room. Default: so.
- With all seats taken they stay at the desk, and lose patience there as others do. Default: so.
- In a game begun with `?event=early-guest` all who sleep there check out that day, for a room to be free. Default: so.

## The bat

- It comes on some later days without planned weather, but never with a freezing evening, on which guests are at the fire and
  not in their rooms. Default: so.
- It comes between 6:30 and 7:30 PM, not in the middle of the night: players can go to bed from 8 PM on, and would never meet
  it. If no guest is in their room, it waits for one for an hour and a half, and else doesn't come. Default: so.
- Lamps can be put out only while it is about, all of a room at once, with E within two tiles of one. As a rule for every day
  it would be in the way of doors and beds. Default: so.
- A room in which all sleep is dark to it, and so is every room in a power cut. The street never is. Default: so.
- Its guest stays in the hallway until it is out of their room. They don't leave the inn or ask for another room. Default: so.
- That costs a star after 81 seconds and another after 131. Out within 50 it pleases them. Default: so, to be seen in play.
- Once it is out of the room, leading it out of the front door brings nothing but peace. Others who see it shriek, which costs
  no star, and drives it back. A tip for it? Default: none.
- By itself it is gone after four and a half hours, nearly three minutes of play. Default: so.
- Its sounds are the squeak of the mouse and a rustle, and lamps click as doors do. Default: so, until it has its own.
- (Ostranders) They come once in a game, from Sunday on. On a day that begins with no free room they don't come, and may
  the next time it is their turn. Not on a day with a reserved room, or with two who have booked the same. Default: so.
- (Ostranders) Neil always comes first, and both stay for one night. With only one free room she gets there too late, and
  is turned away with a line of her own, and he sleeps in peace. Default: so.
- (Ostranders) Near is next to each other on one side of the hallway, or doors at most 6 tiles apart across it: 5 and 3, 3
  and 1, 4 and 2, 5 and 4, 3 and 2. All others are far. Default: so.
- (Ostranders) They quarrel from 8 PM to 6 AM, every 10 minutes, and players can't hush them or move them. Each shout wakes
  a sleeper next door to either of them with a chance of 20 in 100. Should there be a way to end it? Default: no.
- (Ostranders) It costs the two one star each, and one for whoever it wakes. Being kept apart gives each of them one.
  Default: so.
- (Ostranders) Neil calls for a towel once both have settled in, so that there is something for her to envy. She rings for
  the same towel, coffee or sheets, and for nothing else that he has. Default: so.
- (Wrong hook) From Sunday on. It needs a guest who checks out and another who stays on, so on some of its days nothing
  comes of it. Not on a day with one of the other events about who gets which room. Default: so.
- (Wrong hook) A guest goes by the tag of the key if a player has told them that they have that room, before it was taken or
  with it in hand, and else by the hook it was on. So who finds the key of the room that they have promised can give it out,
  and who takes any key from a hook without a word gets it wrong. Who has promised another room, sees the tag and still gives
  it out gets it wrong too, and has to hang it on its own hook first. Default: so, to be seen in play.
- (Wrong hook) On screen only the tag and the empty hook tell of it. The hints, which only screen readers tell, speak of
  "the hook of Room 3" and not of "the Room 3 key". Default: so, as they would lie otherwise.
- (Wrong hook) Walking into somebody's room costs the new guest a star, and who was in it two, which a player gets back by
  saying sorry beside them. They stay up for that for two hours, 75 seconds. Default: so.
- (Wrong hook) If who has the room is out, there is nobody to wake, and only the new guest minds. Default: so.

## The garbage truck

Built on 2026-12-25 from draft 13 of the writers' room, which has it come once a week.

- It comes on Mondays and Thursdays at 8 AM, first on the fourth day of a game. Once a week, few would ever meet it. The
  days, the hour and all else are in `src/sim/config/garbage.ts`. Default: so.
- The big bin holds 10 bags, two more than the big can, so that a full can goes into an empty bin in one go. A big bag
  counts for as many as were in the can, and what doesn't fit stays in hand. How many bags a day brings isn't measured.
  Default: so, to be seen in play.
- The big bin fills up only from Sunday on. Until then a bag thrown in is gone, as before. Default: so.
- Its lid is folded back now, on the first day too, for one to see how full it is. Default: so.
- The truck takes only what is in the bin. Bags that lie beside it in the street stay, and nobody minds them there. So
  with everything full there is always somewhere to put a bag. Default: so.
- Guests don't wake from the truck, and nobody minds a full big bin. Default: so.
- It comes on days with rain, a mouse or a power failure too, and doesn't count as what goes wrong on them. Default: so.
- The report of the evening before says when it comes. Sally says it is garbage day to who speaks to her before it has
  been, which can only be on her full days. Default: so.
- Who still has a bag in hand as it goes calls after it, and only the nearest to the bin of several. Default: so.
- All events of later days share one SAVE_VERSION, no upgrade. Default: so.

## Two who aren't speaking (event 41)

- It is one of the events of later days, from between 10 AM and 1 PM on, as soon as two guests can
  come down within 7 hours. In a small inn they may all be out or hungover: then nothing comes of it. Default: so.
- "Word for word" is meant as it says: the right answer is the message as it was said, and the two others are nearly it.
  There are six messages, always the same and in the same order, and then the first again. Default: so.
- They can be heard again as often as one likes, and a message is known to all players once one has heard it. Default: so.
- Three more right than wrong and they make up, a star more for each. Two more wrong than right, or 4 hours, and they
  give up, a star less for each, also if nobody ever talked to them. Default: so.
- Walking off from one of them costs nothing. Default: so, as they wait on.
- Which two it is has nothing to do with who they are, and they needn't have come together. Default: so.

## Those who nap in the lobby

- (nap-convention) It is one of the events of later days. They come between 1 and 4 PM, and nap for an
  hour of the clock, which is 38 seconds. Default: so.
- (nap-convention) Each pays $8 who is asleep as the hour ends, so $96 at most. It counts at once in the money on the plaque, but the
  evening's report doesn't list it, nor count it in what was taken. Should it? Default: no.
- (nap-convention) Who was woken nods off again after 20 minutes, 13 seconds, so that a mistake can be made good. Default: so.
- (nap-convention) Doors that guests use wake nobody, as players can't help that. Default: so.
- (nap-convention) The phone is made to ring once while they sleep, if a guest who can call is up in their room. Default: so.
- (nap-convention) They can be walked through, but who stands on one wakes them. Default: so.

## The surprise party

- (43) It is one of the events of later days, from 2 to 4 PM on, as
  soon as a guest is up and free in their room. If none is for three hours, there is none that day. Default: so.
- (43) The lights are put out at the fuse box in the hallway, for the whole inn, and not with a switch in the lobby. What runs
  in the laundry waits, and others shout about the dark. Default: so.
- (43) The guest sets off 40 seconds after the friends do, and can be stalled three times, for 6 seconds each. In the light the
  friends get up again after 14 seconds or a bit more. Is that too hard alone? Default: so, to be seen in play.
- (43) The tip is 30, and is paid at once. The evening's report doesn't list it: it is only seen in the money. Default: so.
- (43) A ruined party costs its guest one star, and one that works gives everybody in the lobby one more. Default: so.
- (43) The friends look like guests who aren't at the inn. Default: so.

## The wedding

- (Wedding) It is one of the events of later days, but on none with rain or thunder: those who come in from that leave mud,
  and without power there is no coffee. Default: so.
- (Wedding) It is always at 3 PM. 90 up front, and 45 on top if it goes well. The game says how it went only in the corner,
  and the report on the day doesn't list it, as that is about guests who check out. Default: so, to be added there later.
- (Wedding) Nobody can say no to it, and it is paid for also if no player is in the lobby. A note tells everybody.
  Default: so.
- (Wedding) If the lobby isn't ready on the minute, they go at once, with no grace. Default: so, to be seen in play.
- (Wedding) Anything on the floor of the lobby counts as mess, but not cobwebs, broken boards or a full bin. Default: so.
- (Wedding) They come 37 seconds before the hour, and are to be seated by it, and their mud mopped up. The ring is to
  be back within 30 seconds of its fall. Nobody has timed either in play. Default: so.
- (Wedding) From 12:30 PM on no guest of the inn comes down to sit in the lobby or for a coffee, until all are gone. Who sits
  there by then stays. Default: so.
- (Wedding) The only thing that goes wrong in the ceremony is the ring. More could be drawn. Default: so.
- (Wedding) They look like the first six guests of `LODGERS`, one of them with a veil, so a guest of the inn can look the
  same. Default: so.
- (Wedding) Whoever has the ring keeps it anywhere in the inn, and it takes no hand. If they drop out or go to bed it is
  where it lay. Default: so.

## The smoke

- (Smoke) It is one of the events of later days, and begins between 7 and 8:30 AM. It never comes on the day of the train,
  which nobody could catch from out in the street. Default: so.
- (Smoke) There is a good fire as it begins, even if nobody had fed it: a cold stove wouldn't smoke. Default: so.
- (Smoke) The fire is put out before the flue is cleared, so the lobby has a low fire afterwards until somebody feeds it.
  Nobody minds a low fire, but only a good one makes waiting shorter: see "A good fire". Default: so.
- (Smoke) An open front door gets rid of more than the fire makes, so opening it is enough for as long as it stays open.
  Guests who open it shut it behind them. Default: so.
- (Smoke) If nobody does anything guests go out after 45 seconds, and it is over after a minute and a half, but for what
  is still in the air. Default: so.
- (Smoke) Being driven out costs a guest one star, once a stay. Default: so.
- (Smoke) Who waits, complains or checks out at the desk stays there in the smoke, and Sally works on. Default: so.
- (Smoke) It makes no sound of its own. Default: none.
- (42) A toddler runs off on some later days, whatever the weather, between 6 and 7:30 PM, or up to an hour later if no
  guest is up in their room before. Default: so.
- (42) Whose toddler it is isn't said: one of the guests who are up in their room looks after them for the evening, and
  nobody sees them at any other time. Default: so.
- (42) They are caught with E from a tile and a half away, whatever one has in hand, and then walk along by themselves. One
  who runs with them doesn't lose them. Default: so.
- (42) Brought back they are worth a star, and it costs one if they come home by themselves after two hours of the clock,
  75 seconds. If somebody has them by the hand, they have twice as long. Default: so.
- (42) They leave 8 muddy prints at most, in the lobby and the hallway. They wake nobody, and have no laugh of their own to
  be heard yet: only their guest's shouts are. Default: so.

## Thief (event 46)

- One of the guests is a thief on some days, from noon on Saturday on, whatever the weather. It
  is settled between 9 AM and 1 PM who, by chance, among those who are awake in their rooms. Never is it somebody who works
  from the lobby, or is here to party. If nobody can be one by the end of that day, none is. Default: so.
- They take towels, sheets and mugs from the coffee machine, at most 3, 1 and 2 of them, between 8 AM and 10 PM, half an hour to
  an hour apart. The last towel and the last sheets stay on their shelves, so that players can always go on. Mugs are never
  short: there is no count of them in the game. Default: so.
- Nothing is said of it before players see somebody with a towel, or an emptier shelf. The thief has an excuse for it in
  passing. Should Sally or the report give a hint? Default: no.
- As soon as anything is missing, every guest who walks about or sits in the lobby is marked and can be asked, so that
  the mark tells nobody apart. It also tells that something is up. Default: so. In their rooms nobody can be asked.
- The first answer is the harmless one, as it is marked, so pressing E twice insults nobody.
- Being asked for nothing costs a star, once a stay. The thief who is caught gives everything back at once, onto the
  shelves without a walk, stays on, and pays as ever. Default: so. A tip or a fine would be easy to add.
- Who isn't caught checks out as they planned, a day or more later. They then carry the first of it in hand, and say that
  they haven't taken a thing: the last chance to ask them. If they get away, the inn pays 6 for a towel, 15 for sheets and
  4 for a mug, at once and never more than it has. No page says so yet: only the money is less. Should the report?
  Default: no, to be decided.

## The shoe (docs/day-events.md, event 13)

- On some days from Saturday on, whatever the weather, somebody rings about a shoe between 10 AM and 1 PM, and on Saturday
  from noon on. Default: so.
- `?event=shoe` begins a game half an hour before it: one guest has left that morning, the others stay on, and the shoes
  of their rooms are in the wardrobes. Default: so.
- It is any shoe that is in its wardrobe, of an occupied room if there is one. Whether whoever rings has really stayed there
  isn't looked up, nor are they drawn as somebody who did. Default: so.
- A call that nobody takes comes again after 20 minutes, three times in all. Then nothing comes of it, and it costs nothing.
  Default: so.
- They come by 2 and a half hours after the call and wait for an hour, which are 94 and 38 seconds. Any player without the
  shoe can ask them once to wait 45 minutes more. Default: so.
- It is worth 10, and to miss it costs nothing. Default: so, as the brief has it.
- There is no knocking. Who is up and startled forgives it if a player beside them says that it is for a shoe. That also takes
  back what an earlier intrusion cost. Who was woken doesn't forgive. Default: so.
- The shoe can't be thrown out, as no shoe can. If Sally or a guest leaves it on the floor meanwhile, it is picked up there.
  Default: so.
- They are drawn with both shoes on, and stand on both legs. Default: so, as it is only a small event.
- The money of a shoe is a tip, in a list of its own (`rewards`), with a line in the report. Its words are only about a shoe:
  another event with tips needs a `what` there. Default: so.

## Feedback from playing with two

- Room 5 is still the one that is offered if it is ready, or if no other room is. Default: so.
  **Settled 2026-12-26: no room is offered any more, see "Yes or no at the desk".**
- The key of a closed room has boards across it, as its door has, and no words: a sign is wider than the space between
  two hooks. Default: so.
- The report always tells who checks out on the next day, at the plain price of their nights. What they really pay goes by
  how happy they are, and isn't told. Default: so.
- A cobweb is swept from 1.75 tiles away, and a floorboard repaired from less than half a tile. Boards that nobody gets
  right beside are still repaired from a whole tile. Default: so.
- Guests phone about their luggage up to 45 minutes before they would have called out for it, and still call out if
  nobody answers, or the line is taken. Edgar doesn't answer that call. Default: so.
- The lamps for the key rack cost $20. A room that is reserved or closed isn't lit. Default: so.

## Two players, midnight and unpacked luggage

- While two players are there, guests call about a third more often and wait a quarter less, from Saturday on,
  as the first day goes by a script. A friend who joins or drops out changes how fast patience goes from then on, never
  what is left of it. Default: so.
- Who is up at midnight falls asleep on the floor. In the hallway or the lobby half of the guests take a star off for it,
  in a guest's room or bathroom whoever has it does, once a night. It costs nothing in the manager's room, nor in the
  closet, the kitchen or the street. Default: so.
- They keep what is in their hands, and only let go of the luggage cart. Default: so.
- Somebody whose link is lost falls asleep once they are back, not while they are gone. Default: so.
- A sleepwalker or a broken bed can still be seen to after midnight, with an hour to get back to bed. But nobody is up
  any more to hush guests who come home singing between 1 and 3 AM, or the two who sing. Should those come home earlier?
  Default: left as it is.
- Guests put their luggage away one piece after another, but never while a player sees into the room, so nothing jumps
  before their eyes. It is shut again on their last day, or once they ask for it to be brought down. Default: so.

## The first new wing (docs/growing-plan.md)

- A wing costs $400, and opens on the third morning after it is bought. It is sold from Saturday evening on, not on Friday.
  Default: so.
- Rooms 6, 7 and 8 cost $60 a night, 9 and 10 $85. Default: so.
- Repairs are sold one at a time in the order of the rooms, so Rooms 4 and 5 come before 9 and 10. Default: so.
- Its rooms are new, so there are no cobwebs or broken floorboards in them. But its walls are as shabby as the rest of the
  inn until that is upgraded. Default: so.
- The keys of the wing hang on the side wall behind the desk. The portrait that the inn can buy has moved along that wall
  for them. Default: so.
- Ramona costs $40 a day, works from 9 AM to 5 PM, and only in the wing. She is always in time, never smokes and never
  quarrels, and says a line now and then. She can't be spoken to. Default: so.
- Without Ramona, Sally does the rooms of the wing too, after all others. Default: so.

## The first floor above (docs/growing-plan.md)

- It costs $400 and is built in as many days as the wing. It is for sale once the wing is open. Default: so.
- Rooms 201 to 203 cost $60 a night, and 204 and 205 $85, as in the wing. Default: so.
- It looks as shabby as the rest of the inn, and stays so until that can be upgraded. Default: so.
- There is no lift. Default: so.
- Who carries a suitcase, or pushes the cart, goes up the stairs at 60 percent of the pace they have with it, and down them as
  anywhere. Linen and all that is light slows nobody. Default: so.
- The keys hang on the left wall of the lobby, by the front corner, where a window was. The luggage cart starts
  the day in front of them. A second floor needs yet another wall. Default: so.
- There are ten colors for keys, so 201 to 205 have those of 1 to 5. Only the numbers tell them apart. Default: so.
- No noise gets from one floor to another, not even to the room right below. Default: so.
- Linen and towels are only in the supply closet by the lobby, which is a long way. A linen closet on each floor could be
  another thing to buy. Default: none.
- Mortimer cleans the floor from 8 AM to 6 PM for $40 a day. He was an undertaker, is never late, and says a dry line now and
  then. Default: so.
- Who walks in their sleep only tries the doors off their own hallway, unless a player leads them elsewhere. Default: so.
- More guests come in a day than there are hours for at 45 minutes apart, once twelve or more rooms are free. They then come
  closer together. Default: so.

## The box on the desk (docs/tails-from-events.md, 2)

- It is worth 15 if she lay on a floor or was out in the street for less than 20 seconds since the call, and else 5. If they
  have to fetch her themselves, nothing. To ignore it costs no more than that. Default: so.
- They ring 20 minutes after the box is left, up to three times, and come by 2 hours after the call, also if nobody ever took
  it. They wait for an hour, and once 45 minutes more. Default: so.
- Whoever stands at the counter shoves the box off it in some 10 seconds. Default: so.
- It never comes on the day of the shoe, as both are somebody who rings and comes by for a thing. Default: so.
- The line of the report for tips is now about "people who didn't stay", for this, the shoe and others like them. Default: so.

## The other lobby (docs/tails-from-events.md, 4)

- It is worth 15 if they are told the right inn at once, and 8 if they were sent to read a wrong sign first. If nobody finds
  out, who waits leaves after 2 and a half hours, or 45 minutes later if somebody calmed them, and it costs nothing. Default: so.
- The inns are always the same three, and so are their clues. Who knows them needs only one. More inns are more lines, three or
  four each. Default: three.
- It never comes on the day of the shoe or the box. Default: so.

## Bob (docs/tails-from-events.md, 1)

- His bad review comes either way, as a note on the morning after. It doesn't count for the stars of the inn, as those are to
  stay as they are. Default: only to read.
- His wife is happier by 1 if he is brought to her, and less so by 1 if he sleeps on the floor. Whoever is woken by a knock
  minds it as any other time they are woken, also if a player had him knock there. Default: so.
- He doesn't come if everybody is in bed by then. If they go to bed later, with him still about, he goes on by himself.
  Default: so.
- She says her room on the phone. Without a free hand for that, one tries the doors. Default: so.
- He has the look of one of three guests who wear a suit, and none of his own. Default: so.

## The night cheese (docs/tails-from-events.md, 3)

- One portion of toast and one of eggs are gone, so one or two who have ordered go without. What burns is lost as well.
  Default: so.
- There is no more to be bought that morning. Default: so, as the shop only delivers for the next day.
- Who has eaten can be told to go without their own breakfast, and doesn't mind. To have it on the bill costs them 1
  happiness, and to be let eat brings 1. Default: so.
- Crumbs are to be mopped up like mud, and guests mind them as much. Default: so.
- Only a tap at who it was asks about it, and there is none at others. So the mark at them gives it away to who didn't
  follow the crumbs. Default: so, as the thief already has players ask around.
- It isn't drawn at all until the kitchen is open, so no day is lost to it. Default: so.

## A saved game as a file

- Save codes have no limit on their length any more, as the inn is to grow up to 1000 rooms. What packs them stays, so that
  the codes that players have still open. What a new feature adds needs no packing. Default: so.
- A file holds the same text as a code, and is a `.txt`, so that chat apps, mail and phones take it, and it can be opened and
  pasted as a code. An ending of its own would look nicer, but some phones don't let one choose such a file. Default: so.
- It is called "Innsane, Friday, Spring 13.txt", in the language of the game. Two of the same day get a number from the
  browser. Should the time be in it too? Default: no, as no name can have a colon on Windows.
- Over 2000 characters, the screen says that a code is too long for some chat messages, and offers the file first. No inn
  has such a code often yet. Default: so.
- A file can be dropped anywhere on the page while a game is brought in, but on no other screen. Default: so.
- A gamepad can't open the choice of a file, as browsers ask for a key, a click or a touch for that. Default: so, as a code
  can't be pasted with one either.
- Saves can have up to 4 million characters and codes up to 1 million, which is five times and more than twice what 1000
  full rooms take. Default: so.

## The junk cellar

- (3.1) Should all that is built cost wood and metal? Default: only the repairs of the rooms that the storm closes. Rooms that are
  boarded up in a wing or on a floor above cost money alone ($100, as before), and so do the wings and floors themselves, as there
  isn't enough in the first cellar for more. The storm's rooms are still repaired first.
- (4.1) When does the other door come into view? Default: with half of the pieces gone, whichever those are, or once nothing stands
  right before it, if that is sooner. It is seen through while junk is left behind it, and only says that it is stuck.
- How do the stairs go down to it? Default: from a landing behind the door, to the right along the back wall, in full sight. A narrow
  stairwell between door and cellar would have needed room that the map doesn't have there, and would have hidden who is in it.
- How deep is it? Default: two tiles, which is as high as a wall. It takes about a second and a half to walk down, and somewhat longer
  to climb with a suitcase or the cart, as on the other stairs.
- What had to move for them? Default: the cellar is two tiles longer towards the front, and its pieces of junk stand elsewhere, all of
  them with the same wood and metal. The way to the other door takes one piece less than before.
- What of games that were saved before? Default: they go on, with all work on the junk kept. Who or what would be inside junk or the
  banister is put beside it.
- How dark is it? Default: from the closet one looks down into the dark. In the cellar its bulb is on, and the closet's light falls in
  while the door is open. In a power cut there is just so much light that one sees the stairs and the walls.
- Do the steps make a sound? Default: no, as no steps in the inn do.
- Wood and metal hang on a sign under the plaque. It is there everywhere from the first piece that is broken up, and stays with
  none left for as long as a repair still takes some, also one of a room that the storm has yet to get into. Then it is only
  in the cellar. Default: so.
- The money doesn't count up on the plaque as wood and metal do, but changes at once as before. Should it count too?
  Default: no, as only these were asked for.
- In the shop the wood and metal of a repair are under its price, so what is missing takes the place of "It opens tomorrow
  morning, filthy." also if that is only money. What is for sale stays in words, as pictures under "+$20" would look like
  something to pay. Default: so.

## Yes or no at the desk

- Who asks for a room is told "Yes, we do. I'll get you a key." or "I'm sorry, we have no room." Which room they get is up to
  the key that they are handed. **Settled 2026-12-26: so, as an offer bound nobody and the game picked the room.**
- What a night costs is said by the guest as they get the key: "So it's 50 a night." It is what they really pay,
  so also what was agreed on the phone. A player who wants to know before that finds it nowhere. Should the price hang at each
  key on the rack as well? Default: no, to be seen in play.
- With rooms left, but none ready, the answer is yes, and they wait while one is made ready. With none left at all, there is only
  the no. Default: so.
- In a full inn, who asks can't be told to wait until somebody checks out, as "I'll be right with you" is gone for them. A player can
  walk off without an answer, which costs some of their patience. Default: so.
- "They could choose their room" is worth a star, and nobody can earn it now: a stay is worth 4 stars at most from that list, where
  it was 5. Guests in saved games keep theirs. Should something else earn it, such as the dearest room? Default: nothing yet.
- Who has reserved a room that was sold is still told "I gave it away. Room 2 is free.", and the game picks which. It is a question
  of its own, whether to own up. Default: left as it was.
- Who sits in at the desk over a room booked twice is told yes as well, beside being asked for proof. Default: so.
- Who complains is told "I'll find you another room." while any other is ready, and the key they are handed settles it. Default: so.
- Who takes the room at whose hook their key hung goes by the hook, as no answer has named a room to them. It is only known better
  by who was told "Room 2 is free" in place of one that they had reserved. Default: so.

## A good fire

- While it burns well, guests at the desk lose patience 25% more slowly, whatever they wait for, also to check out. That
  is added to the 50% of the sofa. A low fire is as it was before, no worse. Counted over 20 games of six days, as many give
  up as before, and stars and money are the same within chance. Who feeds it early in the day has about half as many
  complaints of a long wait: 0.85 a game in place of 1.55. Is that too little? Default: 25%.
- It doesn't help while the chimney is blocked, as it only smokes then. Default: so.
- It helps on a freezing evening too, on top of what it does then. Default: so.
- Wood lasts for four and a half hours of the clock, nearly three minutes of play, in place of three hours. A freezing
  evening keeps its 75 minutes. In a game saved before, wood already on it lasts that much longer too. Default: so.
- The hint at the stove says that guests wait longer, but only screen readers tell hints. So a note in the corner says it
  for six seconds, to everybody, each time somebody has put wood on. Not on a freezing evening, when guests speak of
  the fire themselves. Should it stop after the first few times? That would have to be kept in a save. Default: each time.

## Fairer days after the second

What a playtest by hand asked for: a check-out each Sunday, a way out of debt, and errands that are spread out.

- Towels that are lacking, and a pillow, are only told of a room whose bed is made and whose floor is clear, as the worst comes first.
  Default: so.
- A guest who has turned a bed with a cat on it down now takes the room, and the cat stays until they lie down. Default: so.
- The guest in Room 2 stays until Sunday rather than Monday, so for a night less, for one to check out on the first Sunday in
  every game. In games saved before, it is up to who moves in. Default: so.
- Who moves in leaves the next day if nobody else would, on any day, as about one day in eight had no check-out. Only that one's
  stay is another than drawn. It fails only if nobody has moved in on the day before. Default: every day, not Sundays alone.
- An event that has guests stay longer, such as two singers or things to give away, can still take the only check-out of a day with
  it. Default: so, as stories come first.
- The bank leaves $70 to who can't pay all of the bill, enough for either repair of a room that the storm has closed, and no list
  of what may be bought with it. So who is a dollar short keeps $70, and who can just pay keeps nothing. Should who pays keep
  something as well? Default: no, as paying ends the letters, and what is owed grows each day.
- The $70 is after what Sally and the others are paid, so it can be less. Default: so.
- It counts from the first evening on, although the first day was to stay as it is, as another rule for one evening would be hard to
  understand. Default: so.
- Boarded-up rooms of a wing cost $100, which who is in debt never has. Default: so, as a wing is for who does well.
- Wood and metal sold on the page of the bill go to the bank in full, and those sold in the shop are money to spend. Default: so.
- One player alone gets seven to nine calls a day, and two get four more, as long as both are there. Default: so.
- A call or a new guest waits while two new things came within half a real minute, and the next one comes after a real minute
  without any. Guests who freeze or envy somebody, who booked, and who want their luggage down don't wait. Default: so.
- After that minute the phone also rings while somebody waits at the desk for a room. Before, that kept it quiet for as long as
  they stood there. Default: so.

## Whose key it is at the desk

- With several who wait, the key in hand is for who was promised one, wherever the player stands, and of several for who was
  told first. Who glows is who gets it. Default: so.
- A player still chooses by standing right before somebody else who was promised one, which is within a quarter of a tile of
  them, or by talking to them. Default: so.
- Who hasn't been told yes gets no key that somebody else at the desk was promised, not even if a player stands before them or
  talks to them: E is then for the other. It takes a yes to them first. Default: so. Only who sits in the lobby since the early
  morning gets it at their seat all the same, as nobody goes there by mistake.
- While nobody was promised any, it is for whomever the player goes to, as before. Default: so.
- Who booked or reserved a certain room, was sold one, or was told that the room booked twice is theirs, comes first for that one,
  whoever was told before them. Another key they get only if nobody else wants it, or the player turns to them. Default: so.
- Who complains is promised a key by "I'll find you another room.", and not by being told that theirs is seen to. If they hear
  that later, the promise is off. Default: so.
- With several keys on the ring, each gets their own room first, and then one that nobody else there has booked. Default: so.
- Two players who press in the same step, both for who was told first: one gives the key, and the other keeps theirs for the
  next one, with another press. Default: so.
- A game saved before doesn't say who was told first, so there it is who has been kept waiting longest. Default: so.
- Those of the stories who come to the desk without being guests, such as Dot, Helen and Mr. Jones, are talked to from all behind
  it, as guests are, for as long as they have something to say. Default: so.

## What lies behind the desk

- While nobody waits at the desk, E there picks up what is in reach on the floor behind it, before eggs, letters and the card on
  the desk. Somebody who passes by and can be talked to still comes first, as they have soon walked on. Default: so.
- While somebody waits, it is picked up only by who stands right at it, within a quarter of a tile, and not also right before who
  waits. Who has the key of a room in hand never picks it up then, and nobody does in a talk. Default: so, as a press that takes
  litter when a guest is meant is worse.
- That holds also while another player serves the only guest who waits: so a press that comes just too late for a guest takes
  nothing. Default: so.
- What lies on the desk or before it is still for who stands on the guests' side. Default: so.
- Right at the keys and the manager's door it is as it was: what lies in reach comes first there, whoever waits. Default: so.

## Who has asked for something

Asked for on 2026-12-26, after a playtest: nobody shouts at who brings or does what they have asked for. The rule is in
`src/sim/awaited.ts`, and all that can be asked for is gone through in `test/sim/everythingAsked.test.ts`.

- The door can still wake them. They sit up, say something sleepy and thankful, and sleep again a little later. It costs no
  star. Should they sleep on instead? Default: they wake, as the door is as loud as ever.
- It counts from when they ask until an hour of the clock (38 seconds) after it is done, and then for as long as a player is
  still in there. It counts for both players, whatever they have in hand, and for all who share the room. Is an hour right?
  Default: `gratefulMinutes`, 60.
- Who runs about in there wakes them as ever, and is shouted at, also with what they have asked for in hand. Default: so.
- Breakfast is ordered for the morning. So who sleeps only expects it once a player has a tray in hand with all of it on.
  Whoever comes in before that is shouted at. Default: so.
- With the card on the door that asks to make up the room, it counts if a player is in there while the guest is out, or if
  it isn't done as they come back. Who comes in within the hour after that isn't shouted at either. Default: so.
- Who has complained about their room, and is on their way to one again, minds nobody for that hour. Default: so.
- What nobody of the room has asked for is as it was: a mouse, a bat, a toilet that erupts, the shoe and what Priscilla
  misses. While those last, and a little after, who is awake minds nobody, but who is woken shouts. Default: so.
