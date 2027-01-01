# Database

PostgreSQL. Het volledige schema staat in `supabase/migrations/`. Een wijziging is altijd een nieuw, genummerd bestand; de app voert het zelf één keer uit.

```mermaid
erDiagram
  providers ||--o{ ai_models : maakt
  ai_models ||--o{ model_capabilities : heeft
  ai_models ||--o{ model_benchmarks : heeft
  ai_models ||--o{ model_pricing : "prijs door de tijd"
  ai_models ||--o{ model_changes : geschiedenis
  news_sources ||--o{ news_articles : levert
  news_events ||--o{ news_articles : bundelt
  news_events ||--o{ event_topics : gaat_over
  news_topics ||--o{ event_topics : bevat
  news_events ||--o{ event_models : noemt
  ai_models ||--o{ event_models : genoemd_in
  learning_topics ||--o{ quiz_questions : bevat
  quiz_questions ||--o{ quiz_answers : krijgt
  quiz_questions ||--o{ review_schedule : herhaling
  learning_topics ||--o{ learning_progress : niveau
  practical_assignments ||--o{ assignment_submissions : krijgt
  user_settings ||--o{ daily_briefings : ontvangt
  opportunities ||--o{ daily_briefings : staat_in
```

| Groep | Tabellen |
|---|---|
| Modellen | `providers`, `ai_models`, `model_capabilities`, `model_benchmarks`, `model_pricing`, `model_changes`, `platform_features` |
| Nieuws | `news_sources`, `news_articles`, `news_events`, `news_topics`, `event_topics`, `event_models`, `event_reads` |
| Voorkeuren | `user_settings`, `user_model_preferences`, `user_provider_preferences`, `user_topic_preferences`, `user_source_preferences` |
| Leren | `learning_topics`, `quiz_questions`, `daily_quizzes`, `quiz_answers`, `learning_progress`, `review_schedule`, `practical_assignments`, `assignment_submissions` |
| Dagelijks | `opportunities`, `daily_briefings`, `radar_forecasts` |
| Beheer | `synchronization_logs`, `error_reports`, `rate_limits`, `app_meta`, `schema_migrations` |

Een nieuwe prijs is altijd een nieuwe rij, zodat de geschiedenis blijft bestaan. Modellen die uit de catalogi verdwijnen, worden gemarkeerd en niet verwijderd.

## Back-up

- Supabase maakt op betaalde abonnementen dagelijks een back-up.
- Zelf, op elk abonnement: `pg_dump "$DATABASE_URL" -Fc -f back-up.dump`. Gebruik hiervoor de Session pooler of de directe verbinding.
- Terugzetten in een leeg project: `pg_restore --no-owner -d "$DATABASE_URL" back-up.dump`.
