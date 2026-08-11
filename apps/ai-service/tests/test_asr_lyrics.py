from app.services.asr import AsrSegment, format_lyrics_full_text


def test_format_lyrics_breaks_on_pauses():
    segments = [
        AsrSegment(0, 0.0, 1.0, "eh gars", 0.9),
        AsrSegment(1, 1.1, 2.0, "on est là", 0.9),
        AsrSegment(2, 3.5, 4.5, "Abidjan", 0.8),
    ]
    text = format_lyrics_full_text(segments, pause_break_seconds=0.65)
    assert text == "eh gars on est là\nAbidjan"


def test_format_lyrics_empty():
    assert format_lyrics_full_text([]) == ""
