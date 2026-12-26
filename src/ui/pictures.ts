import type { Picture } from "@/src/render/gameView"
import {
  createPictures as createPicturesOf,
  type Pictures as PicturesOf,
} from "@/src/shared/ui/pictures"

/** The pictures of the inn as they are drawn, for whatever is shown over them. */
export type Pictures = PicturesOf<Picture>

export const createPictures = () => createPicturesOf<Picture>()
