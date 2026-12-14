# kurian-site

Kurian Martin's one-page personal site. Plain HTML and CSS, no JavaScript, no dependencies.

- Live: https://lemon-boi1000.github.io/
- Check: `node scripts/check.mjs` (Node 24, built-ins only). Exits 1 and lists failures if any check fails.
- Preview: open `site/index.html` in a browser.

## Deploy

Every push to `main` publishes `site/` to GitHub Pages through `.github/workflows/pages.yml`. Only `site/` is published; `scripts/` and this README stay out of it. Run the check before pushing.
