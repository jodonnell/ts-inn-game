/** Loads and decodes sound files by their names. */
const load = async <Name extends string>(
  urls: Readonly<Record<Name, string>>,
): Promise<Readonly<Record<Name, AudioBuffer>>> => {
  // Any context can play what this one decodes, also one made later.
  const decoder = new OfflineAudioContext(1, 1, 44_100)
  const loadOne = async ([name, url]: [string, string]) => {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`No music: ${response.status}`)
    const sound = await decoder.decodeAudioData(await response.arrayBuffer())
    return [name, sound] as const
  }
  const loaded = await Promise.all(
    Object.entries<string>(urls).map((each) => loadOne(each)),
  )
  return Object.fromEntries(loaded) as Record<Name, AudioBuffer>
}

/** What loads these files, once, so that they are there by the time a game starts. */
export const createLoader = <Name extends string>(
  urls: Readonly<Record<Name, string>>,
) => {
  let loading: ReturnType<typeof load<Name>> | undefined
  return () => {
    if (!loading) {
      loading = load(urls)
      // Whoever plays them is told as well. The next one to ask tries again.
      loading.catch(() => (loading = undefined))
    }
    return loading
  }
}
