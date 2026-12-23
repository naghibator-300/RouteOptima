const {mkdirSync, copyFileSync} = require('node:fs')
mkdirSync('public/docs', {recursive: true})
for (const file of ['RouteOptima-Abstract.pdf', 'RouteOptima-Annex.pdf', 'RouteOptima-Paper.pdf', 'RouteOptima-Plan.pdf']) {
  copyFileSync('docs/' + file, 'public/docs/' + file)
}
