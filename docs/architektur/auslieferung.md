# Auslieferung: Dockerfile, nginx, CSP

Stand: 08.12.2026 · abgestimmt; GitHub Pages seit Sprint 8

Die App besteht nach dem Build nur aus statischen Dateien. Das Docker-Image ist
der empfohlene Betrieb für eigenes Hosting; dieselben Dateien laufen auf jedem
anderen Webserver. Jedes Release erscheint außerdem auf GitHub Pages
(Abschnitt 7, E20).

## 1. Reproduzierbarer Build

- Lockfile eingefroren (`pnpm install --frozen-lockfile`).
- Exakte Node-Version in `.nvmrc`, pnpm-Version im Feld `packageManager`.
- Basis-Images mit Digest gepinnt, nicht nur mit Tag.
- Später in der CI: zweimal bauen und die Hashes von `dist/` vergleichen.
- GitHub Actions baut das Image und veröffentlicht es in der GitHub Container
  Registry (`ghcr.io`), mit Commit und Lizenz als OCI-Labels.

## 2. Dockerfile (Entwurf)

```dockerfile
# Stufe 1: Build
FROM node:26-alpine@sha256:<digest> AS build
WORKDIR /src
RUN npm install -g pnpm@<exakt>          # Node 26 bringt kein Corepack mehr mit
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/core/package.json packages/core/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm --filter @pki-inspector/web build   # erzeugt auch security-headers.conf

# Stufe 2: Auslieferung, nur statische Dateien
FROM nginxinc/nginx-unprivileged:1.30.6-alpine@sha256:<digest>
COPY deploy/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/apps/web/dist/security-headers.conf /etc/nginx/security-headers.conf
COPY --from=build /src/apps/web/dist/site /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK CMD wget -q --spider http://127.0.0.1:8080/ || exit 1
LABEL org.opencontainers.image.licenses="Apache-2.0"
```

- Die Abhängigkeiten werden vor dem Quellcode kopiert, damit Docker die
  Installationsschicht wiederverwendet.
- Das Image wird für amd64 und arm64 gebaut. Pfade und Ablage des
  nginx-Snippets im Build legt die Umsetzung von Sprint 1 fest.
- Tags: Pull Requests bauen nur; `main` veröffentlicht `:main` und
  `:sha-<kurz>`; ein Git-Tag `vX.Y.Z` veröffentlicht `:X.Y.Z`, `:X.Y` und
  `:latest` (S-01-15).
- Das nginx-unprivileged-Image läuft laut Image-Doku ohne Root und lauscht auf
  Port 8080; Sprint 1 prüft das an der gewählten Version.
- Betrieb auch mit schreibgeschütztem Dateisystem:
  `docker run --read-only --tmpfs /tmp -p 8080:8080 pki-inspector`.
- `.dockerignore` schließt `node_modules`, `corpus/local`, `.git` und
  Testergebnisse aus.

## 3. nginx

- `server_tokens off`.
- Gehashte Dateien unter `/assets/`: `Cache-Control: public, max-age=31536000, immutable`.
- `index.html`: `Cache-Control: no-cache`, damit Updates sofort ankommen.
- Kein SPA-Fallback nötig, weil es keinen Router gibt (E13).
- `add_header` wird in nginx nicht vererbt, sobald ein `location`-Block eigene
  Header setzt. Deshalb bindet jeder `location`-Block
  `security-headers.conf` selbst ein. Der E2E-Test prüft die Header an
  `index.html` und an einer Datei unter `/assets/`.

## 4. Sicherheits-Header

| Header | Wert | Zweck |
| --- | --- | --- |
| `Content-Security-Policy` | siehe unten | Netzwerk, Skripte und Einbettung beschränken |
| `X-Content-Type-Options` | `nosniff` | keine MIME-Rateversuche |
| `Referrer-Policy` | `no-referrer` | keine Herkunft an Dritte |
| `Permissions-Policy` | alle nicht benötigten Funktionen aus, z. B. `camera=(), microphone=(), geolocation=(), usb=()` | Angriffsfläche klein halten |
| `Cross-Origin-Opener-Policy` | `same-origin` | Fenster von fremden Seiten trennen |
| `Cross-Origin-Resource-Policy` | `same-origin` | Dateien nicht in fremde Seiten einbetten |
| `X-Frame-Options` | `DENY` | für alte Browser, zusätzlich zu `frame-ancestors` |

`Strict-Transport-Security` setzt der TLS-Endpunkt davor, nicht der Container
(siehe Abschnitt 6).

### Content Security Policy

```
default-src 'none';
script-src 'self';
style-src 'self' 'sha256-38RhXrc7…' 'sha256-gYiS/BvZ…';
img-src 'self';
font-src 'self';
connect-src 'none';
worker-src 'self' blob:;
manifest-src 'self';
base-uri 'none';
form-action 'none';
frame-ancestors 'none';
object-src 'none'
```

- Der Worker wird von Vite als eigene Datei gebaut. Die App startet ihn aber
  aus einem winzigen `blob:`-Modul, das nur diese Datei importiert (S-08-11).
  Ein `blob:`-Worker erbt die CSP der Seite, auch die aus dem Meta-Tag. Ein
  Worker aus eigener URL bekäme nur die Header seiner Antwort und hätte auf
  einem Host ohne Header gar keine CSP. `'self'` in `worker-src` deckt die
  importierten Module: Ein Modul-Worker lädt seinen ganzen Modulgraphen unter
  `worker-src`. Ein E2E-Test lässt Seite und Worker mit und ohne Header eine
  Anfrage versuchen; beide werden blockiert.
- React setzt Inline-Styles über das CSSOM; das verträgt sich mit
  `style-src 'self'`.
- React Aria fügt zur Laufzeit zwei `<style>`-Elemente ein (`usePress`:
  `touch-action`; `usePreventScroll` auf mobilem WebKit: `overscroll-behavior`).
  Es unterstützt dafür nur Nonces, die statisches Hosting nicht bieten kann. Die
  CSP erlaubt deshalb genau diese zwei Texte per SHA-256-Hash, nie
  `'unsafe-inline'`. Ein Unit-Test prüft die Hashes, E2E-Tests in allen
  Browsern (auch mit iOS-Emulation) prüfen, dass kein anderer Inline-Style
  auftaucht (Ergebnis Sprint 1).
- Später nötig: `'wasm-unsafe-eval'` in `script-src` für zlint; eine eigene
  Richtlinie für den Service Worker der PWA (W3).

## 5. CSP auch ohne nginx

Header gelten nur, wenn dieser nginx ausliefert. Damit die Dateien ihre
Grundsicherung mitbringen, steht dieselbe CSP zusätzlich als
`<meta http-equiv="Content-Security-Policy">` in `index.html`. Meta-Tags
unterstützen alles außer `frame-ancestors`, `report-uri` und `sandbox`; der
Header bleibt deshalb die vollständige Fassung.

Header und Meta-Tag entstehen beim Build aus einer gemeinsamen Quelle, damit sie
nicht auseinanderlaufen. Ein Test vergleicht beide.

## 6. Grenzen und Voraussetzungen

- **Was die CSP leistet:** Sie blockiert `fetch`, XHR, WebSockets, Beacons und
  das Laden fremder Ressourcen. Eine Navigation der ganzen Seite zu einer fremden
  URL blockiert sie nicht. Gegen bösartigen Code in Abhängigkeiten hilft also nur
  Sorgfalt: wenige Abhängigkeiten, gepinntes Lockfile, Prüfung bei Updates. Die
  Formulierung „technisch erzwungen“ in den Anforderungen sollte das
  berücksichtigen (W4).
- **Secure Context:** `crypto.subtle` gibt es nur unter HTTPS oder auf
  `localhost`. Der Container spricht HTTP auf Port 8080. Für internes Hosting
  braucht es einen TLS-Endpunkt davor (Reverse Proxy, Ingress), sonst
  funktionieren die Signaturprüfungen nicht. Die App prüft `isSecureContext` und
  erklärt das Problem, statt still zu scheitern (U3).
- **Kein `file://`:** ES-Module und der Worker laden nicht, wenn man
  `index.html` direkt aus dem Dateisystem öffnet. Lokaler Betrieb heißt
  Container oder ein beliebiger lokaler Webserver.

## 7. GitHub Pages (Sprint 8, E20)

Adresse: <https://c0ball.github.io/pki-inspector/>.

- **Ablauf:** Der Workflow `pages.yml` läuft für Tags `v*.*.*` als Job `pages`
  in `ci.yml`, erst nach `publish`. Er nimmt die Dateien aus
  `/usr/share/nginx/html` des Images, gegen das die E2E-Tests im selben Lauf
  geprüft haben (`image.tar`); `50x.html` aus dem nginx-Basis-Image bleibt
  weg. Pages und Container liefern also dieselben Dateien aus. Nach dem Deploy
  lädt der Job `index.html` mit einer neuen Query (an jedem Cache vorbei) und
  vergleicht sie Byte für Byte mit der hochgeladenen, bis zu 3 Minuten lang.
- **Zurückholen:** Ein manueller Lauf von `pages.yml` mit einer Version (`x.y.z`)
  veröffentlicht die Dateien des Images `ghcr.io/c0ball/pki-inspector:<version>`.
- **Wenn der Deploy scheitert:** den Job `pages` im Tag-Lauf neu starten.
  Das Artefakt heißt je Versuch `github-pages-<Versuch>`; ein Neustart lädt
  es neu hoch, ohne mit dem des vorigen Versuchs zu kollidieren. Bis 0.4.1
  hieß es immer `github-pages`, und `deploy-pages` brach beim Neustart wegen
  zweier Artefakte gleichen Namens ab. Bei 0.4.1 hing der erste Deploy fünf
  Minuten in GitHubs Warteschlange („Deployment failed, try again later“);
  veröffentlicht hat ihn ein manueller Lauf von `pages.yml`. Der Tag-Lauf von
  0.4.1 bleibt rot.
- **Rechte:** Nur der Job `deploy` bekommt `pages: write` und `id-token: write`.
  Die Umgebung `github-pages` erlaubt Deployments nur von `main` (manueller
  Lauf) und von Tags `v*.*.*`.
- **Keine Header:** Pages schickt nur `cache-control: max-age=600`,
  `access-control-allow-origin: *` und unter `github.io` HSTS
  (`strict-transport-security: max-age=31556952`), keine der Sicherheits-Header
  aus Abschnitt 4. Was die Dateien selbst mitbringen, schützt
  weiter: die CSP als Meta-Tag (Abschnitt 5), über das `blob:`-Modul auch im
  Worker (Abschnitt 4), und `<meta name="referrer" content="no-referrer">`.
  Ein E2E-Test entfernt alle Sicherheits-Header und prüft genau das.
- **Einbetten:** `frame-ancestors` und `X-Frame-Options` gibt es ohne Header
  nicht. Die App prüft deshalb beim Start, ob sie in einem Frame läuft, und
  startet dann nicht: kein Worker, keine Eingabe, nur ein Hinweis mit Link zum
  direkten Öffnen (S-08-4). Das gilt auf jedem Host; im Container blockt vorher
  der Header.
- **Bleibende Lücken:** Ohne Header fehlen `X-Content-Type-Options`,
  `Permissions-Policy`, COOP und CORP. Ein fremdes Fenster, das die App mit
  `window.open` öffnet, behält also einen Verweis auf sie und könnte sie auf
  eine andere Seite umleiten; ihren Inhalt lesen kann es nicht. Wer das nicht
  will, betreibt den Container.
- **Gemeinsamer Origin:** Alle Pages-Seiten des Accounts teilen sich den Origin
  `c0ball.github.io`. Für die CSP zählen sie als `'self'`, und sie teilen sich
  `localStorage` (die App speichert dort nur Sprache und Theme). Das zählt nur,
  wenn auf einer dieser Seiten fremde Skripte laufen. Eine eigene Subdomain
  (CNAME) trennt das später ohne Codeänderung (S-08-2).
- **Was der Host sieht:** GitHub sieht wie jeder Webserver die IP-Adressen der
  Besucher, nie die Eingaben. Der About-Dialog und das README sagen das
  (S-08-5).
