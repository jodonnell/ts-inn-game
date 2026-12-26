# Going out: seeing, hearing, fighting

> I wonder if it should be a bit more of an extraction shooter like Duckov. Maybe the cone of vision, fog of war.

One sees what is in front of one, hears the rest, and goes home with a full backpack and a beating heart. This is what one
sees, hears and fights with. The loop is in [town-plan.md](town-plan.md), and the place in `town-map.md`.

## For who builds the loop: what one has with one

**Settled**, in `src/sim/raid/kit.ts`. All that somebody has found to fight with is one plain thing, a `Kit`:

```ts
type Kit = {
  arms: { kind: "shotgun" | "nailer" | "mop"; loaded: number }[] // each kind once at most
  shells: number // rounds in no weapon, for the shotgun
  nails: number // and for the nail gun
  bandages: number
}
```

| Function                | What it does                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------ |
| `kitOf(fighter)`        | All of it, whole, with the rounds that are in the weapons. `NO_KIT` for who has nothing          |
| `withoutKit(fighter)`   | The same player with nothing left but the pistol                                                 |
| `withKit(fighter, kit)` | The same player with this too. Of a weapon that they have already, they only get the rounds      |
| `added(one, other)`     | Two of them as one, by the same rule                                                             |
| `isEmpty(kit)`          | Whether there is nothing in it                                                                   |
| `isKit(data)`           | In `src/sim/raid/check.ts`: whether data from outside is one. For a bag in a state of the town   |

- **The pistol is no part of it.** It is always there, and always has rounds. So `withoutKit` leaves nobody stuck.
- Who goes down for good leaves `kitOf(fighter)` in the bag and goes on as `withoutKit(fighter)`. Who gets to the bag is
  given `withKit(fighter, bag.kit)`. Nothing is lost on the way, and a kit goes through JSON as it is.
- Also what is found by searching is given like that: a shotgun with two rounds in it and four more is
  `{ ...NO_KIT, arms: [{ kind: "shotgun", loaded: 2 }], shells: 4 }`.
- Going down and being helped up takes nothing away: only `withoutKit` does.
- It lies on the fighter as `gear.kit`. The rest of `gear`, such as what is in hand, is nobody else's concern.
