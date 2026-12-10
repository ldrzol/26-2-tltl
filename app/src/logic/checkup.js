import { STARS } from '../config/gameRules.js'
import { scoreDiagnostic } from './diagnostic.js'

/**
 * 간단한 수준 진단 (오답 재도전형) — Firebase 없이 계산만
 * 설명: docs/checkup-and-share.md
 *
 * 출제: 초기 진단에서 틀린 문제 전부 + 맞힌 문제를 영역마다 CONFIRM_PER_AREA개(확인용, 찍어서 맞힌 건 아닌지)
 *       → 문제 순서와 보기 순서를 모두 섞는다 (번호를 외워서 맞히지 못하게)
 * 채점: 다시 푼 문제는 새 답, 안 푼 문제는 처음 답으로 15문항 전체를 다시 채점(scoreDiagnostic)
 *       → 처음 진단과 같은 기준(20점 만점·영역 5점)으로 비교할 수 있다.
 */

export const CONFIRM_PER_AREA = 1

/** 0 이상 1 미만 난수 함수(rng)로 배열 섞기 — 원본은 그대로 */
export function shuffle(list, rng = Math.random) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 처음 진단 기록이 지금 문항과 맞는지 (문항이 바뀌었으면 처음 답을 쓸 수 없다) */
export function canRetake(data, diagnosis) {
  return Boolean(diagnosis?.answers) && diagnosis.version === data.schemaVersion
}

/**
 * 다시 풀 문제와 순서 정하기
 * @returns { ids: 문항ID[] (섞인 순서), optionOrder: { [문항ID]: 원래 보기 번호[] (섞인 순서) }, mode }
 *   mode: 'retake'  틀린 문제 + 확인 문제
 *         'all'     처음에 다 맞혔거나 처음 기록을 쓸 수 없어서 전체 문항
 */
export function planCheckup(data, diagnosis, rng = Math.random) {
  const { questions, scoring } = data
  let ids
  let mode = 'retake'

  if (!canRetake(data, diagnosis)) {
    ids = questions.map((q) => q.id)
    mode = 'all'
  } else {
    const wasCorrect = (q) => diagnosis.answers[q.id]?.correct === true
    const wrong = questions.filter((q) => !wasCorrect(q))
    if (wrong.length === 0) {
      ids = questions.map((q) => q.id)
      mode = 'all'
    } else {
      const confirm = scoring.areas.flatMap((area) =>
        shuffle(questions.filter((q) => q.area === area && wasCorrect(q)), rng).slice(0, CONFIRM_PER_AREA),
      )
      ids = [...wrong, ...confirm].map((q) => q.id)
    }
  }

  const byId = new Map(questions.map((q) => [q.id, q]))
  const ordered = shuffle(ids, rng)
  const optionOrder = Object.fromEntries(
    ordered.map((id) => [id, shuffle(byId.get(id).options.map((o) => o.no), rng)]),
  )
  return { ids: ordered, optionOrder, mode }
}

/** 별점 1~3 — 에피소드 별점과 같은 기준(gameRules STARS)으로 이번에 푼 문제 정답률 */
export function checkupStars(percent) {
  if (percent >= STARS.THREE_AT) return 3
  if (percent >= STARS.TWO_AT) return 2
  return 1
}

/**
 * 채점
 * @param retakeAnswers { [문항ID]: 원래 보기 번호(1~4) } — 화면에서 섞인 보기를 골라도 원래 번호로 저장한다
 * @returns {
 *   full:  scoreDiagnostic 결과 (처음 답 + 새 답으로 15문항 전체) → 레이더·막대·형·추천 단계에 그대로 사용
 *   ids, correct, percent, stars,
 *   overcome:   처음엔 틀렸는데 이번에 맞힌 문항ID
 *   slipped:    처음엔 맞혔는데 이번에 틀린 문항ID (확인 문제)
 *   stillWrong: 처음에도 이번에도 틀린 문항ID
 *   wrongNow:   이번에 틀린 문제의 해설 데이터 (DiagnosisReview에 그대로 넘김)
 * }
 */
export function scoreCheckup(data, diagnosis, plan, retakeAnswers = {}) {
  const base = canRetake(data, diagnosis)
    ? Object.fromEntries(Object.entries(diagnosis.answers).map(([id, a]) => [id, a.choice]))
    : {}
  const merged = { ...base }
  plan.ids.forEach((id) => {
    merged[id] = retakeAnswers[id] ?? null
  })
  const full = scoreDiagnostic(data, merged)

  const nowCorrect = (id) => full.items.find((i) => i.id === id).correct
  const before = (id) => diagnosis?.answers?.[id]?.correct === true
  const correct = plan.ids.filter(nowCorrect)
  const percent = plan.ids.length ? Math.round((correct.length / plan.ids.length) * 100) : 0
  const idSet = new Set(plan.ids)

  return {
    full,
    ids: plan.ids,
    mode: plan.mode,
    correct,
    percent,
    stars: checkupStars(percent),
    overcome: plan.ids.filter((id) => !before(id) && nowCorrect(id)),
    slipped: plan.ids.filter((id) => before(id) && !nowCorrect(id)),
    stillWrong: plan.ids.filter((id) => !before(id) && !nowCorrect(id)),
    wrongNow: full.wrongAnswers.filter((w) => idSet.has(w.id)),
  }
}
