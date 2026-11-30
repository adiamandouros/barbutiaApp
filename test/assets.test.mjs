import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { assetUrl } from '../tools/assetUrl.mjs'
import { asset } from '../tools/viewHelpers.mjs'

const views = readdirSync('views', { recursive: true }).filter(f => f.endsWith('.hbs')).map(f => join('views', f))
const scripts = ['content/js/yolk.js', 'content/js/photos.js', 'content/js/site.js']
const sources = [...views, ...scripts, 'content/css/main.css', 'model/matchController.mjs', 'routes.mjs']

test('every /content URL in the source points to a file', () => {
    const missing = []
    for (const source of sources) {
        for (const [, url] of readFileSync(source, 'utf8').matchAll(/["'(]\/content\/([^"')?{]+)/g)) {
            if (!existsSync(join('content', url))) missing.push(`${source}: ${url}`)
        }
        // A missing file still gets a URL, without a version, so a typo here would only show as a broken image
        for (const [, inView, inCode] of readFileSync(source, 'utf8').matchAll(/\{\{\{?asset "([^"]+)"\s*\}\}|assetUrl\(['"]([^'"]+)['"]\)/g)) {
            const file = inView ?? inCode
            if (!existsSync(join('content', file))) missing.push(`${source}: ${file}`)
        }
    }
    assert.deepEqual(missing, [])
})

test('images and styles in the pages have versioned URLs', () => {
    const plain = []
    for (const source of [...views, ...scripts, 'model/matchController.mjs', 'routes.mjs']) {
        for (const line of readFileSync(source, 'utf8').split('\n')) {
            // The font preload has to match main.css, and the sound is versioned by its Cache Storage name
            if (/\/content\/(?!fonts\/|sounds\/)/.test(line)) plain.push(`${source}: ${line.trim()}`)
        }
    }
    assert.deepEqual(plain, [])
})

test('nothing still uses the addresses from before /content', () => {
    const old = []
    for (const source of sources) {
        for (const line of readFileSync(source, 'utf8').split('\n')) {
            if (/["'(]\/(css|js|imgs|fonts|sounds)\//.test(line) || line.includes('barbutia.fans/content')) old.push(`${source}: ${line.trim()}`)
        }
    }
    assert.deepEqual(old, [])
})

test('assetUrl gives a /content URL with the file\'s hash', () => {
    assert.match(assetUrl('css/main.css'), /^\/content\/css\/main\.css\?v=[0-9a-f]{8}$/)
    assert.notEqual(assetUrl('css/main.css').split('?')[1], assetUrl('css/roster.css').split('?')[1])
})

test('assetUrl versions images, and skips files it can\'t read', () => {
    assert.match(assetUrl('imgs/players/resizedTrue/9.png'), /^\/content\/imgs\/players\/resizedTrue\/9\.png\?v=[0-9a-f]{8}$/)
    // A player with no photo yet: the plain URL, so the card's placeholder shows
    assert.equal(assetUrl('imgs/players/resizedTrue/no-such-player.png'), '/content/imgs/players/resizedTrue/no-such-player.png')
    // Nothing outside content is read
    assert.equal(assetUrl('../package.json'), '/content/../package.json')
})

test('assetUrl percent-encodes spaces and Greek in file names', () => {
    assert.match(assetUrl('imgs/gallery/Resized/hard work.jpg'), /^\/content\/imgs\/gallery\/Resized\/hard%20work\.jpg\?v=[0-9a-f]{8}$/)
    assert.match(assetUrl('imgs/gallery/Resized/παράταση.png'), /^\/content\/imgs\/gallery\/Resized\/%CF%80%CE%B1%CF%81%CE%AC%CF%84%CE%B1%CF%83%CE%B7\.png\?v=[0-9a-f]{8}$/)
})

test('the asset helper joins its parts into one path', () => {
    // Handlebars adds its options object as the last argument
    assert.equal(asset('imgs/players/resized/', 9, '.jpg', {}), assetUrl('imgs/players/resized/9.jpg'))
    assert.equal(asset('css/main.css', {}), assetUrl('css/main.css'))
})
