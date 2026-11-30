import express from 'express'
import { PageSubtitle } from './tools/pageSubtitle.mjs'
import { assetUrl } from './tools/assetUrl.mjs'
import { scrapeFutureMatches, scrapeCompletedMatches, scrapeStandings, scrapePlayerStats } from './tools/scraping/scrapingTools.mjs'
import { getNextMatch, getFutureMatches, getCompletedMatches, searchMatches } from './model/matchController.mjs'
import { getStandings } from './model/standingsController.mjs'
import { getRoster, searchPlayers } from './model/playersController.mjs'

const router = express.Router()
const pageSubtitle= new PageSubtitle()
const scripts = [{script: assetUrl('js/yolk.js')}, {script: assetUrl('js/site.js')}]
// The photos page adds its viewer. A new list, so the shared one isn't changed for every other page.
const photoScripts = [...scripts, {script: assetUrl('js/photos.js')}]

router.use((req, res, next) => {
    if (req.query.search) {
        console.log(`Intercepted search param: ${req.query.search}`);
        
        Promise.all([
            searchMatches(req, res),
            searchPlayers(req, res)
        ]).then(() => {
            req.searchResults = 0;
            //Log found players
            console.log(`Found ${req.foundPlayers.length} players matching search term.`);
            console.log(`Found ${req.foundMatches.length} matches matching search term.`);

            if (req.foundPlayers.length > 0 || req.foundMatches.length > 0) req.searchResults = 1;
            return res.render("search", { subtitle: pageSubtitle.getSubtitle(), scripts: scripts, searchResults: req.searchResults, foundPlayers: req.foundPlayers, foundMatches: req.foundMatches });
        }).catch(err => {
            console.error(err);
            next(err)
        });
    }
    else next();
})

router.get("/", getNextMatch, async (req, res, next) => {
    res.render("index", {subtitle: pageSubtitle.getSubtitle(), scripts: scripts, nextGame: req.nextGame, index:true})
    next()
}, scrapeFutureMatches, scrapeCompletedMatches, scrapeStandings, scrapePlayerStats)

// router.get("/", scrapePlayerStats)

router.get("/roster", getRoster, async (req, res, next) => {
    res.render("roster", {subtitle: pageSubtitle.getSubtitle(), scripts: scripts, players: req.roster, roster:true})
    next()
}, scrapeFutureMatches, scrapeCompletedMatches, scrapeStandings, scrapePlayerStats)

router.get("/matches", getFutureMatches, getCompletedMatches, async(req, res, next) => {
    res.render("matches", {subtitle: pageSubtitle.getSubtitle(), scripts: scripts, nextMatches: req.futureMatches, previousMatches:req.matchHistoryArray, matches:true})
    next()
}, scrapeFutureMatches, scrapeCompletedMatches, scrapeStandings, scrapePlayerStats)

router.get("/standings", getStandings, (req, res, next) => {
    res.render("standings", {subtitle: pageSubtitle.getSubtitle(), standingsTable: req.standingsTable, leagueLink: req.leagueLink, scripts: scripts, standings:true})
    next()
}, scrapeFutureMatches, scrapeCompletedMatches, scrapeStandings, scrapePlayerStats)

router.get("/synthimata", (req, res, next) => {
    res.render("synthimata", {subtitle: pageSubtitle.getSubtitle(), scripts: scripts, content:true})
    next()
}, scrapeFutureMatches, scrapeCompletedMatches, scrapeStandings, scrapePlayerStats)

router.get("/photos", (req, res, next) => {
    res.render("photos", {subtitle: pageSubtitle.getSubtitle(), scripts: photoScripts, content:true, photos:true})
    next()
}, scrapeFutureMatches, scrapeCompletedMatches, scrapeStandings, scrapePlayerStats)

router.get("/videos", (req, res, next) => {
    res.render("videos", {subtitle: pageSubtitle.getSubtitle(), scripts: scripts, content:true})
    next()
}, scrapeFutureMatches, scrapeCompletedMatches, scrapeStandings, scrapePlayerStats)

//API routes for fetching data (if needed)
router.get("/api/nextmatch", getNextMatch, (req, res) => {
    const next = Array.isArray(req.nextGame) ? Object.assign({}, req.nextGame) : req.nextGame;
    // remove numeric indices if you don't want them:
    delete next[0];
    res.json(next);
})

router.get("/api/futurematches", getFutureMatches, (req, res) => {
    res.json(req.futureMatches)
})

router.get("/api/completedmatches", getCompletedMatches, (req, res) => {
    res.json(req.matchHistoryArray)
})

router.get("/api/standings", getStandings, (req, res) => {
    res.json(req.standingsTable)
})

router.get("/api/roster", getRoster, (req,res) => {
    res.json(req.roster)
})

// Answers first, like the pages: scrapePlayerStats ends the chain, so nothing runs after it
router.get("/api/BAR", (req, res, next) => {
    res.send("BUTIA")
    next()
}, scrapeFutureMatches, scrapeCompletedMatches, scrapeStandings, scrapePlayerStats)

export {router}