// What the home page shows of the learner's progress. The home page loads this by dynamic import, after it is drawn:
// it brings the progress store and the scheduler, which the page doesn't need to be drawn, so the first visit stays
// as small as it was.
import { openProgress, type ChapterProgress, type Progress } from "./progress";
import { todaysQueue } from "./schedule";
import { readSettings, settingsStore } from "./settings";

export type CourseProgress = { chapters: ChapterProgress[]; cards: number; due: number };

/** The chapters and how many cards there are, and how many the review has today, as the review counts them. */
export async function courseProgress(p: Progress, now: number, newPerDay: number): Promise<CourseProgress> {
  const [cards, chapters] = await Promise.all([p.cards(), p.chapters()]);
  const { due, fresh } = todaysQueue(cards, now, newPerDay);
  return { chapters, cards: cards.length, due: due.length + fresh.length };
}

/** The learner's progress on this device, as the home page shows it. */
export async function loadCourseProgress(now: number): Promise<CourseProgress> {
  return courseProgress(await openProgress(), now, readSettings(settingsStore()).newPerDay);
}
