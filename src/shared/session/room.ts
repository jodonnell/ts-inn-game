/** What became of the friend during the game, for the host. */
export type FriendNews = Readonly<
  | {
      /**
       * Nobody is there:
       * - gone: the link was lost, and their place is kept for them
       * - givenUp: they didn't come back in time, so it is for anybody
       * - left: they pressed Leave, so it is for anybody too
       */
      kind: "gone" | "givenUp" | "left"
      /** For them to come back with, or for somebody else. */
      code: string
      isFindable: boolean
    }
  /** They are there again, or somebody who has the code is in their place. */
  | { kind: "back" | "came" }
>
