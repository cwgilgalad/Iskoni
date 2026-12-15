// A dictionary word's headword in its own letters, with its homograph number raised; or, while the treebank's editors
// haven't settled it, a plain note saying so.
import { UNSETTLED, type Headword } from "../lib/notes";
import Cu from "./Cu";

export default function Head({ hw }: { hw: Headword }) {
  if (!hw.settled) return <>{UNSETTLED}</>;
  return (
    <>
      <Cu text={hw.text} />
      {hw.homograph && <sup>{hw.homograph}</sup>}
    </>
  );
}
