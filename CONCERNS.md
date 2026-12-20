# Deferred concerns

These are potential concerns to revisit, not confirmed defects.

## Detailed goblin rendering performance

In one headless Chromium draw-only measurement, rendering 100 detailed goblins
took about 8.4 ms per frame, compared with 2.5 ms for the previous renderer.
For 60 goblins, the measurements were about 4.9 ms and 2.1 ms respectively.
Full-game performance and real-device performance, including mobile, have not
been measured.

## Goblin study and runtime duplication

The standalone animation study is a separate prototype with its own renderer.
The gameplay renderer duplicates its artwork and animation, so future changes
could cause the two to drift.
