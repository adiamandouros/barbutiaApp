import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import * as cheerio from 'cheerio'
import { parseLeagueStandings } from '../tools/scraping/standingsParser.mjs'

// Stands in for the database, which dbmodel.mjs connects to as soon as it's imported
let calls = []
const transaction = {
    commit: async () => { calls.push('commit') },
    rollback: async () => { calls.push('rollback') }
}
const Standings = {
    sequelize: { transaction: async () => transaction },
    destroy: async options => { calls.push(['destroy', options]) },
    bulkCreate: async (rows, options) => { calls.push(['bulkCreate', rows, options]) }
}
mock.module(new URL('../model/dbmodel.mjs', import.meta.url).href, { namedExports: { Standings } })
const { updateAllStandingsInDB } = await import('../model/standingsModel.mjs')

// The shape of a team's standings page on basketaki, trimmed to what the parser reads
const row = (pos, name, points) => `
    <tr>
        <td class="team-standings__pos ">${pos}</td>
        <td><div class="team-meta__logo"><img src=" /logos/${pos}.png "></div><h6 class="team-meta__name">${name}</h6></td>
        <td class="team-standings__gb">${points}</td>
        <td class="team-standings__gb">6</td>
        <td class="team-standings__win">${points - 6}</td>
        <td class="team-standings__lose">${12 - points}</td>
        <td class="team-standings__home">400</td>
        <td class="team-standings__road">350</td>
        <td class="team-standings__diff">50</td>
    </tr>`
const card = (heading, rows) => `
    <div class="card card--has-table">
        <div class="card__header"><h4 class="noCap">${heading}</h4></div>
        <div class="card__content"><table><thead><tr><th>#</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
    </div>`
const menu = '<a href="/tournaments/winter-master-league-26-27/standings">Βαθμολογίες</a>'
const league = card('Winter Master League 26/27', [row(1, 'ThunderDogs', 12), row(2, 'Μπαρμπούτια', 10)])
const cup = card('Athens Superbet Cup 26/27', [row(1, 'Grovers', 6)])

test('the league table is found whether it comes before or after a cup group', () => {
    for (const page of [menu + league + cup, menu + cup + league]) {
        const parsed = parseLeagueStandings(cheerio.load(page))
        assert.equal(parsed.name, 'Winter Master League 26/27')
        assert.deepEqual(parsed.teams.map(t => t.teamName), ['ThunderDogs', 'Μπαρμπούτια'])
    }
})

test('a team row is read into the Standings columns', () => {
    const [first] = parseLeagueStandings(cheerio.load(menu + league)).teams
    assert.deepEqual(first, {
        position: '1', teamName: 'ThunderDogs', teamLogo: '/logos/1.png', points: '12', gamesPlayed: '6',
        wins: '6', losses: '0', pointsFor: '400', pointsAgainst: '350', pointsDiff: '50'
    })
})

test('the league link follows the season in the heading', () => {
    const { link } = parseLeagueStandings(cheerio.load(menu + league))
    assert.equal(link, 'https://www.basketaki.com/tournaments/winter-master-league-26-27/standings')
})

test('the league link is left out when the page does not link to that tournament', () => {
    const { link } = parseLeagueStandings(cheerio.load(league))
    assert.equal(link, null)
})

test('a page with only cup groups has no league', () => {
    assert.equal(parseLeagueStandings(cheerio.load(menu + cup)), null)
})

test('new standings replace the whole table in one transaction', async () => {
    calls = []
    const rows = [{ teamName: 'ThunderDogs' }]
    await updateAllStandingsInDB(rows)
    assert.deepEqual(calls, [
        ['destroy', { where: {}, transaction }],
        ['bulkCreate', rows, { transaction }],
        'commit'
    ])
})

test('an empty scrape leaves the stored standings alone', async () => {
    calls = []
    await updateAllStandingsInDB([])
    assert.deepEqual(calls, [])
})
