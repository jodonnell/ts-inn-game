# Carrying things away

Asked for on 2026-12-21: cleaning a room is more than one press. Things on the floor are carried to where they
belong. Trash goes in a can, which fills up, and its bag goes out to the bin on the street. A bag left where a
guest sees it costs a star.

## Decided

- **E at a thing on the floor picks it up,** and you are seen to hold it. You carry one thing at a time, and a
  key besides. With your hands full, E at another thing on the floor does nothing to it.
- **E with something in hand, and nothing else to act on, puts it down** at your feet. It lies there as anything
  on the floor does, and can be picked up again. Someone who leaves the game for good puts down what they carry
  where they stand.
- **Where each thing goes:** the bottle and the tray are trash, for a can. The pillow goes back on its bed. The
  towels go back on a rail in the bathroom.
- **Each guest room has a trash can,** which holds 3 things. Room 2's starts with 2 in it, so it fills during the
  first day. E at a can with trash in hand drops it in. A full can takes nothing more, and the hint says so.
- **E at a can with empty hands takes out its bag,** if anything is in it, and the can is empty again. The bag
  is carried and put down like anything else.
- **The bag goes out of the front door** to a big bin on the street. Players can open the front door and step
  out onto the street. Guests still come in as now. E at the bin with a bag in hand gets rid of it for good.
- **A room is ready** when its bed is made and none of its things is anywhere but where it belongs: in the can,
  on the bed or on the rail. Something of the room's that is carried, or put down elsewhere, still leaves it not
  ready, and the guest says its floor isn't clean, as now.
- **A bag lying on the floor** of a room a guest is in costs that guest's stay a star, once, and the report says
  why. A bag in someone's hands or in a bin costs nothing.

## Items

Each is a PR, test first. The story tests for one and two players (`test/sim/story.test.ts`) pass after each.
Each item that changes what is saved raises `VERSION` and `SAVE_VERSION`, with no upgrade: old saves are refused.

- [x] 1 **Carrying, and the pillow back on the bed.** A thing on the floor is picked up into your hands with E,
      and put down at your feet with E. Where each thing is (on the floor at a place, in someone's hands, or put
      away) is in the state instead of whether it still lies there. One thing at a time, a key besides. Someone who
      leaves for good puts it down. E at the bed with the pillow in hand puts it back, and the bed is drawn with it:
      a quick tap does this, and holding still makes the bed. The hint says "Pick up the pillow", "Put down the
      pillow" and "Put the pillow back", in English and Spanish. The character is drawn holding it, as with a key.
      Only the pillow is carried for now: the towels, bottle and tray still vanish with one press (the bottle and
      tray until item 2, the towels until item 5).
      Done so: with full hands nothing on the floor can be picked up. Someone who leaves for good behind the
      counter puts it down at the desk. Old saves and codes are refused as "older".
- [x] 2 **Trash cans.** A can in each guest room, drawn showing how full it is, with its fill in the state.
      Room 2's starts with 2 of 3. The bottle and the tray are carried, and E at the can drops them in. A full
      can takes no more, and the hint says "The bin is full". The pillow can't go in.
      Done so: room 2's can starts with 1, not 2, until bags come, as the story tests' times allow no trip to
      room 1's can. Rubbish goes in any guest room's can.
- [x] 3 **Bags.** E at a can with empty hands takes out its bag, if anything is in it. The bag is carried, put
      down and picked up like the rest, and drawn. A bag lying in a room a guest is in costs their stay a star,
      once, with a reason the report gives ("saw a bag of rubbish").
      Room 2's can then starts with 2 again, as decided, checked against the story tests' times.
      Done so: room 2's can still starts with 1, as with 2 two story tests' times can't be met (measured in
      docs/open-questions.md). A guest sees a bag in any room they stand in. Bags are drawn as dark green
      sacks, tied at the top.
- [x] 4 **Out to the street bin.** The front door opens and closes with E, as other doors do, onto a strip of
      street with a big bin. The street is drawn and lit, and the camera frames it. E at the bin with a bag gets
      rid of it. Guests come in as now.
      Done so: the street is a room of its own, north of the lobby and east of the manager's room, with cobbles,
      low stone walls, a lamp on a post and faint rain in a storm. The front door is one green leaf with glass
      that swings into the lobby. The big bin takes only bags, and never fills. Guests still appear at the desk.
      SAVE_VERSION 9 and VERSION 15, no upgrade.
- [x] 5 **The towels back on their rail.** Waits for the bathroom to be walkable again, which another branch
      fixes: merge `main` first. A towel rail in each guest bathroom. The towels are carried, and E at the rail
      puts them back.
      Done so: the rail stands on the floor in front of the basin, by the bathroom door, and is reached from the
      doorway, as no wall of the bathroom can be reached from where one stands. It shows the towels once they are
      back; room 1's always has them. The hint says "Hang the towels back". Nothing is gone with one press any
      more. SAVE_VERSION 10 and VERSION 16, no upgrade.
- [ ] 6 **The docs.** `ARCHITECTURE.md` and How to play tell how cleaning works now.

## Still to decide

- Whether a can that is full, or a bag waiting by the front door, should show up in the report.
- Whether later rooms start with things already in their cans.
