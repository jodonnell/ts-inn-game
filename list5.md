# Guests come and go: plan

Made from the text at the bottom, which is in the user's own words and wins wherever the two differ. Commits are
named `Arrivals N: ...`. It builds on `list.md` to `list4.md`, which are done, and the same rules hold:

"A minute" is one of the inn's clock (0.6 seconds of play) unless it says otherwise. Every new number goes in
`CONFIG`, and every chance comes from the seeded random numbers in the state.
Items that change what is saved or sent raise `SAVE_VERSION` and `VERSION`, with no upgrade of old saves.
All words are in English and Spanish.

- [x] 1 **Mud takes as long to mop up as it used to.** 2 seconds for a patch, with its progress bar, as before `list2.md`.
- [x] 2 **Two guests check out on the first day.** Until now nobody did before Saturday, so check-out seemed not to work.
      Those of Rooms 1 and 4 leave on Friday morning. The guest of Room 3, with the leak, and the one of Room 2 stay.
- [x] 3.1 **New guests come in.** Somebody walks in from the street in the afternoon, goes to the desk, asks for a room and
      gets one, or is turned away, by the same rules as the walk-in of the opening. They are guests like the others from
      then on, with a trait, a reason and a day to check out.
- [ ] 3.2 **Three come on the first day, for two rooms.** After the two have left, three people try to check in, one after
      another. If the inn is full once two have a room, the last must be turned away.
- [ ] 4 **Close their door when you leave.** Who leaves a guest's room and doesn't shut its door may lose a star for it, and
      the guest says something about it when they pass a player.

The user's text, word for word:

> now mud is too quick to mop up lol.  go back to what it was previously.
> checking out doesnt seem to work.  two guests should check out the first day.
> then 3 people should try to check in.  one must be turned away.
> you should close peoples doors when you leave their room.  you could get dinged if you dont and they probabyl will say something about it when they pass you
