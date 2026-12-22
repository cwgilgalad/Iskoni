# Public-domain sources

Everything in this folder, and in the build output folder `build/data/public/`, is in the public domain.

Our own work here (verse maps, text facts and other tables) is dedicated to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

`id-migrations.json` moves the id of a dictionary word that a new build no longer has to the id that replaced it (`{"old id": "new id"}`), so that saved words carry over. `iskoni-data build --previous` checks it.

`released-ids.json` holds the ids of every dictionary word and every word of the texts in the versions released so far. Learners' saved cards name words by these ids, so `iskoni-data build` fails if one has vanished. `iskoni-data released-ids TAG` adds the last build's ids to it.

The texts it uses:

| Text | Source | License |
|---|---|---|
| King James Version (eng-kjv2006, the standardized text of 1769) | [ebible.org](https://ebible.org/eng-kjv2006/) | Public domain (under Crown copyright in the UK only) |
| World English Bible (eng-web) | [ebible.org](https://ebible.org/eng-web/) | Public domain |
| Brenton's English Septuagint, 1851 (eng-Brenton) | [ebible.org](https://ebible.org/eng-Brenton/) | Public domain |
| Brenton's Septuagint updated, 2012 (eng-lxx2012) | [ebible.org](https://ebible.org/eng-lxx2012/) | Public domain |
| Brenton's Greek Septuagint (grcbrent) | [ebible.org](https://ebible.org/grcbrent/) | Public domain |
| Patriarchal Text (Antoniades, 1904/1912) | [byztxt/greektext-antoniades](https://github.com/byztxt/greektext-antoniades) | "Public Domain. Copy freely." |
| Robinson–Pierpont Byzantine Text (RP2005), used only to copy accents | [byztxt/byzantine-majority-text](https://github.com/byztxt/byzantine-majority-text) | CC0 1.0 |

The `ebible/` folder stores only the Gospel and Psalm lines of the eBible texts. `sources.toml` pins their SHA-256 hashes, and `iskoni-data refresh-ebible NAME` stores them again when eBible.org updates a text.
