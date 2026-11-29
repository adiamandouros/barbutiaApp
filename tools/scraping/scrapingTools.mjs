import { PageScraper } from './PageScraper.mjs';
import * as cheerio from 'cheerio';
import { shouldUpdateFutureMatches, shouldUpdateCompletedMatches, shouldUpdateStandings, shouldUpdatePlayerStats } from '../../model/updateLimiter.mjs';
import { getNextMatchFromDB, getCurrentNextMatchFromDB, updateNextMatchInDB, updateAllCompletedMatchesInDB, updateAllFutureMatchesInDB, saveFutureMatchCalendarEventId } from '../../model/matchModel.mjs'
import calendarService from '../../model/calendarService.mjs'
import { updateAllStandingsInDB, setLeagueLink } from '../../model/standingsModel.mjs';
import { parseLeagueStandings } from './standingsParser.mjs';
import { parsePlayerStats } from './rosterParser.mjs';
import { updateAllPlayerStatsInDB } from '../../model/playersModel.mjs';
import barBot from '../../app.mjs';
import { cache } from '../../model/cache.mjs';


// Checks for an existing duplicate event before creating a new one, then
// creates it and persists the event ID to the DB.
async function ensureCalendarEvent(match) {
    const duplicate = await calendarService.findExistingEvent(match)
    if (duplicate) {
        console.log(`Calendar: reusing existing event ${duplicate.id} for ${match.teamName}`)
        await saveFutureMatchCalendarEventId(match.teamName, match.league, match.isHome, duplicate.id)
        return duplicate.id
    }
    const eventId = await calendarService.createMatchEvent(match)
    await saveFutureMatchCalendarEventId(match.teamName, match.league, match.isHome, eventId)
    return eventId
}

// Runs asynchronously after the DB update — errors are caught and logged so they
// never propagate back to the request/response cycle or the DB transaction.
async function syncCalendarEvents({ newMatches, updatedMatches, unchangedMatches, deletedEventIds }) {
    // New matches: check for a duplicate first, then create
    for (const match of newMatches) {
        try {
            await ensureCalendarEvent(match)
        } catch (err) {
            console.error(`Calendar: failed to create event for ${match.teamName}:`, err.message)
        }
    }

    // Updated matches: try to update; if the event was deleted (404) recreate it
    for (const match of updatedMatches) {
        try {
            await calendarService.updateMatchEvent(match.calendarEventId, match)
        } catch (err) {
            if (err.status === 404) {
                try {
                    await ensureCalendarEvent(match)
                } catch (innerErr) {
                    console.error(`Calendar: failed to recreate event for ${match.teamName}:`, innerErr.message)
                }
            } else {
                console.error(`Calendar: failed to update event for ${match.teamName}:`, err.message)
            }
        }
    }

    // Unchanged matches: verify the event still exists; recreate silently if deleted
    for (const match of unchangedMatches) {
        try {
            const event = await calendarService.getMatchEvent(match.calendarEventId)
            if (!event) {
                console.log(`Calendar: event for ${match.teamName} was deleted, recreating`)
                await ensureCalendarEvent(match)
            }
        } catch (err) {
            console.error(`Calendar: failed to verify event for ${match.teamName}:`, err.message)
        }
    }

    // Upcoming matches no longer in the schedule: delete their events (404 = already gone, ignore)
    for (const eventId of deletedEventIds) {
        try {
            await calendarService.deleteMatchEvent(eventId)
        } catch (err) {
            if (err.status !== 404) {
                console.error(`Calendar: failed to delete event ${eventId}:`, err.message)
            }
        }
    }
}

export const scrapeFutureMatches = async (req, res, next) => {
    if (!shouldUpdateFutureMatches()) {
        console.log("Skipping future matches scraping due to update limiter.");
        if (next) next();
        return null;
    }
    const upcomingMatchesURL = "https://www.basketaki.com/teams/barboutia/schedule"
    const futurePageScraper= new PageScraper(upcomingMatchesURL)
    const futureMatchesArray = [] //not an object, to cooperate with handlebars
    
    try{
        await futurePageScraper.initialize()
        const data = await futurePageScraper.getData()
        const $ = data!=null ? await cheerio.load(data) : null
        const currentNextMatch = await getNextMatchFromDB()

        //Basketaki td names are stupid.
        const matches = $("tbody tr").each((index, row) => {
            const match = {};

            const teamName = $(row).find('.team-meta__name').text().trim()
            const teamLogo = $(row).find('.team-meta__logo a img').attr('src').trim()
            const date = $(row).find('td:nth-child(2)').text().trim()
            if(date==="-") return //Skip matches without a date
            const place = $(row).find('.team-result__assists').text().trim()
            if(place==="kleisto") return //Skip matches with no set court
            const league = $(row).find('.team-result__points').text().trim()
            const isHome = $(row).find('.team-result__status').text().trim()==="Home" ? true : false
            match.date = parseDMYHM(date)
            match.league = league
            match.isHome = isHome
            match.teamName = teamName
            match.teamLogo = teamLogo
            match.place = place

            futureMatchesArray.push(match)
        })
        const calendarDiff = await updateAllFutureMatchesInDB(futureMatchesArray)
        cache.invalidate('futureMatches');
        cache.invalidate('nextMatch');
        // Fire-and-forget: calendar sync runs independently after the DB is committed
        syncCalendarEvents(calendarDiff).catch(err =>
            console.error('Calendar sync failed unexpectedly:', err.message)
        )

        // Check if the next match has changed
        const newNextMatch = await getCurrentNextMatchFromDB()
        if (newNextMatch && (!currentNextMatch || (currentNextMatch.teamName !== newNextMatch.teamName || currentNextMatch.date.getTime() !== newNextMatch.date.getTime() || currentNextMatch.isHome !== newNextMatch.isHome || currentNextMatch.league !== newNextMatch.league))) {
            // There is a new next match, update it in the NextMatch table
            await updateNextMatchInDB(newNextMatch)
            await barBot.postNextMatch()
        }
        next()
        return futureMatchesArray;
        

    }catch(err){
        console.error("ERROR DURING FUTURE MATCH SCRAPING AND DB INSERTION!!!")
        console.error(err)
        if (next) next(err);

        return null;
    }
}

export const scrapeCompletedMatches = async (req, res, next) => {
    if (!shouldUpdateCompletedMatches()) {
        console.log("Skipping completed matches scraping due to update limiter.");
        if (next) next();
        return null;
    }
    const matchHistoryURL = "https://www.basketaki.com/teams/barboutia/results"
    const historyPageScraper= new PageScraper(matchHistoryURL)
    const matchHistoryArray = []

    try{
        await historyPageScraper.initialize()
        const data = await historyPageScraper.getData()
        const $ = data!=null ? await cheerio.load(data) : null

        //Basketaki td names are stupid.
        const matches = $("tbody tr").each((index, row) => {
            const match = {};

            const teamName = $(row).find('.team-meta__name').text().trim()
            const teamLogo = $(row).find('.team-meta__logo a img').attr('src').trim()
            const date = $(row).find('td:nth-child(1)').text().trim()
            const article = $(row).find('td:nth-child(8) a').attr('href').trim()
            const league = $(row).find('.team-result__points').text().trim()
            const result = $(row).find('td:nth-child(3)').text().trim()
            const score = $(row).find('td:nth-child(4)').text().trim()
            const isHome = $(row).find('.team-result__status').text().trim()==="Home" ? true : false
            const place = $(row).find('.team-result__assists').text().trim()
            match.teamName = teamName
            match.teamLogo = teamLogo
            match.league = league
            match.date = toISODate(date)
            match.article = "https://www.basketaki.com" + article
            match.score = score.split(' - ').map(s => s.trim())
            match.isHome = isHome
            match.place = place
            match.isWin = result ==='W' ? true : false;
            match.homeTeamScore = match.score[0]
            match.awayTeamScore = match.score[1]

            matchHistoryArray.push(match)
        })
        await updateAllCompletedMatchesInDB(matchHistoryArray)
        cache.invalidate('completedMatches');
        if (next) next()
        return matchHistoryArray;

    }catch(err){
        console.error("ERROR DURING COMPLETED MATCH SCRAPING AND DB INSERTION!!!")
        console.error(err)
        if (next) next(err);
        return null;
    }
}

function toISODate(dateStr) {
    const [day, month, year] = dateStr.split('/').map(Number);
    return new Date(year, month - 1, day);
}

function parseDMYHM(dateTimeStr) {
    // Expects "DD/MM/YYYY HH:MM"
    const [datePart, timePart] = dateTimeStr.split(' ');
    const [day, month, year] = datePart.split('/').map(Number);
    const [hour, minute] = timePart.split(':').map(Number);
    return new Date(year, month - 1, day, hour, minute);
}

export const scrapeStandings = async (req, res, next) => {
    if (!shouldUpdateStandings()) {
        console.log("Skipping standings scraping due to update limiter.");
        if (next) next();
        return null;
    }
    const standingsURL = "https://www.basketaki.com/teams/barboutia/standings"
    const standingsPageScraper= new PageScraper(standingsURL)

    try{
        await standingsPageScraper.initialize()
        const data = standingsPageScraper.getData()
        const league = data != null ? parseLeagueStandings(cheerio.load(data)) : null
        if (!league) {
            console.error("No league table on the standings page, keeping the stored standings.")
            if(next) next()
            return null
        }

        await updateAllStandingsInDB(league.teams)
        if (league.link) setLeagueLink(league.link)
        cache.invalidate('standings');
        req.standingsArray = league.teams
        if(next) next()
        return null

    }catch(err){
        console.error("ERROR DURING STANDINGS SCRAPING AND DB INSERTION!!!")
        console.error(err)
        next(err)
    }
}

export const scrapePlayerStats = async (req, res, next) => {
    if (!shouldUpdatePlayerStats()) {
        console.log("Skipping playerStats scraping due to update limiter.");
        // if (next) next();
        return null;
    }
    const playerStatsURL = "https://www.basketaki.com/teams/barboutia/roster"
    const playerStatsPageScraper= new PageScraper(playerStatsURL)

    try{
        await playerStatsPageScraper.initialize()
        const data = playerStatsPageScraper.getData()
        if (data == null) {
            console.error("No roster page, keeping the stored player stats.")
            return null
        }
        const playerStatsArray = parsePlayerStats(cheerio.load(data))
        await updateAllPlayerStatsInDB(playerStatsArray);
        cache.invalidate('roster');
        // if(next) next()
        return null
    }catch(err){
        console.error("ERROR DURING PLAYER STATS SCRAPING AND DB INSERTION!!!")
        console.error(err)
        next(err)
    }
}