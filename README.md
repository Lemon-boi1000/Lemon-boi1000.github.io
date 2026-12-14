# lemon-boi1000.github.io

My personal site: https://lemon-boi1000.github.io/

One page, plain HTML and CSS. No framework, no build step, no JavaScript. Fonts are self-hosted (Schibsted Grotesk, IBM Plex Mono, Newsreader).

## Layout

```
site/       everything that gets published
scripts/    check.mjs, a small lint for the page
```

## Working on it

Open `site/index.html` in a browser. That's the whole dev setup.

Before pushing:

```
node scripts/check.mjs
```

It checks structure, contrast in both themes, page weight, and a few rules I set for myself (one serif word, no scripts, no font CDNs). Node 24, no dependencies.

Pushing to `main` deploys `site/` to GitHub Pages via `.github/workflows/pages.yml`.
