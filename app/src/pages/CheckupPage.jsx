import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { saveCheckup } from '../services/checkupService'
import { getDiagnostic, getPassage } from '../content/diagnostic'
import { getStory, nextStory } from '../content'
import { buildDiagnosisRecord } from '../logic/diagnostic'
import { planCheckup, scoreCheckup } from '../logic/checkup'
import CheckupResult from '../components/result/CheckupResult'
import { ProgressBar, TopBar } from '../components/AppChrome'

const MARKS = ['①', '②', '③', '④']
const STORAGE_KEY = 'ddorang-checkup' // { plan, answers } — 새로고침해도 같은 문제·같은 보기 순서로 이어서
const VT = { viewTransition: true }

function loadSaved() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY))
  } catch {
    return null
  }
}
function save(value) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value))
  } catch {
    /* 저장 못 해도 진단은 계속할 수 있다 */
  }
}
function clearSaved() {
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    /* 무시 */
  }
}

/**
 * 간단한 수준 진단 (/checkup?story=이야기ID, 레벨 1 이상) — MVP Should 기능
 * 들어오는 곳: 이야기 완독 리포트의 권장 창, 설정 > 학습 > 수준 진단
 * 흐름: 안내 → 초기 진단에서 틀린 문제 + 확인 문제(문제·보기 순서 섞음) → 결과(별점 · 처음과 비교) → 다음 이야기 / 홈
 * 계산: logic/checkup.js · 설명: docs/checkup-and-share.md
 */
export default function CheckupPage() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const storyId = params.get('story')
  const data = getDiagnostic()
  const diagnosis = profile.diagnosis

  const [plan] = useState(() => loadSaved()?.plan ?? planCheckup(data, diagnosis))
  const [answers, setAnswers] = useState(() => loadSaved()?.answers ?? {}) // { 문항ID: 원래 보기 번호 }
  const [index, setIndex] = useState(() => {
    const first = plan.ids.findIndex((id) => !answers[id])
    return first === -1 ? 0 : first
  })
  const [phase, setPhase] = useState('intro') // intro | quiz | result
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const savedOnce = useRef(false)

  const byId = useMemo(() => new Map(data.questions.map((q) => [q.id, q])), [data])
  const checkup = useMemo(
    () => (phase === 'result' ? scoreCheckup(data, diagnosis, plan, answers) : null),
    [phase, data, diagnosis, plan, answers],
  )
  const answeredCount = plan.ids.filter((id) => answers[id]).length

  // 결과 화면에 들어오면 한 번만 저장
  useEffect(() => {
    if (!checkup || savedOnce.current) return
    savedOnce.current = true
    setSaving(true)
    const record = {
      ...buildDiagnosisRecord(data, checkup.full),
      total: checkup.full.total.earned,
      retake: {
        mode: checkup.mode,
        ids: checkup.ids,
        overcome: checkup.overcome,
        slipped: checkup.slipped,
        stars: checkup.stars,
      },
      storyId: storyId ?? null,
    }
    saveCheckup(user.uid, record, storyId)
      .then(clearSaved)
      .catch((e) => {
        console.error(e)
        setError('결과를 저장하지 못했어요. 화면의 결과는 그대로 볼 수 있어요.')
      })
      .finally(() => setSaving(false))
  }, [checkup, data, user.uid, storyId])

  function choose(qid, no) {
    const next = { ...answers, [qid]: no }
    setAnswers(next)
    save({ plan, answers: next })
  }

  if (phase === 'result') {
    const next = storyId ? nextStory(storyId) : null
    const home = () => navigate(storyId ? `/home?story=${storyId}` : '/home', VT)
    const primary = next
      ? { label: `다음 이야기: ${next.title}`, action: () => navigate(`/home?story=${next.storyId}`, VT) }
      : { label: '학습 계속하기', action: home }
    return (
      <CheckupResult
        checkup={checkup}
        diagnosis={diagnosis}
        name={profile.name}
        primary={primary}
        onHome={home}
        saving={saving}
        error={error}
      />
    )
  }

  const back = storyId ? `/report/${storyId}` : '/settings'

  if (phase === 'intro') {
    const story = storyId ? getStory(storyId) : null
    return (
      <div className="screen diag-intro">
        <TopBar title="수준 진단" to={back} />
        <p className="diag-intro-text">
          {story ? `「${story.title}」을(를) 다 읽었어요! ` : ''}
          {profile.name}님, 처음보다 얼마나 늘었는지 확인해 볼까요?
          <br />
          {plan.mode === 'retake'
            ? `처음 진단에서 틀렸던 문제와 확인 문제, 모두 ${plan.ids.length}문제예요.`
            : `진단 문제 ${plan.ids.length}개를 순서를 바꿔 다시 풀어요.`}
          <br />
          문제와 보기 순서가 처음과 달라요.
        </p>
        <button type="button" className="btn btn-primary btn-lg" onClick={() => setPhase('quiz')}>
          {answeredCount > 0 ? '이어서 풀기' : '시작하기'}
        </button>
      </div>
    )
  }

  const q = byId.get(plan.ids[index])
  const passage = getPassage(q.passageId)
  const options = plan.optionOrder[q.id].map((no) => q.options.find((o) => o.no === no))
  const chosen = answers[q.id] ?? null
  const isLast = index === plan.ids.length - 1
  const total = plan.ids.length

  return (
    <div className="quiz-page">
      <TopBar title="수준 진단" to={back} />
      <span className="quiz-count">
        {index + 1}/{total}
      </span>
      <ProgressBar ratio={(index + 1) / total} label="진행도" />

      <p className="quiz-stem" id={`stem-${q.id}`}>
        {index + 1}번 문제.{'\n'}
        {q.stem}
      </p>

      <section className="quiz-box" aria-label="지문">
        <p className="quiz-box-title">
          {passage.title} · {passage.author}
        </p>
        <p className="quiz-box-text">{passage.text}</p>
      </section>

      <fieldset className="quiz-options" aria-labelledby={`stem-${q.id}`}>
        {/* 화면 번호(①~④)는 섞인 순서, 저장은 원래 보기 번호(o.no) */}
        {options.map((o, i) => (
          <label key={o.no} className={`quiz-option${chosen === o.no ? ' selected' : ''}`}>
            <input type="radio" name={q.id} checked={chosen === o.no} onChange={() => choose(q.id, o.no)} />
            <span className="mark">{MARKS[i]}</span>
            <span>{o.text}</span>
          </label>
        ))}
      </fieldset>

      {isLast && answeredCount < total && <p className="quiz-hint">아직 풀지 않은 문제가 {total - answeredCount}개 있어요.</p>}

      <nav className="quiz-nav">
        <button type="button" className="btn btn-gray" onClick={() => setIndex(index - 1)} disabled={index === 0}>
          이전 문제
        </button>
        {isLast ? (
          <button type="button" className="btn btn-primary" onClick={() => setPhase('result')} disabled={answeredCount < total}>
            결과 보기
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => setIndex(index + 1)} disabled={chosen === null}>
            다음 문제
          </button>
        )}
      </nav>
    </div>
  )
}
