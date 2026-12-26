import type { Channel } from "@/src/shared/net/windows"

/**
 * Stands in for the browser's channel between its windows: each hears what the
 * others post, in order, but only once `deliver` is called.
 */
export const createFakeChannels = () => {
  const open = new Set<Channel>()
  const posted: (() => void)[] = []

  return {
    openChannel(): Channel {
      const channel: Channel = {
        onmessage: null,
        postMessage(message) {
          if (!open.has(channel)) throw new Error("The channel is closed")
          const data: unknown = structuredClone(message)
          for (const other of open) {
            if (other === channel) continue
            posted.push(() => {
              if (open.has(other)) {
                other.onmessage?.call(
                  other as BroadcastChannel,
                  { data } as MessageEvent,
                )
              }
            })
          }
        },
        close: () => open.delete(channel),
      }
      open.add(channel)
      return channel
    },
    /** Delivers what was posted, and what is posted in answer. */
    deliver() {
      while (posted.length > 0) posted.shift()!()
    },
    /** How many are open. */
    count: () => open.size,
  }
}
