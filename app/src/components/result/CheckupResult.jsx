import { TopBar } from '../AppChrome'
import { toSkills } from '../../logic/diagnostic'
import SkillBars from './SkillBars'
import DiagnosisReview from './DiagnosisReview'
import ShareButton from '../ShareButton'
import { shareMessages } from '../../utils/share'
import catSheet from '../../assets/figma/cat-sheet.png'

/** skills { vocab: { correct, total }, ... } → 획득 점수 합 */
const sumPoints = (skills) => Object.values(skills ?? {}).reduce((n, s) => n + (s?.correct ?? 0), 0)

/**
 * 간단한 수준 진단 결과 — 에피소드 "학습 완료!" 화면과 같은 모양
 * 캐릭터 · 진단 완료! · 별 · 극복 문구 · [점수 변화][추천 단계] 카드 · 접는 상세 · [다음 버튼][공유]
 *
 * @param checkup   logic/checkup.js의 scoreCheckup 결과
 * @param diagnosis 처음 진단 기록 (profile.diagnosis)
 * @param primary   { label, action } 큰 버튼 (다음 이야기 / 홈으로)
 * @param onHome    홈으로
 */
export default function CheckupResult({ checkup, diagnosis, name, primary, onHome, saving, error }) {
  const { full, stars, overcome, slipped, stillWrong, ids, correct, mode, wrongNow } = checkup
  const before = diagnosis?.skills ? sumPoints(diagnosis.skills) : null
  const after = full.total.earned
  const diff = before === null ? null : after - before
  const wrongBefore = overcome.length + stillWrong.length
  const levelBefore = diagnosis?.startLevel ?? null
  const levelAfter = full.startLevel.id

  const headline =
    mode === 'all'
      ? `${ids.length}문제 중 ${correct.length}문제를 맞혔어요!`
      : wrongBefore === 0
        ? '확인 문제를 풀었어요!'
        : `틀렸던 ${wrongBefore}문제 중 ${overcome.length}문제를 극복했어요!`

  return (
    <div className="screen done-page">
      <TopBar title="" close onBack={onHome} />

      <div className="done-art" aria-hidden="true">
        <img src={catSheet} alt="" />
      </div>

      <h1 className="done-title">진단 완료!</h1>
      <p className="stars done-stars" aria-label={`별 3개 중 ${stars}개`}>
        {[1, 2, 3].map((n) => (
          <span key={n} className={n <= stars ? 'star on' : 'star'} aria-hidden="true">
            ★
          </span>
        ))}
      </p>

      <p className="done-pill">
        {name} 님의 수준 진단
        <br />
        {headline}
      </p>

      <div className="done-cards">
        <div className="done-card">
          <span className="done-card-title">문해력 점수</span>
          <span className="done-card-value">
            {before === null ? `${after}점` : `${before} → ${after}점`}
          </span>
        </div>
        <div className="done-card">
          <span className="done-card-title">추천 단계</span>
          <span className="done-card-value">
            {levelBefore && levelBefore !== levelAfter ? `Lv.${levelBefore} → Lv.${levelAfter}` : `Lv.${levelAfter}`}
          </span>
        </div>
      </div>

      <div className="done-extra">
        {diff !== null && (
          <p className="result-summary">
            {diff > 0
              ? `처음 진단보다 ${diff}점 올랐어요! 🎉`
              : diff === 0
                ? '처음 진단과 같은 점수예요. 꾸준히 하면 올라가요.'
                : '처음보다 조금 내려갔어요. 약한 영역부터 다시 연습해 봐요.'}
          </p>
        )}
        {slipped.length > 0 && (
          <p className="result-summary">처음에 맞혔던 문제 중 {slipped.length}개를 이번엔 놓쳤어요. 해설을 확인해 보세요.</p>
        )}

        <details className="result-fold">
          <summary>영역별 처음과 비교</summary>
          <SkillBars skills={toSkills(full)} compare={diagnosis?.skills ? { label: '처음 진단', skills: diagnosis.skills } : undefined} />
        </details>

        {wrongNow.length > 0 && (
          <details className="result-fold">
            <summary>
              이번에 틀린 문제 다시 보기 <span className="count">{wrongNow.length}</span>
            </summary>
            <DiagnosisReview wrong={wrongNow} />
          </details>
        )}

        {saving && <p className="result-summary">결과를 저장하는 중…</p>}
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
      </div>

      <div className="done-actions">
        <button type="button" className="btn btn-primary" onClick={primary.action}>
          {primary.label}
        </button>
        <ShareButton className="btn btn-light" text={shareMessages.checkup(name, before ?? after, after)} />
      </div>
    </div>
  )
}

