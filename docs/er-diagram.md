```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "has"
  PROFILES ||--o{ SESSIONS : "mentors"
  PROFILES o|--o{ SESSIONS : "students"
  SESSIONS ||--o{ MESSAGES : "contains"
  SESSIONS ||--o{ CODE_SNAPSHOTS : "has"
  PROFILES ||--o{ MESSAGES : "sends"
  PROFILES ||--o{ CODE_SNAPSHOTS : "updates"

  AUTH_USERS {
    uuid id PK
  }
  PROFILES {
    uuid id PK,FK
    text role
    text display_name
    timestamptz created_at
  }
  SESSIONS {
    uuid id PK
    uuid mentor_id FK
    uuid student_id FK
    text title
    text language
    text status
    text invite_token_hash
    timestamptz created_at
    timestamptz started_at
    timestamptz ended_at
    timestamptz expires_at
  }
  MESSAGES {
    uuid id PK
    uuid session_id FK
    uuid sender_id FK
    text type
    text content
    timestamptz created_at
  }
  CODE_SNAPSHOTS {
    uuid id PK
    uuid session_id FK
    text language
    text content
    uuid updated_by FK
    timestamptz created_at
  }
```
