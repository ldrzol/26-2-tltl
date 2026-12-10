import { useState } from 'react'
import { shareText } from '../utils/share'

const FEEDBACK = {
  copied: '링크를 복사했어요. 원하는 곳에 붙여넣어 주세요.',
  failed: '공유하지 못했어요. 잠시 후 다시 시도해주세요.',
}

/**
 * 공유 버튼 — 이야기 완독 리포트, 수준 진단 결과 등에 붙여 쓴다.
 * @param text  공유 문구 (utils/share.js의 shareMessages 사용 권장)
 * @param label 버튼 글자
 */
export default function ShareButton({ text, label = '친구에게 공유하기', className = 'btn btn-light btn-lg' }) {
  const [status, setStatus] = useState(null)

  async function onClick() {
    setStatus(await shareText({ text }))
  }

  return (
    <>
      <button type="button" className={className} onClick={onClick}>
        📤 {label}
      </button>
      {FEEDBACK[status] && (
        <p className="result-summary" role="status">
          {FEEDBACK[status]}
        </p>
      )}
    </>
  )
}
