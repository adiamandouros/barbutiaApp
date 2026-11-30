import { createHash } from 'crypto'
import { readFileSync } from 'fs'

// LiteSpeed serves /content itself and browsers keep those files for 7 days, whatever
// Express says. The hash in the URL changes with the file, so a deploy reaches them at once.
// Each file is hashed once per process: restart the app after uploading changed files.
// Files named inside CSS (the wall backgrounds, the font) can't go through here: rename those instead.
const contentDir = new URL('../content/', import.meta.url)
const urls = new Map()

export function assetUrl(file) {
    if (!urls.has(file)) {
        const path = new URL(file, contentDir)
        const url = `/content/${encodeURI(file)}`
        let hash = null
        // A player without a photo yet gets the plain URL, so the page's placeholder takes over.
        // Paths in the views are checked by test/assets.test.mjs, so a typo doesn't pass silently.
        if (path.href.startsWith(contentDir.href)) {
            try {
                hash = createHash('md5').update(readFileSync(path)).digest('hex').slice(0, 8)
            } catch {}
        }
        urls.set(file, hash ? `${url}?v=${hash}` : url)
    }
    return urls.get(file)
}
