// Photo viewer: a tapped photo grows out of its spot on the wall. Arrows, a swipe or Esc move on or close it.
const prints = [...document.querySelectorAll('.print')]
const viewer = document.getElementById('lightbox')
const big = document.getElementById('lightboxImg')
const caption = document.getElementById('lightboxCap')
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
let current = -1

// A same-page view transition where the browser has one; a plain change everywhere else
function transition(change) {
    if (!document.startViewTransition || reduceMotion.matches) {
        change()
        return null
    }
    document.documentElement.classList.add('photo-transition')
    const t = document.startViewTransition(change)
    t.finished.finally(() => document.documentElement.classList.remove('photo-transition'))
    return t
}
const afterTransition = (t, done) => t ? t.finished.then(done, done) : done()

// Start from the photo already on screen, then swap in the full-size file once it has loaded
function show(index) {
    current = (index + prints.length) % prints.length
    const thumb = prints[current].querySelector('img')
    const shown = thumb.currentSrc || thumb.src
    if (thumb.naturalWidth) big.style.setProperty('--ar', thumb.naturalWidth / thumb.naturalHeight)
    big.src = shown
    big.alt = thumb.alt
    caption.textContent = thumb.alt
    // Its own URL from the page: the full-size file has its own version, apart from the thumbnail's
    const full = thumb.dataset.full
    if (full) {
        const loader = new Image()
        loader.onload = () => { if (big.alt === thumb.alt && big.src === shown) big.src = full }
        loader.src = full
    }
}

function open(index) {
    const thumb = prints[index].querySelector('img')
    thumb.style.viewTransitionName = 'photo'
    const t = transition(() => {
        thumb.style.viewTransitionName = ''
        show(index)
        big.style.viewTransitionName = 'photo'
        viewer.showModal()
    })
    afterTransition(t, () => { big.style.viewTransitionName = '' })
}

function close() {
    if (current < 0) {
        viewer.close()
        return
    }
    const thumb = prints[current].querySelector('img')
    big.style.viewTransitionName = 'photo'
    const t = transition(() => {
        big.style.viewTransitionName = ''
        thumb.style.viewTransitionName = 'photo'
        viewer.close()
    })
    afterTransition(t, () => { thumb.style.viewTransitionName = '' })
}

const step = by => { if (current >= 0) transition(() => show(current + by)) }

prints.forEach((print, index) => print.addEventListener('click', () => open(index)))
document.getElementById('lightboxClose').addEventListener('click', close)
document.getElementById('lightboxPrev').addEventListener('click', () => step(-1))
document.getElementById('lightboxNext').addEventListener('click', () => step(1))
viewer.addEventListener('cancel', event => { event.preventDefault(); close() })
viewer.addEventListener('click', event => { if (event.target === viewer) close() })
viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') step(1)
    if (event.key === 'ArrowLeft') step(-1)
})
let swipeStart = null
viewer.addEventListener('pointerdown', event => { swipeStart = event.clientX })
viewer.addEventListener('pointerup', event => {
    if (swipeStart !== null && Math.abs(event.clientX - swipeStart) > 40) step(event.clientX < swipeStart ? 1 : -1)
    swipeStart = null
})

// dreamteam
document.addEventListener('keyup', () => {
    for (const input of document.querySelectorAll('input')) {
        if (input.value === 'dreamteam' && !viewer.open) {
            current = -1
            big.onload = () => { big.style.setProperty('--ar', big.naturalWidth / big.naturalHeight); big.onload = null }
            big.src = viewer.dataset.dreamteam
            big.alt = 'Well hello there!'
            caption.textContent = 'Well hello there!'
            viewer.showModal()
        }
    }
}, false)
