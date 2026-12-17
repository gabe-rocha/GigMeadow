// A deterministic local example. These are fictional records, never job leads.
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const code = readFileSync(new URL('../dist/match-engine.js', import.meta.url), 'utf8')
const { rank } = runInNewContext(code + '\nGigMatch', {})
const profile = {
  country: 'Brazil', field: 'code', experience: 'professional',
  english: 'working', hours: 10, skills: 'Python'
}
const shared = { type: 'code', countries: ['Brazil'], basis: 'hour', partner: true }
const jobs = [
  { ...shared, title: 'JavaScript reviewer' },
  { ...shared, title: 'Python evaluator', hours: '8 hours per week' },
  { ...shared, title: 'Python tutor', countries: ['United States'] },
  { ...shared, title: 'Python developer', hours: '15 hours per week' }
]

console.log('Example listings · Brazil · Python')
for (const hours of [10, 15]) {
  console.log('\nAvailable hours per week', hours)
  const results = rank(jobs, { ...profile, hours }, [])
  for (const [i, { job, reasons, checks }] of results.entries()) {
    console.log(' ', i + 1, job.title, '·', reasons.join(' · '))
    console.log('    ', checks.join(' '))
  }
}
