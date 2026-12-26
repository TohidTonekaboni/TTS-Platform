import re
import textwrap


def split_text(text, limit=160):
    current = ""
    for sentence in re.split(r"(?<=[.!?؟])\s+", text.strip()):
        for part in textwrap.wrap(sentence, width=limit, break_on_hyphens=False):
            if current and len(current) + 1 + len(part) > limit:
                yield current
                current = ""
            current = (current + " " + part).strip()
    if current:
        yield current
