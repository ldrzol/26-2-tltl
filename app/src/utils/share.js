/**
 * SNS 공유 (Web Share API)
 * - 휴대폰: 카카오톡·인스타그램·메시지 등을 고르는 기본 공유 창이 뜬다.
 * - 공유 창을 지원하지 않는 브라우저(주로 PC): 문구 + 링크를 클립보드에 복사한다.
 * - HTTPS(또는 localhost)에서, 버튼을 누른 직후에만 동작한다.
 *
 * @returns 'shared' | 'copied' | 'cancelled' | 'failed'
 */
export async function shareText({ title = '또랑또랑', text, url = window.location.origin }) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url })
      return 'shared'
    } catch (e) {
      // 사용자가 공유 창을 닫은 경우
      if (e?.name === 'AbortError') return 'cancelled'
      // 그 밖의 오류는 아래 복사로 넘어간다
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`)
    return 'copied'
  } catch {
    return 'failed'
  }
}

/** 공유 문구 모음 — 문구를 바꾸고 싶으면 여기만 고치면 된다 */
export const shareMessages = {
  storyDone: (storyTitle, name) => `${name} 님이 또랑또랑에서 「${storyTitle}」을(를) 완독했어요! 📚 나도 문해력 키우러 가기`,
  checkup: (name, before, after) =>
    after > before
      ? `${name} 님의 문해력 점수가 ${before}점 → ${after}점으로 올랐어요! 📈 또랑또랑에서 함께 해요`
      : `${name} 님이 또랑또랑에서 문해력 수준 진단을 마쳤어요! 📚 나도 해 보기`,
}
