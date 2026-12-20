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

## Detailed Gearshot rendering

One headless Chromium draw-only measurement of 60 Gearshots took about 4.5 ms
per frame, compared with 0.7 ms for the previous renderer; for 30, it took
about 2.6 ms versus 0.5 ms. Full-game and real-device performance, including
mobile, remain unmeasured. The approved standalone concept is also separate
from the gameplay renderer, so the two could drift as they change.

## Detailed Anvil Spire rendering

One headless Chromium draw-only measurement after warming the artwork cache took
about 6.3 ms per frame for 60 Anvil Spires, versus 2.9 ms for the previous
placeholder; for 30, it took about 3.5 ms versus 1.3 ms. Full-game and
real-device performance, including mobile, remain unmeasured. The approved
concept is a separate prototype, so its artwork and the runtime can drift.

## Ember Brewer artwork and rendering

The approved concept and the extracted gameplay artwork are separate and could
drift; the upgrade colors have intentionally been changed in gameplay for
clarity. Sprites are cached after first use, but full-game and real-device
performance, including mobile, have not been measured.
