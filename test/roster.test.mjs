import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as cheerio from 'cheerio'
import { parsePlayerStats } from '../tools/scraping/rosterParser.mjs'

// A row of the roster table on basketaki: 25 number cells, of which the parser reads
// matches (0), MVPs (1), points (4), rebounds (8), assists (12), steals (14),
// turnovers (16), blocks (18) and free throws, twos and threes as "made/attempted" (20, 22, 24)
const row = (name, { matches, points, rebounds = 0, ft = '0/0', twos = '0/0', threes = '0/0' }) => {
    const cells = Array(25).fill('0')
    Object.assign(cells, { 0: matches, 4: points, 8: rebounds, 20: ft, 22: twos, 24: threes })
    return `<tr><td class="team-roster-table__name"><a href="#">${name}</a></td>${
        cells.map(c => `<td class="team-roster-table__number">${c}</td>`).join('')}</tr>`
}
const table = rows => `<table><tbody>${rows.join('')}</tbody></table>`
const parse = html => parsePlayerStats(cheerio.load(html))

test('matches are the real count, added up across the league and cup tables', () => {
    const [player] = parse(
        table([row('Κούκιος Δημ. Γεώργιος', { matches: 6, points: 50 })]) +
        table([row('Κούκιος Δημ. Γεώργιος', { matches: 3, points: 21 })])
    )
    assert.equal(player.basketakiName, 'Κούκιος Δημ. Γεώργιος')
    assert.equal(player.matches, 9)
    assert.equal(player.points, 71)
    assert.equal(player.pointsAvg, '7.89')
})

test('a player with one match gets that match\'s numbers as averages', () => {
    const [player] = parse(table([row('Νέος Παίκτης', { matches: 1, points: 8, rebounds: 3 })]))
    assert.equal(player.matches, 1)
    assert.equal(player.pointsAvg, '8.00')
    assert.equal(player.reboundsAvg, '3.00')
})

test('a player without matches has zero averages and percentages', () => {
    const [player] = parse(table([row('Κουτσόγεωργας Παν. Αλέξανδρος', { matches: 0, points: 0 })]))
    assert.equal(player.pointsAvg, '0.00')
    assert.equal(player.freeThrowsPercentage, '0.00')
})

test('shooting percentages come from made and attempted across both tables', () => {
    const [player] = parse(
        table([row('Σουτέρ', { matches: 1, points: 10, ft: '2/4', twos: '3/5', threes: '1/4' })]) +
        table([row('Σουτέρ', { matches: 1, points: 6, ft: '2/4', twos: '1/5', threes: '1/4' })])
    )
    assert.equal(player.freeThrowsPercentage, '50.00')
    assert.equal(player.twoPointsPercentage, '40.00')
    assert.equal(player.threePointsPercentage, '25.00')
})
