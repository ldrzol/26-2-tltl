# 간단한 수준 진단 · SNS 공유

> MVP Should 기능 "간단한 수준 진단"과 Could 기능 "SNS 공유".
> 수정 전 원본 4개는 `_backup_before_checkup/` 폴더에 있다.

## 1. 동작

**수준 진단 (오답 재도전형)**
1. 이야기의 에피소드를 모두 끝내고 완독 리포트에 들어가면 **권장 창**이 뜬다.
   - [수준 진단 하러 가기] → `/checkup?story=이야기ID`
   - [다음에 할게요] → 이 이야기에 대해서는 다시 안 뜸 (`users.checkupPrompts.{storyId} = 'dismissed'`)
   - 진단을 끝내도 다시 안 뜸 (`'done'`)
2. **설정 > 학습 > 수준 진단**에서는 언제든 할 수 있다.
3. 출제: 초기 진단에서 **틀린 문제 전부 + 맞힌 문제 영역마다 1개**(확인용). **문제 순서와 보기 순서를 모두 섞는다.**
   - 처음에 다 맞혔거나 진단 문항 버전이 바뀌었으면 전체 15문항을 섞어서 낸다.
   - 새로고침해도 같은 문제·같은 보기 순서로 이어서 풀 수 있다(sessionStorage).
4. 결과 화면은 에피소드 "학습 완료!"와 같은 모양: 캐릭터 · **진단 완료!** · 별 1~3개(이번에 푼 문제 정답률, 에피소드와 같은 기준 80%/60%) · "틀렸던 N문제 중 M문제를 극복했어요!" · [문해력 점수 처음 → 지금] [추천 단계] 카드 · 영역별 비교 · 이번에 틀린 문제 해설 · [다음 이야기: ○○] (마지막 이야기면 [학습 계속하기]) · [공유하기]
5. 점수: 다시 푼 문제는 새 답, 안 푼 문제는 처음 답으로 15문항 전체를 다시 채점 → 처음 진단과 같은 20점 기준으로 비교.

**SNS 공유**: 휴대폰은 기본 공유 창(카카오톡·인스타 등), PC는 문구+링크 복사. 링크는 앱 첫 화면 주소(결과 페이지는 로그인한 본인만 볼 수 있어서). 완독 리포트와 수준 진단 결과에 버튼이 있다.

## 2. 파일

| 파일 | 상태 | 역할 |
|---|---|---|
| `app/src/logic/checkup.js` | 새 파일 | 출제(`planCheckup`) · 섞기 · 채점(`scoreCheckup`) · 별점 — Firebase 없이 계산만 |
| `app/src/logic/checkup.test.js` | 새 파일 | 테스트 7개 (`cd app && node --test src/logic/*.test.js`) |
| `app/src/pages/CheckupPage.jsx` | 새 파일 | `/checkup` 화면 |
| `app/src/components/result/CheckupResult.jsx` | 새 파일 | 결과 화면 (에피소드 완료 화면 모양) |
| `app/src/components/CheckupPrompt.jsx` | 새 파일 | 완독 후 권장 창 (출석체크 완료 창 모양) |
| `app/src/services/checkupService.js` | 새 파일 | 결과 저장 · 권장 창 거절 저장 |
| `app/src/utils/share.js` | 새 파일 | `shareText()` · 공유 문구 `shareMessages` |
| `app/src/components/ShareButton.jsx` | 새 파일 | 공유 버튼 |
| `app/src/App.jsx` | 수정 | `/checkup` 라우트 (레벨 1 이상) |
| `app/src/pages/StoryReportPage.jsx` | 수정 | 완독 시 공유 버튼 + 권장 창 |
| `app/src/pages/SettingsPage.jsx` | 수정 | "학습 > 수준 진단" 메뉴 |
| `app/src/services/settingsService.js` | 수정 | 학습 기록 초기화 때 수준 진단 기록도 지움 |

## 3. 저장 구조 (`users/{uid}`)

| 필드 | 타입 | 설명 |
|---|---|---|
| `lastCheckup` | map | 최근 수준 진단. `diagnosis`와 같은 모양(`skills`, `grades`, `type`, `weakestSkill`, `startLevel`, `answers`, `errorTags`) + `total`, `retake { mode, ids, overcome, slipped, stars }`, `storyId`, `completedAt` |
| `checkupCount` | number | 수준 진단 횟수 |
| `checkupPrompts` | map | `{ [storyId]: 'done' \| 'dismissed' }` 완독 후 권장 창을 다시 띄우지 않기 위한 기록 |

처음 진단(`diagnosis`)은 비교 기준이라 바꾸지 않는다. 기존 보안 규칙(본인 문서 update)으로 저장되므로 `firestore.rules`는 그대로.

## 4. 확인 · 남은 일

- [ ] 휴대폰에서 춘향전 5화 완료 → 완독 리포트 → 권장 창 → 진단 → 결과 → 다음 이야기 흐름 확인
- [ ] [다음에 할게요] 후 리포트를 다시 열었을 때 창이 안 뜨는지, 설정 메뉴로는 들어가지는지
- [ ] 공유: HTTPS 배포 주소에서 휴대폰(공유 창)·PC(링크 복사) 확인
- 확장 아이디어: 에피소드 퀴즈에서 틀린 문제(`progress.lastAnswers`)도 출제에 섞기, 진단 결과의 추천 단계로 다음 학습 난이도 조정(4차 TRIZ "시간의 분리" 개선안)
