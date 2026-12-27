# Sport Control

Persoonlijke krachttraining-app. Werkt offline, zonder account. Alles blijft op het toestel.

## Starten

Nodig: Node 22 of nieuwer.

```
npm install
npm run dev
```

Open het adres dat verschijnt. Installeren en offline gebruik werken alleen met een build via HTTPS (of `localhost`).

## Bouwen

| Versie | Commando | Map |
|---|---|---|
| Openbaar, zonder foto's | `npm run build` | `dist/` |
| Privé, met foto's | `npm run build:prive` | `dist-prive/` |

Bekijken: `npm run preview` of `npm run preview:prive`.

## Online zetten

Dit gaat via GitHub Pages, gratis bij een openbare repository. Eenmalig: Settings, Pages, Source op GitHub Actions. Daarna zet elke push de nieuwe versie online (`.github/workflows/pages.yml`).

Een andere host met HTTPS kan ook: plaats daar de inhoud van `dist/`. Er is geen server nodig.

`dist-prive/` bevat externe foto's. Zet die alleen achter een inlog of wachtwoord van je host, nooit op een openbaar adres.

Een update publiceer je op hetzelfde adres. Een ander adres betekent een lege app: de gegevens horen bij het adres.

## Op je telefoon

- **iPhone:** open het adres in Safari, tik op Deel, dan Zet op beginscherm. Doe dit voor je de vragen invult: Safari en de geïnstalleerde app bewaren hun gegevens apart.
- **Android:** open het adres in Chrome, menu, App installeren.

Open de app één keer met internet. Daarna werkt alles in vliegtuigstand.

Maak af en toe een back-up via Profiel. Verwijder je de app, dan zijn de gegevens weg.

## Controleren

`npm run check` en `npm run e2e`.
