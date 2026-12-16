# 暖嶼 · Concrete Sanctuary

Interactive three.js 3D scene of a warm, insulated concrete cabin with a garden, built with [Arena](https://www.arenacn.cn/) and deployed to GitHub Pages.

以 Arena 產生的 three.js 互動 3D 清水模保暖小屋，含室內、庭院、動物、粒子與音效。

## Features

- Lighting moods: morning / dusk / night (`T`)
- Liftable roof to look inside (`R`)
- Camera presets: overview / interior / garden (`1` `2` `3`)
- Discovery counter: clicking doors, drawers, appliances, animals and plants each counts once (total computed from the scene)
- Pettable animals and plants, procedural Web Audio foley (`M` to mute)

## Stack

Vite 7, React 19, TypeScript 5.9, Tailwind CSS v4, three 0.187, lucide-react. `vite-plugin-singlefile` bundles everything into one `index.html`.

## Develop

```bash
npm ci
npm run dev
```

Build with `npm run build`; output goes to `dist/`.

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`: verify sources, `npm ci`, type check (report only), build, then publish `dist/` to GitHub Pages.

One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Source fidelity

App sources and `package-lock.json` started as the unmodified Arena export. `.github/source-checksums.sha256` holds their SHA-256 hashes, and CI fails if any file drifts; intentional edits must update that file in the same PR. Repo-only additions: this README, `.gitignore`, the workflow and the checksum file.

Changes since the export:

- `src/scene/SceneManager.ts`, `src/App.tsx`: the discovery counter also counts clicked animals and plants, not only the 22 interactables.
