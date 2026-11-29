// Reads the league table from a team's standings page on basketaki. The page also shows
// cup groups, in an order that changes between seasons, so the league is picked by its
// heading ("Winter Master League 26/27") and not by its position on the page.
export function parseLeagueStandings($) {
    const card = $('.card--has-table')
        .filter((i, el) => /\bleague\b/i.test($(el).find('.card__header h4').text()))
        .first()
    if (card.length === 0) return null

    const name = card.find('.card__header h4').text().trim()

    // The heading has no link, but its slug matches the tournament's address. It is only
    // used if the page's own menu links to it, so a renamed tournament can't leave a dead link.
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    const path = `/tournaments/${slug}/standings`
    const link = $(`a[href="${path}"]`).length > 0 ? `https://www.basketaki.com${path}` : null

    //Basketaki td names are stupid.
    const teams = card.find('tbody tr').map((i, row) => {
        const cell = selector => $(row).find(selector)
        return {
            position: cell('.team-standings__pos').text().trim(),
            teamName: cell('.team-meta__name').text().trim(),
            teamLogo: (cell('.team-meta__logo img').attr('src') ?? '').trim(),
            points: cell('.team-standings__gb').eq(0).text().trim(),
            gamesPlayed: cell('.team-standings__gb').eq(1).text().trim(),
            wins: cell('.team-standings__win').text().trim(),
            losses: cell('.team-standings__lose').text().trim(),
            pointsFor: cell('.team-standings__home').text().trim(),
            pointsAgainst: cell('.team-standings__road').text().trim(),
            pointsDiff: cell('.team-standings__diff').text().trim()
        }
    }).get()

    return { name, link, teams }
}
