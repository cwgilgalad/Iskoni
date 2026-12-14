// A Slavonic word in running text: shown in its own letters, read to screen readers in Latin letters,
// as the passage's word buttons are.
import { translit } from "../lib/translit";

export default function Cu({ text }: { text: string }) {
  return (
    <span class="cu">
      <span lang="cu" aria-hidden="true">{text}</span>
      <span class="visually-hidden" lang="cu-Latn">{translit(text)}</span>
    </span>
  );
}
