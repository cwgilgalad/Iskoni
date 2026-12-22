// Written by scripts/types.mjs from pipeline/schemas. Do not edit.
/**
 * What the data holds: data/catalog.json. CC0. The texts with their facts and credits, and every chapter built: its verse count, the manuscripts with words in it, the verses without old text, and which bundle files exist.
 */
export interface Catalog {
  schema: 1;
  texts: {
    [k: string]: {
      title: string;
      date: string;
      script: string;
      role: string;
      license: string;
      /**
       * header fields of the treebank file: editors, annotators, the printed edition
       */
      credits?: {
        [k: string]: string;
      };
    };
  };
  /**
   * @minItems 1
   */
  chapters: {
    key: string;
    /**
     * a psalm's Hebrew (and English) number
     */
    hebrew?: string;
    /**
     * canonical verses
     */
    verses: number;
    /**
     * manuscripts with words in the chapter
     */
    old: ("marianus" | "zogr" | "psal-sin")[];
    /**
     * canonical verses no manuscript gives
     */
    gaps: string[];
    files: {
      old: boolean;
      links: boolean;
      elis: boolean;
      public: boolean;
    };
  }[];
}

/**
 * One chapter of the course: content/course/NN.json. CC BY-SA 4.0, ours. A chapter's lesson, its guide notes, the forms its reading adds to review, its exercises and its check. Each lesson, guide note, exercise and check item carries its status: drafts show only in the review build. Data is named by id only: lemma ids, token ids and chapter keys.
 */
export interface CourseChapter {
  schema: 1;
  n: number;
  lesson: {
    status: "draft" | "ai-checked" | "checked";
    /**
     * who checked the item, when, and against what
     */
    checked?: {
      by: "ai" | "specialist";
      name?: string;
      /**
       * @minItems 1
       */
      refs: string[];
      date: string;
      /**
       * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
       */
      hash: string;
    };
    /**
     * @minItems 1
     */
    blocks: (
      | {
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          h: string;
        }
      | {
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          p: string;
        }
      | {
          /**
           * @minItems 1
           *
           * Items: text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          ul: string[];
        }
      | {
          table: {
            /**
             * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
             */
            caption?: string;
            /**
             * @minItems 1
             */
            head: string[];
            /**
             * @minItems 1
             */
            rows: string[][];
            /**
             * what the cells are, so that the build checks each against the data's forms; a null row or column holds labels
             */
            forms?: {
              l?: string;
              rows?: ({
                l?: string;
                /**
                 * grammar in the words of content/grammar/wording.json, by the names of the morphology's positions
                 */
                grammar?: {
                  [k: string]: string;
                };
              } | null)[];
              cols?: ({
                l?: string;
                /**
                 * grammar in the words of content/grammar/wording.json, by the names of the morphology's positions
                 */
                grammar?: {
                  [k: string]: string;
                };
              } | null)[];
            };
          };
        }
      | {
          /**
           * verses of a manuscript, some words marked
           */
          example: {
            c: string;
            from: number;
            to?: number;
            ms: "marianus" | "zogr" | "psal-sin";
            /**
             * @minItems 1
             */
            mark?: string[];
          };
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          note?: string;
        }
    )[];
  };
  /**
   * Slavonic words this file uses that the data's texts lack, and why
   */
  cited?: {
    text: string;
    why: string;
  }[];
  /**
   * one note for each reading of the chapter: a small task on the reading screen. Answers are words of the passage, and are revealed with their explanation
   */
  guide?: {
    c: string;
    from: number;
    to?: number;
    ms: "marianus" | "zogr" | "psal-sin";
    /**
     * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
     */
    text: string;
    /**
     * @minItems 1
     */
    answers?: string[];
    /**
     * grammar in the words of content/grammar/wording.json, by the names of the morphology's positions
     */
    grammar?: {
      [k: string]: string;
    };
    /**
     * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
     */
    why?: string;
    status: "draft" | "ai-checked" | "checked";
    /**
     * who checked the item, when, and against what
     */
    checked?: {
      by: "ai" | "specialist";
      name?: string;
      /**
       * @minItems 1
       */
      refs: string[];
      date: string;
      /**
       * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
       */
      hash: string;
    };
  }[];
  /**
   * words of the reading that join review as form cards when the reading is marked read
   */
  forms?: {
    c: string;
    t: string;
  }[];
  exercises: (
    | {
        id: string;
        kind: "choose";
        status: "draft" | "ai-checked" | "checked";
        /**
         * who checked the item, when, and against what
         */
        checked?: {
          by: "ai" | "specialist";
          name?: string;
          /**
           * @minItems 1
           */
          refs: string[];
          date: string;
          /**
           * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
           */
          hash: string;
        };
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        prompt: string;
        /**
         * verses of a manuscript, some words marked
         */
        show?: {
          c: string;
          from: number;
          to?: number;
          ms: "marianus" | "zogr" | "psal-sin";
          /**
           * @minItems 1
           */
          mark?: string[];
        };
        /**
         * what joins review when a check item is missed: a dictionary word, or a word of a reading
         */
        review?:
          | {
              l: string;
            }
          | {
              c: string;
              t: string;
            };
        /**
         * the dictionary word an exercise asks about, and the form it asks for
         */
        about?: {
          l: string;
          /**
           * grammar in the words of content/grammar/wording.json, by the names of the morphology's positions
           */
          grammar?: {
            [k: string]: string;
          };
        };
        /**
         * @minItems 2
         */
        options: {
          text: string;
          right?: true;
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          why: string;
        }[];
      }
    | {
        id: string;
        kind: "type";
        status: "draft" | "ai-checked" | "checked";
        /**
         * who checked the item, when, and against what
         */
        checked?: {
          by: "ai" | "specialist";
          name?: string;
          /**
           * @minItems 1
           */
          refs: string[];
          date: string;
          /**
           * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
           */
          hash: string;
        };
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        prompt: string;
        /**
         * verses of a manuscript, some words marked
         */
        show?: {
          c: string;
          from: number;
          to?: number;
          ms: "marianus" | "zogr" | "psal-sin";
          /**
           * @minItems 1
           */
          mark?: string[];
        };
        /**
         * what joins review when a check item is missed: a dictionary word, or a word of a reading
         */
        review?:
          | {
              l: string;
            }
          | {
              c: string;
              t: string;
            };
        /**
         * the dictionary word an exercise asks about, and the form it asks for
         */
        about?: {
          l: string;
          /**
           * grammar in the words of content/grammar/wording.json, by the names of the morphology's positions
           */
          grammar?: {
            [k: string]: string;
          };
        };
        /**
         * the first is the form checked against the data; the rest are other spellings of it
         *
         * @minItems 1
         */
        answers: string[];
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        why: string;
        wrong?: {
          text: string;
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          why: string;
        }[];
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        other: string;
      }
    | {
        id: string;
        kind: "grammar";
        status: "draft" | "ai-checked" | "checked";
        /**
         * who checked the item, when, and against what
         */
        checked?: {
          by: "ai" | "specialist";
          name?: string;
          /**
           * @minItems 1
           */
          refs: string[];
          date: string;
          /**
           * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
           */
          hash: string;
        };
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        prompt: string;
        /**
         * verses of a manuscript, some words marked
         */
        show: {
          c: string;
          from: number;
          to?: number;
          ms: "marianus" | "zogr" | "psal-sin";
          /**
           * @minItems 1
           */
          mark?: string[];
        };
        /**
         * what joins review when a check item is missed: a dictionary word, or a word of a reading
         */
        review?:
          | {
              l: string;
            }
          | {
              c: string;
              t: string;
            };
        /**
         * @minItems 2
         */
        options: {
          text: string;
          /**
           * grammar in the words of content/grammar/wording.json, by the names of the morphology's positions
           */
          grammar: {
            [k: string]: string;
          };
          right?: true;
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          why: string;
        }[];
      }
    | {
        id: string;
        kind: "find";
        status: "draft" | "ai-checked" | "checked";
        /**
         * who checked the item, when, and against what
         */
        checked?: {
          by: "ai" | "specialist";
          name?: string;
          /**
           * @minItems 1
           */
          refs: string[];
          date: string;
          /**
           * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
           */
          hash: string;
        };
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        prompt: string;
        /**
         * verses of a manuscript, some words marked
         */
        show: {
          c: string;
          from: number;
          to?: number;
          ms: "marianus" | "zogr" | "psal-sin";
          /**
           * @minItems 1
           */
          mark?: string[];
        };
        /**
         * what joins review when a check item is missed: a dictionary word, or a word of a reading
         */
        review?:
          | {
              l: string;
            }
          | {
              c: string;
              t: string;
            };
        /**
         * @minItems 1
         */
        answers: string[];
        /**
         * grammar in the words of content/grammar/wording.json, by the names of the morphology's positions
         */
        grammar?: {
          [k: string]: string;
        };
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        why: string;
        wrong?: {
          t: string;
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          why: string;
        }[];
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        other: string;
      }
    | {
        id: string;
        kind: "greek";
        status: "draft" | "ai-checked" | "checked";
        /**
         * who checked the item, when, and against what
         */
        checked?: {
          by: "ai" | "specialist";
          name?: string;
          /**
           * @minItems 1
           */
          refs: string[];
          date: string;
          /**
           * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
           */
          hash: string;
        };
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        prompt: string;
        /**
         * verses of a manuscript, some words marked
         */
        show: {
          c: string;
          from: number;
          to?: number;
          ms: "marianus" | "zogr" | "psal-sin";
          /**
           * @minItems 1
           */
          mark?: string[];
        };
        /**
         * what joins review when a check item is missed: a dictionary word, or a word of a reading
         */
        review?:
          | {
              l: string;
            }
          | {
              c: string;
              t: string;
            };
        /**
         * @minItems 2
         */
        options: {
          text: string;
          right?: true;
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          why: string;
        }[];
      }
    | {
        id: string;
        kind: "translate";
        status: "draft" | "ai-checked" | "checked";
        /**
         * who checked the item, when, and against what
         */
        checked?: {
          by: "ai" | "specialist";
          name?: string;
          /**
           * @minItems 1
           */
          refs: string[];
          date: string;
          /**
           * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
           */
          hash: string;
        };
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        prompt: string;
        /**
         * verses of a manuscript, some words marked
         */
        show: {
          c: string;
          from: number;
          to?: number;
          ms: "marianus" | "zogr" | "psal-sin";
          /**
           * @minItems 1
           */
          mark?: string[];
        };
        /**
         * what joins review when a check item is missed: a dictionary word, or a word of a reading
         */
        review?:
          | {
              l: string;
            }
          | {
              c: string;
              t: string;
            };
        /**
         * the model translation to compare with
         */
        model: string;
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        why: string;
      }
  )[];
  check: ((
    | {
        id: string;
        kind: "choose";
        status: "draft" | "ai-checked" | "checked";
        /**
         * who checked the item, when, and against what
         */
        checked?: {
          by: "ai" | "specialist";
          name?: string;
          /**
           * @minItems 1
           */
          refs: string[];
          date: string;
          /**
           * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
           */
          hash: string;
        };
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        prompt: string;
        /**
         * verses of a manuscript, some words marked
         */
        show?: {
          c: string;
          from: number;
          to?: number;
          ms: "marianus" | "zogr" | "psal-sin";
          /**
           * @minItems 1
           */
          mark?: string[];
        };
        /**
         * what joins review when a check item is missed: a dictionary word, or a word of a reading
         */
        review?:
          | {
              l: string;
            }
          | {
              c: string;
              t: string;
            };
        /**
         * the dictionary word an exercise asks about, and the form it asks for
         */
        about?: {
          l: string;
          /**
           * grammar in the words of content/grammar/wording.json, by the names of the morphology's positions
           */
          grammar?: {
            [k: string]: string;
          };
        };
        /**
         * @minItems 2
         */
        options: {
          text: string;
          right?: true;
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          why: string;
        }[];
      }
    | {
        id: string;
        kind: "type";
        status: "draft" | "ai-checked" | "checked";
        /**
         * who checked the item, when, and against what
         */
        checked?: {
          by: "ai" | "specialist";
          name?: string;
          /**
           * @minItems 1
           */
          refs: string[];
          date: string;
          /**
           * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
           */
          hash: string;
        };
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        prompt: string;
        /**
         * verses of a manuscript, some words marked
         */
        show?: {
          c: string;
          from: number;
          to?: number;
          ms: "marianus" | "zogr" | "psal-sin";
          /**
           * @minItems 1
           */
          mark?: string[];
        };
        /**
         * what joins review when a check item is missed: a dictionary word, or a word of a reading
         */
        review?:
          | {
              l: string;
            }
          | {
              c: string;
              t: string;
            };
        /**
         * the dictionary word an exercise asks about, and the form it asks for
         */
        about?: {
          l: string;
          /**
           * grammar in the words of content/grammar/wording.json, by the names of the morphology's positions
           */
          grammar?: {
            [k: string]: string;
          };
        };
        /**
         * the first is the form checked against the data; the rest are other spellings of it
         *
         * @minItems 1
         */
        answers: string[];
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        why: string;
        wrong?: {
          text: string;
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          why: string;
        }[];
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        other: string;
      }
    | {
        id: string;
        kind: "grammar";
        status: "draft" | "ai-checked" | "checked";
        /**
         * who checked the item, when, and against what
         */
        checked?: {
          by: "ai" | "specialist";
          name?: string;
          /**
           * @minItems 1
           */
          refs: string[];
          date: string;
          /**
           * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
           */
          hash: string;
        };
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        prompt: string;
        /**
         * verses of a manuscript, some words marked
         */
        show: {
          c: string;
          from: number;
          to?: number;
          ms: "marianus" | "zogr" | "psal-sin";
          /**
           * @minItems 1
           */
          mark?: string[];
        };
        /**
         * what joins review when a check item is missed: a dictionary word, or a word of a reading
         */
        review?:
          | {
              l: string;
            }
          | {
              c: string;
              t: string;
            };
        /**
         * @minItems 2
         */
        options: {
          text: string;
          /**
           * grammar in the words of content/grammar/wording.json, by the names of the morphology's positions
           */
          grammar: {
            [k: string]: string;
          };
          right?: true;
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          why: string;
        }[];
      }
    | {
        id: string;
        kind: "find";
        status: "draft" | "ai-checked" | "checked";
        /**
         * who checked the item, when, and against what
         */
        checked?: {
          by: "ai" | "specialist";
          name?: string;
          /**
           * @minItems 1
           */
          refs: string[];
          date: string;
          /**
           * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
           */
          hash: string;
        };
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        prompt: string;
        /**
         * verses of a manuscript, some words marked
         */
        show: {
          c: string;
          from: number;
          to?: number;
          ms: "marianus" | "zogr" | "psal-sin";
          /**
           * @minItems 1
           */
          mark?: string[];
        };
        /**
         * what joins review when a check item is missed: a dictionary word, or a word of a reading
         */
        review?:
          | {
              l: string;
            }
          | {
              c: string;
              t: string;
            };
        /**
         * @minItems 1
         */
        answers: string[];
        /**
         * grammar in the words of content/grammar/wording.json, by the names of the morphology's positions
         */
        grammar?: {
          [k: string]: string;
        };
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        why: string;
        wrong?: {
          t: string;
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          why: string;
        }[];
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        other: string;
      }
    | {
        id: string;
        kind: "greek";
        status: "draft" | "ai-checked" | "checked";
        /**
         * who checked the item, when, and against what
         */
        checked?: {
          by: "ai" | "specialist";
          name?: string;
          /**
           * @minItems 1
           */
          refs: string[];
          date: string;
          /**
           * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
           */
          hash: string;
        };
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        prompt: string;
        /**
         * verses of a manuscript, some words marked
         */
        show: {
          c: string;
          from: number;
          to?: number;
          ms: "marianus" | "zogr" | "psal-sin";
          /**
           * @minItems 1
           */
          mark?: string[];
        };
        /**
         * what joins review when a check item is missed: a dictionary word, or a word of a reading
         */
        review?:
          | {
              l: string;
            }
          | {
              c: string;
              t: string;
            };
        /**
         * @minItems 2
         */
        options: {
          text: string;
          right?: true;
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          why: string;
        }[];
      }
    | {
        id: string;
        kind: "translate";
        status: "draft" | "ai-checked" | "checked";
        /**
         * who checked the item, when, and against what
         */
        checked?: {
          by: "ai" | "specialist";
          name?: string;
          /**
           * @minItems 1
           */
          refs: string[];
          date: string;
          /**
           * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
           */
          hash: string;
        };
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        prompt: string;
        /**
         * verses of a manuscript, some words marked
         */
        show: {
          c: string;
          from: number;
          to?: number;
          ms: "marianus" | "zogr" | "psal-sin";
          /**
           * @minItems 1
           */
          mark?: string[];
        };
        /**
         * what joins review when a check item is missed: a dictionary word, or a word of a reading
         */
        review?:
          | {
              l: string;
            }
          | {
              c: string;
              t: string;
            };
        /**
         * the model translation to compare with
         */
        model: string;
        /**
         * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
         */
        why: string;
      }
  ) & {
    [k: string]: unknown;
  })[];
}

/**
 * The course's chapters: content/course/outline.json. CC BY-SA 4.0, ours. The 30 chapters in order, from the approved design's course table: each chapter's part, title, readings and where it is heard in church; and how many of them are open to learners.
 */
export interface CourseOutline {
  schema: 1;
  /**
   * chapters 1 to this one are open to learners; it goes up by one once every item of the next chapter has passed its checks
   */
  open: number;
  /**
   * @minItems 1
   */
  parts: {
    n: number;
    title: string;
  }[];
  /**
   * @minItems 1
   */
  chapters: {
    n: number;
    part: number;
    /**
     * the grammar the chapter teaches
     */
    title: string;
    /**
     * @minItems 1
     */
    readings: {
      chapter: string;
      /**
       * the first verse, in the reader's numbering; with to, or neither for the whole chapter
       */
      from?: number;
      /**
       * the last verse
       */
      to?: number;
      ms: "marianus" | "zogr" | "psal-sin";
      /**
       * what the passage is: "the Beatitudes"
       */
      name?: string;
    }[];
    /**
     * where the reading is heard in church
     */
    church?: string;
    /**
     * said of the readings together: "side by side"
     */
    note?: string;
  }[];
}

/**
 * The words each chapter teaches: data/treebank/course.json. CC BY-NC-SA 4.0. Chapter number -> the dictionary words it teaches, worked out from the treebank: the words of its readings that no earlier chapter taught, most common first, at most 30, leaving out names; from chapter 3 on, filled to 30 with the most common words not yet taught. A word of the readings names the first word of it there, by chapter and id; a word that fills the chapter names only its lemma.
 */
export interface CourseWords {
  schema: 1;
  chapters: {
    /**
     * @maxItems 30
     */
    [k: string]: {
      l: string;
      /**
       * the chapter whose old bundle has the word
       */
      c?: string;
      /**
       * the first word of the lemma in the chapter's readings
       */
      t?: string;
    }[];
  };
}

/**
 * Differences that recur: content/differences/common.json. CC BY-SA 4.0, ours. Explanations shared by differences of many verses, by id, such as the accents and breathings of a verse. Each carries its status: drafts show only in the review build.
 */
export interface DifferencesCommon {
  schema: 1;
  /**
   * Slavonic words this file uses that the data's texts lack, and why
   */
  cited?: {
    text: string;
    why: string;
  }[];
  notes: {
    [k: string]: {
      /**
       * the five types of difference: Sound and spelling, Marks, Forms, Words, Text
       */
      t: "sound" | "marks" | "forms" | "words" | "text";
      /**
       * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
       */
      text: string;
      /**
       * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
       */
      more?: string;
      /**
       * a section of the story of the language (content/story.json)
       */
      story: string;
      status: "draft" | "ai-checked" | "checked";
      /**
       * who checked the item, when, and against what
       */
      checked?: {
        by: "ai" | "specialist";
        name?: string;
        /**
         * @minItems 1
         */
        refs: string[];
        date: string;
        /**
         * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
         */
        hash: string;
      };
    };
  };
}

/**
 * The chapters that have differences: content/differences/index.json. CC BY-SA 4.0, ours. Which chapters have a differences file, so that the reader asks only for those that exist.
 */
export interface DifferencesIndex {
  schema: 1;
  chapters: string[];
}

/**
 * Differences between old and today's words in one chapter: content/differences/<BOOK>/<n>.json. CC BY-SA 4.0, ours. The numbered differences of a chapter's verses, each a set of today's and old words named by id, with a type, a short explanation and the section of the story that accounts for it, or the id of a common note that has these. Keyed by the first verse of the links unit. Each carries its status: drafts show only in the review build.
 */
export interface DifferencesChapter {
  schema: 1;
  chapter: string;
  /**
   * Slavonic words this file uses that the data's texts lack, and why
   */
  cited?: {
    text: string;
    why: string;
  }[];
  verses: {
    /**
     * @minItems 1
     */
    [k: string]: (
      | {
          /**
           * today's word ids
           */
          n: string[];
          /**
           * old word ids
           */
          o: string[];
          /**
           * the five types of difference: Sound and spelling, Marks, Forms, Words, Text
           */
          t: "sound" | "marks" | "forms" | "words" | "text";
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          text: string;
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          more?: string;
          /**
           * a section of the story of the language (content/story.json)
           */
          story: string;
          status: "draft" | "ai-checked" | "checked";
          /**
           * who checked the item, when, and against what
           */
          checked?: {
            by: "ai" | "specialist";
            name?: string;
            /**
             * @minItems 1
             */
            refs: string[];
            date: string;
            /**
             * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
             */
            hash: string;
          };
        }
      | {
          /**
           * today's word ids
           */
          n: string[];
          /**
           * old word ids
           */
          o: string[];
          /**
           * the id of the common note that explains it, or the two or three that do together; the first gives the difference its type
           */
          is: string | string[];
          status: "draft" | "ai-checked" | "checked";
          /**
           * who checked the item, when, and against what
           */
          checked?: {
            by: "ai" | "specialist";
            name?: string;
            /**
             * @minItems 1
             */
            refs: string[];
            date: string;
            /**
             * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
             */
            hash: string;
          };
        }
    )[];
  };
}

/**
 * Today's words of one chapter: data/ponomar/elis/<BOOK>/<n>.json. GPL-3.0. The Elizabeth Bible, one unit per group of its verse map, in order. Optional fields are left out when empty.
 */
export interface ElisChapter {
  schema: 1;
  chapter: string;
  /**
   * @minItems 1
   */
  units: {
    /**
     * canonical verses; empty when these verses have none
     */
    refs: string[];
    /**
     * the Elizabeth Bible's own verse numbers
     *
     * @minItems 1
     */
    src: string[];
    w: {
      id: string;
      /**
       * the form as printed, accents and marks kept
       */
      f: string;
      /**
       * an abbreviation written out, accents kept
       */
      e?: string;
      /**
       * how e was made; none: abbreviated and not written out; left out for a plain word
       */
      es?: "corpus" | "rule" | "draft" | "checked" | "exception" | "none";
      /**
       * search key: fold of e when es is one the public app shows (corpus, checked, exception), otherwise of f
       */
      k: string;
      /**
       * text before the word
       */
      b?: string;
      /**
       * text after the word
       */
      a?: string;
    }[];
    markers?: {
      kind: "zachalo" | "other";
      /**
       * the reading's number
       */
      n?: number;
      /**
       * a marker that is not a reading division
       */
      text?: string;
      /**
       * index of the next word in w
       */
      at: number;
    }[];
    variants?: {
      text: string;
      /**
       * number of words in w before it
       */
      at: number;
    }[];
  }[];
}

/**
 * Forms of dictionary words: data/treebank/forms/<xx>.json. CC BY-NC-SA 4.0. Lemma id -> [spelling, morphology, count], for the dictionary's tables of forms. The spelling is the one the public app shows in reading spelling. Rows are sorted by morphology, then count (most first), then spelling. A shard holds the lemma ids whose characters 2-3 are xx.
 */
export interface FormsShard {
  schema: 1;
  forms: {
    /**
     * @minItems 1
     */
    [k: string]: [string, string, number][];
  };
}

/**
 * Meanings of Greek words: data/treebank/greek-lexicon.json. CC BY-NC-SA 4.0. Greek lemma, as the PROIEL treebank's Greek New Testament (proiel/greek-nt.xml) gives it, -> the brief meaning and Strong's number of Dodson's Greek-English lexicon (CC0).
 */
export interface GreekLexicon {
  schema: 1;
  entries: {
    [k: string]: {
      brief: string;
      strongs?: string;
    };
  };
}

/**
 * Today's headwords: data/treebank/headwords.json. CC BY-NC-SA 4.0. Lemma id -> the word of the Elizabeth Bible, by id, that shows the lemma in its dictionary form as the text most often spells it: the first such word in Bible order. The app shows that word as data/ponomar/elis gives it (its e where es is corpus, checked or exception, otherwise its f). Today's words are named by id only, so the list copies none of the GPL text. A candidate for a reviewer.
 */
export interface Headwords {
  schema: 1;
  today: {
    [k: string]: string;
  };
  /**
   * The lemma ids whose headword is a word of a checked unit of today's words (data-src/treebank/today): the app prints today's headword only for these. The rest show the old headword.
   */
  checked: string[];
}

/**
 * Dictionary words: data/treebank/lexicon.json. CC BY-NC-SA 4.0. One entry per lemma and part of speech of the manuscripts, and of today's words that only Codex Suprasliensis has. Optional fields are left out when empty.
 */
export interface Lexicon {
  schema: 1;
  entries: {
    [k: string]: {
      /**
       * with its homograph number: миръ#2
       */
      lemma: string;
      /**
       * headword: the lemma without the number
       */
      hw: string;
      /**
       * part of speech
       */
      p: string;
      /**
       * how many words of the manuscripts; 0 for a word of today's text they lack
       */
      freq: number;
      /**
       * 1 = most frequent
       */
      rank: number;
      /**
       * the Greek lemmas its words translate, most frequent first, with counts
       */
      greek?: [string, number][];
      /**
       * the Greek lemma it usually translates
       */
      usually?: string;
      /**
       * the text of the treebank that has the word, when the manuscripts lack it
       */
      src?: "supr";
    };
  };
}

/**
 * Links between old and today's words in one chapter: data/treebank/links/<BOOK>/<n>.json. CC BY-NC-SA 4.0. One unit per set of verses linked together: the read manuscript's words and the Elizabeth Bible's words, referred to by id only. A unit made by hand (data-src/treebank/today) carries its status and check. Optional fields are left out when empty.
 */
export interface LinksChapter {
  schema: 1;
  chapter: string;
  /**
   * @minItems 1
   */
  units: {
    /**
     * @minItems 1
     */
    refs: string[];
    old: "marianus" | "zogr" | "psal-sin";
    /**
     * @minItems 1
     */
    pairs: {
      o: string[];
      n: string[];
      t: "same" | "marks" | "sound" | "forms" | "words" | "text";
      by: "rule" | "suggested" | "hand";
      s: number;
    }[];
    /**
     * present when the unit has hand work (data-src/treebank/today); a unit without it is a draft
     */
    status?: "draft" | "ai-checked" | "checked";
    /**
     * who checked the item, when, and against what
     */
    checked?: {
      by: "ai" | "specialist";
      name?: string;
      /**
       * @minItems 1
       */
      refs: string[];
      date: string;
      /**
       * the unit's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
       */
      hash: string;
    };
    /**
     * today's word id -> its grammar. Carried grammar is a draft until a reviewer checks it: it is the old word's, and fits today's word only as far as the pair's type says. A unit with hand work gives every word its own
     */
    tags?: {
      /**
       * from is the old word the grammar comes from, and is left out for a today's word with no old match
       */
      [k: string]: {
        l: string;
        p: string;
        m: string;
        from?: string;
        s: number;
        /**
         * the type of the pair the word is in; on carried grammar, forms (another form of the word) and words (another word) mean it is a guess to flag; text means no old word matches
         */
        t: "same" | "marks" | "sound" | "forms" | "words" | "text";
      };
    };
  }[];
}

/**
 * Checked meanings of the course's words: content/meanings.json. CC BY-SA 4.0, ours. A short English meaning for a dictionary word, by lemma id, and a longer note where its senses need one, written from the Greek and the contexts and never copied from a dictionary. Each carries its status: drafts show only in the review build.
 */
export interface Meanings {
  schema: 1;
  /**
   * Slavonic words this file uses that the data's texts lack, and why
   */
  cited?: {
    text: string;
    why: string;
  }[];
  words: {
    [k: string]: {
      /**
       * the main sense in plain English, at most 40 characters
       */
      short: string;
      /**
       * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
       */
      more?: string;
      status: "draft" | "ai-checked" | "checked";
      /**
       * who checked the item, when, and against what
       */
      checked?: {
        by: "ai" | "specialist";
        name?: string;
        /**
         * @minItems 1
         */
        refs: string[];
        date: string;
        /**
         * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
         */
        hash: string;
      };
    };
  };
}

/**
 * Occurrences of dictionary words: data/treebank/occ/<xx>.json. CC BY-NC-SA 4.0. Lemma id -> [canonical verse, old token id], in canonical order. A shard holds the lemma ids whose characters 2-3 are xx.
 */
export interface Occurrences {
  schema: 1;
  occ: {
    /**
     * @minItems 1
     */
    [k: string]: [string, string][];
  };
}

/**
 * Old words of one chapter, by manuscript: data/treebank/old/<BOOK>/<n>.json. CC BY-NC-SA 4.0. Each manuscript's verse groups, in the order of its verse map, with its words in manuscript order. Optional fields are left out when empty.
 */
export interface OldChapter {
  schema: 1;
  chapter: string;
  manuscripts: {
    /**
     * @minItems 1
     */
    [k: string]: {
      /**
       * canonical verses; empty when the manuscript's verses have none
       */
      refs: string[];
      /**
       * the manuscript's own verse numbers
       *
       * @minItems 1
       */
      src: string[];
      /**
       * @minItems 1
       */
      w: {
        id: string;
        /**
         * manuscript form, as the edition prints it
         */
        ms: string;
        /**
         * reading form: abbreviations written out, marks dropped
         */
        rd: string;
        /**
         * how the reading form was made; left out for a plain word
         */
        rs?: "corpus" | "rule" | "draft" | "checked" | "exception" | "numeral" | "none";
        /**
         * the text whose spelling the reading form takes, a key of the catalog's texts; left out when it is the manuscripts' own
         */
        rsrc?: "supr";
        /**
         * search key: fold of the reading form
         */
        k: string;
        /**
         * lemma id
         */
        l: string;
        /**
         * part of speech
         */
        p: string;
        /**
         * morphology, 10 characters
         */
        m: string;
        /**
         * linked Greek token
         */
        g?: string;
        /**
         * text before the word
         */
        b?: string;
        /**
         * text after the word
         */
        a?: string;
      }[];
    }[];
  };
  /**
   * Canonical verse -> the manuscript read for it. Verses without one are gaps.
   */
  primary: {
    [k: string]: "marianus" | "zogr" | "psal-sin";
  };
  /**
   * The Greek words this chapter's old words are linked to, by Greek token id.
   */
  greek?: {
    [k: string]: {
      /**
       * form
       */
      f: string;
      /**
       * lemma
       */
      l: string;
      /**
       * part of speech
       */
      p: string;
      /**
       * morphology, 10 characters
       */
      m: string;
    };
  };
}

/**
 * Translations and Greek verses of one chapter: data/public/text/<BOOK>/<n>.json. Public domain. Gospel chapters hold kjv, web and grc (the Patriarchal Text); Psalms hold brenton, lxx2012 and grc (Brenton's Greek Septuagint). Each text's verse groups follow its verse map.
 */
export interface PublicChapter {
  schema: 1;
  chapter: string;
  texts: {
    /**
     * @minItems 1
     */
    [k: string]: {
      /**
       * canonical verses; empty when these verses have none
       */
      refs: string[];
      /**
       * the text's own verse numbers
       *
       * @minItems 1
       */
      src: string[];
      t: string;
      /**
       * Patriarchal Text only: words left unaccented, for a reviewer
       */
      ua?: number;
    }[];
  };
}

/**
 * Search keys: data/treebank/search/<s>.json and data/ponomar/search/<s>.json. A folded search key -> lemma ids (treebank) or canonical verses (ponomar), sorted, each once. A shard holds the keys whose first character is s, or that start outside а-я (shard _).
 */
export interface SearchShard {
  schema: 1;
  keys: {
    /**
     * @minItems 1
     */
    [k: string]: string[];
  };
}

/**
 * The story of the language: content/story.json. CC BY-SA 4.0, ours. The sections of the story of the language, in a fixed order, each a heading and lessons' blocks with its own status. It describes rather than takes sides. Drafts show only in the review build.
 */
export interface Story {
  schema: 1;
  title: string;
  /**
   * Slavonic words this file uses that the data's texts lack, and why
   */
  cited?: {
    text: string;
    why: string;
  }[];
  /**
   * @minItems 1
   */
  sections: {
    /**
     * names the section's anchor, and the target of story:<id> links
     */
    id: string;
    /**
     * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
     */
    h: string;
    /**
     * @minItems 1
     */
    blocks: (
      | {
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          h: string;
        }
      | {
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          p: string;
        }
      | {
          /**
           * @minItems 1
           *
           * Items: text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          ul: string[];
        }
      | {
          table: {
            /**
             * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
             */
            caption?: string;
            /**
             * @minItems 1
             */
            head: string[];
            /**
             * @minItems 1
             */
            rows: string[][];
            /**
             * what the cells are, so that the build checks each against the data's forms; a null row or column holds labels
             */
            forms?: {
              l?: string;
              rows?: ({
                l?: string;
                /**
                 * grammar in the words of content/grammar/wording.json, by the names of the morphology's positions
                 */
                grammar?: {
                  [k: string]: string;
                };
              } | null)[];
              cols?: ({
                l?: string;
                /**
                 * grammar in the words of content/grammar/wording.json, by the names of the morphology's positions
                 */
                grammar?: {
                  [k: string]: string;
                };
              } | null)[];
            };
          };
        }
      | {
          /**
           * verses of a manuscript, some words marked
           */
          example: {
            c: string;
            from: number;
            to?: number;
            ms: "marianus" | "zogr" | "psal-sin";
            /**
             * @minItems 1
             */
            mark?: string[];
          };
          /**
           * text with *em*, **strong** and [links](read:MATT.6.9@zogr)
           */
          note?: string;
        }
    )[];
    status: "draft" | "ai-checked" | "checked";
    /**
     * who checked the item, when, and against what
     */
    checked?: {
      by: "ai" | "specialist";
      name?: string;
      /**
       * @minItems 1
       */
      refs: string[];
      date: string;
      /**
       * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
       */
      hash: string;
    };
  }[];
}

/**
 * Hand-made pairs and grammar of today's words in one chapter: data-src/treebank/today/<BOOK>/<n>.json. CC BY-NC-SA 4.0, like the treebank it extends. A unit here replaces the build's pairs and tags for the links unit that starts at the same verse. Its pairs hold each of the unit's old and today's words exactly once, and its tags give every today's word its dictionary word and grammar. Words are named by id only. Each unit carries its status: a draft never reaches the public app, and a unit that was checked must still be the unit that was checked.
 */
export interface TodayWork {
  schema: 1;
  chapter: string;
  /**
   * unit key (the unit's first verse) -> the unit
   */
  units: {
    [k: string]: {
      /**
       * @minItems 1
       */
      pairs: {
        o: string[];
        n: string[];
        t: "same" | "marks" | "sound" | "forms" | "words" | "text";
      }[];
      /**
       * today's word id -> its dictionary word, part of speech and morphology
       */
      tags: {
        [k: string]: {
          l: string;
          p: string;
          m: string;
        };
      };
      status: "draft" | "ai-checked" | "checked";
      /**
       * who checked the item, when, and against what
       */
      checked?: {
        by: "ai" | "specialist";
        name?: string;
        /**
         * @minItems 1
         */
        refs: string[];
        date: string;
        /**
         * the item's fingerprint when it was checked: the first 16 hex digits of the SHA-256 of its canonical JSON, without status and checked
         */
        hash: string;
      };
    };
  };
}
