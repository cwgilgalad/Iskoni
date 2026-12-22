// The home page, kept sparse: Continue reading (once there is a last chapter), one quiet line about the
// course, a search box that goes to the search page, and the five books, each a button that shows its
// chapters in place.
import { useEffect, useRef, useState } from "preact/hooks";
import { loadOutline } from "../lib/course";
import { loadCatalog } from "../lib/data";
import { books, chapterName, courseLine, noOldNote, type Book, type CourseLine } from "../lib/home";
import { chapterLabel, fromParam, pageUrl, readUrl } from "../lib/refs";
import { readSettings, settingsStore } from "../lib/settings";
import DataError from "./DataError";
import Keyboard from "./Keyboard";
import { useLazy } from "./useLazy";
import { useReturn } from "./useReturn";

const OFFLINE_LIST = "The list of chapters isn't saved for offline reading yet. Connect to the internet to see it.";

export default function Home() {
  const catalog = useLazy(loadCatalog, true);
  const [last, setLast] = useState<string>();
  const [course, setCourse] = useState<CourseLine>();
  const [visit, setVisit] = useState(0);
  const [open, setOpen] = useState<ReadonlySet<Book>>(new Set());
  const [letters, setLetters] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  // come back to, the page reads again where the learner is
  useReturn(() => setVisit((v) => v + 1));

  // the saved settings exist only in the browser: read after the first render, as the server rendered it
  useEffect(() => setLast(readSettings(settingsStore()).last), [visit]);

  // the learner's progress, by dynamic import: the progress store and the scheduler aren't needed to draw the page
  useEffect(() => {
    let live = true;
    (async () => {
      const { loadCourseProgress } = await import("../lib/home-progress");
      const p = await loadCourseProgress(Date.now());
      const outline = p.chapters.length ? await loadOutline().catch(() => undefined) : undefined;
      if (live) setCourse(courseLine(outline, p.chapters, p.cards, p.due));
    })().catch(() => undefined); // progress that can't be read leaves the line empty
    return () => {
      live = false;
    };
  }, [visit]);

  const chapters = catalog.value?.chapters ?? [];
  const lastKey = last ? fromParam(last) : null;
  const resume = lastKey ? chapters.find((c) => c.key === lastKey) : undefined;
  const flip = (book: Book) =>
    setOpen((was) => {
      const now = new Set(was);
      if (!now.delete(book)) now.add(book);
      return now;
    });

  return (
    <div class="home">
      {resume && (
        <p class="continue">
          <a href={readUrl({ chapter: resume.key })}>Continue reading: {chapterLabel(resume)}</a>
        </p>
      )}
      {/* drawn empty until progress is read, so the page doesn't move when it fills */}
      <p class="course-line">
        {course?.kind === "newcomer" && (
          <>
            New to Old Church Slavonic? <a href={pageUrl("course/")}>Start the course</a>
          </>
        )}
        {course?.kind === "going" && (
          <>
            <a href={course.go.href}>{course.go.text}</a>
            {course.due > 0 && (
              <>
                {" · "}
                <a href={pageUrl("review/")}>
                  {course.due} {course.due === 1 ? "card" : "cards"} to review
                </a>
              </>
            )}
          </>
        )}
      </p>
      <form role="search" class="search-form" action={pageUrl("search/")}>
        <label for="q">Search for a word or a verse</label>
        <div class="box">
          <input id="q" ref={box} type="search" name="q" autocomplete="off" spellcheck={false} enterKeyHint="search" />
          <button type="submit" class="go">
            Search
          </button>
          <button
            type="button"
            ref={toggle}
            class="letters-toggle"
            aria-expanded={letters}
            aria-controls={letters ? "letters" : undefined}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setLetters((o) => !o)}
          >
            Slavonic letters
          </button>
        </div>
        {letters && box.current && (
          <Keyboard
            id="letters"
            target={box.current}
            onClose={() => {
              setLetters(false);
              toggle.current?.focus();
            }}
          />
        )}
      </form>
      <h2 class="visually-hidden">Books</h2>
      <ul class="books">
        {books(chapters).map((b) => {
          const id = `chapters-${b.book}`;
          const shown = open.has(b.book);
          const note = noOldNote(b.book, b.chapters);
          return (
            <li key={b.book}>
              <button type="button" class="book" aria-expanded={shown} aria-controls={id} onClick={() => flip(b.book)}>
                <span class="name">
                  <svg class="chev" viewBox="0 0 10 10" aria-hidden="true" focusable="false">
                    <path d="M3.5 1.5 7 5 3.5 8.5" fill="none" stroke="currentColor" stroke-width="1.5" />
                  </svg>
                  {b.name}
                </span>
                {b.chapters.length > 0 && (
                  <span class="count">
                    {b.chapters.length} {b.book === "PS" ? "psalms" : "chapters"}
                  </span>
                )}
              </button>
              <div id={id} class="chapters" hidden={!shown}>
                {catalog.value ? (
                  <>
                    {b.book === "PS" && (
                      <p class="soft">Numbered as in the Slavonic Psalter. Most English Bibles number most psalms one higher: Psalm 50 is their Psalm 51.</p>
                    )}
                    <ul class="grid">
                      {b.chapters.map((c) => (
                        <li key={c.key}>
                          <a href={readUrl({ chapter: c.key })} aria-label={chapterName(c)} class={c.old.length ? undefined : "no-old"}>
                            {c.key.slice(c.key.indexOf(" ") + 1)}
                          </a>
                        </li>
                      ))}
                    </ul>
                    {note && <p class="soft">{note}</p>}
                  </>
                ) : catalog.error !== undefined ? (
                  <DataError error={catalog.error} onRetry={catalog.retry} offlineText={OFFLINE_LIST} />
                ) : (
                  <p class="soft">Loading…</p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
