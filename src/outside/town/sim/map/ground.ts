import type { GroundKind, Piece } from "./kinds"

export type Ground = Piece & Readonly<{ is: GroundKind }>
