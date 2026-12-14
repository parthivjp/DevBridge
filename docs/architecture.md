```mermaid
flowchart LR
  Browser["Next.js web app"]
  API["Express REST API"]
  Socket["Socket.io server"]
  Supabase["Supabase Auth and PostgreSQL"]

  Browser -->|"HTTPS / JWT"| API
  Browser <-->|"Socket.io / JWT"| Socket
  Browser <-->|"WebRTC SDP + ICE"| Socket
  API -->|"Supabase admin client"| Supabase
  Socket -->|"repositories"| Supabase
```
