import { romanizeThai } from './lib/thai'
import fs from 'node:fs'
const names: string[] = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const out: Record<string, string> = {}
for (const n of names) out[n] = romanizeThai(n)
fs.writeFileSync(process.argv[3], JSON.stringify(out, null, 1))
console.log(`romanised ${names.length} district names`)
