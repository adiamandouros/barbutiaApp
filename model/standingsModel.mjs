import { Standings } from "./dbmodel.mjs";

// Replaces the whole table, so teams from an earlier season or another competition
// don't stay behind. An empty scrape means something went wrong, so nothing is touched.
export async function updateAllStandingsInDB(standingsArray) {
    if (standingsArray.length === 0) {
        console.error("Standings scrape found no teams, keeping the stored ones.")
        return
    }
    const transaction = await Standings.sequelize.transaction()
    try {
        await Standings.destroy({ where: {}, transaction })
        await Standings.bulkCreate(standingsArray, { transaction })
        await transaction.commit()
    } catch (error) {
        await transaction.rollback()
        throw error
    }
}

export async function getAllStandingsFromDB() {
    try {
        const standings = await Standings.findAll({order: [['position', 'ASC']]})
        return standings
    } catch (error) {
        throw error
    }
}

// The league's standings page on basketaki, set by the standings scrape. It is kept in
// memory, so after a restart the team's standings page stands in until the first scrape.
let leagueLink = "https://www.basketaki.com/teams/barboutia/standings"

export function getLeagueLink() {
    return leagueLink
}

export function setLeagueLink(link) {
    leagueLink = link
}
