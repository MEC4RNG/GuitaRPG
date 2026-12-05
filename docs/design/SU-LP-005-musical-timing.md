# Musical timing and original media alignment

The guided player uses versioned example timing. A Workbook V1 tab still stores ordered fret positions without a duration. The same published example IDs, tab columns, recording IDs, MP3 paths, and Workbook serialization remain valid. [Example adapter](../../lib/learning-paths/examples.ts) · [Timing model](../../lib/music/timing.ts)

## Score and media models

| Field | Meaning |
| --- | --- |
| Score version and ID | Version 1 and the stable example ID. A curated example uses 480 integer ticks per quarter note. |
| Meter and length | Meter gives beats and note unit. A measure is `ticksPerQuarter × beats × 4 ÷ unit`. Total ticks bound playback and allow a partial final bar. |
| Track | A named event sequence. Tracks share the meter, tick grid, and recommended tempo. Separate tracks can place simultaneous events at the same tick. |
| Event | A stable occurrence ID, corresponding tab ID, start tick, positive duration, and MIDI pitches sounded together. An empty pitch list is an explicit rest. Optional articulation metadata can describe intended delivery. |
| Recording alignment | A separate list of event IDs and half-open positions in original media seconds. Clip bounds include the leading silence and end with the authored musical time. The runtime uses media position under speed changes. |

The adapter derives MIDI from the same string and fret positions used by the tab. Repeating the two Frère Jacques bars yields eight occurrence IDs and preserves the four distinct editable column IDs. The media cue joins to an occurrence ID. Practice tempo and speed remain player settings. A future Composer editor can explicitly author tempo and adapt this tick representation to its native score without overwriting a Workbook.

## Baseline media checks

I decoded the nine preserved assets from the `7468a94` baseline using Chromium 153's OfflineAudioContext at 44.1 kHz. I compared transient energy to the expected attacks and used windowed spectral peaks to check the pitches implied by the approved tab. All 102 expected note or chord pitches appeared among the six strongest local pitch peaks across 68 attacks. The conservative one-millisecond derivative-energy probe placed candidates between 23.4 ms before and 5.9 ms after their authored cues. Compression and preceding playing energy affect candidate selection. Asset analysis measures alignment in the decoded source. The browser playhead and audio output require separate runtime evidence. [Asset and timing contract tests](../../tests/music-timing.test.ts)

| Original clip | Attacks | Seconds per quarter | Initial cue in seconds | Decoded duration in seconds |
| --- | ---: | ---: | ---: | ---: |
| First Notes open string | 2 | 1.25 | 0 | 2.500 |
| First Notes open and second fret | 4 | 0.85 | 0 | 3.400 |
| Frère Jacques opening twice | 8 | 0.70 | 0 | 5.600 |
| Change one note | 8 | 60 ÷ 72 | 0.057 | 7.322 |
| Find C three ways | 12 | 60 ÷ 72 | 0.057 | 10.655 |
| Keep two voices still | 6 | 60 ÷ 72 | 0.057 | 10.655 |
| Take three chords home | 4 | 60 ÷ 72 | 0.057 | 13.988 |
| Give the chords a picking pattern | 16 | 60 ÷ 72 | 0.057 | 13.988 |
| Make the top note sing | 8 | 60 ÷ 72 | 0.057 | 13.988 |

Triad Navigator explicitly describes 72 BPM. The score and recorded cue grid follow the authored quarter, half, and whole-note positions with a measured 57 ms lead. The musical bounds exclude the file's trailing pad. First Notes has measured intervals and lacks documented original recommended recording BPM, so its original media uses a speed scale. The synthesized First Notes scores recommend 48, 71, and 86 BPM. Those are independent practice starting points. The table documents the existing files as original examples with unverified performer provenance. Synthesized practice audio is identified separately.

An independent local HTML audio probe at 0.5×, 1× and 1.5× kept the same 328.13 Hz FFT bin in Chromium 153 and Firefox 155 on the open E4 sample. The FFT resolution places 329.63 Hz in that bin. The Windows Playwright WebKit engine exposed media pitch-preservation controls and lacked Web Audio for this spectral measurement. The engine sometimes advanced to the end after starting at a changed rate. Physical Safari and listening checks remain acceptance work.
