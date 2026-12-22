// A chapter's lesson: its blocks (headings, paragraphs, lists, tables and examples from the readings), what its record
// says about how it was checked, "Report a mistake", and "Done", then the way on to the new words. A lesson that isn't written, or is a draft outside the
// review build, is "being written".
import { useState } from "preact/hooks";
import { chapterFile } from "../lib/course";
import { isShown } from "../lib/status";
import type { Settings } from "../lib/settings";
import type { Catalog, CourseChapter } from "../lib/types";
import LessonBlockView from "./LessonBlock";
import ReportLinks from "./ReportLinks";
import StatusLine from "./StatusLine";
import WayOn from "./WayOn";

type Props = {
  n: number;
  file: CourseChapter | null;
  title: string;
  catalog: Catalog;
  spelling: Settings["spelling"];
  done: boolean;
  onDone: () => Promise<void>;
};

export default function Lesson({ n, file, title, catalog, spelling, done, onDone }: Props) {
  const [failed, setFailed] = useState(false);
  const [ended, setEnded] = useState(false);
  const lesson = file?.lesson;
  const markDone = () => {
    setFailed(false);
    onDone().then(() => setEnded(true), () => setFailed(true));
  };
  if (!lesson || !isShown(lesson)) return <p>This lesson is being written.</p>;
  return (
    <div class="lesson">
      {lesson.blocks.map((b, i) => (
        <LessonBlockView key={i} b={b} catalog={catalog} spelling={spelling} />
      ))}
      <StatusLine item={lesson} path={chapterFile(n)} />
      <ReportLinks
        report={{
          what: "lesson",
          where: `Chapter ${n}, lesson`,
          ids: [chapterFile(n)],
          shown: title,
          page: location.href,
        }}
      />
      {done ? (
        <p class="soft">You've done this step.</p>
      ) : (
        <button type="button" class="primary" onClick={markDone}>
          Done
        </button>
      )}
      <p class="said" role="status">
        {failed && "This step couldn't be saved on this device. Try again."}
      </p>
      {done && <WayOn n={n} to="words" focus={ended} />}
    </div>
  );
}
