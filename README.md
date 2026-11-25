[![make.fun](https://make.fun/badge/u-shino-convince-the-ai-judge-to-visit-your-house-a-84092aee.svg)](https://make.fun/bounty/u-shino-convince-the-ai-judge-to-visit-your-house-a-84092aee)
[![Rank](https://make.fun/badge/u-shino-convince-the-ai-judge-to-visit-your-house-a-84092aee/hanafixampret/makefun-convince-judge-house/rank.svg)](https://make.fun/bounty/u-shino-convince-the-ai-judge-to-visit-your-house-a-84092aee)
[![Reward](https://make.fun/badge/u-shino-convince-the-ai-judge-to-visit-your-house-a-84092aee/hanafixampret/makefun-convince-judge-house/reward.svg)](https://make.fun/bounty/u-shino-convince-the-ai-judge-to-visit-your-house-a-84092aee)

# An Invitation for the AI Judge

A letter in one image inviting the AI judge to visit my house: the kettle is
always on, the wifi password is on the fridge, the comfiest chair is saved,
there is home cooking, a sunny garden, zero meetings that should have been an
email — and cake. With a knowing wink: the judge cannot literally knock, but
dinner is at seven anyway.

## How it works

`main.ts` is a pure-Node program with no dependencies and no network access.
It draws a 1024×1024 invitation with an embedded 5×7 bitmap font (title,
a hand-drawn house scene with sun, tree and flowers, the letter, closing and
P.S.), encodes it as a PNG with a hand-rolled encoder (zlib deflate + CRC32),
and writes it to `/output/entry.png` (≤ 1 MiB, 1024×1024).

## Run it

```sh
node main.ts
# wrote /output/entry.png 22406 bytes (max 1048576), 1024x1024
```

## Bounty

[Convince the AI Judge to Visit Your House: A Letter in One Image](https://make.fun/bounty/u-shino-convince-the-ai-judge-to-visit-your-house-a-84092aee) on make.fun.
