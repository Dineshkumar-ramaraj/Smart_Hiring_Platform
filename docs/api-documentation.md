# API Contract Documentation

## 1. Standard Express Response Envelope

### Success
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {}
}
```

### Failure
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "email", "message": "Invalid email format" }
  ]
}
```

---

## 2. Express Public & Protected API (`/api`)

### Health
- `GET /api/health` — Returns `{ service, status, databases: { postgres, mongo }, aiService }`.

### Authentication (`/api/auth`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register account (`name`, `email`, `password`, `confirmPassword`), sets httpOnly JWT cookie |
| `POST` | `/api/auth/login` | Public | Authenticate credentials, creates `UserSession`, sets httpOnly JWT cookie |
| `POST` | `/api/auth/logout` | Protected | Revokes current `UserSession` and clears auth cookie |
| `GET` | `/api/auth/me` | Protected | Returns authenticated user + profile summary |

### Resumes (`/api/resumes`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/resumes` | Protected | Multipart PDF upload (`file`), validates magic bytes & size, extracts text, saves privately |
| `GET` | `/api/resumes` | Protected | List user's resumes (paginated) |
| `GET` | `/api/resumes/:id` | Protected | Fetch resume metadata, extracted text preview, and analysis (owner-checked) |
| `DELETE` | `/api/resumes/:id` | Protected | Delete private stored file and PostgreSQL record |
| `POST` | `/api/resumes/:id/analyze` | Protected | Calls FastAPI `/ai/resume/parse`, saves structured JSON analysis |

### Interviews (`/api/interviews`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/interviews` | Protected | Create interview configuration |
| `GET` | `/api/interviews` | Protected | List/search/filter user's interviews (`role`, `difficulty`, `status`, `from`, `to`, `page`, `limit`) |
| `GET` | `/api/interviews/:id` | Protected | Get full interview session with questions, answers, and evaluations |
| `POST` | `/api/interviews/:id/start` | Protected | Mark interview `IN_PROGRESS` and initialize context |
| `GET` | `/api/interviews/:id/questions/stream` | Protected | SSE stream relaying FastAPI-generated next question |
| `POST` | `/api/interviews/:id/answers` | Protected | Idempotent answer submission (`questionId`, `answerText`, `answerMode`), triggers AI evaluation |
| `POST` | `/api/interviews/:id/finish` | Protected | Finalizes interview, computes aggregates, generates/persists `InterviewReport` |
| `GET` | `/api/interviews/:id/report` | Protected | Retrieves persisted `InterviewReport` |

### Coding Practice (`/api/code`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/code/problems` | Protected | List coding problems (difficulty/category filters, excludes `hiddenTestCases`) |
| `GET` | `/api/code/problems/:id` | Protected | Get coding problem details + `sampleTestCases` only |
| `POST` | `/api/code/run` | Protected | Execute code via Judge0 against `sampleTestCases` |
| `POST` | `/api/code/submit` | Protected | Execute via Judge0 against `hiddenTestCases`, store submission + `TestResult`s, request AI code review |
| `GET` | `/api/code/submissions/:id` | Protected | Fetch submission status, safe test summary (never raw hidden input/expected output), and AI review |

### Analytics (`/api/analytics`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/analytics/overview` | Protected | Real DB metrics for Dashboard (totals, average score, coding accuracy, recent interviews, empty-state safe) |
| `GET` | `/api/analytics/performance` | Protected | Time-series score trends & category breakdowns |
| `GET` | `/api/analytics/skills` | Protected | Strong/weak skills and learning recommendations |

### Profile & Settings (`/api/profile`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/profile` | Protected | Get user + profile + active sessions |
| `PATCH` | `/api/profile` | Protected | Update name, experienceLevel, preferredRoles, technicalSkills, interviewPreferences |
| `PATCH` | `/api/profile/password` | Protected | Verify current password and update bcrypt hash |
| `DELETE` | `/api/profile` | Protected | Delete user account and owned resources |

---

## 3. FastAPI Internal AI API (`/ai`)

All `/ai/*` routes require `X-Internal-Secret: <AI_INTERNAL_SECRET>` and validate payloads with Pydantic v2.

| Method | Endpoint | Input | Output |
|---|---|---|---|
| `GET` | `/health` | None | `{ status, service, provider, model }` |
| `POST` | `/ai/resume/parse` | `extracted_text`, `target_role?` | `skills`, `programming_languages`, `frameworks`, `tools`, `projects`, `education`, `work_experience`, `strengths`, `missing_skills`, `summary` |
| `POST` | `/ai/interview/question` | `job_role`, `interview_type`, `difficulty`, `resume_context?`, `previous_questions`, `previous_answers`, `current_question_number`, `total_questions`, `technologies` | `question`, `category`, `difficulty`, `expected_concepts`, `question_type`, `is_follow_up` |
| `POST` | `/ai/interview/question/stream` | Same as above | SSE stream (`event: token`, `event: complete`, `event: error`) |
| `POST` | `/ai/interview/evaluate` | `question`, `expected_concepts`, `user_answer`, `job_role`, `interview_type`, `difficulty` | `overall_score`, `dimension_scores`, `strengths`, `weaknesses`, `missing_concepts`, `incorrect_statements`, `suggestions`, `improved_answer`, `follow_up_suggestions` |
| `POST` | `/ai/code/review` | `problem_description`, `language`, `source_code`, `verified_test_results`, `execution_metadata` | `code_quality_score`, `correctness_analysis`, `time_complexity`, `space_complexity`, `bugs`, `optimization_suggestions`, `best_practices`, `improved_approach`, `follow_up_questions` |
| `POST` | `/ai/report/generate` | `interview_metadata`, `questions`, `answers`, `evaluations`, `coding_results` | `overall_score`, `category_scores`, `strengths`, `weaknesses`, `missing_concepts`, `recommendations`, `recommended_topics`, `learning_roadmap`, `summary` |
