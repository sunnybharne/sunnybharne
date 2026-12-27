# Repository instructions

- Use simple code and plain words. Cut filler, repetition, and stock AI phrases.
- Keep only what is needed today. Reuse existing files and remove duplicates.
- This repository builds the Next.js 15 static-export site (`www.sunnybharne.com`, `output: 'export'` → `out/`, published via `.github/workflows/deploy-github-pages.yml`) and hosts Sunny’s GitHub profile in `README.md`.
- Keep `/learning/` content in `content/learning/plan.md`, articles in `content/learning/log/` and `content/posts/` (ordered by `data/article-order.json`), and YouTube feed refreshes in `scripts/fetch-videos.mjs` (`data/videos.json` + `README.md`).
- **On-Demand & Windows-Only Testing Lock (ZERO EXCEPTIONS):** Do NOT run tests automatically when implementing or iterating — just implement and let Sunny know. ONLY run tests (`npm run lint`, `npm run build`, `npm run test:browser`) when Sunny explicitly asks (e.g., before publishing/releasing). Never run test suites or Playwright/Chrome test browsers on the Mac mini; whenever explicitly asked to run tests, run ALL testing on the Windows machine (`ssh tuf-asus`) via `python3.12 /Users/sunnybharne/code/sunnybharne-youtube/scripts/run-tests-on-windows.py --repo /Users/sunnybharne/code/sunnybharne --cmd "<test_command>"`.
- Work on `main`. Push completed updates to `origin/main` without asking (run test suites only when Sunny explicitly asks); never create feature branches unless requested, and honor explicit local-only, draft, or PR-only requests.
