import {getAllStandingsFromDB, getLeagueLink} from "./standingsModel.mjs";
import { cache } from "./cache.mjs";

const OUR_TEAM = "Μπαρμπούτια"

export const getStandings = async (req, res, next) => {
    try {
        req.leagueLink = getLeagueLink()
        const cached = cache.get('standings');
        if (cached) {
            req.standingsTable = cached;
            next();
            return;
        }

        const standings = await getAllStandingsFromDB()
        // isUs lights up our row in the table
        req.standingsTable = standings.map(s => s.toJSON()).map(s => ({ ...s, isUs: s.teamName === OUR_TEAM }))
        cache.set('standings', req.standingsTable);
        next()
    }catch(err) {
        console.error(err)
        next(err)
    }
}