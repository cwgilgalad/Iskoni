"""Helpers shared by test_words.py and test_differences.py: old and new words built by hand."""
from iskoni_data.align.words import NewWord, OldWord
from iskoni_data.readers.elis import ElisWord
from iskoni_data.readers.treebank import OldToken
from iskoni_data.refs import Ref
from iskoni_data.text.abbrev import is_abbreviated
from iskoni_data.text.fold import fold, mark_key


def status(form, expanded):
    return "corpus" if expanded else ("none" if is_abbreviated(form) else "plain")


def old(i, form, rd, lemma, pos="Nb", morph="-s---mn--i"):
    t = OldToken(f"zogr:{i}", "zogr", form, lemma, pos, morph, Ref("MATT", 6, 9), "MATT 6.9",
                 "", " ", None)
    return OldWord(t, rd, status(form, rd if rd != form else None), fold(rd), mark_key(rd))


def new(i, form, expanded=None):
    base = expanded or form
    return NewWord(ElisWord(f"MATT.6.9:{i}", form, "", " "), expanded,
                   status(form, expanded), fold(base), mark_key(base))
