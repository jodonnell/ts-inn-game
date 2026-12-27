# Things: plan

Made from the text at the bottom, which is in the user's own words and wins wherever the two differ. Commits are
named `Things N: ...`. It builds on `list.md` to `list6.md` and `docs/done/trash-plan.md`, which are done.

Every new number goes in `CONFIG`, and every chance comes from the seeded random numbers in the state.
Items that change what is saved or sent raise `SAVE_VERSION` and `VERSION`, with no upgrade of old saves. An item that only
changes how the game plays raises `VERSION`. All words are in English and Spanish.

- [x] 1 **Mud doesn't stack.** No patch of mud is ever left where it would overlap one that is there already, whoever left
      that one. The guest leaves nothing there, and the patch counts as left: it isn't made up for further on, so a path
      that is muddy already doesn't get worse. Where the floor is clean, all is as now.
- [x] 2.1 **More time to close a door.** A guest's door that a player leaves open counts as left open after 8 seconds instead
      of 5 (`leftOpenSteps`). All else about it stays as it is.
- [x] 2.2 **Closing a door is easy to aim.** What was meant by the bigger window: the area to stand in, on both sides of an
      open door, from which E closes it is clearly larger than now, so nobody has to look for the spot. The hint shows in
      all of it. It holds for every door of the inn. Where something else is just as near, such as a job, a thing on the
      floor or a guest to talk to, that still comes first, as now, and opening a door stays as it is.
      Done so: E closes from two tiles instead of one, about twice the area at most doors. The lobby side of the manager's
      door gains little, as most of it is behind the front desk, where E is only for guests and the phone.
- [x] 3.1 **Plunging looks like plunging.** Who unblocks a toilet has a pose of their own instead of the mop's: bent over the
      bowl, both hands on the handle of a plunger, which is drawn like the mop is and goes up and down in the bowl. The
      mop isn't seen. It fits every guest bathroom's toilet from wherever the job can be done.
      Done so: as the job can be done from further off than arms reach, whoever does it is drawn stepping up to the bowl,
      and back afterwards. Two who help stand on two sides of it. Toilets have no lid any more, but an open seat with water.
- [x] 3.2 **Seeing to the fire looks like it.** Who puts wood on the fire in the lobby has a pose of their own instead of
      the mop's: crouched before the stove, putting logs in and stirring the embers. What they hold is drawn, and no mop is.
      Done so: a log goes in and then a poker stirs, in 3 seconds, which is how long the job takes. Two who help take turns.
      They walk round the stove to it, and the walk to a toilet is one with moving legs now too.
- [x] 4 **A big trash can in the supply closet.** It stands on the closet's floor, is much larger than a room's bin, and
      holds 8 bags. E at it with a bag in hand puts the bag in. When it is full it takes no more, and the hint says so. E at
      it with empty hands takes all of its bags out as one big bag, if there is any, and it is empty again. The big bag is
      carried, put down, picked up and minded by guests as a bag is, is drawn clearly larger, and goes in the big bin
      on the street, but not back in the can. A single bag can still go straight to the street. How full the can is can be
      seen. What is in hand makes the can glow as other places do. Getting towels from the shelves works as before.
      Done so: that the can is full is seen by the bags heaped over its rim, and only screen readers get the words, as with
      all hints of E. A bag is guided to the can from the hallway and the rooms, and to the street from the lobby.

The user's text, word for word:

> mud should not stack
> make the window for closing doors a bit bigger
> plunging should be a unique animation, lighting fire should be unique too.
> there should be a large trash can in the supply closet that can hold many bags.  those can be then taken to th edumpster as a combined one.

And on 2026-12-23, after item 2.1:

> oh i like tha change yu made to door time, but i actually meant that you can press e to close it in a bigger window. right now i find it fiddly to find the spot i need to stand to close it
