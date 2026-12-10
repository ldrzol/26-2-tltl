#!/usr/bin/env node
/**
 * 한 번에 실행: 프로젝트 최상위 폴더에서  npm start
 *
 * 1) 설정 확인 — 비어 있는 값만 물어보고 저장 (GitHub에 올라가지 않는 파일)
 *    - Firebase 설정  → app/.env.local   (app/.gitignore 의 *.local)
 *    - Gemini API 키  → server/.env      (server/.gitignore 의 .env)
 *      시스템 환경변수 GEMINI_API_KEY 가 이미 있으면 그걸 쓰고 묻지 않는다 (시스템 환경변수가 우선).
 *      백엔드는 시작할 때 server/loadEnv.mjs 로 server/.env 를 스스로 읽는다.
 * 2) app · server 패키지가 없으면 설치
 * 3) 프론트엔드(Vite)와 백엔드(Express)를 이 터미널 하나에서 같이 실행
 * 4) /api/health 로 연결 확인 → 접속 주소 안내.  Ctrl+C 한 번이면 둘 다 종료
 *
 * 설정값을 다시 입력하려면:  npm run setup
 * 추가 패키지 없이 Node 기본 기능만 사용 (Node 18 이상)
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createServer } from 'node:net'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const APP = join(ROOT, 'app')
const SERVER = join(ROOT, 'server')
const APP_ENV = join(APP, '.env.local')
const APP_ENV_EXAMPLE = join(APP, '.env.example')
const SERVER_ENV = join(SERVER, '.env')
const IS_WIN = process.platform === 'win32'
const SERVER_PORT = 3000 // server/index.mjs 의 PORT, app/vite.config.js 의 /api 프록시 대상
const RESET = process.argv.includes('--setup')

const FIREBASE_KEYS = [
  ['VITE_FIREBASE_API_KEY', 'Firebase API Key (apiKey)'],
  ['VITE_FIREBASE_AUTH_DOMAIN', 'Firebase Auth Domain (authDomain)'],
  ['VITE_FIREBASE_PROJECT_ID', 'Firebase Project ID (projectId)'],
  ['VITE_FIREBASE_STORAGE_BUCKET', 'Firebase Storage Bucket (storageBucket)'],
  ['VITE_FIREBASE_MESSAGING_SENDER_ID', 'Firebase Messaging Sender ID (messagingSenderId)'],
  ['VITE_FIREBASE_APP_ID', 'Firebase App ID (appId)'],
]
const OPTIONAL_KEYS = [['VITE_FIREBASE_VAPID_KEY', '알림용 VAPID 키 (없으면 Enter)']]

const c = {
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  cyan: (s) => `\x1b[36m${s}\x1b[0m`,
  magenta: (s) => `\x1b[35m${s}\x1b[0m`,
}

// ── .env 읽기·쓰기 ──────────────────────────────────────────
function readEnv(file) {
  if (!existsSync(file)) return {}
  const env = {}
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
    if (m) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2').trim()
  }
  return env
}

/** 기존 파일(없으면 템플릿)의 줄 순서·주석은 그대로 두고 값만 바꿔 저장 */
function writeEnv(file, values, template) {
  const base = existsSync(file) ? readFileSync(file, 'utf8') : template ?? ''
  const source = base ? base.split(/\r?\n/) : []
  const done = new Set()
  const lines = source.map((line) => {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/)
    if (m && m[1] in values) {
      done.add(m[1])
      return `${m[1]}=${values[m[1]]}`
    }
    return line
  })
  for (const [k, v] of Object.entries(values)) if (!done.has(k)) lines.push(`${k}=${v}`)
  writeFileSync(file, lines.join('\n').replace(/\n*$/, '\n'))
}

// ── 터미널 입력 ────────────────────────────────────────────
function ask(question, { secret = false } = {}) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true })
    if (secret) {
      // 입력한 글자 대신 * 를 보여준다 (화면 녹화·발표 중 키 노출 방지)
      rl._writeToOutput = (s) => rl.output.write(s.startsWith(question) ? s : s.replace(/[^\r\n]/g, '*'))
    }
    rl.question(question, (answer) => {
      rl.close()
      if (secret) process.stdout.write('\n')
      resolve(answer.trim().replace(/^(['"])(.*)\1$/, '$2'))
    })
  })
}

// ── 1) 설정 확인 ───────────────────────────────────────────
async function ensureFirebase() {
  const current = readEnv(APP_ENV)
  const isNew = !existsSync(APP_ENV)
  const need = FIREBASE_KEYS.filter(([k]) => RESET || !current[k])
  if (need.length === 0) {
    console.log(c.green('✓ Firebase 설정') + c.dim('  app/.env.local'))
    return
  }
  console.log(c.bold('\nFirebase 설정값을 입력해 주세요.'))
  console.log(c.dim('  Firebase 콘솔 > 프로젝트 설정 > 내 앱(tltl_web) > firebaseConfig 에 있어요.'))
  console.log(c.dim('  입력한 값은 app/.env.local 에 저장되고 GitHub에는 올라가지 않아요.\n'))
  const values = {}
  for (const [key, label] of need) {
    const hint = current[key] ? c.dim(` (Enter = 기존 값 유지)`) : ''
    let v = ''
    while (!v) {
      v = (await ask(`  ${label}${hint}: `)) || current[key] || ''
      if (!v) console.log(c.yellow('    꼭 필요한 값이에요.'))
    }
    values[key] = v
  }
  if (isNew || RESET) {
    for (const [key, label] of OPTIONAL_KEYS) values[key] = (await ask(`  ${label}: `)) || current[key] || ''
  }
  const template = existsSync(APP_ENV_EXAMPLE) ? readFileSync(APP_ENV_EXAMPLE, 'utf8') : ''
  writeEnv(APP_ENV, values, template)
  console.log(c.green('✓ app/.env.local 저장 완료'))
}

/** 우선순위: 시스템 환경변수 GEMINI_API_KEY > server/.env (server/loadEnv.mjs 와 같은 규칙) */
async function ensureGemini() {
  const fileEnv = readEnv(SERVER_ENV)
  if (process.env.GEMINI_API_KEY) {
    console.log(c.green('✓ Gemini API 키') + c.dim('  시스템 환경변수 GEMINI_API_KEY'))
    if (RESET) console.log(c.dim('  시스템 환경변수가 우선이라 여기서 바꾸지 않아요. 바꾸려면 시스템 환경변수를 수정해 주세요.'))
    return
  }
  if (!RESET && fileEnv.GEMINI_API_KEY) {
    console.log(c.green('✓ Gemini API 키') + c.dim('  server/.env'))
    return
  }
  console.log(c.bold('\nGemini API 키를 입력해 주세요.') + c.dim('  (Google AI Studio > Get API key)'))
  console.log(c.dim('  server/.env 에 저장되고 GitHub에는 올라가지 않아요. 입력은 * 로 가려져요.'))
  const key = await ask('  GEMINI_API_KEY (없으면 Enter): ', { secret: true })
  if (!key) {
    if (fileEnv.GEMINI_API_KEY) console.log(c.dim('  기존 키를 그대로 써요.'))
    else console.log(c.yellow('  ! 키 없이 실행해요. 글쓰기 AI 평가는 동작하지 않아요. (나중에 npm run setup)'))
    return
  }
  writeEnv(SERVER_ENV, { GEMINI_API_KEY: key })
  console.log(c.green('✓ server/.env 저장 완료'))
}

// ── 2) 패키지 설치 ─────────────────────────────────────────
function ensureInstalled(dir, name) {
  if (existsSync(join(dir, 'node_modules'))) return
  console.log(c.bold(`\n${name} 패키지를 설치하는 중… (처음 한 번만)`))
  const r = IS_WIN
    ? spawnSync('npm install', { cwd: dir, stdio: 'inherit', shell: true })
    : spawnSync('npm', ['install'], { cwd: dir, stdio: 'inherit' })
  if (r.status !== 0) {
    console.error(c.red(`✗ ${name} 패키지 설치에 실패했어요. 위 오류를 확인해 주세요.`))
    process.exit(1)
  }
}

// ── 3) 같이 실행 ───────────────────────────────────────────
const children = []
let stopping = false

function run(label, color, command, args, options) {
  const child = spawn(command, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] })
  const tag = color(`[${label}]`)
  const forward = (stream, out) => {
    let buf = ''
    stream.on('data', (chunk) => {
      buf += chunk
      const lines = buf.split(/\r?\n/)
      buf = lines.pop()
      for (const line of lines) {
        out.write(`${tag} ${line}\n`)
        child.emit('line', line)
      }
    })
  }
  forward(child.stdout, process.stdout)
  forward(child.stderr, process.stderr)
  child.on('exit', (code) => {
    if (stopping) return
    console.error(c.red(`\n✗ ${label}이(가) 종료됐어요 (코드 ${code}). 위의 [${label}] 메시지를 확인해 주세요. 나머지도 종료합니다.`))
    stopAll(1)
  })
  children.push(child)
  return child
}

function stopAll(code = 0) {
  if (stopping) return
  stopping = true
  for (const child of children) {
    if (child.exitCode !== null) continue
    // Windows 에서는 npm 아래에서 실행된 vite 까지 함께 끄려면 프로세스 트리를 종료해야 한다
    if (IS_WIN) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    else child.kill('SIGINT')
  }
  setTimeout(() => process.exit(code), 300)
}

/** 포트가 비어 있는지 (이전에 켜 둔 서버가 남아 있으면 새 서버가 뜨지 못한다) */
function isPortFree(port) {
  return new Promise((resolve) => {
    const probe = createServer()
    probe.once('error', () => resolve(false))
    probe.once('listening', () => probe.close(() => resolve(true)))
    probe.listen(port)
  })
}

const stripAnsi = (s) => s.replace(/\x1b\[[0-9;]*m/g, '')

async function waitForHealth(urlPromise) {
  const base = await urlPromise
  const url = new URL('/api/health', base).href
  for (let i = 0; i < 40 && !stopping; i += 1) {
    try {
      const res = await fetch(url)
      if (res.ok && (await res.json()).status === 'ok') return base
    } catch {
      /* 아직 준비 중 */
    }
    await new Promise((r) => setTimeout(r, 1000))
  }
  throw new Error(url)
}

// ── 시작 ───────────────────────────────────────────────────
async function main() {
  const [major] = process.versions.node.split('.').map(Number)
  if (major < 18) {
    console.error(c.red(`Node 18 이상이 필요해요. 지금 버전: ${process.version}`))
    process.exit(1)
  }

  console.log(c.bold(c.magenta('\n📚 또랑또랑 실행 준비\n')))
  await ensureFirebase()
  await ensureGemini()
  ensureInstalled(APP, 'app')
  ensureInstalled(SERVER, 'server')
  if (process.argv.includes('--setup-only')) return

  if (!(await isPortFree(SERVER_PORT))) {
    console.error(c.red(`\n✗ ${SERVER_PORT}번 포트를 이미 다른 프로그램이 쓰고 있어요. 이전에 켜 둔 백엔드 서버가 남아 있을 가능성이 커요.`))
    console.error('  그 터미널에서 Ctrl+C 로 끄거나, 아래 명령으로 끈 뒤 다시 npm start 해 주세요.')
    console.error(
      c.cyan(
        IS_WIN
          ? `  Stop-Process -Id (Get-NetTCPConnection -LocalPort ${SERVER_PORT} -State Listen).OwningProcess -Force`
          : `  kill $(lsof -t -i :${SERVER_PORT})`,
      ),
    )
    process.exit(1)
  }

  console.log(c.bold('\n프론트엔드와 백엔드를 실행합니다… (끄려면 Ctrl+C)\n'))
  process.on('SIGINT', () => stopAll(0))
  process.on('SIGTERM', () => stopAll(0))

  // 백엔드는 server/loadEnv.mjs 로 server/.env 를 스스로 읽는다
  run('server', c.cyan, process.execPath, ['index.mjs'], { cwd: SERVER })
  // Windows 에서는 npm 이 npm.cmd 라 셸로 실행 (인자 배열 대신 한 줄 명령: Node 경고 DEP0190 방지)
  const app = IS_WIN
    ? run('app', c.magenta, 'npm run dev', [], { cwd: APP, shell: true })
    : run('app', c.magenta, 'npm', ['run', 'dev'], { cwd: APP })

  // Vite 가 5173 이 사용 중이면 다른 포트를 쓰므로 실제 주소를 출력에서 읽는다
  const appUrl = new Promise((resolve) => {
    app.on('line', (line) => {
      const m = stripAnsi(line).match(/Local:\s+(http:\/\/\S+)/)
      if (m) resolve(m[1])
    })
  })

  try {
    const base = await waitForHealth(appUrl)
    console.log(
      '\n' +
        c.green(c.bold('✓ 준비 완료! 프론트엔드 ↔ 백엔드 연결 확인 (/api/health = ok)')) +
        `\n  브라우저에서 ${c.bold(base)} 을(를) 열어 주세요.  ${c.dim('종료: Ctrl+C')}\n`,
    )
  } catch (e) {
    if (!stopping) {
      console.error(c.yellow(`\n! 서버 연결 확인에 실패했어요: ${e.message}`))
      console.error(c.yellow('  3000번 포트를 다른 프로그램(이전에 켜 둔 서버 등)이 쓰고 있지 않은지 확인해 주세요.'))
    }
  }
}

main().catch((e) => {
  console.error(c.red(e.stack ?? e))
  stopAll(1)
})
