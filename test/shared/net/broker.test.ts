import { expect, it, vi } from "vitest"
import { brokerOf, PUBLIC_BROKER } from "@/src/shared/net/broker"

it("is PeerJS's public service unless the build names another", () => {
  expect(brokerOf({})).toEqual(PUBLIC_BROKER)
  expect(brokerOf({ VITE_PEER_HOST: " ", VITE_ICE_SERVERS: "" })).toEqual(
    PUBLIC_BROKER,
  )
  expect(PUBLIC_BROKER).toMatchObject({ host: "0.peerjs.com", secure: true })
})

it("can be another, with other ICE servers", () => {
  const iceServers = [
    { urls: "stun:stun.example:3478" },
    { urls: ["turn:turn.example"], username: "u", credential: "c" },
  ]
  const broker = brokerOf({
    VITE_PEER_HOST: "broker.example",
    VITE_PEER_PORT: "9000",
    VITE_PEER_PATH: "/inn",
    VITE_PEER_SECURE: "false",
    VITE_PEER_KEY: "ours",
    VITE_ICE_SERVERS: JSON.stringify(iceServers),
  })
  expect(broker).toEqual({
    ...{ host: "broker.example", port: 9000, path: "/inn", secure: false },
    ...{ key: "ours", config: { iceServers } },
  })
})

it("can have no ICE servers, to stay on one computer", () => {
  const { config } = brokerOf({ VITE_ICE_SERVERS: "[]" })
  expect(config).toEqual({ iceServers: [] })
})

it("stays the usual where a setting makes no sense, and says which", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
  const broker = brokerOf({
    VITE_PEER_PORT: "eighty",
    VITE_PEER_SECURE: "maybe",
    VITE_ICE_SERVERS: '[{"url":"stun:x"}]',
  })
  expect(broker).toEqual(PUBLIC_BROKER)
  expect(warn.mock.calls.flat().join()).toMatch(/PORT.*SECURE.*ICE/)
})
