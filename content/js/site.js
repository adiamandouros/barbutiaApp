// Countdown on the next-match card: "σε 5 μέρες", then "αύριο, 20:30", then "σήμερα, 20:30".
// The day comes from the server; "today" is Athens time, whatever the visitor's clock says.
for (const pill of document.querySelectorAll('.countdown[data-day]')) {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
    const days = Math.round((Date.parse(pill.dataset.day) - Date.parse(today)) / 864e5)
    if (Number.isNaN(days) || days < 0) continue
    const time = pill.dataset.time
    pill.textContent = days === 0 ? `σήμερα, ${time}` : days === 1 ? `αύριο, ${time}` : `σε ${days} μέρες`
    pill.hidden = false
}

// Tables wider than the screen: a fade on the right edge shows there is more, until you reach the end
for (const wrap of document.querySelectorAll('.table-fade')) {
    const scroller = wrap.querySelector('.table-responsive')
    if (!scroller) continue
    const update = () => {
        wrap.classList.toggle('scrollable', scroller.scrollWidth > scroller.clientWidth + 2)
        wrap.classList.toggle('at-end', scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 2)
    }
    scroller.addEventListener('scroll', update, { passive: true })
    addEventListener('resize', update)
    update()
}
