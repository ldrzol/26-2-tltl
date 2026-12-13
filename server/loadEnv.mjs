/**
 * server/.env 를 읽어 process.env 에 넣는다 — 다른 import 보다 먼저 불러야 한다
 * (aiService.mjs 가 불러오는 순간 GEMINI_API_KEY 를 읽기 때문)
 *
 * - npm start 로 실행하든  node .\server\index.mjs 로 직접 실행하든 같은 키를 쓴다
 * - 시스템 환경변수에 이미 있는 값은 덮어쓰지 않는다 (시스템 환경변수가 우선)
 * - .env 가 없으면 아무것도 하지 않는다. 만드는 법: server/.env.example
 */
import { existsSync, readFileSync } from 'node:fs'

const file = new URL('./.env', import.meta.url)

if (existsSync(file)) {
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (!m || process.env[m[1]]) continue
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
}
