import { starsForEpisode } from '../../logic/result'
import { getStory } from '../../content'
import { TopBar } from '../AppChrome'
import { WrongAnswers, WritingReview } from './AnswerReview'
import catSheet from '../../assets/figma/cat-sheet.png'

/**
 * 통과하지 못했을 때 결과 화면 — "학습 완료!" 화면과 같은 모양
 * 캐릭터 · 아쉬워요! · 별(맞힌 객관식 개수) · [객관식][글쓰기] 카드 · 틀린 문제 · 글쓰기 피드백 · [무료로 재도전]
 *
 * @param episode content/index.js의 getEpisode 결과
 * @param result  logic/result.js의 aggregateEpisode 결과
 * @param check   logic/result.js의 episodePassCheck 결과 { quizPassed, writingPassed }
 * @param writing { text, feedback } 글쓰기 답안과 AI 피드백
 * @param onRetry 무료로 재도전 (처음부터, 답안 초기화)
 * @param onExit  작품 목록으로
 */
export default function EpisodeFailResult({ episode, result, check, writing, busy, error, onRetry, onExit }) {
  const stars = starsForEpisode(result)
  const story = getStory(episode.storyId)
  const epNo = story ? story.episodeIds.indexOf(episode.episodeId) + 1 : null
  const pending = writing?.feedback?.pending === true

  return (
    <div className="screen done-page">
      <TopBar title="" close onBack={onExit} />

      <div className="done-art" aria-hidden="true">
        <img src={catSheet} alt="" />
      </div>

      <h1 className="done-title">아쉬워요!</h1>
      <p className="stars done-stars" aria-label={`별 3개 중 ${stars}개`}>
        {[1, 2, 3].map((n) => (
          <span key={n} className={n <= stars ? 'star on' : 'star'} aria-hidden="true">
            ★
          </span>
        ))}
      </p>

      <p className="done-pill">
        {episode.storyTitle} {epNo}화 {episode.title}
        <br />
        통과까지 조금 남았어요
      </p>

      <div className="done-cards">
        <div className="done-card">
          <span className="done-card-title">객관식 {check.quizPassed ? '✅' : '❌'}</span>
          <span className="done-card-value">
            {result.correctCount}/{result.questionCount}
          </span>
          <span className="done-card-note">모두 맞혀야 통과</span>
        </div>
        <div className="done-card">
          <span className="done-card-title">글쓰기 {check.writingPassed ? '✅' : '❌'}</span>
          <span className="done-card-value">
            {result.writingMet}/{result.writingTotal}
          </span>
          <span className="done-card-note">{pending ? 'AI 평가 대기 중' : '기준 2개 이상 충족'}</span>
        </div>
      </div>

      <div className="done-extra">
        {result.wrong.length > 0 && (
          <details className="result-fold" open>
            <summary>
              틀린 문제 다시 보기 <span className="count">{result.wrong.length}</span>
            </summary>
            <WrongAnswers wrong={result.wrong} />
          </details>
        )}

        {episode.writing && (
          <details className="result-fold" open={!check.writingPassed}>
            <summary>글쓰기 피드백</summary>
            <WritingReview writing={episode.writing} text={writing?.text} feedback={writing?.feedback} />
          </details>
        )}

        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
      </div>

      <div className="done-actions">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={onRetry}>
          무료로 재도전
        </button>
        <button type="button" className="btn btn-light" onClick={onExit}>
          작품 목록으로
        </button>
      </div>
    </div>
  )
}
