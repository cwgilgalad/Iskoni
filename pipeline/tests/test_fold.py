import json
import unicodedata
from pathlib import Path

import pytest

from iskoni_data.text.fold import fold, mark_key

VECTORS = json.loads((Path(__file__).parent / "vectors" / "fold.json").read_text("utf-8"))


@pytest.mark.parametrize("form,folded,marked", VECTORS)
def test_vectors(form, folded, marked):
    assert fold(form) == folded and mark_key(form) == marked


def test_mark_order_does_not_change_keys():
    a = "и҆́же"       # psili, then acute
    b = "и́҆же"       # acute, then psili
    assert fold(a) == fold(b) == fold(unicodedata.normalize("NFC", a)) == "иже"
    assert mark_key("й") == mark_key("й") == "и"
