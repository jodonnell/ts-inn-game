import type { Blue } from "@/src/outside/combat/sim/yard/state"
import "./hearts.css"

/** The red ones, and then the blue ones that are worn over them. */
export const Hearts = ({
  left,
  most,
  blue = { left: 0, most: 0 },
  label,
}: Readonly<{
  left: number
  most: number
  blue?: Blue
  label: string
}>) => (
  <span className="yard-hearts" role="img" aria-label={label}>
    {Array.from({ length: most + blue.most }, (_, i) => {
      const isBlue = i >= most
      const isFull = isBlue ? i - most < blue.left : i < left
      return (
        <svg
          key={i}
          viewBox="0 0 24 22"
          className={`${isBlue ? "blue " : ""}${isFull ? "full" : "gone"}`}
        >
          <path d="M12 21 2.6 11.4A5.8 5.8 0 0 1 12 4.6a5.8 5.8 0 0 1 9.4 6.8Z" />
          {isFull && <path className="shine" d="M4.6 8.6Q5 6 7.4 5.6" />}
          {isBlue && !isFull && (
            <path className="crack" d="M12.4 5 10 9.4l4 2.2-2.6 3.6 1 4.4" />
          )}
        </svg>
      )
    })}
  </span>
)
