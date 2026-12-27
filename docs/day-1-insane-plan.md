# Day 1 goes insane

Day 1 builds to a busload of children at 8 PM, then the title. That is 9 minutes of play from getting up (an hour is 37 seconds). The storm causes every disaster, and the music follows one number, the frenzy, from 0 to 100%.

## The day

- **5:32 AM, 0 to 10%.** No music in the opening scene. Plucked strings as you get up, a little more once you see the soaked guest. The Room 1 key, the master bedroom's, has a RESERVED tag from the start.
- **About 6 AM, jumps to 35%.** The guest of Room 3 bursts out screaming about the leak. Fixed: back to 25%.
- **8 to 11 AM, 40%.** Checkouts, as now. The guests of Room 1 leave, so the reserved room has to be made up by tonight.
- **About 11:30 AM, 50%.** The wind blows the front door open: leaves and mud all over the lobby, and the fire goes out. *New, but mostly made of things we have.*
- **About 1:30 PM, 60%.** Three soaked people at once, as the road is flooded. They all want the master bedroom. Only Room 4 is free, if it is made up. *Uses the arrivals we have.*
- **About 3:30 PM, 70%.** Lightning, and the power goes out. Find the fuse box in the dark, while guests shout from their rooms. *New, and the biggest of these.*
- **About 5:30 PM, 85%.** Everything at once: a toilet overflows, the leak is back, and a goose has come in and runs from you. *The goose is new. It can be cut.*
- **About 7:15 PM, drops to 5%.** The last thing is fixed. Quiet, and only the strings.
- **8 PM.** Headlights sweep across the windows. A polite person walks in, rings the bell at the desk rather rapidly, and waits: "I have a reservation for the master bedroom. May I have the key, please?" Everybody can still walk and work. With the key: "Great, let me just get the kids." Two beats of silence.
- **100%.** The door opens, children pour in and run everywhere, faster and faster. Black. **INN** (crash) **FUCKING** (crash) **SANE** (crash, one ding of the bell).
- **The report on day 1,** after the title and before day 2 opens, in silence. Then the mortgage and the shop, as now.
- **Saturday morning.** A wrecked lobby, and children asleep on everything, to a hungover "Morning Mood" that the front door cuts off behind them. Silence. Then Sally comes in late, as she does now, and looks at it.

## Rules

- Each disaster waits for the one before to be dealt with, up to a time limit, so slow players still get them all. At most two are open at once before 5:30 PM. 8 PM is fixed: whatever is still broken by then stays broken.
- Room 1 can't be given away on day 1. If it isn't made up by 8 PM: "Oh, they won't mind."
- Nobody can go to bed before the bus.
- The frenzy is worked out from the game's state, so friends hear the same and a loaded game goes on right.

## Steps, each one playable, test first

1. **Bring in `main`,** which has Sally, and save the music player, its score and the tango script here. Shrink the 11 MB of notes.
2. **Music in the game.** The frenzy sets instruments and speed. A softer start, no build-up of its own within the loop, quieter while people talk, and a volume setting.
3. **The first two minutes:** getting up, the guest, the scream, the fix. **Stop here and play it.** If this isn't great, the rest waits.
4. **The ending:** the tag, the person, the children, the crashes and the title. The children are only a picture, not guests with needs.
5. **The morning after,** with the children gone by about 9 AM.
6. **The disasters,** one at a time: door, three guests, power cut, then the 5:30 PM pile-up. Play and tune after each.

## To decide

- **Do the guests' ordinary phone calls stop on day 1 too?** There are one or two now. Default: yes, none, so only scripted things happen.
- **Does the goose stay?** Default: yes, but built last.
- **Do the children pay?** Default: yes, for the master bedroom only: 90.
- **Does the title come back on later days?** Default: no, only once in a game. "Inn Game" on the start screen becomes "Innsane", without giving away the joke.
