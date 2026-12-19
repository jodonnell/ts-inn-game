export const chooseGame = (search: string): "new" | "old" =>
  new URLSearchParams(search).has("old") ? "old" : "new"
