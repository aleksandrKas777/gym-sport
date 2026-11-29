import { copyFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dist = join(process.cwd(), 'dist')

// GitHub Pages отдаёт 404.html для прямых ссылок вроде /gym-sport/workout.
copyFileSync(join(dist, 'index.html'), join(dist, '404.html'))
// Отключаем Jekyll, иначе он может игнорировать файлы, начинающиеся с _.
writeFileSync(join(dist, '.nojekyll'), '')

console.log('Postbuild: 404.html и .nojekyll созданы')
