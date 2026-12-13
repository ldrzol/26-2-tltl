import { Link } from 'react-router-dom'
import catSheet from '../assets/figma/cat-sheet.png'

/**
 * 이야기 완독 후 "수준 진단 권장" 창 — 출석체크 완료 창과 같은 카드 모양
 * 거절("다음에 할게요")하면 이 이야기에 대해서는 다시 띄우지 않는다. 진단은 설정에서 언제든 할 수 있다.
 * @param storyTitle 완독한 이야기 제목
 * @param storyId    결과 화면의 "다음 이야기" 버튼용 (/checkup?story=)
 * @param onDismiss  다음에 할게요
 */
export default function CheckupPrompt({ storyTitle, storyId, onDismiss }) {
  return (
    <div className="reward-overlay">
      <div className="reward-card" role="dialog" aria-labelledby="checkup-prompt-title">
        <span className="attendance-art reward-art" aria-hidden="true">
          <img src={catSheet} alt="" />
        </span>
        <h2 id="checkup-prompt-title" className="reward-title">
          「{storyTitle}」 완독!
        </h2>
        <p className="reward-hint">
          처음 진단에서 틀렸던 문제를 다시 풀어 보고
          <br />
          실력이 얼마나 늘었는지 확인해 볼까요? (3분 정도)
        </p>
        <Link viewTransition to={`/checkup?story=${storyId}`} className="btn btn-primary btn-block">
          수준 진단 하러 가기
        </Link>
        <button type="button" className="btn btn-light btn-block" onClick={onDismiss}>
          다음에 할게요
        </button>
      </div>
    </div>
  )
}
