// Course text with its little markup, as inline() reads it: emphasis, links, and Slavonic and Greek in their own
// letters. Slavonic is read to screen readers in Latin letters, as everywhere else in the app.
import { Fragment, type ComponentChildren } from "preact";
import { inline, type Inline as Piece } from "../lib/course";
import Cu from "./Cu";

function Run({ piece }: { piece: Piece }) {
  let node: ComponentChildren = piece.lang === "cu" ? <Cu text={piece.text} /> : piece.lang === "grc" ? <span lang="grc">{piece.text}</span> : piece.text;
  if (piece.em) node = <em>{node}</em>;
  if (piece.strong) node = <strong>{node}</strong>;
  if (piece.href) node = <a href={piece.href}>{node}</a>;
  return <>{node}</>;
}

export default function Inline({ text }: { text: string }) {
  return (
    <>
      {inline(text).map((piece, i) => (
        <Fragment key={i}>
          <Run piece={piece} />
        </Fragment>
      ))}
    </>
  );
}
