---
title: "Iskoni: design for a free Old Church Slavonic reader and course"
date: 2026-12-11
status: Approved 2026-12-11
---

# Iskoni: a free reader and course for Old Church Slavonic

**You approved this design on 11 December 2026.** Next comes a step-by-step build plan, starting with Stage 1. Your answers to the two open questions are recorded near the end.

<figure class="stages" aria-label="The four stages">
<div class="stage now"><p class="sn">Stage 1</p><p class="sw">First release</p><ul><li>Chapters 1–12: letters and sounds, then nouns and prayer</li><li>The reader: all four Gospels and the Psalter, with the grammar of every word and the Greek behind most Gospel words</li><li>Today's text under every verse, with word notes for the Stage 1 readings</li><li>Daily review, dictionary, search, handouts, works offline</li></ul></div>
<div class="stage"><p class="sn">Stage 2</p><p class="sw">The whole course</p><ul><li>Chapters 13–30: verbs and the Gospel story, then the Psalms</li><li>Today's Gospels and Psalter readable word by word</li><li>The church year: today's Gospel</li><li>Checked meanings for 1,500 words, 95% of the Gospel and Psalter text</li></ul></div>
<div class="stage"><p class="sn">Stage 3</p><p class="sw">Advanced track</p><ul><li>Sermons and saints' Lives from Codex Suprasliensis</li><li>The Lives of Cyril and Methodius, and Chrabr's On the Letters</li><li>Prayers from the oldest prayer books</li><li>Glagolitic view and manuscript comparison</li></ul></div>
<div class="stage"><p class="sn">Stage 4</p><p class="sw">Prayer book</p><ul><li>The Creed, morning and evening prayers, and the Divine Liturgy as served today</li><li>Recordings of church reading</li><li>Optional sync between devices, more languages</li></ul></div>
</figure>

## In short: read the oldest manuscripts, with help on every word

- **What it is.** It's a free web app for learning Old Church Slavonic, the language of the oldest Slavonic manuscripts, by reading them: the Gospels, the Psalms, prayers and sermons. Every word has a note. A traditional course of about 30 chapters leads you in, and a few minutes of review a day keeps what you've learned.
- **Old and new together.** Wherever a passage is still read in church, the Church Slavonic Bible of 1751 (the Elizabeth Bible) opens under it, with a note on every word. Each difference between the two is explained.
- **Who it's for.** It's for priests, laypeople and scholars, and for anyone interested in Orthodox theology, history and liturgy. They'll use it for prayer, for understanding the tradition, for preparing for catechesis, and for scholarship.
- **How it's built.** It's a website that runs entirely in your browser, with no accounts, no server, and no ads or tracking. It works offline and installs on a phone like an app. It's built from free scholarly data, and hosting it costs nothing.
- **What comes first.** Stage 1 covers the first 12 chapters (the alphabet, then nouns and prayer, with the Lord's Prayer and the Beatitudes) and a reader for all four Gospels and the Psalter.
- **One rule above the rest.** Every note in the app either comes from the published scholarly data, with its source named, or has passed two checks: the build checks every Slavonic form and grammar label in it against that data, and a second AI checks it against published grammars and dictionaries. I write the first drafts of the lessons and notes. Until a specialist checks them, they say "Not yet checked by a specialist", and every note has "Report a mistake".

## Decisions so far: yours, then mine

### What you decided

| Topic | Your words |
|---|---|
| The texts | "I would like to learn the language of the oldest manuscripts, Gospels, psalms, prayers, and sermons, but I would also like the option to see the versions of whichever of these are still used during Orthodox liturgies with an explanation of the difference (like how a guide would describe the difference between Attic Greek/Doric Greek/Koine Greek." |
| The method | "I would also like this app to incorporate the most effective learning tools but with a traditional curriculum otherwise." |
| The bar | "I would like for this app to be the best free and comprehensive app of its kind available" |
| The people | "priests, laymen, and [others] with interests in Orthodox theology, history, and liturgy can use it for a number of purposes, whether it's for help in prayer, understanding of traditions, preparation for catechesis, and scholarship." |
| Today's texts | "Go with 2 for now, 3 for later": today's version of the Gospels, the Psalter and the Lord's Prayer gets a note on every word now. A prayer-book track (the Creed, daily prayers, the Divine Liturgy) comes later. |
| Word help | "go with A and offer C per your suggestion": a pop-up note by the word, with a gloss under every word available as a switch. |
| Approval | "I approve of this design. Continue." (11 December 2026), with "Public code repository and all else per your recommendations." |
| Everything proposed so far | "yes, I like everything so far" after the reading mockup, and "I like everything you recommend so far. Keep going." after the course plan. That covers the reading screen, the course, the study tools and the list of things left out, all described below. |
| Checking | "I have no one to check the content, as I don't know Church Slavonic. I'm making this app so that I can learn it." You chose sources plus a second AI check (15 December 2026): the lessons and notes are drafted from the scholarly data, the build checks every form and grammar label in them against it, a second AI checks each chapter against published sources, and the app says "Not yet checked by a specialist" on them until a specialist checks them. |

### What I decided (please check these)

You left the how to me, so I made these calls. Each one can be changed.

1. **The app runs in your browser, with no server** (approach A, below).
2. **Codex Marianus is the main Gospel text.** Codex Zographensis fills its gaps (Matthew 3:11–5:23 and John 1:1–22). It also gives the Lord's Prayer, as in the mockup, because its abbreviated spellings suit Part I. Elsewhere it's shown as a second manuscript.
3. **The course Psalms are 50, 103, 140, 90 and 33**, all heard in services. The Sinai Psalter has no Psalm 1.
4. **English: traditional by default, modern as a setting.** The traditional translations are the King James Gospels and Brenton's Psalms (1851). The modern ones are the World English Bible and Brenton's Psalms updated in 2012. All four are public domain. Traditional English matches most English-speaking Orthodox worship, and its "thou" and "ye" mirror the Slavonic singular and plural.
5. **Greek: the Patriarchal Text of 1904 for Gospel verses**, the edition the Orthodox Church uses, and Brenton's Greek Septuagint for the Psalms. The free digital Patriarchal Text has no accents, so the build copies them from the closely related Robinson–Pierpont text where the words agree (about 99% of words). Words left over are shown unaccented and listed for checking. The Greek word behind each Slavonic word comes from the scholarly data.
6. **Words without a checked meaning still get help.** Until a word's English meaning is checked, its note shows the Greek word it translates and that word's meaning from a published Greek dictionary, labeled as such.
7. **Part I teaches two pronunciations**: the reconstructed sound of the old language, and how the same letters are read in church today.
8. **Daily review uses FSRS**, the most accurate free scheduling method.
9. **Licenses:** the app's code is under GPL-3.0, and our own lessons and notes are under CC BY-SA 4.0. Each data source keeps its own license, in its own files.
10. **Working name: Iskoni** (Искони, "in the beginning"). It's the first word of John's Gospel in the oldest manuscripts, where today's books say Въ началѣ, so it also stands for the old-and-new comparison.
11. **Stages, chapters and readings** as set out below.
12. **"Report a mistake"** opens a pre-filled GitHub issue, with a copyable report for people who don't use GitHub.
13. **Every finished task leads on** (added on 22 December 2026, before the first release). A finished lesson, word list or reading links to the next step, a reading opened from the course links back to its chapter, and a finished review links to the course. The menu marks where you are. The cost is one more line on those screens.

## Why it exists: nothing like it is free

You want to read the oldest Slavonic texts themselves, and to see how the Church still reads them today. Your audience prays from today's service books, teaches from them, and studies their history. One app can serve all of them, because the same note can answer at two depths: the short answer first, then the scholar's detail one tap away.

Nothing like this exists for free. The closest are the University of Texas's free glossed lessons (static pages), a $3.99 iPad drill app, and paid live courses (one costs about $1,190). None of them lets you read a whole Gospel with help on every word, or set the old text beside today's.

**What success looks like a year after launch:**

- Someone who starts at the alphabet can read a Gospel passage with only occasional help.
- A priest opens today's Gospel and sees it in both the old and the current text.
- A catechist prints a handout of the Lord's Prayer with notes.
- A scholar finds every aorist of a verb in the Gospels, with the Greek behind each one.

## Goals, non-goals, and what would make it a failure

**Goals**

1. Read the oldest manuscripts, with help on every word.
2. Beside any old passage still read in church, open today's liturgical text, readable word by word. Explain each difference the way a Greek course explains Attic, Doric and Koine.
3. Teach in the traditional textbook order, using the methods with the strongest evidence: spaced review, recalling answers, frequent words first, and help that fades as you learn.
4. Serve prayer, catechesis and scholarship from one app.
5. Stay free and become complete: in the end, every word of the scholarly data is readable with notes.

**Not now (later stages)**

- The prayer-book track (option 3), recordings, sync between devices, and interface languages other than English.
- A separate grammar course in modern Church Slavonic. Today's texts are taught through their old counterparts.

**Failures, even if the app works**

- Ads, tracking, paywalls or sign-ups.
- Points, streaks or anything else that rewards showing up rather than learning.
- Notes that haven't passed the checks, or that hide how they were checked.
- Taking sides between jurisdictions, calendars or traditions. The app describes usage and cites its sources.
- Burying people in detail. The short answer always comes first.
- A polished app that teaches errors. Accuracy outranks features.

## The texts: scholars have already tagged every word

Almost all the old texts come from one free scholarly source: the PROIEL and TOROT treebanks, built at the University of Oslo and UiT The Arctic University of Norway. For every word, scholars have recorded its dictionary form, its full grammar, its role in the sentence, and its book, chapter and verse. In the two Gospel manuscripts, about 9 words in 10 are also linked to the Greek word they translate. What the data lacks is English, so the app adds its own meanings and notes.

| Text | Age and script | Words | Contents | Role in the app |
|---|---|---|---|---|
| Codex Marianus | about 1000, Glagolitic | 57,556 | Gospels: Matthew 5:24 to John 21, without John 1:1–22 | Main Gospel text; 52,154 words linked to the Greek |
| Codex Zographensis | about 1000, Glagolitic | 11,704 | Parts of all four Gospels, including Matthew 3:11–5:48, Matthew 6 and John 1:1–23 | Fills Marianus's gaps; the Lord's Prayer; second manuscript; 10,454 words linked to the Greek |
| Sinai Psalter (Psalterium Sinaiticum) | 11th century, Glagolitic | 30,488 | Psalms 2–151 | The Psalter |
| Codex Suprasliensis | 11th century, Cyrillic | 99,194 | Sermons, mostly John Chrysostom's for Lent, Holy Week and Pascha, and saints' Lives for March | Advanced track; the reader |
| Kiev Missal | 10th century, Glagolitic | 1,102 | Prayers of the Latin-rite Mass in Slavonic | Advanced track (prayers) |
| Euchologium Sinaiticum, excerpt | 11th century, Glagolitic | 717 | Blessings for a vineyard, the grape harvest, new wine, a house and a herd, and prayers at bedtime | Advanced track (prayers) |
| Lives of Constantine-Cyril and of Methodius | written in the late 800s, known from later copies | 8,925 and 3,087 | The apostles to the Slavs | Advanced track (history) |
| Chrabr, On the Letters | written about 900, known from later copies | 885 | A defense of the Slavonic alphabet | Advanced track (history) |
| Greek New Testament (Tischendorf, 1869) | Greek | 132,366 | The Greek words the Gospel manuscripts are linked to | The Greek word in each note |

The manuscripts were written in Glagolitic, the first Slavonic alphabet, except Codex Suprasliensis. The editions print them in Cyrillic letters, as textbooks do, and the app does the same. A Glagolitic view comes in Stage 3.

**Today's texts and the rest come from these free sources:**

| Source | What it gives | License |
|---|---|---|
| Ponomar project | The Elizabeth Bible of 1751, the revised Church Slavonic Bible, complete, with accents and the Gospel reading divisions (зачала). The Scripture in today's service books keeps older wording in places, so the app calls this text the Elizabeth Bible, never the service books. Also a table of the daily Gospel and Epistle through the Paschal cycle, and common prayers in Church Slavonic (for Stage 4). | GPL-3.0 |
| King James Version; World English Bible | Gospel translations, traditional and modern | Public domain (the King James text is under Crown copyright in the UK only) |
| Brenton's English Septuagint (1851); its 2012 update (LXX2012) | Psalm translations, traditional and modern, numbered like the Slavonic Psalter | Public domain |
| Patriarchal Text (Antoniades, 1904/1912) | Greek Gospel verses | Public domain |
| Robinson–Pierpont Byzantine Text (2005) | Accents for the Patriarchal Text, whose free digital text has none | CC0 (public domain) |
| Brenton's Greek Septuagint | Greek Psalm verses | Public domain |
| Dodson's Greek–English lexicon (2010) | Meanings of Greek words, for words without a checked English meaning | CC0 (public domain) |
| Ponomar, Gentium Plus, Noto Sans Glagolitic | Typefaces for Church Slavonic, for English and Greek, and for Glagolitic | SIL Open Font License |

Reviewers check meanings against standard dictionaries without copying them. Those are the Старославянский словарь (по рукописям X–XI веков), 1994; the Prague Slovník jazyka staroslověnského (online at gorazd.org); Horace Lunt's Old Church Slavonic Grammar; and Дьяченко's Полный церковнославянский словарь (1899).

### What the numbers mean for the course

These counts come from the scholarly data, and the build recomputes them.

- The Gospels and the Psalter contain 99,748 words, made from 4,206 dictionary words.
- The 884 most common dictionary words make up 90% of that text. The top 1,565 make up 95%, and the top 2,542 make up 98%.
- **So the course teaches about 900 words, about 30 per chapter, the most common first.** That's 9 words in 10 of the Gospels and Psalter. Notes cover the rest, and the words you look up most join your review.
- Verbs in the Gospels: present tense 30%, aorist (the simple past) 25%, participles 21%, imperfect 8%, imperative 6%, infinitive 6%. That's why the aorist and the participles come early in Part III.

### Gaps the app shows honestly

- Matthew 1:1–3:10 has no old text in the data. The reader shows today's text for it, with a note.
- Psalm 1 is missing from the Sinai Psalter.
- Damaged or missing words in a manuscript show as gaps. They're never filled in silently.
- Only a short excerpt of the oldest prayer book is tagged, and the Kiev Missal is a Latin-rite text. The "prayers" part of your goal is met in two ways: by the Lord's Prayer and the Psalms in the course, and by the prayer book of Stage 4.

## Reading: help on every word, never in the way

<figure class="verse" aria-label="Matthew 6:9 lined up word by word">
<div class="vlegend"><span class="ms">Manuscript: Codex Zographensis, about 1000</span><span class="rd">Reading spelling</span><span class="td">Today: Elizabeth Bible, 1751</span><span class="gk">Greek</span><span class="en">English</span></div>
<div class="vwords">
<div class="w"><span class="ms">Ѡ҃че</span><span class="rd">Отьче</span><span class="td">ѻ҆́ч҃е</span><span class="gk">Πάτερ</span><span class="en">Father</span></div>
<div class="w"><span class="ms">нашь</span><span class="rd">нашь</span><span class="td">на́шъ</span><span class="gk">ἡμῶν</span><span class="en">our</span></div>
<div class="w"><span class="ms">ꙇже</span><span class="rd">иже</span><span class="td">и҆́же</span><span class="gk">ὁ</span><span class="en">who</span></div>
<div class="w"><span class="ms">еси</span><span class="rd">еси</span><span class="td">є҆сѝ</span><span class="gk none">no word</span><span class="en">art</span></div>
<div class="w"><span class="ms">на</span><span class="rd">на</span><span class="td">на</span><span class="gk">ἐν</span><span class="en">in</span></div>
<div class="w"><span class="ms">небесехъ</span><span class="rd">небесехъ</span><span class="td">нб҃сѣ́хъ</span><span class="gk">τοῖς οὐρανοῖς</span><span class="en">the heavens</span></div>
<div class="w"><span class="ms">да</span><span class="rd">да</span><span class="td">да</span><span class="gk none">no word</span><span class="en">let</span></div>
<div class="w"><span class="ms">с҃титъ сѧ</span><span class="rd">свѧтитъ сѧ</span><span class="td">ст҃и́тсѧ</span><span class="gk">ἁγιασθήτω</span><span class="en">be hallowed</span></div>
<div class="w"><span class="ms">ꙇмѧ</span><span class="rd">имѧ</span><span class="td">и҆́мѧ</span><span class="gk">τὸ ὄνομά</span><span class="en">name</span></div>
<div class="w"><span class="ms">твое</span><span class="rd">твое</span><span class="td">твоѐ</span><span class="gk">σου</span><span class="en">thy</span></div>
</div>
<figcaption>Matthew 6:9, lined up the way the app links its layers. The data links each Slavonic word to its Greek word. Where Greek has no word (Greek leaves out "art"), the note says so. Two old words can become one in today's text (свѧтитъ сѧ → ст҃и́тсѧ), so the links allow that.</figcaption>
</figure>

The reading screen follows the mockup you approved ([open it](mockups/reading-v1.html)):

- **The passage comes first, in large type.** Words you haven't learned have a faint dotted underline, and the dots fade as you learn each word.
- **Tap a word** (or click it, or select it and press Enter) to open its note beside it. On a phone, the note slides up from the bottom. The short answer comes first: the meaning, the dictionary form, and the grammar in plain words. **More** adds the history of the form, the Greek word, the exact manuscript spelling, the same word in the other manuscript, and the sources.
- **Three switches:** reading spelling or manuscript spelling; **Today's text**, which puts the Elizabeth Bible's verse under each verse; and **Interlinear**, which prints a short meaning under every word, for prayer and handouts. Words without a checked meaning show their Greek word there instead, marked as such.
- **Translations stay hidden** until you ask for them, one verse at a time, so you try each verse yourself first.
- **A guide note** with each reading gives one small task tied to the chapter's grammar.
- **Words you tap join your review** automatically. This can be turned off.
- Every word links to its dictionary page, which lists every place it appears.

### Reading spelling: the scribes' habits evened out, nothing more

The editions print each manuscript letter for letter, with the scribes' abbreviations and spelling habits. Reading spelling evens out those habits for learners:

- **Abbreviations are written out.** Words shortened under the titlo (the mark above holy names and common words) appear in full: Ѡ҃че → Отьче, с҃титъ → свѧтитъ. The full spelling comes from the manuscripts themselves, wherever they write the same word out. For the few they never write in full, a spelling is proposed by rule and shown only after a reviewer checks it; until then the word appears as written.
- **One letter per sound.** ꙇ and і become и, and ꙙ (closed little yus) becomes ѧ. Where the Glagolitic letter for both ě and ja was carried into Cyrillic as ѣ, it becomes ꙗ when it means ja: ѣко → ꙗко. The hooks that mark soft consonants are dropped: вол҄ѣ → волꙗ.
- **The scribe's own vowels, endings and word order are kept.** Reading spelling never corrects a manuscript toward a textbook form.
- **The manuscript is always one tap away.** Every note shows the manuscript form, and the Manuscript switch shows the whole text exactly as the edition prints it.

### Today's text, word by word (option 2)

- Today's text is the Elizabeth Bible exactly as printed, with its accents and marks, in a traditional church typeface. Abbreviated words such as бг҃ъ show their written-out form in the note.
- Every word of today's Gospels and Psalter gets a note too: meaning, dictionary form and grammar. When the word is the same as in the old text, the note says so and links the two.
- Notes for today's text start by carrying the scholars' grammar across from the matching old word. Then they're checked. Words with no old match are tagged by hand.

## Old and new: every difference has a number, a type and a reason

You asked for the differences explained "like how a guide would describe the difference between Attic Greek/Doric Greek/Koine Greek." So each difference between an old verse and today's gets a number in the comparison, one of five types, and a short explanation. The explanation links to the part of the story of the language that accounts for it.

| Type | What changed | Example |
|---|---|---|
| Sound and spelling | The old nasal vowels and the weak vowels (ъ, ь) changed, and some letters merged | бѫдетъ → бꙋ́детъ (Matthew 6:10); нашь → на́шъ (Matthew 6:9) |
| Marks | Accents, breathing marks and abbreviation customs were added in later centuries | иже → и҆́же; еси → є҆сѝ (Matthew 6:9) |
| Forms | Endings and grammar changed | избави нꙑ → и҆зба́ви на́съ (Matthew 6:13); бѣаше → бѣ̀ (John 1:1) |
| Words | One word replaced another for the same Greek | отъпоусти → ѡ҆ста́ви for ἄφες (Matthew 6:12); отъ неприѣзни → ѿ лꙋка́вагѡ for ἀπὸ τοῦ πονηροῦ (Matthew 6:13); Искони → Въ нача́лѣ for Ἐν ἀρχῇ (John 1:1) |
| Text | Words were added, left out or reordered, sometimes following a different Greek text | Found and explained as the build lines up each book |

**One word, three translations.** In the Lord's Prayer, the rare Greek word ἐπιούσιον ("daily") is rendered three ways. Codex Marianus has наставъшааго дьне, "of the coming day". Codex Zographensis has a form of настоꙗти, "present". Today's text has насꙋ́щный. A "More" note like this is where scholars and catechists get the most from the app.

**How differences are found.** The build lines up each verse's old and new words. It detects sound, spelling and mark differences by rule, and flags all other differences for a writer. Every difference note is checked like any other note.

**The story of the language** is a guide chapter, open from the first day. It runs from Constantine-Cyril and Methodius's mission of 863 and the Glagolitic and Cyrillic alphabets, through the Bulgarian, Serbian and Russian forms of the language and the revision of the service books under Patriarch Nikon in the 1650s, to the Elizabeth Bible of 1751 and the books used today. It describes rather than takes sides: the Old Believers' books, for example, are explained, not judged.

## The course: 30 chapters in the classic order

Every chapter has the same five steps, as in the chapter mockup ([open it](mockups/chapter-review-v1.html)): **lesson, new words** (about 30, most common first), **reading, exercises,** and a **chapter check**. The check shows what to review, and you can move on whether or not you pass it. Anyone who already reads Cyrillic can test out of Part I.

| # | Grammar | Reading | Heard in church |
|---|---|---|---|
| **Part I** | **Letters and sounds** | | |
| 1 | The alphabet: letters, names and sounds, both the old and the church pronunciation | Luke 18:13, "God be merciful to me a sinner", sounded out | Root of the Jesus Prayer |
| 2 | Marks and abbreviations: the titlo and the holy names, letters as numbers, Glagolitic shown | Matthew 6:9 as the scribe wrote it | The Lord's Prayer |
| **Part II** | **Nouns and prayer** | | |
| 3 | The vocative: calling on God | Matthew 6:9–10 (Zographensis) | The Lord's Prayer, at every service |
| 4 | Masculine and neuter nouns; nominative and accusative; "to be" | Matthew 6:9–10, Luke 11:2 | |
| 5 | Feminine nouns; genitive and dative | Matthew 6:11–13 | |
| 6 | "Thy kingdom come": да with the present, and the imperative | Matthew 6:9–13 and Luke 11:2–4 side by side | |
| 7 | Pronouns: personal, possessive and relative | Luke 18:9–14, the Publican and the Pharisee | Sunday of the Publican and the Pharisee |
| 8 | Locative and instrumental; prepositions | Matthew 5:3–12, the Beatitudes (Zographensis) | Sung at the Divine Liturgy |
| 9 | Soft-stem nouns and i-stems | Luke 1:46–55, the Song of the Theotokos | Matins |
| 10 | Nouns like имѧ, слово/словесе, мати, сꙑнъ | Luke 2:8–20, the shepherds | The Nativity |
| 11 | Adjectives: short and long forms; сь, тъ, онъ | Luke 2:25–32, the Song of Simeon | Vespers |
| 12 | The dual number; review of Part II | John 1:35–42 | Wednesday of Bright Week |
| **Part III** | **Verbs and the Gospel story** | | |
| 13 | The present tense; бꙑти, дати, ꙗсти, вѣдѣти, имѣти | John 1:1–5 (Zographensis) | Pascha |
| 14 | The imperfect: "In the beginning was the Word" | John 1:1–17 (Zographensis) | The Gospel of the Paschal Liturgy |
| 15 | The aorist, simple and sigmatic | Luke 15:11–16, the Prodigal Son | Sunday of the Prodigal Son |
| 16 | More aorists; aspect; verbs of motion | Luke 15:17–24 | |
| 17 | Active participles | Luke 15:25–32 | |
| 18 | The dative absolute and participle phrases | Luke 24:13–35, the road to Emmaus | Bright Week |
| 19 | Passive participles; participles as nouns | John 9:1–38, the man born blind | Sunday of the Blind Man |
| 20 | Infinitive, supine and future | John 11:1–45, the raising of Lazarus | Lazarus Saturday |
| 21 | Perfect, pluperfect and conditional | John 4:5–42, the Samaritan woman | Sunday of the Samaritan Woman |
| 22 | Numbers and time; review of Part III | Mark 16:1–8 and John 20:1–18 | Sunday Matins; Sunday of the Myrrhbearers |
| **Part IV** | **Psalms and longer sentences** | | |
| 23 | Reading the Psalter: the Greek behind it, psalm numbers, parallel lines | Psalm 50:3–11 | Matins, the Hours, Compline |
| 24 | Asking in prayer: imperatives and wishes | Psalm 50:12–21 | |
| 25 | Long sentences: relative clauses and chains of participles | Psalm 103:1–18 | The opening psalm of Vespers |
| 26 | Building words: prefixes, suffixes and words modeled on Greek | Psalm 103:19–35 | |
| 27 | Questions, negation and the genitive after "not" | Psalm 140, "Lord, I have cried" | Every Vespers |
| 28 | How the translators followed the Greek | Psalm 90 | The Sixth Hour |
| 29 | From the first manuscripts to today's service books | The Lord's Prayer and John 1:1–5, old beside new | |
| 30 | Final reading and course check | Psalm 33, and a Gospel passage of your choice | End of the Divine Liturgy |

Gospel readings come from Codex Marianus unless marked, and the Lord's Prayer (chapters 2–6) comes from Codex Zographensis. Psalms are numbered as in the Greek and Slavonic Bible: Psalm 50 is Psalm 51 in most English Bibles, and the app shows both numbers. I checked that every reading is complete in the data, verse by verse. The course ends when you can read the Gospels and the Psalter with only occasional help.

**The advanced track (Stage 3)** comes after Chapter 30:

- **Sermons:** John Chrysostom's homilies in Codex Suprasliensis, including those for Palm Sunday, Holy Week and Pascha.
- **Saints' Lives:** the March readings in Codex Suprasliensis, such as the Forty Martyrs of Sebasteia.
- **The apostles to the Slavs:** the Lives of Constantine-Cyril and of Methodius, and Chrabr's On the Letters.
- **The oldest prayers:** the blessings of the Euchologium Sinaiticum and the Kiev Missal.
- **Glagolitic:** reading the manuscripts' own alphabet.
- **Reading like an editor:** comparing Marianus, Zographensis and the Greek.

## Study tools: review, exercises, dictionary and search

- **Daily review** takes a few minutes. It brings back words, forms and short phrases from your readings just before you'd forget them, using the FSRS scheduling method, and mixes chapters together. Each card has two answers, "Missed it" and "Got it", as in the mockup. A daily limit on new cards (20 by default) keeps it short. Cards show the Slavonic and ask for its meaning or its grammar. There are no English-to-Slavonic cards by default, since exercises practice producing forms.
- **Exercises make you come up with the answer yourself,** and every answer, right or wrong, gets an explanation. The kinds are: choose or type a form, name a word's grammar, find a form in the passage, match the Greek, and translate a phrase (checked against a model answer you compare yourself with). Wrong choices are real mistakes learners make, so each explanation teaches something. Exercises are written as content files, drafted from the data's tables of forms, and the build checks every answer against the data.
- **The dictionary** has a page for every word, with its meanings, its forms as tables, its Greek equivalents, and every place it occurs. Scholars call this a concordance.
- **Search** finds a word in any spelling, with or without accents or abbreviations. Typing "отче" finds Ѡ҃че, Отьче and ѻ҆́ч҃е. You can also search by dictionary word, by grammar (for example, every aorist plural in Luke), by Greek word, or by verse.
- **A Slavonic letter keyboard** appears under every answer and search box, for letters such as ѣ, ѫ, ѧ, ъ and ꙑ.

## For prayer, catechesis and scholarship

- **The church year (Stage 2).** The home screen opens today's Gospel in the old and the current text, by the old or the new calendar (a setting). Every passage page lists where it's read in services.
- **Handouts.** Any passage prints cleanly, or saves as a PDF. You choose what goes on it: the old text, today's text, the interlinear meanings, the translation, or notes.
- **For scholars:** every word shows its manuscript, edition and verse, the full grammatical tag from the data, the Greek word, and the other manuscript's reading. The data itself can be downloaded, since it's open.
- **Settings:** text size, dark mode, church or plain typeface for Slavonic, traditional or modern English, calendar, automatic review of tapped words, and progress export and import.
- **Accessibility:** it works with a keyboard and a screen reader, meets WCAG 2.1 AA, respects reduced-motion settings, and works at 320 pixels wide. Slavonic words carry a Latin transliteration for screen readers.

## How it's built (for the builder)

### Approaches considered

| Approach | Trade-offs | Verdict |
|---|---|---|
| **A. A static website that runs in the browser** | Free hosting with no upkeep, works offline, installs on phones, holds no one's personal data. Progress moves between devices only by export and import, until optional sync is added. | **Chosen** |
| B. A website with accounts and a server | Progress on every device, and teachers could follow a class. But hosting costs and upkeep last for as long as it runs, and it holds emails and passwords. That works against "free" and "no sign-ups". | Not chosen |
| C. Separate iPhone and Android apps | Two codebases, Apple's $99 yearly fee, and store reviews, for little gain, since A installs on phones too. | Not chosen |

You left the how to me. I chose A because it alone keeps the app free for good with nobody maintaining a server, and it works in church without a signal.

### Architecture

- **Site:** Astro and TypeScript. The pages are static, and the reader, review and exercises are interactive islands in Preact.
- **Data:** static JSON bundles, one per Gospel chapter, psalm or sermon, plus a dictionary index and a search index. They load on demand and are cached.
- **Progress:** stored in IndexedDB through Dexie, with export and import as a JSON file that carries a schema version. Progress is keyed by stable IDs (lemma, token and card IDs), never by position, so rebuilding the data never loses it. If a source update ever changes IDs, the build ships a map from old IDs to new ones.
- **Review:** scheduled with ts-fsrs, with a target retention of 90%.
- **Offline:** a service worker (Workbox) caches the app and every text you've opened. "Download for offline" fetches a whole collection.
- **Fonts and privacy:** fonts are self-hosted as WOFF2. The app makes no requests to anyone else at run time, and has no analytics and no cookies.
- **Installing:** a web app manifest lets it install on a phone's home screen.
- **The church year:** its rules are ported from Ponomar's code, which GPL-3.0 allows, since the app's code is GPL-3.0 too.
- **Hosting:** GitHub Pages. GitHub Actions runs the data build and the tests, then deploys.
- **A copy to download:** each GitHub release carries the whole app as a zip that opens from its folder by double-clicking `index.html`, with no server, no install and no internet. Its pages are files, one classic script runs them, and each data file is read from a script that carries its bytes whole, since a browser reading files from disk runs no module scripts and fetches no files. It keeps progress in localStorage, as it keeps settings, since such a browser may refuse IndexedDB.
- **Targets:** current Chrome, Safari (iOS 16 and later), Firefox and Edge.
- **Budgets:** under 250 KB compressed on first visit, not counting fonts; a Gospel chapter under 150 KB; everything offline under about 15 MB. The builder can adjust these.

### Data pipeline (Python, run at build time)

1. **Fetch pinned sources.** These are the treebanks (syntacticus-treebank-data at commit 525cee4fb40590d7d514376c11acaed1bdd91c15, 26 April 2023), Ponomar (commit b1025b31f88cf2f7d660735224d34316bcadbceb), and the public-domain texts, each checked against a checksum.
2. **Read the treebank XML, not the Universal Dependencies export.** The XML adds the Greek links (`alignment-id` on Marianus and Zographensis words, pointing to word IDs in `greek-nt.xml`), a verse reference on every word (`citation-part`, for example `MATT 5.24`, or `50.3` in the Psalter, where verse 0 is a title), spacing (`presentation-after`), and the texts missing from the Universal Dependencies export (the Euchologium, the Lives, Chrabr). Skip empty tokens (`empty-token-sort`). Line up verses by these word-level references, never by sentence: a sentence can span verses.
3. **Normalize.** Generate reading spelling by rules, a table of abbreviations, and an exceptions list. Build search keys with accents, marks, the weak vowels ъ and ь, and letter variants removed, and abbreviations expanded.
4. **Read the Elizabeth Bible** from Ponomar's `cu/bible/elis/*.text` files. Chapters are lines starting `#N` and verses are lines starting `N|`. Keep the reading divisions (`**(Зача́ло N)**`) as data. Keep alternative readings in braces as variants. Psalm verse numbers don't always match the Sinai Psalter's: Ponomar numbers Psalm 50's title as verse 0 and skips verse 2, while the Psalter uses the Septuagint numbering (title 50:1–2, "Помилоуи" 50:3). Build a verse map for each psalm from text similarity, and check it by hand. Do the same for the English and Greek Psalters, mapping every source to the Septuagint numbering the Sinai Psalter uses. The Gospels need maps too, because Codex Marianus numbers John 1:49–51 as 1:50–52: each manuscript is mapped to the numbering that the Elizabeth Bible, the King James Version, the World English Bible and the Patriarchal Text share (3,779 verses).
5. **Align old and new.** Within each verse, match words by normalized form, a table pairing old and modern dictionary forms, and word order, allowing one-to-two and two-to-one matches (свѧтитъ сѧ → ст҃и́тсѧ). Carry the grammar across, flag mismatches, and report the share of words matched per book.
6. **Find and type differences** between old and new (the five types above). Detect sound, spelling and mark differences by rule, and flag the rest for writers.
7. **Build the dictionary.** Count frequencies and ranks, collect Greek equivalents from the links, list occurrences, and assign course chapters. Greek-based meanings attach to the dictionary word, from its most frequent Greek equivalent in the Gospels, labeled "usually translates …". That way they also appear in the Psalter, whose words have no Greek links.
8. **Generate the plain-English grammar** from the treebank's grammar codes, using templates (for example, "vocative singular of отьць, 'father'").
9. **Validate.** Check schemas, that every note's links resolve, that every word in a chapter reading has a note, and that every exercise answer exists in the data. Then emit the bundles and indexes.

### Content model

| Item | Holds |
|---|---|
| Text | ID, title, manuscript, date, edition, license, reference scheme |
| Verse | Text ID and reference (for example MATT 6.9; for sermons, section and sentence) |
| Old word | Source ID, manuscript form, reading form, search key, dictionary-word ID, grammar code, Greek word ID, spacing |
| Today's word | ID (book.chapter.verse:position), printed form, search key, dictionary-word ID, grammar code, linked old words, status |
| Dictionary word | Old headword, today's headword, English meaning and its status, Greek equivalents, frequency rank, chapter where taught |
| Difference | Verse, old words, today's words, type, note ID |
| Note | Short text, More text, sources, status (draft, AI-checked or checked), reviewer, reference consulted, date |
| Chapter | Lesson, new words, reading references, guide task, exercises, check items |
| Exercise | Kind, prompt, answers, explanation for every answer |
| Progress (on the device) | Words seen, review cards and their FSRS state, chapter progress, settings |

### Licenses: each source in its own files

```
data/treebank/   CC BY-NC-SA 4.0  old texts, grammar, Greek links and meanings, and the grammar carried to today's words
data/ponomar/    GPL-3.0          the Elizabeth Bible text, split into words; the lectionary table
data/public/     public domain    English translations, Greek texts
content/         CC BY-SA 4.0     our lessons, notes, meanings, exercises, grammar wording
app/             GPL-3.0          the code
```

The treebank's license forbids commercial use and requires derived work to be shared on the same terms. GPL and CC BY-SA material can't be merged into it in one file. So no file mixes material under two licenses, and the browser puts them together at run time. The grammar carried to today's words and the list of today's headwords are derived from the treebank, so they live under `data/treebank/` and name today's words by ID only, while the text itself stays in `data/ponomar/`. Our hand-made pairs and grammar for today's words, for the verses the course reads, share the treebank's license for the same reason: they live in `data-src/treebank/today/`, and name today's words by number only. A "Sources and licenses" page credits everything, and the app can never be sold.

### Quality: checked before shown

- **Every note shows its source and its status.**
- **Three statuses.** Grammar, dictionary forms and Greek links come from the published scholarly data and are shown with their source. Our own lessons, exercises and notes have one of three statuses: draft, AI-checked or checked. A draft becomes AI-checked once the build has checked every Slavonic form and grammar label in it against the data, and a second AI has checked it against published grammars and dictionaries. AI-checked items are shown, saying "Not yet checked by a specialist". A specialist can then mark an item checked. Drafts never appear in the public app. (You chose this on 15 December 2026, since no specialist is available to check the content.)
- **A review build** of the same app shows drafts, clearly marked, each with a link to the file to correct. This is for checking only.
- **Statuses live in the content files.** A reviewer (the second AI, or later a specialist) marks an item by editing its file on GitHub, or a specialist sends a list to the maintainer, who records it.
- **The release gate:** a chapter ships only when everything in it has passed the checks. The reader shows whatever has passed so far, plus the Greek-based meanings.
- **Reviewers record the reference** they checked against, and never copy from copyrighted dictionaries.
- **An item's record holds a fingerprint** of what was checked, so an item changed later fails the build until it is checked again.
- **"Report a mistake"** is on every note.
- **Errors in the source data** are corrected in a local corrections file, with a note, and reported to the treebank's editors.
- **Each build reports** counts, the share of old and new words matched, and the share of notes checked.

### Tests

- **Unit tests (Vitest):** reading spelling, search keys, grammar wording, alignment, review scheduling, exercise checking, and the export and import round trip.
- **Pipeline tests (pytest):** parsing, verse maps (including Psalm 50's), and minimum alignment rates.
- **End-to-end tests (Playwright):** open a passage, tap a word, use each switch, reveal a translation, do a review session and a chapter check, reload offline, export and import, and do all of it at phone width.
- **Accessibility and rendering:** axe accessibility checks, and screenshots showing that titlos, accents and breathing marks sit on their letters in Chromium, WebKit and Firefox.

## Stages: small and complete first, then outward

| Stage | What you get | Done when |
|---|---|---|
| **1. First release** | Chapters 1–12. The reader for the four Gospels and the Psalter, with the grammar of every word, the Greek behind most Gospel words, and checked meanings for the course words. Today's text under every verse, with word notes and difference notes for the Stage 1 readings. Daily review, dictionary, search by word, handouts, offline use, export and import, the story-of-the-language chapter, and "Report a mistake". | Every item in chapters 1–12 has passed the checks, and the tests pass on a phone and a laptop. |
| **2. The whole course** | Chapters 13–30. Word notes on today's text for all the Gospels and the Psalter. Search by grammar and by Greek. The church year. Checked meanings for the 1,500 most common words. **So far:** Part III, chapters 13–22, is written and checked (plan 5). **Still to come:** chapters 23–30 (plan 6); today's text word by word everywhere, and the church year (plan 7); the two searches and the 1,500 meanings (plan 8). | Every chapter has passed the checks, and at least 95% of today's Gospel and Psalter words are matched or tagged. |
| **3. Advanced track** | Sermons, saints' Lives, the Lives of Cyril and Methodius, Chrabr, and the oldest prayers. Glagolitic view and manuscript comparison. Meanings for the remaining words. | Each text is released once its notes have passed the checks. |
| **4. Prayer book (option 3)** | The Creed, morning and evening prayers, and the Divine Liturgy as served today, tagged. Recordings of church reading. Optional sync between devices, and more interface languages. | To be planned when Stage 3 is done. |

## Risks and what we do about them

| Risk | Why it matters | What we do |
|---|---|---|
| No specialist to check the content | Content that nobody checks could teach errors | The build checks every form and grammar label against the data; a second AI checks each chapter against published sources; items say "Not yet checked by a specialist" until one checks them; "Report a mistake" on every note; Greek-based meanings fill the gap in the reader |
| Today's text lines up poorly | Option 2 depends on carrying grammar across | Measure the match rate per book; check Stage 1 readings by hand; tag the rest by hand |
| License mistakes | The data can't be used commercially or relicensed | Keep each license in its own files; credit everything; keep the app free |
| Progress lost on iPhones | Safari can clear a website's saved data after about a week without a visit | Ask the browser for persistent storage; suggest adding the app to the home screen, which keeps the data; remind people to export |
| Marks drawn badly on some devices | Titlos and accents can land in the wrong place | Self-host the church typeface; screenshot tests; a plain-typeface setting |
| Errors in the source data | Scholars' data has occasional errors | A local corrections file; report upstream |
| The theology or history notes take sides | The audience spans jurisdictions and calendars | Describe and cite; the second AI checks these notes for taking sides, and a priest can review them later |
| The scope keeps growing | It can delay everything | Ship by stages; each stage complete in itself |

## Your answers to the open questions

1. **Who will check the content?** Your answer: "I have no idea." So I'll draft everything for Stage 1, and the app stays a private preview while reviewers are found. They could be a priest who reads Slavonic, a Slavist, or a seminary that teaches Church Slavonic. It goes public only after their check. Your later answer (15 December 2026): "I have no one to check the content, as I don't know Church Slavonic. I'm making this app so that I can learn it." You chose sources plus a second AI check. So the app can go public with content that has passed the build's checks and the second AI's, saying "Not yet checked by a specialist". A specialist can still check it later.
2. **Where should it live?** Your answer: "Public code repository and all else per your recommendations." So it gets a new public code repository under your GitHub account, with the site at a free github.io address until you choose a domain name. Mistake reports go to that repository's issues.

## Left to the builder

- Within the approved mockups, the exact visual design: type sizes, spacing, colors and icons.
- File formats and how bundles are split, the alignment method and its thresholds, and the exact reading-spelling rules, as long as the principles above hold.
- The build and deployment setup, test layout, performance tuning, and the service-worker caching rules.
- Wording of lessons and notes, which reviewers check.
- Which of today's prayer texts are used in Stage 4, after checking their licenses.

## Mockups

- [Reading the Lord's Prayer](mockups/reading-v1.html): the reader, a word note, the old-and-new comparison, and the three kinds of word help.
- [A chapter and the daily review](mockups/chapter-review-v1.html): a chapter page, an exercise, and a review card.

Both are throwaway sketches built from the real data. The English notes in them are my drafts and haven't been checked.

## Sources

- PROIEL and TOROT treebanks: [torottreebank.github.io](https://torottreebank.github.io) and [github.com/syntacticus/syntacticus-treebank-data](https://github.com/syntacticus/syntacticus-treebank-data)
- Universal Dependencies, Old Church Slavonic PROIEL: [universaldependencies.org/treebanks/cu_proiel](https://universaldependencies.org/treebanks/cu_proiel)
- Ponomar project: [github.com/typiconman/ponomar](https://github.com/typiconman/ponomar)
- Patriarchal Text: [byzantinetext.com](https://byzantinetext.com/study/editions/antoniades/) and [github.com/byztxt/greektext-antoniades](https://github.com/byztxt/greektext-antoniades)
- Robinson–Pierpont Byzantine Text: [github.com/byztxt/byzantine-majority-text](https://github.com/byztxt/byzantine-majority-text)
- Dodson's Greek–English lexicon: [github.com/biblicalhumanities/Dodson-Greek-Lexicon](https://github.com/biblicalhumanities/Dodson-Greek-Lexicon)
- Brenton's Septuagint and LXX2012: [ebible.org/eng-Brenton](https://www.ebible.org/eng-Brenton) and [ebible.org/eng-lxx2012](https://ebible.org/eng-lxx2012/copr.htm)
- Other courses mentioned: [Old Church Slavonic Online (UT Austin)](https://lrc.la.utexas.edu/eieol_toc/ocsol), [LP Old Church Slavonic (App Store)](https://apps.apple.com/us/app/id1662379313), [Aspirantum's course](https://www.aspirantum.com/courses/old-slavonic-school)
