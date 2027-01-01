# Architectuur

```mermaid
flowchart LR
  subgraph Bronnen
    C[Modelcatalogi: models.dev, OpenRouter, Hugging Face]
    N[RSS, nieuwspagina's, changelogs]
    B[Artificial Analysis, optioneel]
  end
  subgraph Vercel
    P[Planner 06:00] --> S[Synchronisatie]
    K[Knop Nu synchroniseren] --> S
    S --> V[1 Verzamelen] --> O[2 Ontdubbelen en koppelen] --> U[3 Nederlandse uitleg] --> D[4 Briefing, vragen, kansen]
    W[Schermen en API-routes]
  end
  C --> V
  N --> V
  B --> V
  U <--> A[AI: Anthropic of OpenAI-compatibel]
  D --> DB[(Postgres, Supabase)]
  W <--> DB
  T[Telefoon of computer] <--> W
  W <--> L[Supabase Auth]
```

## Lagen

- `src/core/` pure regels zonder server, React of klok: relevantie, ontdubbelen, leerniveaus, herhaling, catalogus, advies. Getest in `tests/`.
- `src/server/` database, ophalen, AI, inloggen en de synchronisatie in `sync/`.
- `src/seed/` aanbieders, onderwerpen, bronnen, lessen, vragen en kansen. Een wijziging wordt vanzelf ingelezen.
- `src/app/` schermen en API-routes, `src/ui/` bouwstenen.

## Synchronisatie

Vercel Cron roept `/api/cron/sync` drie keer aan (04:00, 05:00 en 06:00 UTC). De route kijkt naar de lokale tijd: pas vanaf 06:00 in Amsterdam en hooguit één geslaagde keer per dag. Zo klopt het in zomer- en wintertijd, en is er een herkansing. Op een gratis Vercel-abonnement kan de start binnen het uur schuiven.

Een unieke index zorgt dat er nooit twee tegelijk lopen. Een vastgelopen run wordt na enkele minuten vrijgegeven. Elke bron faalt los van de andere, en de fout is te zien bij Instellingen.

**Andere planner:** elke dienst die een adres kan aanroepen werkt, zoals Supabase `pg_cron` met `pg_net`, met de header `Authorization: Bearer <CRON_SECRET>`.

## Ontdubbelen en beoordelen

Berichten over dezelfde aankondiging worden één gebeurtenis, met de officiële bron als hoofdbron. Latere berichten over hetzelfde onderwerp worden een vervolg. Impact en relevantie volgen uit vaste regels; de redenen staan bij het bericht.

## Beveiliging

- Alle schermen en API-routes controleren de sessie en `ALLOWED_EMAILS`. De planner heeft een eigen geheim.
- Wijzigingen worden alleen geaccepteerd vanaf de eigen website. Er zijn limieten op inloggen, AI en synchroniseren.
- Sleutels staan alleen op de server. Row Level Security staat op alle tabellen aan zonder regels, zodat de openbare Supabase-sleutel geen gegevens kan lezen.
- Ophalen van adressen is beperkt tot openbare internetadressen, met grens aan grootte, diepte en tijd. `robots.txt` wordt gevolgd bij webpagina's.
- Brontekst gaat als materiaal naar de AI, nooit als opdracht, en het antwoord moet aan een vast schema voldoen.
- **TLS:** zonder `DATABASE_CA_CERT` is de databaseverbinding versleuteld, maar wordt het certificaat niet gecontroleerd. Zet hem voor volledige controle.
- **Bekend:** `npm audit` noemt meldingen in onderdelen van `cheerio` over extreem diep geneste pagina's. Er is nog geen passende nieuwe versie. De app weigert zulke pagina's voor ze gelezen worden.
