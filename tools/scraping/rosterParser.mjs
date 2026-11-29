// Reads player stats from the team's roster page on basketaki. The page has one table per
// competition (league and cup), and each player's numbers are added up across them.
export function parsePlayerStats($) {
    const playersStats = {}
    $('tbody').each((i, tbody) => {
        $(tbody).find('tr').each((j, row) => {
            const basketakiName = $(row).find('.team-roster-table__name a').text().trim()
            const cells = $(row).find('.team-roster-table__number')
            const number = index => parseInt(cells.eq(index).text().trim())
            // Shooting cells read "made/attempted"
            const shots = index => cells.eq(index).text().trim().split('/').map(n => parseInt(n))

            const stats = playersStats[basketakiName] ??= {
                matches: 0, mvpAwards: 0, points: 0, rebounds: 0, assists: 0, steals: 0, blocks: 0, turnovers: 0,
                freeThrowsMade: 0, freeThrowsAttempted: 0, twoPointsMade: 0, twoPointsAttempted: 0,
                threePointsMade: 0, threePointsAttempted: 0
            }
            stats.matches += number(0)
            stats.mvpAwards += number(1)
            stats.points += number(4)
            stats.rebounds += number(8)
            stats.assists += number(12)
            stats.steals += number(14)
            stats.turnovers += number(16)
            stats.blocks += number(18)

            const [freeThrowsMade, freeThrowsAttempted] = shots(20)
            const [twoPointsMade, twoPointsAttempted] = shots(22)
            const [threePointsMade, threePointsAttempted] = shots(24)
            stats.freeThrowsMade += freeThrowsMade
            stats.freeThrowsAttempted += freeThrowsAttempted
            stats.twoPointsMade += twoPointsMade
            stats.twoPointsAttempted += twoPointsAttempted
            stats.threePointsMade += threePointsMade
            stats.threePointsAttempted += threePointsAttempted
        })
    })

    const percentage = (made, attempted) => attempted > 0 ? ((made / attempted) * 100).toFixed(2) : '0.00'
    const average = (total, matches) => matches > 0 ? (total / matches).toFixed(2) : '0.00'

    return Object.entries(playersStats).map(([basketakiName, stats]) => ({
        basketakiName,
        ...stats,
        freeThrowsPercentage: percentage(stats.freeThrowsMade, stats.freeThrowsAttempted),
        twoPointsPercentage: percentage(stats.twoPointsMade, stats.twoPointsAttempted),
        threePointsPercentage: percentage(stats.threePointsMade, stats.threePointsAttempted),
        pointsAvg: average(stats.points, stats.matches),
        reboundsAvg: average(stats.rebounds, stats.matches),
        assistsAvg: average(stats.assists, stats.matches),
        stealsAvg: average(stats.steals, stats.matches),
        blocksAvg: average(stats.blocks, stats.matches),
        turnoversAvg: average(stats.turnovers, stats.matches)
    }))
}
