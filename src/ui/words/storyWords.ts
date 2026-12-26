import type { ChoiceId, LineId } from "@/src/sim/dialogue"
import type { Sentences } from "./language"

/** What is said in one story, and what players answer. */
export type StoryWords<
  Line extends LineId,
  Choice extends ChoiceId,
> = Readonly<{
  line: Readonly<Record<Line, Sentences>>
  choice: Readonly<Record<Choice, string>>
}>
