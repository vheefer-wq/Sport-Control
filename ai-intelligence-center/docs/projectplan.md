# Projectplan

**Doel:** in een paar minuten per dag weten wat er echt verandert in AI, wat je ermee kunt, en er elke dag iets van leren.

**Uitgangspunten:** elke bewering heeft een bron en datum. Wat niet bekend is, heet onbekend. Oordeel en voorspelling zijn als zodanig herkenbaar. Een bron die niet werkt, levert een foutmelding op en nooit een verzonnen bericht.

## Fasen

| Fase | Inhoud | Stand |
|---|---|---|
| 1 Fundament | project, database, inloggen, navigatie, modellen, favorieten, filters, handmatig synchroniseren | gebouwd |
| 2 Intelligence | bronnen, dagelijkse synchronisatie, ontdubbelen, Nederlandse kaarten, briefing, onderwerpen | gebouwd |
| 3 Academy | vragen, herhaling, niveaus, praktijkcases, kennisdashboard, AI Expert Challenge | gebouwd |
| 4 Opportunities | kansen, modellen vergelijken, Wat moet ik gebruiken? | gebouwd |
| 5 Optimalisatie | AI Radar, kennisgraaf, limieten, foutmeldingen, tests | gebouwd |
| Extra | ChatGPT en OpenAI, met eigen filters, modelgroepen en vergelijking met concurrenten | gebouwd |

## Waar staat wat

| Onderdeel | Plek |
|---|---|
| Dashboard, Daily AI Briefing, Today's AI Opportunity, leerdoel | `/` |
| AI Model Radar, vergelijken, advies, ChatGPT en concurrenten | `/modellen` |
| Nieuws, ChatGPT en OpenAI, AI Radar, kansen, kennisgraaf | `/nieuws` |
| Dagelijkse vragen, praktijk, mijn kennis | `/academy` |
| Interesses, onderwerpen, bronnen, synchronisatie, foutmeldingen | `/instellingen` |

## Bewust niet gebouwd

- **Pushmeldingen.** Nieuw nieuws staat als aantal bij Nieuws.
- **Automatisch bijwerken van de platformvergelijking.** Abonnementen en functies van ChatGPT, Claude, Gemini, Grok en Perplexity zijn met de hand gecontroleerd en hebben een datum. Ze staan in `src/seed/base.ts`. Nieuws erover komt wel dagelijks binnen.
- **Oordeel over gebruiksgemak.** Dat is niet objectief te meten.
