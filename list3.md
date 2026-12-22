# Clearer and fairer: plan

Made from the list at the bottom, which is in the user's own words and wins wherever the two differ. Commits are
named `Clear N: ...`. It builds on `list.md` and `list2.md`, which are done, and the same rules hold:

"A minute" is one of the inn's clock (0.6 seconds of play) unless it says otherwise. Every new number goes in
`CONFIG`, and every chance comes from the seeded random numbers in the state.
Items that change what is saved or sent raise `SAVE_VERSION` and `VERSION`, with no upgrade of old saves.
All words are in English and Spanish.

- [x] 1 **Who is turned away walks out.** The guest at the desk at the beginning, told that there is no room, walks
      out of the front door for all to see, rather than disappear.
- [x] 2 **Much less mud.** In the rain, mud is mostly in the lobby, and less dense there than now. Only very seldom does
      a guest leave a spot in the hallway.
- [x] 3 **Towels can be put down anywhere.** A towel from the closet can be dropped like a trash bag. A guest who sees
      anything lying on the floor, be it a towel or a bag, is less happy.
- [x] 4 **Where does this go?** While a player has something in hand, what it goes into or onto is marked: the trash can
      for rubbish, the big bin for a bag, the rail for towels, the bed for a pillow.
- [x] 5 **A full clean counts the trash can.** A room whose trash can isn't emptied isn't fully cleaned.
- 6 **Skipped, as the user said on 2026-12-22: a sign for a clean room.** A green card shows by itself on the door of a
      guest room that is fully cleaned.
- [ ] 7 **An answer about the leak.** The guest who calls out about the leak can be answered: "I'll get to it right away",
      after which they are pleased if it is fixed at once, and unhappy if it isn't soon; or "I'll be with you shortly",
      which gives more time, but pleases nobody, and mustn't take too long either.

The user's list, word for word:

> if you turn the person away at the beginning they just dissapear rather than walk out.
> The guest who exits their room at the start of the game to alert you of a leak in their room: there should be an interactive dialogue option to respond "I'll get to it right away" (which then the guest expects the player to do so. If the player does not fix it in a very timely manner, the guest is unhappy. If the player does fix it immediately that provides a boost to guest satisfaction) or "I'll be with you shortly" in which case the player has some amount of buffer time before having to fix the leak, but the player can't take too long and it provides no boost to guest satisfaction.
>
>
> When holding an item like a trash bag, the trash can should have some kind of outline or illumination or icon indicating that the player-held item can be deposited into the indicated container. Same with a towel and the bathroom towel rack, or a pillow and the bed.
>
>
> If a trash can in a guest's room is not emptied, then that room should not be considered fully cleaned.
>
>
> There should be some kind of visual cue on guest's doors to indicate a room has been cleaned. A green placard on the knob, perhaps? This would appear automatically if "fully cleaned" conditions are met.
>
>
> There is way too much mud being tracked-in from guests' footprints. When raining, mud should predominantly appear in the lobby area and even then make it a little less concentrated. There should be an occasional muddy spot in the hallway from a guest but it should be very infrequent so the player doesn't have to spend all their time cleaning the floor.
>
>
> Items such as towels should be able to be dropped freely (just like you can freely drop trash bags) but if a hotel guest sees an item on the floor (like a towel or a trash bag) their satisfaction level drops.
