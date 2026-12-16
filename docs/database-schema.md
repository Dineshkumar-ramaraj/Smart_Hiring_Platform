# Database Architecture — Hybrid PostgreSQL + MongoDB

## 1. Hybrid Database Strategy

| Store | Engine & ODM/ORM | Role | Source of Truth? |
|---|---|---|---|
| **Primary Relational DB** | PostgreSQL + Prisma ORM | Users, profiles, subscriptions, progress, resumes, interviews, questions, answers, evaluations, coding problems/submissions/tests, reports, sessions | **Yes** |
| **Secondary Document DB** | MongoDB + Mongoose ODM | AI interaction telemetry, interview context snapshots, conversation history snapshots, LLM generation diagnostics & retry logs | **No** (Optional / Non-critical) |

### Core Rules
1. Only `server/` (Express) connects to PostgreSQL and MongoDB.
2. `ai-service/` (FastAPI) and `client/` (React) never connect to either database.
3. No distributed transactions across PostgreSQL and MongoDB.
4. Core interview, evaluation, coding, and reporting flows succeed even if MongoDB is temporarily unavailable (MongoDB writes are wrapped in resilient non-fatal handlers).
5. PostgreSQL uses `JSONB` for flexible structured results attached to relational entities (`analysis`, `dimensionScores`, `sampleTestCases`, `categoryScores`, `recommendations`).

---

## 2. PostgreSQL Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o| Profile : has
    User ||--o| Subscription : has
    User ||--o| UserProgress : tracks
    User ||--o{ UserSession : owns
    User ||--o{ Resume : uploads
    User ||--o{ Interview : takes
    User ||--o{ InterviewAnswer : submits
    User ||--o{ CodingSubmission : submits
    User ||--o{ InterviewReport : receives

    Resume ||--o{ Interview : informs
    Interview ||--o{ InterviewQuestion : contains
    Interview ||--o{ InterviewAnswer : collects
    Interview ||--o{ CodingSubmission : includes
    Interview ||--o| InterviewReport : generates

    InterviewQuestion ||--o| InterviewAnswer : answered_by
    InterviewAnswer ||--o| AnswerEvaluation : evaluated_by

    CodingProblem ||--o{ CodingSubmission : receives
    CodingSubmission ||--o{ TestResult : produces

    User {
        uuid id PK
        string name
        string email UK
        string passwordHash
        string role
        datetime createdAt
        datetime updatedAt
    }

    Profile {
        uuid id PK
        uuid userId FK,UK
        enum experienceLevel
        string[] preferredRoles
        string[] technicalSkills
        string bio
        jsonb interviewPreferences
        datetime updatedAt
    }

    UserSession {
        uuid id PK
        uuid userId FK
        string tokenId UK
        string userAgent
        string ipAddress
        datetime expiresAt
        datetime revokedAt
        datetime createdAt
    }

    Subscription {
        uuid id PK
        uuid userId FK,UK
        enum plan
        enum status
        int aiCreditsRemaining
        datetime currentPeriodEnd
    }

    UserProgress {
        uuid id PK
        uuid userId FK,UK
        int totalInterviews
        int completedInterviews
        float averageScore
        int codingSubmissionsCount
        int codingPassedCount
        jsonb skillStats
        int streakDays
        datetime lastPracticeAt
    }

    Resume {
        uuid id PK
        uuid userId FK
        string originalFileName
        string storageKey
        string mimeType
        int fileSize
        text extractedText
        jsonb analysis
        enum status
        datetime createdAt
    }

    Interview {
        uuid id PK
        uuid userId FK
        uuid resumeId FK
        string title
        string jobRole
        string interviewType
        enum experienceLevel
        enum difficulty
        string[] technologies
        int duration
        int totalQuestions
        enum interviewMode
        boolean useResume
        enum status
        int currentQuestionOrder
        float overallScore
        datetime startedAt
        datetime completedAt
    }

    InterviewQuestion {
        uuid id PK
        uuid interviewId FK
        text question
        string category
        enum difficulty
        string questionType
        string[] expectedConcepts
        int order
        boolean isFollowUp
        enum status
        datetime createdAt
    }

    InterviewAnswer {
        uuid id PK
        uuid questionId FK,UK
        uuid interviewId FK
        uuid userId FK
        text answerText
        enum answerMode
        datetime submittedAt
    }

    AnswerEvaluation {
        uuid id PK
        uuid answerId FK,UK
        float overallScore
        jsonb dimensionScores
        string[] strengths
        string[] weaknesses
        string[] missingConcepts
        string[] incorrectStatements
        string[] suggestions
        text improvedAnswer
        string[] followUpSuggestions
        datetime createdAt
    }

    CodingProblem {
        uuid id PK
        string slug UK
        string title
        text description
        enum difficulty
        string category
        string[] supportedLanguages
        jsonb sampleTestCases
        jsonb hiddenTestCases
        string[] constraints
        jsonb starterCode
    }

    CodingSubmission {
        uuid id PK
        uuid userId FK
        uuid problemId FK
        uuid interviewId FK
        string language
        text sourceCode
        enum executionStatus
        int passedCount
        int totalCount
        jsonb evaluation
        datetime submittedAt
    }

    TestResult {
        uuid id PK
        uuid submissionId FK
        int testCaseIndex
        boolean isHidden
        string status
        text stdout
        text stderr
        text compileOutput
        float executionTime
        int memoryUsed
        boolean passed
    }

    InterviewReport {
        uuid id PK
        uuid userId FK
        uuid interviewId FK,UK
        float overallScore
        jsonb categoryScores
        string[] strengths
        string[] weaknesses
        string[] missingConcepts
        jsonb recommendations
        string[] recommendedTopics
        jsonb learningRoadmap
        text summary
        datetime generatedAt
    }
```

---

## 3. MongoDB Collection Design

All MongoDB models live in `server/src/models/mongo/` and enforce schema validation, timestamps, and TTL retention policies where appropriate. Passwords, JWTs, and unnecessary PII are strictly prohibited.

### 3.1 `ai_interactions` (`AIInteraction`)
Tracks AI provider usage, prompt versions, latency, and token metrics.
- `userId` (String, indexed)
- `interviewId` (String, optional, indexed)
- `taskType` (Enum: `RESUME_PARSE`, `QUESTION_GEN`, `ANSWER_EVAL`, `CODE_REVIEW`, `REPORT_GEN`)
- `provider` (String)
- `model` (String)
- `promptVersion` (String)
- `tokenUsage` (`{ promptTokens, completionTokens, totalTokens }`)
- `processingTimeMs` (Number)
- `status` (Enum: `SUCCESS`, `FAILED`, `RETRY_EXHAUSTED`)
- `createdAt` (Date, TTL index: 90 days)

### 3.2 `interview_contexts` (`InterviewContext`)
Stores rolling context snapshots used to keep AI follow-up questions coherent without duplicating official relational answers.
- `userId` (String, indexed)
- `interviewId` (String, indexed)
- `contextVersion` (Number)
- `resumeContext` (Mixed — compact summary/skills excerpt)
- `conversationContext` (Mixed — adaptive difficulty & topic coverage state)
- `previousQuestionSummary` ([String])
- `createdAt`, `updatedAt` (Timestamps, TTL index on `updatedAt`: 180 days)

### 3.3 `conversation_histories` (`ConversationHistory`)
Stores sequential message turns for a live interview session.
- `userId` (String, indexed)
- `interviewId` (String, unique index)
- `messages` (`[{ role: 'ai' | 'user' | 'system', content: String, questionOrder: Number, timestamp: Date }]`)
- `metadata` (Mixed)
- `createdAt`, `updatedAt`

### 3.4 `ai_generation_logs` (`AIGenerationLog`)
Diagnostics for retries, timeouts, and schema validation failures (redacted of secrets/PII).
- `taskType` (String, indexed)
- `provider` (String)
- `model` (String)
- `requestMetadata` (Mixed)
- `responseMetadata` (Mixed)
- `retryCount` (Number)
- `processingTimeMs` (Number)
- `errorMetadata` (`{ code, message, statusCode }`)
- `createdAt` (Date, TTL index: 30 days)
