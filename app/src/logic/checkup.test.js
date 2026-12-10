import { test } from 'node:test'
import assert from 'node:assert/strict'
import data from '../content/diagnostic.json' with { type: 'json' }
import { buildDiagnosisRecord, scoreDiagnostic } from './diagnostic.js'
import { CONFIRM_PER_AREA, checkupStars, planCheckup, scoreCheckup, shuffle } from './checkup.js'

const key = Object.fromEntries(data.questions.map((q) => [q.id, q.answer]))
const wrongOf = (id) => (key[id] % 4) + 1

// 고정 난수 (테스트 결과가 매번 같도록)
function seeded(seed = 1) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}

// 처음 진단: 앞 5문항만 틀린 사람
const firstWrong = data.questions.slice(0, 5).map((q) => q.id)
const firstAnswers = Object.fromEntries(data.questions.map((q) => [q.id, firstWrong.includes(q.id) ? wrongOf(q.id) : key[q.id]]))
const diagnosis = buildDiagnosisRecord(data, scoreDiagnostic(data, firstAnswers))

test('shuffle: 원본을 바꾸지 않고 같은 원소를 돌려준다', () => {
  const a = [1, 2, 3, 4, 5]
  const b = shuffle(a, seeded(3))
  assert.deepEqual(a, [1, 2, 3, 4, 5])
  assert.deepEqual([...b].sort(), a)
})

test('출제: 틀린 문제 전부 + 영역마다 맞힌 문제 1개, 보기 순서는 원래 번호 1~4의 순열', () => {
  const plan = planCheckup(data, diagnosis, seeded(7))
  assert.equal(plan.mode, 'retake')
  firstWrong.forEach((id) => assert.ok(plan.ids.includes(id)))
  assert.equal(plan.ids.length, firstWrong.length + data.scoring.areas.length * CONFIRM_PER_AREA)
  assert.equal(new Set(plan.ids).size, plan.ids.length)
  plan.ids.forEach((id) => assert.deepEqual([...plan.optionOrder[id]].sort(), [1, 2, 3, 4]))
})

test('처음에 다 맞혔으면 전체 문항', () => {
  const perfect = buildDiagnosisRecord(data, scoreDiagnostic(data, key))
  const plan = planCheckup(data, perfect, seeded(2))
  assert.equal(plan.mode, 'all')
  assert.equal(plan.ids.length, data.questions.length)
})

test('문항 버전이 다르면 처음 답을 쓰지 않고 전체 문항', () => {
  const plan = planCheckup(data, { ...diagnosis, version: 999 }, seeded(2))
  assert.equal(plan.mode, 'all')
})

test('채점: 이번에 다 맞히면 별 3개, 처음 오답은 모두 극복, 전체 점수는 만점', () => {
  const plan = planCheckup(data, diagnosis, seeded(5))
  const r = scoreCheckup(data, diagnosis, plan, Object.fromEntries(plan.ids.map((id) => [id, key[id]])))
  assert.equal(r.percent, 100)
  assert.equal(r.stars, 3)
  assert.deepEqual([...r.overcome].sort(), [...firstWrong].sort())
  assert.equal(r.slipped.length, 0)
  assert.equal(r.full.total.earned, 20)
  assert.equal(r.wrongNow.length, 0)
})

test('채점: 확인 문제를 틀리면 slipped, 점수는 처음보다 내려간다', () => {
  const plan = planCheckup(data, diagnosis, seeded(5))
  const confirmIds = plan.ids.filter((id) => !firstWrong.includes(id))
  const answers = Object.fromEntries(plan.ids.map((id) => [id, firstWrong.includes(id) ? wrongOf(id) : wrongOf(id)]))
  const r = scoreCheckup(data, diagnosis, plan, answers)
  const firstTotal = scoreDiagnostic(data, firstAnswers).total.earned
  assert.deepEqual([...r.slipped].sort(), [...confirmIds].sort())
  assert.ok(r.full.total.earned < firstTotal)
  assert.equal(r.stars, 1)
  assert.equal(r.wrongNow.length, plan.ids.length)
})

test('별점 기준은 에피소드와 같다', () => {
  assert.equal(checkupStars(80), 3)
  assert.equal(checkupStars(60), 2)
  assert.equal(checkupStars(59), 1)
})
