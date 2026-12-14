import { writeFile } from 'node:fs/promises'
import { siGithub } from 'simple-icons'

const username = 'jasonjpeters'
const response = await fetch(`https://github.com/users/${username}/contributions`, {
  headers: { 'Accept-Language': 'en' },
  signal: AbortSignal.timeout(15000),
})
if (!response.ok) throw new Error(`GitHub calendar returned ${response.status}`)

const html = await response.text()
const total = html.match(/id="js-contribution-activity-description"[^>]*>\s*([\d,]+)\s+contributions?\b/)?.[1]
// GitHub groups the calendar by weekday. Sort it before calculating streaks.
const days = [...html.matchAll(/<td\b[^>]*data-date="([\d-]{10})"[^>]*data-level="([0-4])"/g)]
  .map(([, date, level]) => ({ date: new Date(date), level: Number(level) }))
  .sort((a, b) => a.date - b.date)

if (!total || days.length < 365 || days.length > 371 || days.some(({ date }, i) =>
  date.getTime() !== days[0].date.getTime() + i * 86400000)) {
  throw new Error('Unexpected GitHub calendar. Keeping the bundled graph.')
}

const colors = ['#232326', '#2b4a51', '#35757f', '#3aa2b0', '#3bc9db']
const square = (x, y, level) =>
  `<rect x="${x}" y="${y}" width="10" height="10" rx="2" fill="${colors[level]}"/>`

let current = 0
let longest = 0
const months = []
const cells = []
const start = days[0].date.getUTCDay()
for (const [i, { date, level }] of days.entries()) {
  current = level ? current + 1 : 0
  longest = Math.max(longest, current)
  const week = Math.floor((start + i) / 7)
  const x = 48 + week * 13
  const day = date.getUTCDay()
  if ((i === 0 || (day === 0 && date.getUTCDate() <= 7)) && week < 52) {
    const month = date.toLocaleString('en', { month: 'short', timeZone: 'UTC' })
    if (!months.length || week >= 3) months.push(`<text x="${x}" y="58">${month}</text>`)
  }
  cells.push(square(x, 66 + day * 13, level))
}

// Match the adjacent /dev/null card's grid, typography, and color scale.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="754" height="196" viewBox="0 0 754 196" role="img" aria-labelledby="title">
<title id="title">@${username} on GitHub: ${total} contributions in the last year</title>
<style>
text{font:10px Geist,-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;fill:#a1a1a6}
.mono{font-family:"Geist Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.ink{fill:#ececec}
</style>
<rect x=".5" y=".5" width="753" height="195" rx="6" fill="#18181a" stroke="#2a2a2d"/>
<circle cx="24" cy="27.5" r="4" fill="#3bc9db"/>
<text x="34" y="32" class="mono ink" style="font-size:13px">@${username}</text>
<path class="ink" transform="translate(667 20.5) scale(.5833)" d="${siGithub.path}"/>
<text x="734" y="32" text-anchor="end" class="ink" style="font-size:13px;font-weight:600">GitHub</text>
${months.join('\n')}
<text x="20" y="87.5">Mon</text>
<text x="20" y="113.5">Wed</text>
<text x="20" y="139.5">Fri</text>
${cells.join('\n')}
<text class="mono" x="20" y="180" style="font-size:11px"><tspan class="ink">${total}</tspan> contributions in the last year · longest streak <tspan class="ink">${longest}</tspan> ${longest === 1 ? 'day' : 'days'} · <tspan fill="#3bc9db">●</tspan> current <tspan class="ink">${current}</tspan></text>
<text x="640" y="180" text-anchor="end">Less</text>
${colors.map((_, level) => square(644 + level * 13, 171, level)).join('\n')}
<text x="710" y="180">More</text>
</svg>
`
await writeFile(new URL('../public/images/github-activity.svg', import.meta.url), svg)
