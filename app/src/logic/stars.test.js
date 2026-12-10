import { test } from 'node:test'
import assert from 'node:assert/strict'
import { episodePassCheck, starsForEpisode } from './result.js'

const r = (correctCount, writingMet = 3) => ({ correctCount, questionCount: 3, writingMet, writingTotal: 3 })

test('에피소드 별점 = 맞힌 객관식 개수', () => {
  assert.equal(starsForEpisode(r(3)), 3)
  assert.equal(starsForEpisode(r(2)), 2)
  assert.equal(starsForEpisode(r(1)), 1)
  assert.equal(starsForEpisode(r(0)), 0)
})

test('통과: 객관식 모두 정답 + 글쓰기 기준 2개 이상, AI 평가 대기 중이면 통과 아님', () => {
  assert.equal(episodePassCheck(r(3, 2), { feedback: {} }).passed, true)
  assert.equal(episodePassCheck(r(2, 3), { feedback: {} }).passed, false)
  assert.equal(episodePassCheck(r(3, 1), { feedback: {} }).passed, false)
  assert.equal(episodePassCheck(r(3, 3), { feedback: { pending: true } }).passed, false)
  const c = episodePassCheck(r(2, 1), { feedback: {} })
  assert.deepEqual([c.quizPassed, c.writingPassed], [false, false])
})
