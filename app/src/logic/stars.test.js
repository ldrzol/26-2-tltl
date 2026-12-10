import { test } from 'node:test'
import assert from 'node:assert/strict'
import { starsForTries } from './result.js'

test('에피소드 별점: 한 번에 통과 3개, 두 번째 2개, 세 번째부터 1개', () => {
  assert.equal(starsForTries(), 3)
  assert.equal(starsForTries(1), 3)
  assert.equal(starsForTries(2), 2)
  assert.equal(starsForTries(3), 1)
  assert.equal(starsForTries(10), 1)
})
