export const chooseGame = (search: string): "new" | "old" =>
  new URLSearchParams(search).has("new") ? "new" : "old"
