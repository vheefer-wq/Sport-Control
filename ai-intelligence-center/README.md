# AI Intelligence Center

Persoonlijke AI-kennisomgeving: modellen, nieuws, leren en toepassingen, elke ochtend bijgewerkt. Aparte app, los van Sport Control in dezelfde repository.

## Online zetten

Dit kan vanaf je telefoon, in de browser.

1. **Database en inloggen.** Maak een project op [supabase.com](https://supabase.com). Ga naar Authentication, Users, Add user en maak je eigen account met een sterk wachtwoord. Zet bij Authentication, Sign In / Providers nieuwe aanmeldingen uit.
2. **App.** Kies op [vercel.com](https://vercel.com) Add New, Project en deze repository. Zet **Root Directory** op `ai-intelligence-center` en kies bij de projectinstellingen de juiste branch als Production Branch.
3. **Instellingen.** Voeg in Vercel bij Environment Variables toe:

| Naam | Waarde | Nodig |
|---|---|---|
| `DATABASE_URL` | Supabase, Connect, Transaction pooler | verplicht |
| `SUPABASE_URL` | Supabase, project-URL | verplicht |
| `SUPABASE_ANON_KEY` | Supabase, de anon of publishable key | verplicht |
| `ALLOWED_EMAILS` | je eigen e-mailadres | verplicht |
| `CRON_SECRET` | zelf verzonnen, minstens 32 tekens | verplicht |
| `AI_API_KEY` | sleutel van Anthropic of OpenAI | aanbevolen |
| `AI_PROVIDER`, `AI_MODEL`, `AI_BASE_URL`, `AI_MAX_ITEMS` | zie `.env.example` | optioneel |
| `ARTIFICIAL_ANALYSIS_API_KEY` | voor benchmarks en snelheid | optioneel |
| `BRAVE_SEARCH_API_KEY` | voor zoeken bij eigen onderwerpen | optioneel |
| `DATABASE_CA_CERT` | certificaat van Supabase, voor controle van de server | optioneel |

4. Start een nieuwe deployment, log in en tik op **Nu synchroniseren**. De tabellen worden bij het eerste bezoek vanzelf gemaakt.

Zet sleutels nooit in de code of in een chat, alleen in Vercel.

## Zonder AI-sleutel

Nieuws, modellen, prijzen, vergelijken, filters en de basisvragen werken. Uit staan: Nederlandse samenvattingen, nieuwe vragen en kansen uit het nieuws, de vooruitblik en beoordeling door AI. Open vragen beoordeel je dan zelf met een voorbeeldantwoord.

## Lokaal

`npm install`, `npm run dev`. Zonder instellingen draait de app met een ingebouwde database in `.data/` en zonder inloggen. In productie is dat uitgeschakeld.

| Doel | Commando |
|---|---|
| Alles controleren | `npm run check` |
| Hoofdflows | `E2E_DATABASE_URL=postgres://... npm run e2e` (lege, lokale database, na `npm run build`) |
| Synchroniseren | `npm run sync` |
| Tabellen bijwerken | `npm run db:migrate` |

## Meer lezen

[Projectplan](docs/projectplan.md) · [Architectuur](docs/architectuur.md) · [Database](docs/database.md) · [Externe diensten en kosten](docs/diensten.md)
