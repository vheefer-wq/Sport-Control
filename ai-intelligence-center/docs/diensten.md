# Externe diensten en kosten

| Dienst | Waarvoor | Sleutel |
|---|---|---|
| Supabase | database en inloggen | ja |
| Vercel | hosting en planner | account |
| models.dev | modellen, mogelijkheden, prijzen | nee |
| OpenRouter, modellenlijst | modellen, context, prijzen | nee |
| Hugging Face, modellenlijst | populaire open modellen | nee |
| Anthropic of OpenAI-compatibel | uitleg, vragen, beoordeling, advies | ja, aanbevolen |
| Artificial Analysis | onafhankelijke benchmarks en snelheid | ja, optioneel |
| Brave Search | nieuws bij eigen onderwerpen | ja, optioneel |

De nieuwsbronnen staan in `src/seed/base.ts` en in de app bij Instellingen, Bronnen, met de laatste leestijd en eventuele fout. Sommige websites laten geen automatische lezers toe. De app omzeilt dat niet en toont de fout.

Getest met echte gegevens op 1 januari 2027: 850 modellen van 158 aanbieders en 21 van de 27 bronnen. xAI weigerde automatische verzoeken (status 403). Niet getest, omdat de ontwikkelomgeving ze blokkeerde: NVIDIA, AWS, Meta AI, MarkTechPost en Artificial Analysis. Ook de AI-uitleg met een echte sleutel, Artificial Analysis-benchmarks en Brave Search zijn nog niet met echte gegevens getest.

## Kosten van de AI

Standaard gaan hooguit 15 berichten per dag door `claude-opus-5-6` ($4 per miljoen invoertokens, $20 per miljoen uitvoertokens, stand december 2026). Dat is naar schatting $0,60 tot $0,80 per dag, dus ongeveer $20 tot $25 per maand inclusief vragen en vooruitblik. Het is een schatting, geen meting. Stel in je account bij de aanbieder een maandlimiet in.

Goedkoper: `AI_MODEL=claude-sonnet-5-6` ($2 / $10) of `AI_MODEL=claude-haiku-5-5` ($0,10 / $0,50), of een lager `AI_MAX_ITEMS`. Beoordelingen, advies en uitleg op aanvraag komen er per keer bij.

Let op: `claude-opus-5-6` vereist dat Anthropic gegevens 30 dagen bewaart. Weigert het model een verzoek, dan neemt automatisch een ander Claude-model het over.
