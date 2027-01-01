# Sport Control

Persoonlijke krachttraining-PWA. Belofte: app openen, op Start tikken, trainen. Een set volgens plan kost precies één tik.
Gebruik: telefoon, in de sportschool, één hand, weinig aandacht, soms geen internet.

## Commando's

| Doel | Commando |
|---|---|
| Ontwikkelen | `npm run dev` |
| Alles controleren | `npm run check` (typecheck, lint, unit, openbare build, fotocontrole) |
| Hoofdflows | `npm run e2e` (bouwt en test tegen de productiebuild) |
| Openbare build | `npm run build` (nooit externe foto's) |
| Privébuild | `npm run build:prive` (downloadt foto's, zet `VITE_PRIVATE_MEDIA=true`, bouwt naar `dist-prive/`) |
| Icoon en opstartschermen | `npm run assets` |
| 3D-figuur en beelden | `sh tools/beelden/maak.sh [id]` |

## Plan en stand

1. [x] Project, ontwerpsysteem, lichaam-SVG, datamodel
2. [x] Oefenbibliotheek en beeld
3. [x] Trainingslogica met tests
4. [x] Onboarding, Vandaag, trainingsscherm
5. [x] Schema, Voortgang, Profiel
6. [x] Offline, installeren, back-up, afwerking

## Structuur

- `src/engine/` pure functies zonder React, Dexie of klok (tijd komt als argument binnen). Getest in `tests/`.
- `src/data/` `exercises.ts` (bibliotheek), `equipment.ts`, `db.ts` (Dexie), `repo.ts` (enige toegang tot opslag), `actions.ts` (engine en opslag samen), `hooks.ts`.
- `src/i18n/nl.ts` alle interfaceteksten. De engine geeft redenen terug als code met parameters; `nl.ts` maakt er tekst van.
- `src/ui/` bouwstenen, `src/screens/` schermen.
- `public/oefeningen/` eigen beelden (`-0`, `-1`, `-t`) en 3D-bewegingen (`.bin`), gemaakt met `tools/beelden/`.
- `private-media/` externe foto's, staat in `.gitignore`.
- `ai-intelligence-center/` een aparte app met eigen `package.json`, regels en README. Hoort niet bij Sport Control; ESLint en Tailwind slaan de map over.

## Technische regels

- React, TypeScript strict, Vite, Tailwind CSS, Motion. Dexie met versienummers: een schemawijziging is altijd een nieuwe `version(n)` met `upgrade`, en ook een stap in `migrateBackup`.
- Schermen lezen en schrijven nooit rechtstreeks via Dexie, altijd via de repository.
- Geen account, server, sociale functies, voeding, AI-chat, betalingen of servermeldingen.
- Nederlands, kg, komma als decimaalteken, week begint maandag. Geen teksten los in componenten.
- Geen placeholders of nepknoppen. Wat zichtbaar is, werkt.
- Externe foto's alleen via `VITE_PRIVATE_MEDIA=true`. `check:public` bewaakt dat de openbare build ze niet bevat.
- Testdata (8 weken) bestaat alleen in `e2e/`, nooit in de app.

## Ontwerpregels

- Rust en precisie, sportschoolenergie, lef in typografie. Geen logo's, slogans, lettertypes of nagemaakte schermen van bestaande merken.
- Kleur: basis `#000000`, vlakken `#111113` en `#1C1C1F`, tekst `#F5F5F2`, gedempt `#98989F`, accent `#FF4B1F` met zwarte tekst. Accent alleen voor hoofdactie, actieve spieren en records. Alleen donker.
- Archivo Variable, zelf gehost. Titels en cijfers breed en zwaar, tekst normaal, `tabular-nums`. Gewicht en herhalingen minimaal 64 px.
- Beeld tot aan de rand, veel lege ruimte, één hoofdactie per scherm. Geen kaartjes in kaartjes, randen om alles, paarse gradients, glas of emoji.
- Beweging 150 tot 300 ms. `prefers-reduced-motion` respecteren. Een record krijgt één groot moment.
- Tikvlak minimaal 48 px, hoofdacties onderin, niets alleen via een veeg, veilige zones van de iPhone.
- WCAG AA, labels voor schermlezers, nooit betekenis door kleur alleen.
- Toon kort en direct: "Set klaar", "Nieuw record", "Rust 1:30". Geen motivatiekreten, geen schuldgevoel.

## Trainingsregels

- Spiergroepen (wens van de gebruiker, alleen deze acht, in deze volgorde): borst, schouders, biceps, triceps, rug, benen, billen, buik.
- Indeling: 1-3 dagen full body A/B/C; 4 Boven/Onder x2; 5 Boven/Onder/Push/Pull/Benen; 6-7 Push/Pull/Benen x2.
- Doorlopende rij: gemiste training schuift door, niets valt weg, geen verwijt.
- 10-20 sets per spiergroep per week is het doel; alleen waarschuwen ver buiten bereik.
- Alleen oefeningen die kunnen met de apparaten (alle benodigde tegelijk). Oefeningen staan per spiergroep bij elkaar (wens van de gebruiker); de groep met de zwaarste oefening eerst, buik achteraan. Binnen een groep samengesteld eerst, kuiten achteraan. Geen twee bijna gelijke in één training, tenzij de gebruiker meer oefeningen vraagt dan er verschillende bewegingen zijn; nooit twee keer dezelfde.
- Hoofdoefeningen blijven 6 weken; aanvullende verschillen per training.
- Vervang geeft 3 alternatieven: alleen vandaag, altijd, nooit meer tonen.
- Standaard 3 sets. Samengesteld 6-10 met 150 s rust, isolatie 10-15 met 75 s rust.
- Eerste keer: nooit een startgewicht verzinnen, vragen (ongeveer 2 herhalingen over).
- Omhoog: alle werksets op de bovengrens, kleinste stap erbij, terug naar de ondergrens.
- Gelijk: zelfde gewicht, 1 herhaling meer in totaal.
- Omlaag: twee keer op rij de ondergrens in de meeste sets gemist, ongeveer 10% lager.
- Stilstand: 4 trainingen op rij geen verbetering, lichtere week of andere oefening voorstellen; gebruiker beslist.
- 14 dagen of langer niet gedaan: ongeveer 10% lager.
- Stappen: halterstang 2,5; dumbbells 2 per hand; machine en kabel 5. Instelbaar. Altijd afronden op bestaand gewicht. Stang telt mee.
- Lichaamsgewicht: progressie in herhalingen, optioneel extra gewicht. Tijdoefeningen in seconden.
- Geschat 1RM `gewicht x (1 + herh / 30)`, alleen 1-12 herhalingen, altijd "geschat" noemen.
- Opwarmsets tellen nergens in mee.
- Elk advies heeft een korte reden.

## Eigen keuzes

- **Benen** is overal in de interface één spiergroep. Alleen het lichaamsbeeld en de oefenkeuze kennen `BodyPart` (quadriceps, hamstrings, kuiten); `groupOf` vertaalt. Benen krijgt standaard meer oefeningen (2 of 4) en twee hoofdoefeningen, zodat voor- en achterkant aan bod komen. Opslag versie 4 voegt oude keuzes samen (`migrate.ts`).
- **Billen** (wens van de gebruiker) is een eigen spiergroep naast benen, met heupstoot, opstap, kickback en abductie. Standaard 1 oefening, want beenoefeningen trainen billen ook. Opslag versie 6 haalt ze uit benen zonder oefeningen toe te voegen of weg te halen (`splitGlutes`).
- **Full body raakt niet elke spier elke keer**, dat past niet in een uur. A, B en C dekken samen alles; borst, rug en benen komen steeds terug.
- **Standaardduur** is de kortste keuze vanaf 60 minuten waar het schema in past, zodat de standaardkeuzes altijd passen.
- **Rij als lijst**: `program.queue` is een draaiende lijst. Een afgeronde training gaat naar achteren; al het andere houdt zijn plek.
- **Voorrang adviezen**: zelf ingevuld gewicht, eerste keer, lange pauze, omhoog, omlaag, stilstand, gelijk.
- **Stilstand** telt vanaf de laatste gewichtsverlaging. Een keuze bij stilstand zet de teller terug. Een lichtere week telt niet mee als trainingshistorie voor het advies erna.
- **Werkgewicht** is het gewicht waarmee de meeste werksets zijn gedaan; bij gelijkspel het zwaarste.
- **Lichaamsgewicht op de bovengrens**: doel gaat 1 herhaling per set verder; extra gewicht blijft de keuze van de gebruiker. Met extra gewicht gelden de gewone regels.
- **Weerstandsbanden** hebben geen kg maar een sterkte van 1 tot 5. Ze tellen niet mee in volume en 1RM.
- **Volume** telt per hand dubbel, en per kant dubbel. Eigen lichaamsgewicht telt niet mee, extra gewicht wel.
- **Sets per spier**: primair telt 1, secundair een half, per spiergroep hooguit één keer per set.
- **Na 6 weken** stelt Schema nieuwe hoofdoefeningen voor; de gebruiker beslist.
- **Records**: de eerste training van een oefening is het ijkpunt en geeft geen record. Per oefening hooguit één groot moment per training.
- **Wijzigen van dagen, apparaten of aantallen** bouwt het schema opnieuw op, met behoud van hoofdoefeningen die nog kunnen. Bij eigen aanpassingen vraagt de app eerst bevestiging.
- **Privé en openbaar gescheiden**: de privébuild staat in `dist-prive/`, zodat `dist/` altijd veilig te publiceren is.
- **Online via Vercel** (wens van de gebruiker): elke push naar `claude/wizardly-babbage-e87cgy` staat vanzelf live, en zijn telefoon neemt de nieuwe versie direct over. Hij wil dat elke afgeronde wijziging meteen gepusht wordt; draai dus eerst `npm run check` en `npm run e2e`. De app kijkt bij elk openen en elk kwartier, en herlaadt zelf (`App.tsx`), nooit tijdens een training, in de vragen of met een open venster.
- **Ook via GitHub Pages** (`.github/workflows/pages.yml`), alleen de openbare build. De repository is openbaar bedoeld: nooit externe foto's, sleutels of persoonlijke gegevens committen.
- **Volgorde van de vragen** (wens van de gebruiker, `Onboarding.tsx`): 1 hoe vaak per week (1 tot 7) en per training de spiergroepen, zonder voorstel; de week staat er van maandag tot en met zondag (wens van de gebruiker), trainingen worden gelijk verdeeld vanaf maandag en elke dag is te wijzigen; 2 oefeningen, sets en herhalingen per spiergroep; 3 waar je traint; 4 het plan met gewicht per oefening. Apparaten staan voor gewicht, omdat ze de oefeningen bepalen. Ervaring en maximale duur staan alleen in Profiel. "Maak een nieuw plan" in Profiel (`#/plan`) stelt dezelfde vragen opnieuw en bewaart de resultaten.
- **Spiergroepen per dag**: `profile.dayMuscles`. Zo'n training hoort bij een vaste dag en schuift niet vanzelf door; wat gemist is, staat 6 dagen onder "Nog open" en is daar ook te verschuiven. Met "App kiest" in Profiel (`null`) geldt de indeling en doorlopende rij hierboven.
- **Koppen per spiergroep** (`MuscleGroups`): Vandaag, de dag in Schema, de gewichten, het overzicht in de training en het resultaat tonen per spiergroep de oefeningen. Verplaatsen aan de rand van een groep verplaatst de hele groep. Opslag versie 5 zet oude schema's zo klaar.
- **Vervangen met één tik** (wens van de gebruiker, `useSwap.tsx`): de knop naast elke oefening op Vandaag en in een dag van Schema zet er direct de volgende passende oefening neer (`nextExercise`, vaste kring per spier), met "Terug" in de melding. Geldt voortaan voor die trainingsdag, niet voor andere dagen. Vervang met drie keuzes (vandaag, altijd, nooit) blijft in het oefenblad en tijdens de training.
- **Logo** (wens van de gebruiker): een schuine halter met oranje schijven, `src/ui/logo.svg`. App-icoon, opstartschermen en beginscherm komen uit dat ene bestand; na een wijziging `npm run assets`.
- **Week van maandag tot en met zondag** (wens van de gebruiker): Schema toont een kalenderweek. Is er deze week niets meer te doen, dan opent de volgende week. Een gemiste training blijft als "Nog open" op zijn eigen dag staan.
- **Oefeningen in 3D** (wens van de gebruiker, `Figure.tsx`, `figure3d.ts`): elke oefening heeft een eigen 3D-figuur die de beweging voordoet, anatomisch zoals in een spieratlas (wens van de gebruiker): grijze spieren met vezels, wit peesweefsel, zwarte broek, actieve spieren rood, helpende lichter, op een licht vlak (`--color-paper`). Eigen ontwerp, nooit beelden van anderen. Opzij vegen draait, de knop ook. Eigen WebGL2 zonder bibliotheek. Een nieuwe oefening krijgt een houding in `tools/beelden/poses.py`; `tests/media.test.ts` bewaakt dat er niets ontbreekt. Ook de kleine beelden in lijsten bewegen (wens van de gebruiker); die delen één WebGL-toneel (`addSmallFigure`). Bij minder beweging staan lijsten stil en start het grote beeld met de afspeelknop. Zonder WebGL staan begin en eind er als beeld.
- **Slepen** (wens van de gebruiker, `useDayDrag.ts`): elke training heeft een greep. Neerzetten wisselt de twee dagen, eenmalig (`swapDates`); de melding biedt "Elke week" en "Terug". Een gemiste training schuift door in plaats van te wisselen. Tikken op de greep opent `MoveSheet`, dus slepen is nooit de enige weg.
- **Dagplanning** (wens van de gebruiker, `DayPlan`): Schema heeft Week en Dag. Dag toont een strook met zeven dagen en alle oefeningen van die dag met sets, herhalingen en gewicht.
- **Gewichten** (wens van de gebruiker, `Weights.tsx`): eigen tabblad met groei per oefening, eerste tegen laatste training in de periode (`growthOf`). Zonder gewicht tellen herhalingen of seconden; een lichtere week telt niet mee.
- **Gedaan** (wens van de gebruiker, `LogExercise.tsx`): in het blad van een oefening vul je na afloop per set kg en herhalingen in (wens van de gebruiker; een set zonder eigen waarde neemt de vorige over) en tik je op Gedaan (`completeExercise`). Dat start zo nodig de training; na de laatste oefening volgt afronden. Per set invullen via Start blijft bestaan. Alleen vandaag of bij een gemiste training.
- **Stap per tik** (wens van de gebruiker, `StepChoice.tsx`): per oefening 0,5 kg, 1 kg of de gewone stap, onthouden in `prefs.entryStep`. Geldt alleen voor plus en min bij het invullen; adviezen en opwarmgewicht blijven rekenen met `loadSteps`. Een ingevuld startgewicht rondt af op 0,5 kg.
- **Verschuiven** (`MoveSheet.tsx`): vanuit Vandaag, elke rij in Schema en Nog open. "Alleen deze keer" gaat via `dayOverrides`; een bezette dag schuift door naar de eerste vrije dag. "Elke week" wisselt de weekdagen in profiel en schema (`swapWeekdays`, `swapProgramDays`), met behoud van oefeningen. Een training telt eerst voor de laatste gemiste keer, anders voor de eerstvolgende (`usedDates`).
- **Aantallen** (wens van de gebruiker): tot 10 oefeningen per spiergroep, tot 20 sets, herhalingen praktisch onbegrensd (`MAX_REPS`). Tik op het getal om het in te typen.
- **Sets en herhalingen**: `profile.goals` per spiergroep, een vast aantal zoals 3 x 10. Een instelling per oefening gaat voor; tijdoefeningen nemen alleen de sets over. Zonder doel gelden de standaarden hierboven. Bij een vast aantal telt een set pas als gemist bij meer dan 2 herhalingen te weinig.
- **Zelf ingevuld gewicht**: `prefs.startWeight` met `startAt`, afgerond op een bestaand gewicht. Geldt tot er een nieuwer resultaat is. Leeg laten mag; dan vraagt de app het bij de eerste set.
- **Lage schermen** (tot 720 px hoog) tonen in de training geen techniekpunten naast het beeld; die staan onder Techniek.
- **Zin bovenaan Voortgang** kiest liever een samengestelde oefening dan een isolatieoefening.
- **TypeScript 5.9** in plaats van 7, omdat typescript-eslint 7 nog niet ondersteunt. Playwright staat vast op 1.63 vanwege de browser in de ontwikkelomgeving.
