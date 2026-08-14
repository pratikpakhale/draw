# Draw

A personal whiteboard. Excalidraw canvases organised into boards and pages, stored
in Vercel Blob behind Clerk auth. Any page or board can be published as a read-only
`/s/<id>` link and revoked again.

## Run it

```sh
pnpm install
cp .env.example .env.local   # Clerk keys + a Blob token
pnpm dev
```

`pnpm lint` · `pnpm typecheck` · `pnpm build`

## Stack

Next.js 16 (App Router) · Excalidraw · Clerk · Vercel Blob · TanStack Query · Tailwind 4

## Notes

- No database. `users/<userId>/workspace.json` indexes boards and pages, each scene is
  its own blob, and images are stored by content hash.
- `predev`/`prebuild` mirror Excalidraw's fonts into `public/fonts`, so the canvas
  never loads anything from a CDN.
