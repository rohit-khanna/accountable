import { execSync } from 'node:child_process'
import path from 'node:path'

export default function globalSetup() {
  execSync('npm run seed', {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, ACCOUNTABLE_DB: 'data/test.db' },
    stdio: 'inherit',
  })
}
