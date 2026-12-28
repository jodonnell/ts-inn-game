/** Who works at the inn, by the ids of housework.ts, hiring.ts and cleaners.ts. */
type StaffId = "sally" | "lyle" | "auguste" | "ramona" | "mortimer"

/* Whether the inn pays for its staff. */

export const STAFF = {
  /**
   * Those of them who live at the inn: they are neither hired nor paid, and work only while the
   * game on top says so. See livingIn.ts. All others are paid by the day, and hired in the shop.
   */
  residentStaff: [] as readonly StaffId[],
}
