import "./style.css"
import { chooseGame } from "./src/chooseGame"

const startChosenGame = async () => {
  // Load only the chosen game, so the new one never pulls in PixiJS.
  const { startGame } =
    chooseGame(window.location.search) === "new"
      ? await import("./src/newGame")
      : await import("./src/old/game/bootstrap")
  await startGame()
}

void startChosenGame().catch((error) => {
  // Surface boot errors without crashing silently.
  console.error("Failed to start game:", error)
})
