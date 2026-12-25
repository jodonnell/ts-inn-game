# Events for later days: briefs

Each cloud session builds ONE event of this list, the one its prompt names. Others build the rest at the same time.

## Rules for every session

- **Branch:** `git fetch origin`; create the branch your prompt names from `origin/claude/night-later-days` (not main), then
  `npm ci`. Push only to that branch, after every green commit, and once at the start to see that pushing works. No other
  branch, no force push, no pull request, no deploy.
- **Time:** a hard stop at the UTC time in your prompt: look at `date -u` now and then. If you start after 14:15 UTC,
  that time no longer holds: yours is 45 minutes after your start. Have the core loop playable and
  pushed by halfway. Polish last. What isn't pushed is lost.
- **AGENTS.md holds:** strict TDD (a failing test first, run it, then minimal code), atomic commits, only the npm scripts for
  checks. Read ARCHITECTURE.md, the voice section of docs/writers-room.md, and how this branch picks trouble for later
  days (rain, power, mouse). Plug into that where the event is scheduled. Use what the game has before adding new things.
- **Play:** never on the first day, which must play as now. Works for one player, and gives a second one something to do.
  Players can see what is wrong and what helps, without tutorial text. Every event ends by itself in the end: nobody and
  nothing is stuck for good, also if a player leaves in the middle.
- **Code:** sim rules are deterministic and the same for all players. Saved state goes through the save format and check.ts,
  with versions raised as the repo does. Numbers in CONFIG, words in English and Spanish. Draw new things cheaply.
- **Trigger:** a way to start the event on demand in the dev build and in tests, extending an existing pattern.
- **Merging:** conflicts with other branches are accepted. Edit what you need, but don't refactor what isn't yours. Keep the
  event's own code in files of its own where you can. Named guests: as small a rule as you can, others add them too.
- **Open choices:** the simplest in keeping with the brief, noted in docs/open-questions.md with its default.
- **Before the end:** prettier, lint, typecheck, `npm run test:changed -- origin/claude/night-later-days`, and a look in a
  browser if you can.
- **Report,** under 200 words: what works, exactly how to trigger it, what is missing or doubtful, checks run with
  results, what you didn't check.

## From the drafts

"Draft N" is event N in section 4 of docs/writers-room.md, "guest N" is in section 1. Read it there first.

- **1 coffee-envy** (draft 1). A guest who is brought coffee makes awake neighbors ring for one too, three in a row at most.
  Players keep brewing. Unanswered calls cost stars.
- **2 train** (draft 6). All who leave that day take the 9:15 train and line up at 8:50. Players clear the line fast. Who isn't
  served in time leaves angry. The report of the evening before warns of it.
- **3 garbage** (draft 13). The truck comes at 8 AM and empties the big bin. Players haul bags out before. What misses it stays
  until the next one, and bins fill up. The first truck comes early enough in the later days to be met. It is only heard.
- **4 two-singers** (draft 3). Two drunk guests sing in turns: hush both within seconds or walk them to their doors, or the
  hallway wakes. Hard but possible alone.
- **5 goose-returns** (draft 4). The goose comes back if the front door stood open for an hour, and goes for whoever she bit
  last. Shut the door, or run and lead her out.
- **6 mouse-rubbish** (draft 5). A mouse comes at night to the room with the most rubbish, and its guest bursts out in the
  morning. Empty the bins before bed. The daytime mouse goes on working beside it.
- **8 storm-in** (draft 8). It storms all day, vacationers crowd a lobby with too few seats. Coffee, mud, occupied rooms. If
  ignored they complain together at the desk.
- **10 reservation** (draft 10). A door has a Reserved card for 5 PM. At 2 PM somebody offers more. Keep it, or sell it and
  explain. See `origin/claude/night-bookings` for how rooms are kept there.
- **11 early-guest** (draft 11). A guest arrives at 7:30 AM, sits in the lobby for up to three hours and judges litter, cobwebs,
  broken boards and missing coffee. Clean the lobby first, and hurry with a room.
- **12 cold** (draft 12). A freezing evening. Feed the fire: with a good one guests sit by it and nobody rings, with a low one
  they ring again and again for towels.
- **13 shoe** (draft 14). Somebody who left rings about a shoe, now in the wardrobe of an occupied room. Fetch it while the
  guest is out, or apologize, and hand it over at the front door in time for 10.
- **14 clocks** (draft 15). The clocks go back, and half the guests do everything an hour early. Coffee sooner, and tell the
  early ones the time. If a repeated hour is risky for the game's clock, only shift the guests.
- **15 alarms** (guest 6). Kevin Strand's eleven alarm clocks go off at different hours. Find the ringing one and silence it, or
  the neighbors wake. Put enough of them where players are up.
- **17 edgar** (guest 20). Edgar Lumley, retired night porter, answers the desk phone if he gets there first, and promises more
  than was asked. Get there first, or keep his promises. He says what he promised.
- **19 priscilla** (guest 5). Priscilla Oake lays out her belongings in the hallway in the evening, guests take some, and in the
  morning she wants them all back by a given time. Warm and silly: she is in excellent health.

## New: trouble in the building

- **22 geyser.** A toilet erupts, and unless it is plunged in time the next bathroom goes too, announced by a gurgle. One
  plunges, one mops. Ignored, the hallway floods and guests mind. Builds on blocked toilets and floods.
- **23 locked-in.** A guest is stuck in their bathroom and shouts. A few old keys lie about, and a mark on key and lock, or what
  they shout, tells which fits. The longer, the worse the shouting. Farce, no danger. The door gives way in the end.
- **24 bees.** A swarm drifts through open doors, and guests flee to the lobby. Shut doors to steer it, lure it out with something
  sweet carried by hand. Close by it slows or stings, mildly. Leaves by itself in the evening.
- **30 walking-washer.** The washer shakes itself out of the closet and wanders down the hallway. One player pins it, another pulls
  the plug; alone, one can corner it against a wall. It wakes people and bumps things until it is stopped.
- **31 foam.** Too much soap: foam creeps from the closet down the hallway and hides what lies on the floor. Mop it from both ends
  faster than it grows, after stopping the washer. It thins out by itself in time.
- **32 stuck-bell.** The desk bell sticks and rings without end. Freeing it takes several goes of holding still at it, while
  guests come to the desk with wishes that interrupt. All in earshot get angrier. Don't make the sound unbearable.
- **33 smoke.** The chimney is blocked and smoke fills the lobby. Open the front door, put the fire out or clear the flue.
  Otherwise everybody is out on the street in pajamas for a while. Farce, nobody is hurt.
- **34 roof-leaks.** The roof leaks in five places with too few buckets. Move and empty buckets, and pick what may get wet. Puddles
  and wet beds need seeing to. The repo had one leak once: see the git history.
- **35 room-numbers.** All the numbers fall off the doors and lie in the hallway. Hang each on its right door; players know them, or can
  check the keys. Guests walk into wrong rooms until then.
- **36 hot-water.** The hot water runs short. Two guests can shower at a time: go door to door and tell who may. Too many at once and
  all come out in towels to complain.

## New: animals

- **25 dog.** A guest brings an enormous friendly dog who hates shut doors, barks at them, and climbs on beds with muddy paws. Walk him
  outside, block his way, or keep his owner's door as he likes it. He leaves with his owner.
- **26 raccoon.** A raccoon is in the rubbish and strews it from room to room. One holds the front door open, another herds it out; it
  runs from players and goes for full bins. Distinct from mouse and goose.
- **27 bat.** A bat is in a bedroom at night, and its guest won't stay. Lights off there and a light on outside lead it out, room by
  room to the front door. Shouting and running drive it back.
- **28 hen.** A hen walks about and lays eggs on the floor. Pick them up before somebody slips on one; whole eggs in the kitchen or
  at the desk are worth a little. Lead her out, or keep her till evening.
- **29 skunk.** A skunk sits by the front door. Whoever runs or slams near it is sprayed, and people keep away from them till they have
  washed. Lead it off slowly with food. If it sprays indoors the lobby is empty for hours.

## New: guests with a problem

- **37 ring.** A guest's wedding ring went down a drain. One plunges while another catches it as it comes up; alone it takes timing.
  In time there is a tip, otherwise tears and stars.
- **38 broken-bed.** A bed collapses at midnight. A spare bed has to be carried down the hallway by two players together, through
  doors; alone it is dragged, slowly and loudly, which can wake people. Otherwise the guest takes the manager's bed.
- **39 double-booked.** Two guests at the desk swear they booked the same room. Each has evidence that players can look at, and one is
  wrong. Decide. The wrong choice, or none, means a sit-in at the desk until it is put right.
- **40 wont-leave.** A guest won't check out, and somebody new needs the room. Coax them with what they love, pay them, or carry the
  things of the room out from under them. In the evening they give in.
- **41 not-speaking.** Two guests aren't speaking and send messages through the players, who pick what to say from a few lines. Word for
  word they come closer, getting it wrong makes it worse. Made up, both are grateful.
- **42 toddler.** A toddler in a towel escapes at bath time and runs wet through the inn, laughing. Corner them from two sides or shut
  doors ahead of them, and bring them back. Fully covered by the towel, always safe and only ever amused.
- **43 surprise-party.** Friends want to surprise a guest in the lobby. Hide them, lights off, and stall the birthday guest till all is ready.
  Seen too early it is ruined. If it works everybody is happy and tips.
- **44 hiccups.** A guest's hiccups wake the hallway. Creep up without being seen and scare them; seen, it fails and they are wary for a
  while. Water helps a little.
- **45 vanished.** A guest's taxi is here and they are nowhere. Search the rooms: they are asleep, hidden or stuck somewhere silly, with
  small clues. Too late and they miss it, loudly, and stay another hour.

## New: suspicious people

- **46 thief.** One of the guests takes towels, sheets and small things to their room. What they carry can be seen. Confront the right one
  and all comes back; the wrong one is insulted. Otherwise it leaves with them.
- **47 reviewer.** One guest is a secret reviewer whose stay counts far more in money. Small tells give them away. The next morning's
  report has their review, by what they really saw.
- **48 fake-plumber.** A plumber nobody called offers help, with a story that has holes. Send him off, or he "fixes" three toilets, which
  then block. Now and then he is real: the questions tell.
- **49 seance.** Guests hold a séance in the lobby and the lights flicker. Keep the fuses in while it lasts, or show them what makes the
  noises. Otherwise frightened guests want other rooms. The ghost is never real.
- **50 valuer.** The bank sends a man to value the furniture. What he sees goes on his list and raises the mortgage a little for one
  day. Carry the good things out of his way, one hides while another shows him round.

## New: too many people

- **51 tour-bus.** A bus stops for ten minutes, and everybody needs a toilet. Run the line, find free bathrooms, keep them unblocked. All
  who don't make it in time stand in rooms where they shouldn't. The bus leaves and takes everybody along. Nothing crude is shown.
- **52 choir.** A choir rehearses in the lobby. Coax them out of the front door or into a pause while people sleep. Alone it goes one
  singer at a time. If it goes well they sing something nice for a tip.
- **53 snowball-fight.** A snowball fight comes in by the front door. Throw back, or shut the door and hush them. Slush is left to be mopped.
  Snowballs only knock things out of hands for a moment.
- **54 nap-convention.** Twelve people nap in the lobby for an hour and pay for silence. No running, no slamming, and see to the bell, the phone
  and other guests at once. Each noise wakes some, and all awake means no pay.

## The picker

- **picker event-picker.** Not an event: how later days choose among dozens of them. Today a day has at most one trouble, and about half
  have none. Build a list to which an event is added by one entry (id, weight, earliest day, times of day, what it can't
  go with, and a start), and a rule that picks from it: nothing again before the rest was seen, more trouble as days
  go on, and at times two that go well together. Put the existing rain, power failure and mouse into it, and a way to ask for a given event on a
  given day in dev build and tests. Write in ARCHITECTURE.md how to add an event. Push the list's shape early, as the
  other branches will be moved onto it by whoever merges.
