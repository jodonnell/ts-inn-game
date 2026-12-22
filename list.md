# Guests' days: plan

Made from the list at the bottom, which is in the user's own words and wins wherever the two differ. The items are
in the order that lets each build on the one before, small ones first. Commits are named `Days N: ...`.

"A minute" is one of the inn's clock (0.6 seconds of play) unless it says otherwise. Every new number goes in
`CONFIG`, and every chance comes from the seeded random numbers in the state.
Items that change what is saved or sent raise `SAVE_VERSION` and `VERSION`, with no upgrade of old saves.
All words are in English and Spanish.

- [x] 1 **Only the progress bar while working.** While a player holds E on a job (sweeping, making a bed), no text
      box says "Cleaning up" or the like: just the progress bar shows. The hint of what E would do, before they
      start, stays.
- [x] 2 **Rain can be heard.** While it rains, a steady rain sound loops: louder on the street, softer inside. It
      fades as the storm clears, stops when it is over, and follows the game's sound setting and pausing as the
      other sounds do. Made by a `scripts/make-*.mjs` script, as the others are. In the opening scene too.
- [x] 3 **A guest keeps their key out of sight, and goes to bed.** A guest with a key isn't drawn carrying it; the
      rules still know they have it. Once the walk-in has settled in their room, they get into bed and sleep, drawn
      as the other sleepers are. Their stay, the report and being disturbed go on working.
- [x] 4 **Mud from the front door.** When the game starts, the walk-in has already tracked mud from the front door
      to where they stand at the desk. It is ordinary mud, to be cleaned as any other.
- [x] 5 **Four people are staying.** One guest sleeps in each of Rooms 1 to 4 at the start, instead of one or two,
      each with a personality and a number of nights they stay. Three of the four check out the next day, the
      fourth later; the walk-in has a number of nights as well. Nothing acts on the nights yet.
- [x] 6 **Every guest has a happiness.** One number for each guest that all that pleases or bothers them moves: what
      gives or costs stars now. The stars of a stay come from it, for everyone staying and not only the walk-in. It
      is worked out from what the state keeps of what happened to them, so that the two can't disagree, and isn't
      shown as a number in play.
- [x] 7 **Noise wakes sleepers.** Making noise in a room where somebody sleeps, such as opening its door, has a
      chance to wake them. If they wake, they shout at whoever did it to get out, and it takes a big ding out of
      their happiness. They go back to sleep after a while if it is still night.
- [x] 8 **A desk and a chair in every guest room.** Drawn, solid, and with a marker for sitting there. Every room
      can still be walked, worked in and slept in.
- [x] 9.1 **Guests wake in the morning.** Each wakes at a time of their own from 6 to 11 AM, sits up with the lamps on and
      reads their phone in bed. They go to sleep again at night, at a time of their own. Someone woken by noise lies
      down again only while they would sleep anyway (since item 7, at any hour). Coming in on someone awake disturbs
      them as it does now.
- [x] 9.2 **They get up and work.** Once awake a while, they get out of bed, get dressed, and work on a laptop at the desk
      or read their phone in bed, changing now and then. At night they go back to bed.
- [x] 10 **A leak in Room 3.** As a player is about to go into Room 5 to make it up for the first time, the guest of
      Room 3 opens their door and shouts "THERE'S A LEAK IN MY ROOM!". In there, water drips from the ceiling, and a
      player can fix it by holding E. Until it is fixed it costs that guest happiness. (The leak removed in
      `f1c8467` has drawing and sound to draw on.)
- [x] 11 **Checking out.** Check-out is at 11 AM. On their last morning, guests come to the desk before then, drop
      off their key and pay for their nights, and leave by the front door. Their room is then to be made up, and
      can be given out again. Guests pay as they check out and not as they check in.
- [x] 12 **Guests go out.** In the morning, some of those staying on walk out of the front door for a couple of
      hours or for the day, and come back to their room.
- [ ] 13 **Guests say how they feel.** A guest who passes by a player says something that fits their happiness:
      "This place is miserable" when unhappy, humming a nice tune when happy, and in between something plain.
- [ ] 14 **The phone at the front desk.** A phone stands on the desk. It rings now and then by day, for 5 to 10
      minutes, and E picks it up. It is a guest in their room: "I'm in Room 3, could I get an extra towel?"
- [ ] 15 **Bringing the towel.** A player takes a towel from the shelves of the supply closet and brings it to the
      guest who asked. If it takes longer than an hour or two, it costs that guest happiness.

## The list

> if you go into soemones room while they rae sleeping, making noise like opening the door can wake them up.  its a chance.  if they wake up they shout and telly ou to get out.  it affects their rating, a big ding.

> rain should have a sound effect

> so in the new intro only room 5 is open.  you know its not ready.  so you have to go make it up.  as you go to make it up someone opens room 3 right before your about to go in there.   THERES A LEAK IN MY ROOM, they shout.  you go in and there is a leak you can fix.

> each guest is is there for a certain amount of days.  at the start the inn has 4 people staying.  3 are checking out the next day.

> check out is at 11am.

> check out means they come and drop off the key and pay.

> people start waking up around 6-11. some people go out for the day or a couple hours. a couple people check out.

> there is a phone at the front desk.  it can ring for like 5-10 minutes.  if you get it people might say im in room 3, i want an extra towel.  you then goto the linen closet and get them one.  if you dont within an hour or two they ding the review.

> each customer has an internal happniess with the hotel that can be affected for all the reasons above.  if you see them passing by they will say stuff depending on it like "this place is miserable", or humming a nice tune.

> the initial guest should have tracked in mud from the entrance to where you first see them.

> we dont need the text box when you are doing something like sweeping or making bed, it doesnt need to say Cleaning up.  instead we should JUST see the progress bar.

> the newest guest shouldn't crarry the key around visibly it should just hide and be in their inventory.  when they get to their room they should goto bed.

> people should wake up in the morning.  they dont have to leave their room but they should be doing SOME activity. maybe reading their phone in bed?  maybe we should give these rooms a chair and a desk.  maybe they are on laptops working.
