# Hand work on today's words

Everything in this folder is licensed under the Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License (CC BY-NC-SA 4.0), like the rest of `data-src/treebank/` ([`../LICENSE.txt`](../LICENSE.txt)): it extends the treebank's annotation by carrying its grammar across to the words of today's text. It is not under the license of `content/`, and `content/` files never hold today's-word annotation, so that no file mixes two licenses.

## What the files hold

`<BOOK>/<n>.json` holds one chapter, such as `MATT/6.json`. It names every word by its id only (an old word's `zogr:3523813`, today's word's `MATT.6.9:5`, a dictionary word's `L18ab257755`) and holds none of the text of the old manuscripts or of the Elizabeth Bible.

It has one **unit** for each set of verses the build links together, keyed by the unit's first verse (`MATT 6.9`):

- `pairs`: each old word and each of today's words of the unit exactly once, in a pair with its type: `same`, `marks`, `sound`, `forms`, `words` or `text`. A pair the spelling proves (identical letters, only marks differing, a regular sound change) has that type, except that two forms of one word, with different grammar, may be `forms`: old вьсѣ, "all things", and today's всѐ, "all".
- `tags`: for every one of today's words, its dictionary word (`l`), its part of speech (`p`) and its morphology (`m`), as the treebank writes them.
- `status`: `draft`, `ai-checked` or `checked`. A draft never reaches the public app, which keeps the short note on its words. An AI-checked or checked unit shows its full notes, saying who checked it.
- `checked`: for a unit that has passed its check, who checked it, against what, when, and the unit's fingerprint then. A unit edited after its check fails the build, saying it "changed since it was checked", until it is checked again or set back to draft.

The build replaces its own pairs and tags for a unit by the unit's, and writes them into `data/treebank/links/`. `iskoni-data today-draft "MATT 6" 9 13` writes the last build's units for those verses into the chapter's file as drafts, to correct by hand. `node app/scripts/mark-checked.mjs <file> <verdicts.json>` records the second AI's check, which changes nothing but statuses.

A unit that has no hand work yet, or whose status is still `draft`, keeps its short note in the public app.
