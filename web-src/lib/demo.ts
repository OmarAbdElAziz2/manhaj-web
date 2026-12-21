/**
 * Static-export needs to know every dynamic path at build time. These are the
 * demo storefronts that ship with the exported site; real tenants are reached
 * through the API-backed /course page until the host supports rewrites.
 */
export const DEMO_TENANTS = ["mahmoud", "elite", "future", "noor-ar", "english-zone", "ali-math"] as const;

export const DEMO_COURSES: Record<string, string[]> = {
  mahmoud: ["c1", "c2", "c3", "c4"],
  elite: ["c5", "c6", "c7"],
};

export function demoCourseParams() {
  return Object.entries(DEMO_COURSES).flatMap(([slug, ids]) => ids.map((courseId) => ({ slug, courseId })));
}
