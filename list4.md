# Guests with lives of their own: plan

Made from the text at the bottom, which is in the user's own words and wins wherever the two differ. Commits are
named `Lives N: ...`. It builds on `list.md` to `list3.md`, which are done, and the same rules hold:

"A minute" is one of the inn's clock (0.6 seconds of play) unless it says otherwise. Every new number goes in
`CONFIG`, and every chance comes from the seeded random numbers in the state.
Items that change what is saved or sent raise `SAVE_VERSION` and `VERSION`, with no upgrade of old saves.
All words are in English and Spanish.

- [x] 1 **Guests get tired, each by a secret trait.** Early bird, ordinary, night owl or party animal. An unseen
      meter of how tired they are rises while they are awake and falls while they sleep: they go to bed once
      they are tired enough, and wake once they are rested. By their trait, most sleep about 8 hours at hours that fit
      it, some of them from after midnight. The walk-in, up all night, comes in at 100%: given a room they fall asleep
      at once, and sleep as long as it takes. The meter runs at a different rate for each guest, also for two with the
      same trait, and so will later ones. Nothing in the game names the trait or shows the meter.
- [x] 2.1 **Each is here for a reason, and goes out by it.** This is besides their trait, so that a night owl can be here for
      work. Who is here for work gets up for it, leaves in time for 9 AM and is back a little after 6 PM, on weekdays.
      Who is on vacation sleeps as they like, goes out for most of the day and stays out a bit later. Who is here to
      party goes out in the evening, comes back at night, and is hungover the next day: they sleep in, move slowly and
      want quiet. Others only rest, and go out for a short while or stay in.
- [x] 2.2 **Whoever was at a party comes back drunk, and loud.** Late at night they sway through the lobby and the hallway,
      singing out loud. That can wake the guests whose doors they pass, who are cross about it. A player who gets to
      them can ask them to keep it down, and then they go on to bed quietly, more or less.
- [x] 3 **They sit in the lobby.** Guests come down, sit in an armchair or on the sofa for a while, and go back up. No two
      take the same seat.
- [ ] 4 **Some work there.** Some of those who are here for work do it from the lobby rather than go out: they bring a
      laptop, and stay for most of the day.
- [ ] 5 **They fetch a cup of coffee.** Guests come for coffee from the lobby's machine, mostly in the morning, and drink it
      in a seat. If nobody has filled the machine there is none, and they mind. How much they want one is a meter too,
      and a cup makes them a little less tired.
- [ ] 6 **A routine for the whole day.** Their meters, such as how tired they are, how much they want coffee and how
      much they want to get out, decide what each does next. So the day hangs together, by their trait and
      reason and a little different each day, with no long stretch of nothing. What they say in passing gives a clue
      to what they are like.

Not in this plan, but it would make the most of it: new guests who arrive in the days after. Three of the first four
check out on the second morning.

The user's text, word for word:

> i want guests to have a more realistic life.  the majority of them sleep 8ish hours a day, with a bed time ranging from whatever normal bedtime hours are.  maybe the each have assigned secret traits like night owl, party animal, early bird.  then depending on what they do they would spend their time different.  so one might go out for the entire day and come back at night.  one might work from the hotel lobby all day.  they might want a cup of coffee from the lobby.  they should all be having a routine throughout the day so it feels like they are real characters.  what do you think.

And what they added on 2026-12-22, which goes before the rest:

> like maybe they need internal meters, like the guest that comes in who says they havent slept all night has like tired, 100% so they will fall asleep immiadatley when given a room and will sleep for however many hours
>
> and maybe the meteers deplete at different rates for differentt guests?
>
> like the guests might be there for different reasons.  like someone who is there for work will be gone from 9-6 or whatever.  a vacatiioner might be out a bit later.  maybe the party owl is hungover.  etc
>
> maybe the party animal comes back in late drunk singing and being loud
