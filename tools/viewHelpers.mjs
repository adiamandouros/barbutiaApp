import { assetUrl } from './assetUrl.mjs'

// Handlebars passes its options object as the last argument, so a missing number arrives as an object
const given = (value, fallback) => typeof value === 'number' ? value : fallback

// Basketaki's CDN resizes on request. Their logos are 600×600 and up to 340 KB, and we show them at 25–56 px.
// Our own logo, and anything not on their CDN, passes through untouched.
export function logo(url, width) {
    if (typeof url !== 'string' || !url.includes('b-cdn.net')) return url
    return `${url}${url.includes('?') ? '&' : '?'}width=${given(width, 112)}&format=webp`
}

// Greek decimal comma: 6,8 rather than 6.75
export function num(value, digits) {
    const n = Number(value)
    if (value === null || value === undefined || value === '' || Number.isNaN(n)) return '–'
    const d = given(digits, 1)
    return new Intl.NumberFormat('el-GR', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n)
}

export function pct(value) {
    const shown = num(value, 1)
    return shown === '–' ? shown : `${shown}%`
}

// A percentage for a CSS width: always a plain number between 0 and 100
export function barWidth(value) {
    const n = Number(value)
    return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0
}

// +58, −20, 0
export function signed(value) {
    const n = Number(value)
    if (!Number.isFinite(n)) return value
    return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0'
}

// "1 αγώνας", "8 αγώνες"
export function plural(count, one, many) {
    return `${count} ${Number(count) === 1 ? one : many}`
}

// {{asset "imgs/players/resized/" jersey ".jpg"}}: the parts are joined into one path.
// Handlebars passes its options object last, so that is dropped.
export const asset = (...parts) => assetUrl(parts.slice(0, -1).join(''))

export const helpers = { asset, logo, num, pct, barWidth, signed, plural }
