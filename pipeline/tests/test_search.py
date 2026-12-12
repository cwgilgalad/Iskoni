from iskoni_data.refs import canonical_order
from iskoni_data.search import ponomar_index, shard_of, treebank_index


def test_shard_is_the_first_letter_between_a_and_ya():
    assert [shard_of(k) for k in ("отче", "а", "ящикъ", "ѳ", "ꙗко", "1", "")] == \
        ["о", "а", "я", "_", "_", "_", "_"]


def test_treebank_keys_come_from_both_spellings_and_the_headword():
    index = treebank_index([("Ѡ҃че", "Отьче", "L1"), ("ѡтьче", "отьче", "L1")],
                           {"L1": "отьць", "L2": "отьць"})
    shards = index.shards()
    assert shards["о"] == {"оче": ["L1"], "отче": ["L1"], "отц": ["L1", "L2"]}


def test_ponomar_keys_point_to_sorted_verses_each_once():
    index = ponomar_index([("ѻ҆́тче", "MATT 6.9"), ("ѻ҆́тче", "MATT 10.1"),
                           ("ѻ҆́тче", "MATT 6.9"), ("Ѿ", "PS 2.1"), ("ѿ", "MARK 1.1")])
    shards = index.shards(canonical_order)
    assert shards["о"] == {"отче": ["MATT 6.9", "MATT 10.1"], "от": ["MARK 1.1", "PS 2.1"]}


def test_a_spelling_that_folds_to_nothing_gives_no_key():
    assert ponomar_index([("ъ", "MATT 6.9")]).shards() == {}
