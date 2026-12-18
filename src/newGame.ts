import { mountUi } from "./ui"

export const startGame = () => {
  const root = document.createElement("div")
  document.body.append(root)
  mountUi(root)
}
