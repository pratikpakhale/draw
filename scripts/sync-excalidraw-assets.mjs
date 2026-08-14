// Excalidraw fetches its fonts from a CDN unless `window.EXCALIDRAW_ASSET_PATH`
// points somewhere that mirrors `dist/prod/fonts`. We serve them ourselves, so
// the canvas renders offline and no third party sees which boards get opened.
// `public/fonts` is gitignored — this script rebuilds it from node_modules.
import { cp, mkdir, rm, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const source = join(
  root,
  'node_modules/@excalidraw/excalidraw/dist/prod/fonts',
)
const target = join(root, 'public/fonts')

const exists = async (path) =>
  stat(path).then(
    () => true,
    () => false,
  )

if (!(await exists(source))) {
  console.error(
    `[excalidraw-assets] ${source} is missing — run the install first.`,
  )
  process.exit(1)
}

await rm(target, { recursive: true, force: true })
await mkdir(dirname(target), { recursive: true })
await cp(source, target, { recursive: true })

console.log('[excalidraw-assets] fonts synced to public/fonts')
