import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import path from 'node:path'
import concurrently from 'concurrently'

/**
 * Runs the app for the end-to-end tests and ui-check: fresh sample data in its own SQLite file, a stand-in for
 * Supabase Auth, the backend and the frontend. These settings replace any real ones, so it never reaches Supabase.
 */
const ROOT = path.resolve(import.meta.dirname, '..')
const DATABASE = 'data/test.db'
// The end-to-end tests pass ports of their own. On its own, as for ui-check, the app uses these fixed ones.
const WEB_PORT = process.env.E2E_WEB_PORT ?? '5183'
const API_PORT = process.env.E2E_API_PORT ?? '8010'
const AUTH_PORT = process.env.E2E_AUTH_PORT ?? '8020'

const env = {
  ...process.env,
  DATABASE_URL: `sqlite:///${DATABASE}`,
  SUPABASE_URL: `http://127.0.0.1:${AUTH_PORT}`,
  SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
  API_PORT,
  WEB_PORT,
}

rmSync(path.join(ROOT, DATABASE), { force: true })
execSync('uv run python -m backend.app.crm.sample_data', { cwd: ROOT, env, stdio: 'inherit' })

const { result } = concurrently(
  [
    { name: 'auth', command: `uv run uvicorn backend.tests.fake_supabase:app --port ${AUTH_PORT}`, env },
    { name: 'api', command: `uv run uvicorn backend.app.main:app --port ${API_PORT}`, env },
    { name: 'web', command: 'npm run dev -w frontend -- --bypass-lock --host 127.0.0.1', env },
  ],
  { cwd: ROOT, killOthersOn: ['failure', 'success'] },
)
result.catch(() => process.exit(1))
