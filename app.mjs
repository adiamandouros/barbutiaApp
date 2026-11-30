import express from 'express'
import compression from 'compression'
import { engine } from 'express-handlebars'
import { router } from './routes.mjs'
import { BarBotE } from './tools/BarBotE.mjs'
import { getNextMatch } from './model/matchController.mjs'
import { createProcessGuard } from './tools/processGuard.mjs'
import { helpers } from './tools/viewHelpers.mjs'

const app = express()

app.use(compression())

app.engine('hbs', engine({extname: ".hbs", helpers}))
app.set('view engine', 'hbs')

// Every page names its files under /content, and on the host LiteSpeed answers those before Express,
// with a 7-day cache. tools/assetUrl.mjs versions the URLs so a changed file still reaches visitors.
// Locally, Express serves them with no cache.
app.use('/content', express.static("content"))

// Old addresses without /content, and /favicon.ico, which some browsers ask for on their own
app.use(express.static("content"))

//middleware gia na diavazei to request body
app.use(express.urlencoded({extended: false}))

app.use("/", router)

app.use((req, res) => {
    res.redirect("/")
})

app.use((err, req, res, next) => {
    console.log(err.stack)
    // A scrape failing after the page has gone out: there's nothing left to answer
    if (res.headersSent) return
    res.render("error", { message: err.message })
})

const barBot = new BarBotE()
export default barBot

const PORT = process.env.PORT || 3000

app.listen(PORT, () => {
    console.log("App has started in port " + PORT)
    createProcessGuard().start()
})
