import { increment, serverTimestamp, updateDoc } from 'firebase/firestore'
import { userDoc } from './userService'

/**
 * 간단한 수준 진단 저장 · 권장 창 상태
 * - 처음 진단(users.diagnosis)은 비교 기준이라 건드리지 않는다.
 * - 가장 최근 결과만 users.lastCheckup 에 덮어쓰고, 횟수는 checkupCount 로 센다.
 * - 이야기 완독 후 권장 창: users.checkupPrompts.{storyId} = 'done' | 'dismissed' → 다시 띄우지 않음
 * 기존 보안 규칙(users 본인 문서 update)으로 저장되므로 firestore.rules 수정 불필요.
 */

/** @param record 저장할 결과, @param storyId 완독 리포트에서 왔으면 그 이야기 ID (권장 창을 다시 안 띄움) */
export function saveCheckup(uid, record, storyId = null) {
  const data = {
    lastCheckup: { ...record, completedAt: serverTimestamp() },
    checkupCount: increment(1),
    updatedAt: serverTimestamp(),
  }
  if (storyId) data[`checkupPrompts.${storyId}`] = 'done'
  return updateDoc(userDoc(uid), data)
}

/** 권장 창에서 "다음에 할게요" */
export function dismissCheckupPrompt(uid, storyId) {
  return updateDoc(userDoc(uid), {
    [`checkupPrompts.${storyId}`]: 'dismissed',
    updatedAt: serverTimestamp(),
  })
}
