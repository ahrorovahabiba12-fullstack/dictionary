# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

Multiplayer word selection update

Files:
- Multiplayer.tsx: replace your current frontend Multiplayer.tsx with this file.
- multiplayer.gateway.updated.ts: replace your current NestJS multiplayer.gateway.ts with this file.

What changed:
1. My Lists and Search Words are separate selection sources.
2. Both sources add into one selected-word collection.
3. A selected word is hidden from both sources, so it cannot be selected twice.
4. Removing a selected word makes it available again in both sources.
5. The host saves exact selected word IDs; categoryIds is sent as an empty array so list and search selections are not intersected by the backend query.
6. The gateway rejects starting a private room with fewer than 4 unique words or with a question count greater than the selected word count.

Backend note:
The MultiplayerService.generateQuestions implementation previously shared already deduplicates IDs in normalizeIds() and filters by wordIds when provided. Keep that implementation. Because the frontend sends categoryIds: [], wordIds contains the merged unique selection, so the current Prisma filter can query exactly those words. Random matchmaking continues using generateQuestions() with no filters.

Expected existing API endpoints:
- GET /word-list-categories
- GET /word-lists
- GET /word-lists/:id
- GET /words/search?q=...
