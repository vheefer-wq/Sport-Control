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

De app is een map met losse bestanden. Zet de inhoud van `dist/` op een host met HTTPS, bijvoorbeeld Cloudflare Pages of Netlify (map slepen is genoeg, er is geen server nodig).

Met Netlify gaat het vanzelf: koppel de GitHub-repository, `netlify.toml` bevat de instellingen. Elke push naar de gekozen branch wordt dan een update.

`dist-prive/` bevat externe foto's. Zet die alleen achter een inlog of wachtwoord van je host, nooit op een openbaar adres.

Een update publiceer je op hetzelfde adres. Een ander adres betekent een lege app: de gegevens horen bij het adres.

## Op je telefoon

- **iPhone:** open het adres in Safari, tik op Deel, dan Zet op beginscherm. Doe dit voor je de vragen invult: Safari en de geïnstalleerde app bewaren hun gegevens apart.
- **Android:** open het adres in Chrome, menu, App installeren.

Open de app één keer met internet. Daarna werkt alles in vliegtuigstand.

Maak af en toe een back-up via Profiel. Verwijder je de app, dan zijn de gegevens weg.

## Controleren

`npm run check` en `npm run e2e`.
