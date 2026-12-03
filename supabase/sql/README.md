# supabase/sql — 코드가 안내하는 `step*.sql` 파일들 (2026-12-03 적음)

앱 코드의 경고·안내 글에 `supabase/sql/step8_feedback.sql`처럼 이 폴더의 파일 이름이 나옵니다. 그런데 **이 파일들은 이 폴더에 없습니다.**

- 원본 레포(stenotalk) 시절에 운영 SQL Editor에서 손으로 실행하고, 파일로는 남기지 않은 것입니다. 원본 레포에도 없습니다.
- 클론2(`dofmvcvulvxzeclvvfoi`)에서는 같은 표·칸·함수를 `supabase/clone/NNN_*.sql`로 다시 만들어 두었습니다.
- 그래서 안내 글에 이 이름이 나오면 아래 표에서 **클론2에서는 어느 파일인지** 찾으면 됩니다.

2026-12-03에 클론2에서 아래 표·칸·함수가 **모두 있는 것을 읽기만 해서 확인**했습니다. 지금 클론2에서는 이 안내 글이 나올 일이 없어야 합니다. 나온다면 DB가 바뀌었거나 다른 DB에 연결된 것입니다.

| 안내 글의 파일 이름 | 만드는 것 (코드가 쓰는 것) | 안내 글이 나오는 곳 | 클론2에서 만든 파일 |
|---|---|---|---|
| `step3_question_spoken.sql` | `questions.q_spoken`(질문을 말하는 투로 바꾼 글) | `js/10` `toSpokenQuestion` 주석 | `012_ai_voice.sql` |
| `step5_dialog.sql` | `interview_records.mode`, `interview_answers.kind` | `js/09` 면접 기록 저장 | `005_student_activity.sql` |
| `step5b_activity.sql` | `activity_log`, `user_presence` 표 | `js/06` 접속 기록 | `005_student_activity.sql` (권한은 `007`·`043`·`044`) |
| `step5b_access_until.sql` | `profiles.access_until` | `js/14` 학생 정보 저장 | `001_profiles.sql` |
| `step5b_privacy_consent.sql` | `profiles.privacy_agreed_at` | `js/15` 가입 | `001_profiles.sql` |
| `step6_voice_bank.sql` | `voice_lines` 표, `app_settings` 표(AI 스위치), `profiles.ai_override` | `js/10` 음성 은행·AI 스위치, `js/14` | `012_ai_voice.sql`, `001_profiles.sql` |
| `step7_ai_usage_limit.sql` | `profiles.ai_bonus`, `ai_usage` 표, `ai_usage_try`·`ai_usage_status`·`ai_usage_admin_summary` 함수 | `js/10`·`js/11`·`js/14`, 서버 함수 `grade-answer`·`followup-question`·`rewrite-answer` 주석 | `012_ai_voice.sql`, `001_profiles.sql` |
| `step8_feedback.sql` | `feedback` 표(의견·문제 보내기) | `js/06` | `005_student_activity.sql` |
| `step12_cv_text.sql` | `user_resumes.cv_text` | `js/06` 이력서 저장 | `005_student_activity.sql` |
| `step14_intro_coach.sql` | `intro_coach_try` 함수, `ai_coach_usage` 표 | 서버 함수 `intro-coach` 주석 | `012_ai_voice.sql` |
| `step16_set_review.sql` | `interview_records.set_review` | `js/09` 면접 기록 저장 | `005_student_activity.sql` |
| `step25_practice_visits.sql` | `practice_visits` 표 | `js/06` | `033_practice_visits.sql` (권한은 `044`) |
| `2026-09-17_backend_features.sql` | `user_resumes` 표, `profiles.status` | `js/06` 자기소개서 저장, `js/14` | `005_student_activity.sql`, `001_profiles.sql`·`007_roles.sql` |
| `2026-09-17_add_phone.sql` | `profiles.phone` | `js/14`, `js/15` | `001_profiles.sql`, `031_admin_missing.sql` |

## 안내 글을 고치지 않은 까닭

- 이 글들은 칸이 없을 때 그 칸만 빼고 저장하는 대신 동작(예: `js/09` 면접 기록 저장)과 한 덩어리로 붙어 있습니다. 잘 작동하는 저장 부분을 건드리지 않으려고 글은 그대로 두고, 이 표로 이어 줍니다.
- 운영 ZAVAPASS로 옮길 때도 운영에는 이미 원래 `step*.sql`이 실행되어 있으므로 안내 글이 맞습니다.

## 무엇이 없어서 새로 만들어야 하면

이 폴더에 `step*.sql`을 새로 만들지 않습니다. `supabase/clone/README.md`대로 `supabase/clone/NNN_이름.sql`(다음 번호)을 만들고, 사용자가 클론2 SQL Editor에서 실행합니다.
