# More for the inn: plan

Made from the list at the bottom, which is in the user's own words and wins wherever the two differ. Small items
come first. Commits are named `More N: ...`. It builds on `list.md`, which is done, and the same rules hold:

"A minute" is one of the inn's clock (0.6 seconds of play) unless it says otherwise. Every new number goes in
`CONFIG`, and every chance comes from the seeded random numbers in the state.
Items that change what is saved or sent raise `SAVE_VERSION` and `VERSION`, with no upgrade of old saves.
All words are in English and Spanish.

- [ ] 1 **Mud is quick to mop up.** A patch of mud takes far less time to clean than now (2 seconds), so that a trail
      is done almost in passing.
- [ ] 2 **A better door sound.** Doors sound like real, solid doors of an old inn as they open and shut, and pleasant
      to hear many times.
- [ ] 3 **A kind word.** E next to a guest there is nothing to talk about with has the manager say something kind,
      like "Have a nice day."
- [ ] 4 **"What are you doing in here?"** A guest who is in their room as a player comes in acts surprised and angry,
      and tells them so: "What are you doing in here???", "I'm in here, come back later!!!"
- [ ] 5 **Making up the room of a guest who is out.** A guest who goes out for the day leaves their room to be made
      up, as Room 5 is at the start: the bed to make, the towels to change, and so on. It matters to them, as they
      come back, whether it was done.

The user's list, word for word:

> when you enter someones room when they are in there they should act surprised and angry.  What are you doing in here???  I'm in here, come back later!!!  etc.
>
> when someone goes out for the day you should make up their room.  like the beginning room 5.  change their towels. make their bed.  etc
>
> if you press e next to a person when there is no dialog tree, the manager says something like have a nice day.
>
> the door open sound isnt very good
>
> lets make th emuddy footprints much quicker to mop up
