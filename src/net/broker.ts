/*
 * The broker introduces two players' browsers to each other. After that they
 * talk directly. ICE servers help them find a way (STUN), or pass everything on
 * where there is none (TURN). A build can name its own, in Vite's env variables.
 */

/** Goes into PeerJS's options as it is. */
export type Broker = Readonly<{
  host: string
  port: number
  path: string
  secure: boolean
  key: string
  /** Left out for PeerJS's own ICE servers: a STUN server and no working relay. */
  config?: { iceServers: RTCIceServer[] }
}>

/** Free, run by the makers of PeerJS, with no promise that it is up. */
export const PUBLIC_BROKER: Broker = {
  host: "0.peerjs.com",
  port: 443,
  path: "/",
  secure: true,
  key: "peerjs",
}

const SECURE: Record<string, boolean> = { true: true, false: false }

const portIn = (text: string) => {
  const port = Number(text)
  return Number.isInteger(port) && port > 0 && port < 65536 ? port : undefined
}

const isIceServer = (value: unknown) => {
  const { urls } = (value ?? {}) as { urls?: unknown }
  const all: unknown[] = Array.isArray(urls) ? urls : [urls]
  return all.length > 0 && all.every((url) => url && typeof url === "string")
}

const configIn = (text: string) => {
  try {
    const iceServers: unknown = JSON.parse(text)
    if (Array.isArray(iceServers) && iceServers.every(isIceServer))
      return { iceServers: iceServers as RTCIceServer[] }
  } catch {
    // It is no list either.
  }
}

/** Reads the settings. One that makes no sense is left as it usually is. */
export const brokerOf = (env: Record<string, unknown>): Broker => {
  const read = <T>(name: string, parse: (text: string) => T | undefined) => {
    const text = String(env[name] ?? "").trim()
    if (!text) return undefined
    const value = parse(text)
    // Without the value, as a relay's holds a password.
    if (value === undefined) console.warn(`${name} makes no sense.`)
    return value
  }
  const asText = (text: string) => text
  const usual = PUBLIC_BROKER
  const broker = {
    host: read("VITE_PEER_HOST", asText) ?? usual.host,
    port: read("VITE_PEER_PORT", portIn) ?? usual.port,
    path: read("VITE_PEER_PATH", asText) ?? usual.path,
    secure: read("VITE_PEER_SECURE", (text) => SECURE[text]) ?? usual.secure,
    key: read("VITE_PEER_KEY", asText) ?? usual.key,
  }
  const config = read("VITE_ICE_SERVERS", configIn)
  return config ? { ...broker, config } : broker
}
