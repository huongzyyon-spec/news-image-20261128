# news-image-20261128

[![make.fun](https://make.fun/badge/news-image-20261128.svg)](https://make.fun/bounty/news-image-20261128)
[![rank](https://make.fun/badge/news-image-20261128/huongzyyon-spec/news-image-20261128/rank.svg)](https://make.fun/bounty/news-image-20261128)
[![reward](https://make.fun/badge/news-image-20261128/huongzyyon-spec/news-image-20261128/reward.svg)](https://make.fun/bounty/news-image-20261128)

An entry for the make.fun competition
[news-image-20261128](https://make.fun/bounty/news-image-20261128) — "Sum up
28 November's world news in one image".

`main.ts` is a self-contained Node program (standard library only, no
network) that draws a dark-navy "evening edition" front page for Saturday
28 November 2026: a gold date band under the masthead, the Southern
California earthquake as the lead story, a grid of eleven more stories from
Israel, Ukraine, Gaza, Taiwan, Britain, Albania and elsewhere, and a
"By the Numbers" strip. It renders everything itself — its own PNG encoder,
rasteriser and bitmap font — and writes a deterministic 1024x1024 PNG.

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/entry.png`. Without `MAKEFUN_OUTPUT_DIR` it writes to
`/output/entry.png`.

## License

MIT — see [LICENSE](LICENSE).

---

Built for [make.fun](https://make.fun/?ref=swift-stork-94-8844).
