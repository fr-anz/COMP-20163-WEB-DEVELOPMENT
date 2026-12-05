# Habi

Habi ("to weave") is a heritage-driven e-commerce prototype for COMP-20163 Web Development (Group 1, BSIT 3-1N) that presents woven bags by native Filipino weavers as museum-style artifacts and connects weavers directly to buyers. Requirements follow the group proposal via [PRD 2.0](docs/PRD.md); the prototype runs at <https://habi.theavenir.dev/>. All transactions are simulated and all products, prices and maker stories are sample content, not real goods, weavers or verified origins.

**Implemented (M0–M8):** discovery, searchable SQLite inventory, real procedural exterior/interior 3D inspection, a session-only cart, card-only simulated guest checkout with atomic inventory and an administrator panel for products, stock and orders, plus the production Docker image, CI and deployment to a Google Cloud e2-micro VM, with Render as the alternative ([Deploy](#deploy)).

**Data model v2 (M9):** the PRD 2.0 schema (weavers, categories, journal articles, order events, payment proofs; fiber/region/listing status on products; payment method/status and the v2 order statuses on orders), the native-fiber sample catalog and an in-place upgrade of v1 databases.

**Implemented on `dev` (PRD 2.0, M10–M13):** the heritage storefront (fiber/region filters, product story, Meet the Weavers, Heritage Journal), checkout with cash on delivery, e-wallet/bank transfer with proof of payment and card, the pending → confirmed → packed → shipped → delivered lifecycle with reject/cancel, order tracking by reference number, the weaver module (profile, own listings, stock, orders, earnings) and admin v2 (order/payment actions, proofs, weaver accounts, listing approval, categories, customers, content).

**English/Filipino (M14):** storefront, checkout and tracking in both languages (see [Languages](#languages)); staff screens stay English.

**Planned (BUILD M15, not implemented):** evaluation, refinement and redeploy. The sections below describe the system on `dev`.

**Laravel + Inertia (D11, 2026-12-01):** the whole app (storefront, checkout, admin, weaver module, EN/FIL) now runs on Laravel 13 with Inertia and React/TypeScript instead of Slim + Twig, with the same database, rules and tests. Design reasons: [SDD](docs/SDD.md).

The Figma "HABI v3" design is the storefront's visual authority and the [published UI and design system](https://fit-igloo-66636772.figma.site/) covers staff screens; [DSD](docs/DSD.md) records the design rules. Local implementation is separate from the review/merge requirements recorded in BUILD.

## Local setup

Requires PHP **8.3+** (8.5 is used in CI and Docker), Composer 2, Node **22.12+** with npm, and the PHP extensions `pdo_sqlite`, `mbstring`, `dom`, `xml`, `xmlwriter`, `fileinfo`. No database server or CDN is needed.

1. Install dependencies:
   ```sh
   composer install
   npm install
   ```
2. Configure local settings:
   ```sh
   cp .env.example .env
   php artisan key:generate
   php -r 'fwrite(STDOUT, "Local admin password: "); echo password_hash(rtrim(fgets(STDIN), "\r\n"), PASSWORD_DEFAULT), PHP_EOL;'
   ```
   Choose a local-only password; the prompt echoes input, so use a private terminal. Paste the hash into `ADMIN_SEED_PASSWORD_HASH` in `.env`, keeping **single quotes**, and set `ADMIN_SEED_EMAIL` (optionally `ADMIN_SEED_NAME`). Never put a plaintext password in `.env` or commit it.
3. Create the database and the demo content:
   ```sh
   touch database/database.sqlite
   php artisan migrate
   php artisan db:seed
   ```
   This creates the Habi tables and seeds 4 native-fiber bags (buri, tikog, abaca, pandan), 4 fictional sample weavers, 3 journal articles and your administrator. Seeding runs only on a database without an administrator, so it never overwrites a shop.
4. Run the app:
   ```sh
   composer run dev      # Laravel server + Vite with hot reload
   ```
   Open <http://localhost:8000>; sign in at <http://localhost:8000/admin> with `ADMIN_SEED_EMAIL` and the password you hashed. For a production-like run, `npm run build` and then `php artisan serve`.

An existing Slim database (v1 or v2) can be used as is: point `DB_DATABASE` at it and run `php artisan migrate`. Its tables are upgraded in place and nothing is reseeded (`app/Database/SchemaV2Upgrade.php`); back the file up first. Uploads and payment proofs live in `HABI_DATA_DIR` (default `data/`), outside the web root. In production `APP_URL` (no trailing slash) sets the address used in canonical and Open Graph links.

## Data and intentional reset

Money is integer centavos (₱1 = 100). Product images use the published reference's SVG illustration family; each product has a procedural `three_config` for the 3D viewer. Schema: the [`create_habi_schema`](database/migrations/2026_12_01_000000_create_habi_schema.php) migration (it also upgrades databases from before PRD 2.0 through [`app/Database/SchemaV2Upgrade.php`](app/Database/SchemaV2Upgrade.php)); seed content: [`database/seeders/`](database/seeders/).

```sh
php artisan migrate:fresh --seed
```

**Destructive:** this drops every table and reseeds the demo data, including orders, inventory, the administrator and sign-in throttle records. Uploaded files in `data/` are not deleted. Do not run it against data you need.

## Checks

```sh
composer validate --strict
vendor/bin/pint --test     # PSR-12
npx tsc --noEmit           # TypeScript
npm run build              # Vite production build
php artisan test           # PHPUnit
docker build -t habi .
```

GitHub Actions (`.github/workflows/ci.yml`) runs these on every pull request and on pushes to `dev` and `main`, then boots the image on an empty volume and checks `/`, `/products`, a product page, the admin sign-in, a static file, the Habi 404 page and a restart that keeps the catalog.

PHPUnit runs the services against isolated SQLite files and the pages through Laravel's HTTP kernel on an in-memory database, so it never touches your local shop. Inspect changed screens at 360 px and wide widths with the keyboard; tests do not establish visual accessibility. On product pages also exercise viewer loading/retry, the WebGL fallback, pause/reduced motion and the mobile dialog (close, Esc, focus return).

## Deploy

The image is built in two stages: Node builds the React assets, then `php:8.5-cli` runs Laravel with production Composer dependencies on PHP's built-in server and Laravel's router script (N6), with `APP_ENV=production`, `PORT=8080` and four server workers. `.env`, local data, `vendor/` and `node_modules/` are never copied into the image (allowlist `.dockerignore`). Configuration comes only from environment variables.

**Persistent data:** `/app/data` holds `app.sqlite`, `uploads/`, `proofs/` and `app.key`. Mount a volume there. On every start [`docker/entrypoint.sh`](docker/entrypoint.sh):

1. uses `APP_KEY` from the environment, or creates one once and keeps it in `/app/data/app.key`;
2. if the database came from the Slim app (no Laravel `migrations` table yet), writes a consistent copy next to it (`app.sqlite.pre-laravel-<UTC time>`) before anything changes;
3. runs `php artisan migrate` (creates the tables, or upgrades a Slim v1/v2 database in place);
4. runs `php artisan db:seed`, which seeds only when there is no administrator yet (from `ADMIN_SEED_EMAIL`/`ADMIN_SEED_PASSWORD_HASH`).

Restarts and redeploys keep inventory, orders, uploads and the administrator; changing the seed variables later does not reseed. Deleting the volume deletes the shop.

Run the production image locally:

```sh
docker build -t habi .
docker volume create habi-data
docker run --rm -p 8080:8080 -v habi-data:/app/data \
  -e ADMIN_SEED_EMAIL=admin@example.test \
  -e ADMIN_SEED_PASSWORD_HASH='<hash from the setup step>' habi
```

Open <http://localhost:8080>. Stopping and re-running with the same volume keeps all data.

### Google Cloud e2-micro (production)

One Compute Engine `e2-micro` VM runs `deploy/gce/compose.yaml`: the Habi image plus [Caddy](https://caddyserver.com/), which redirects HTTP to HTTPS and obtains and renews the Let's Encrypt certificate for your domain. Data lives in `/srv/habi/data` on the VM's disk (mounted at `/app/data`).

**Cost.** Always Free covers one `e2-micro` in `us-west1`, `us-central1` or `us-east1`, 30 GB of **standard** persistent disk, and 1 GB of outbound traffic a month. The VM's public IPv4 address is **not** free: it costs $0.005/hour, about **$3.65/month**, which credits can cover ([pricing](https://cloud.google.com/vpc/network-pricing)). Traffic beyond 1 GB a month is billed. Set a budget alert under Billing → Budgets.

**1. Create the VM** in [Cloud Shell](https://shell.cloud.google.com), which has `gcloud` preinstalled. `us-west1` is the closest free region to the Philippines.

```sh
PROJECT=your-project-id
REGION=us-west1
ZONE=us-west1-b
gcloud config set project "$PROJECT"
gcloud services enable compute.googleapis.com
gcloud compute addresses create habi-ip --region "$REGION"
gcloud compute addresses describe habi-ip --region "$REGION" --format='value(address)'
gcloud compute firewall-rules create habi-allow-web --network default \
  --allow tcp:80,tcp:443,udp:443 --target-tags habi-web
gcloud compute instances create habi --zone "$ZONE" --machine-type e2-micro \
  --image-family debian-13 --image-project debian-cloud \
  --boot-disk-size 30GB --boot-disk-type pd-standard \
  --address habi-ip --tags habi-web
```

Keep `--boot-disk-type pd-standard`: the default balanced disk is not free. GitHub Actions deploys over SSH, which needs the default network's `default-allow-ssh` rule (port 22). Check it with `gcloud compute firewall-rules list`.

**2. DNS.** At your domain registrar, add an **A record** for your hostname (for example `shop.example.com`) pointing to the address printed above. Wait until `dig +short shop.example.com` returns it. Caddy can only obtain the certificate after that. On **Cloudflare**, set the record to **DNS only** (grey cloud): a proxied record hides the VM's address, which breaks the SSH deploy and the certificate setup.

**3. Deploy key** (for GitHub Actions), in Cloud Shell:

```sh
ssh-keygen -t ed25519 -N '' -C habi-deploy -f habi_deploy
cat habi_deploy.pub
```

**4. Set up the VM.** Generate the admin password hash as in [Local setup](#local-setup) step 2. In Cloud Shell, which has Docker, you can use `read -rsp 'Admin password: ' P; echo; docker run --rm -e P="$P" php:8.5-cli php -r 'echo password_hash(getenv("P"), PASSWORD_DEFAULT), PHP_EOL;'; unset P`. Then open a shell on the VM with `gcloud compute ssh habi --zone "$ZONE"` and run:

```sh
sudo apt-get update && sudo apt-get install -y git
git clone https://github.com/fr-anz/COMP-20163-WEB-DEVELOPMENT.git habi-setup
sudo HABI_DOMAIN=shop.example.com \
  ADMIN_SEED_EMAIL=you@example.com \
  ADMIN_SEED_PASSWORD_HASH='$2y$12$…your hash…' \
  DEPLOY_PUBKEY='ssh-ed25519 AAAA… habi-deploy' \
  sh habi-setup/deploy/gce/setup.sh
```

Keep the hash in **single quotes** here. `setup.sh` is idempotent and does the following:
- installs Docker and adds 1 GB of swap
- creates the `deploy` user, `/srv/habi/{app,data}`, and the settings files `/srv/habi/habi.env` and `caddy.env`; existing files are never overwritten
- installs the deploy key with a forced command, so the key can only run `deploy/gce/update.sh` with a commit already on `main`
- builds and starts the stack, and checks that `/` is healthy

It ends by printing a `GCE_KNOWN_HOSTS` line. Until this branch is merged, add `--branch ad/m8-deploy` to the clone and `HABI_BRANCH=ad/m8-deploy` to the `sudo` line.

**5. Auto-deploy from GitHub.** In Cloud Shell, or anywhere `gh` is signed in to this repository:

```sh
gh secret set GCE_SSH_KEY < habi_deploy
gh variable set GCE_KNOWN_HOSTS --body 'shop.example.com ssh-ed25519 AAAA…'   # line printed by setup.sh
gh variable set GCE_HOST --body shop.example.com
rm habi_deploy
```

After that, each push to `main` (a release merged from `dev`, [BUILD §3](docs/BUILD.md#3-git-workflow)) runs the CI checks. Only when they pass does the **Deploy to Google Cloud** job run `update.sh <commit>` over SSH and check `https://<host>/`. That script checks out the commit, rebuilds, restarts, and waits for a healthy `/`. Without `GCE_HOST`, the deploy job is skipped.

**Operate.** All commands run on the VM:

| Task | Command |
|---|---|
| Status | `sudo -u deploy docker compose -f /srv/habi/app/deploy/gce/compose.yaml ps` |
| Logs | `sudo -u deploy docker compose -f /srv/habi/app/deploy/gce/compose.yaml logs -f --tail 50` |
| Manual deploy of `main` | `sudo -u deploy /srv/habi/app/deploy/gce/update.sh` |

Online backup to a new timestamped file in `/srv/habi/data` (SQLite `VACUUM INTO` will not overwrite an existing file):

```sh
sudo -u deploy docker compose -f /srv/habi/app/deploy/gce/compose.yaml exec -T app \
  php -r '(new PDO("sqlite:/app/data/app.sqlite"))->exec("VACUUM INTO \"/app/data/backup-" . date("Ymd-His") . ".sqlite\"");'
```

Containers restart automatically after a reboot. Data in `/srv/habi/data` survives redeploys, reboots and image rebuilds. Deleting the VM or its boot disk deletes the shop.

Verify: `https://<domain>/` returns 200, `/admin` signs in with the hashed password, and an order or stock change survives `update.sh` and `sudo reboot`.

### Render (alternative)

`render.yaml` defines a Docker web service with a 1 GB persistent disk at `/app/data`, health check `/`, and deploys after checks pass. **New → Blueprint** → this repository, then enter the prompted `ADMIN_SEED_*` values (hash without quotes). Persistent disks need a paid instance type. A free instance has no disk, so its data is lost on every deploy.

## Architecture and scope

```mermaid
flowchart LR
  Browser -->|HTTPS| Proxy["Caddy on the e2-micro VM (or Render proxy)"]
  Proxy --> Server["php -S + Laravel router"]
  Server -->|files in public/| Static[Built JS/CSS, fonts, SVG]
  Server --> Laravel[Laravel middleware: session, CSRF, language, Inertia, admin/weaver auth]
  Laravel --> Controllers[Storefront / cart / checkout / track / admin / weaver controllers]
  Controllers --> Services[Services: catalog, cart, orders, stock, auth, payments, earnings]
  Controllers --> Pages[Inertia → React pages in resources/js/Pages]
  Services --> DB[(SQLite app.sqlite)]
  Controllers --> Files[(uploads/ and proofs/)]
  DB -.-> Volume["Persistent volume /app/data"]
  Files -.-> Volume
```

Routes live in `routes/web.php`, `routes/admin.php` and `routes/weaver.php`. Controllers in `app/Http/Controllers` call the business services in `app/Services` (plain PHP on Laravel's SQLite PDO handle) and answer with an Inertia page: the page name plus its data as JSON, rendered by a React component in `resources/js/Pages`. The server writes the title, description and Open Graph tags into the first HTML (`resources/views/app.blade.php`) so link previews work without JavaScript. Laravel provides sessions, CSRF protection (including Inertia's requests), cookie encryption and session regeneration on sign-in; `/admin` and `/weaver` screens require their own sign-in.

| Route | Available behavior |
|---|---|
| `/` | Short skippable introduction, material/bag exploration without purchase, optional featured collection |
| `/products?q=&category=&sort=&hide_sold_out=&page=` | Active products; literal name/description/material search; category; `featured`/`newest`/`price_asc`/`price_desc`; Hide sold-out bags; eight products per page |
| `/product/{slug}` | Original-image gallery, details/stock, illustrative labels, exterior/interior 3D; stock-bounded quantity and Add to bag |
| `/api/product/{slug}/stock` | Uncached JSON `{slug, stock, low_stock_threshold}`; missing/inactive products return JSON 404 |
| `/api/product/{slug}/3d` | Uncached per-product procedural JSON config; missing/inactive products return JSON 404; sold-out products remain inspectable |
| `/cart` | Full bag page; JSON with authoritative cart/count/totals and rendered fragments when requested via `Accept: application/json` |
| `POST /cart/add`, `/cart/update`, `/cart/remove` | Session cart mutations with CSRF and live-stock reconciliation; native forms redirect to `/cart`, enhanced forms update the drawer and badge |
| `/checkout`, `POST /checkout/shipping` | Guest shipping form with server validation and region fees |
| `/checkout/payment`, `POST /api/payment/simulate` | Mock card validation and 1.5–2.5 s simulated processing; no real gateway |
| `/checkout/review`, `POST /checkout/place` | Approved-payment-only review, preissued retry key and atomic stock/order/audit transaction |
| `/order/{orderNumber}` | Session-owned confirmation with immutable item/address/price snapshots and simulated delivery estimate |
| `/uploads/{name}` | Validated administrator product images served with their detected MIME type; any other name is 404 |
| `/admin/login`, `POST /admin/logout` | Administrator sign-in with generic errors; five failures per email+IP lock sign-in for 60 s |
| `/admin` | Dashboard: active products, units, low/sold-out count, orders to fulfil, low-stock alerts, recent orders |
| `/admin/products…` | Create/edit/archive/restore products (centavo prices, labels, dimensions, threshold, 3D config, image upload or demo illustration) |
| `/admin/inventory…`, `POST /admin/products/{id}/stock` | Two-step stock adjustment with reason; stale reviews are re-shown instead of applied |
| `/admin/orders…` | Status/date filters, detail, one-step fulfilment, cancel-before-shipping that restores stock |
| `/admin/audit` | Stock audit log: product, old → new, reason, actor, UTC time |

Search and category combine; pagination retains those filters and sorting. Out-of-range pages use the nearest available page. Sold-out products remain visible unless “Hide sold-out bags” is selected; inactive products do not. A missing/inactive product detail returns 404.

Canonical visual source: [`resources/css/app.css`](resources/css/app.css), using the published semantic roles and shared native component/utility classes; the React pages use the same class names the Twig views did. [DSD](docs/DSD.md) is the visual/asset contract: reproduce the reference, not the earlier UI. Fonts and SVG artwork are local; no CDN is needed. Reference photographs are not website assets. PRD §9 resolves sample business-value conflicts without authorizing visual redesign.

### Heritage storefront

M10 (PRD R2–R4, R29–R31): the collection also filters by material (fiber) and region
(`/products?fiber=&region=`, only values active bags carry; combinable with search,
category, sort, Hide sold-out bags and pagination). A product page lists the shipping
rates by region and, when stored, a story section (weaver linked to their profile,
community, region, fiber, technique, story); bags without a 3D config show their images
only and `/api/product/{slug}/3d` answers 404. `/weavers` and `/weavers/{slug}` show active
weavers and their active bags (deactivated weavers and the unassigned placeholder are not
public, and a deactivated weaver's bags leave the collection, cart and checkout until the weaver
is reactivated or the bags are reassigned); `/journal` and `/journal/{slug}` show published articles with their sources. Stories,
article bodies and sources are plain text (blank line between paragraphs, one source per line)
rendered by `resources/js/components/Content.tsx`. These pages are indexable; their title, description and Open Graph tags are in the server HTML.

### Languages

M14 (PRD R33, R26, N9): the storefront, checkout and tracking pages are available in English
and Filipino. The EN | FIL control (header from tablet width, mobile menu, footer) posts to
`/lang`; the choice is kept in the session and a one-year `habi_lang` cookie, and `<html lang>`
follows it. Weaver and admin screens stay English. Filipino content fields (`*_fil` columns for
product description/story, weaver story, category name and journal title/excerpt/body) fall back
to English when empty; the sample data has no Filipino content yet, and the Filipino UI copy
still needs a fluent speaker's review ([BUILD §1](docs/BUILD.md#1-open-work)).

Adding a string: add the same key to `lang/en.json` and `lang/fil.json` (flat `"area.name": "text"`,
`:name` placeholders, `key.one`/`key.other` for plurals), then use `const { t, tn } = useT()` and
`t('area.name', { name: x })` in a React component, or `__('area.name', ['name' => $x])` in PHP. Every page receives the active language's strings. `php artisan test` fails on keys missing
from either catalog (`tests/I18n/CatalogParityTest`) and on hard-coded customer text in React
components (`tests/I18n/HardcodedStringsTest`).

### Shop chatbot

PRD R45 (D13): a chat button on every storefront page opens a small assistant that answers
questions about Habi, its bags, fibers, weavers and journal, in English or Filipino. It is off
until `GEMINI_API_KEY` is set (a Google AI Studio key; in `.env` locally, in `/srv/habi/habi.env`
on the VM).

How an answer is made (`app/Services/Chat/`):
1. `KnowledgeBase` collects the grounding text: the curated question-and-answer sheet in
   `resources/chatbot/knowledge.csv` (exported from the "bayong_chatbot_dataset" Google Sheet;
   keep the columns `user_role,intent,user_prompt,bot_response`) and the public catalog,
   read through the storefront services so hidden products, inactive weavers and drafts stay out.
   Orders, customers and payments are never read.
2. `Retriever` ranks that text against the question (BM25 keyword match) and keeps the top 6.
3. `ChatService` sends the matches with fixed grounding rules to the model and returns the
   reply with links to the product, weaver or article pages it drew on.
4. `GeminiChatModel` calls Gemini's REST `generateContent` through Laravel's HTTP client
   (`gemini-3.5-flash-lite`, thinking level `LOW`; `HABI_CHAT_MODEL` and `HABI_CHAT_THINKING`
   change them). Tests replace it with a fake or faked HTTP, so they need no key.

`POST /api/chat` keeps the conversation (last 6 messages) in the session; `POST /api/chat/reset`
clears it. Limits: 6 questions a minute per visitor and 30 a minute for the whole site, and a
20-second timeout without retries, because each question holds one PHP server worker until the
model answers (`HABI_CHAT_PER_VISITOR`, `HABI_CHAT_SITE_PER_MINUTE`, `HABI_CHAT_TIMEOUT`).
To update the knowledge, re-export the sheet as CSV over `resources/chatbot/knowledge.csv`.

### Exterior and interior viewer

Open a product and choose **3D**. Desktop inspection is inline; below 900 px
it opens a fullscreen dialog. Drag/touch to orbit or focus the stage and use arrow
keys; named rotation buttons also work without dragging. **Peek inside** reveals
the lining and configured pockets in an illustrative cutaway. Satchel/clutch flaps
fold back; open totes and zip-top slings do not acquire an invented lid.
**Back outside** restores the previous exterior orbit/zoom. **Reset orientation**
resets the current mode without leaving the interior.

Idle rotation has pause/resume outside and is suspended inside. Reduced motion
disables camera/flap tweens, automatic rotation and inertia; keyboard toggles also
switch immediately. Photos remain available without JavaScript. If WebGL is
unavailable, the original illustration remains with an explanatory note;
fetch/module failures offer retry.

### Session bag

Add from the collection or a product page. The header bag opens an accessible drawer
with a full-page alternative at `/cart`; native forms and that page work without
JavaScript. Quantities and totals use current inventory/prices, not a client snapshot.
Stock reductions clamp quantities or remove unavailable lines and leave explanatory
notices visible across reloads. Adding to the bag does not reserve or decrement stock.

The bag lasts only for the native PHP session: there is no saved cart after expiry.
An expired form requires a fresh session token before adding again. Shipping estimates
use PRD R12 rates and are free only **above** ₱5,000. Proceed to checkout opens the
guest shipping form; stock is checked again atomically when Place order is submitted.

### Simulated checkout

Shipping → Payment → Review → Place order → Confirmation is enforced on the server.
Shipping rates: Metro Manila ₱120, Luzon ₱180, Visayas ₱220, Mindanao ₱250; exactly
₱5,000 is not free, while ₱5,000.01 is. Enter fictional contact/address details only.

**SIMULATED PAYMENT — no real transaction occurs.** The storefront shows no simulation
notice (D7), so this README is where that is stated. The payment step offers three methods;
each places a `pending` order:

| Method | Input | Payment status at placement |
|---|---|---|
| Cash on delivery | none | `unpaid` |
| E-wallet or bank transfer | sender reference (≤ 64 characters) + one proof image (JPEG/PNG/WebP detected from bytes, ≤ 2 MB) | `for_verification` |
| Card | test card below | `paid` after an approved simulation |

For cards use a future `MM/YY` and any 3–4 digit test CVC. Never enter real card details.

| Test card | Result |
|---|---|
| `4242 4242 4242 4242` | Approved simulation; Place creates one pending order, payment `paid` by card |
| `4000 0000 0000 0002` | Card declined; no order or decrement |
| `4000 0000 0000 9995` | Insufficient funds; no order or decrement |

Other Luhn-valid cards approve. Invalid details show inline errors; declines preserve
shipping and the bag. Only result, last four digits and brand are retained, never full
card number, expiry or CVC. Changing shipping, bag quantities or the payment method
revokes approval; price changes require reviewing the bag again.

Transfer proofs are staged under a random name in `data/proofs/tmp/` and copied to
`data/proofs/` (outside `public/`, gitignored, on the Docker data volume) only when the
order commits, with one `payment_proofs` row. No URL serves them; the admin proof view
arrives with M13. Staged files of abandoned checkouts are removed after 24 hours.

Review issues the idempotency key before displaying Place. Repeating Place returns
the same `H-YYYYMMDD-NNNN` order without consuming another item. SQLite `BEGIN IMMEDIATE`
serializes placement; guarded decrements, stock audit, order and item snapshots commit
or roll back together, along with each item's weaver snapshot and the order's first
`order_events` rows. Stock/price conflicts explain the correction on the bag page.
Transient failures retain the key for an explicit safe retry. Confirmation is visible
only to the originating session; expiry also loses access. Delivery is explicitly
simulated: nothing will be charged or shipped. Administrators can advance and cancel
these orders in `/admin/orders` (see below); each change is recorded as an order event.

**Tracking:** `/track` (footer link "Track order") needs the reference number and the
email used at checkout. A wrong email reads exactly like an unknown number; five failed
lookups from one client lock it for 60 seconds. Results show status, payment status, the
event history, items, total and the delivery city/region only.

**Sample transfer accounts (fictional, shown by the transfer method):** defined in
[`database/seeders/SampleContent.php`](database/seeders/SampleContent.php). The institutions and
numbers do not exist; never replace them with a real account in this repository.

| Method | Provider | Account name | Number |
|---|---|---|---|
| Bank transfer | Banco Habi | Habi Crafts | `0000-0000-0000` |
| E-wallet | HabiPay | Habi Crafts | `0900 000 0000` |

### Admin panel

Products, inventory, orders and the stock audit follow the published Admin example;
dialogs are real URLs (each opens at its own address; Esc and the scrim go back), with focus
kept inside the dialog and filters that apply on change. Stock is set once when a product is added
and afterwards changes only through **Inventory → Adjust stock** (change, reason,
optional note → confirm). Checkout decrements, adjustments, initial stock and
cancellations each write a `stock_audit` row. Products are archived, never deleted,
so order history stays intact. Fulfilment moves pending → confirmed → packed → shipped → delivered
one step at a time (confirming needs a paid payment unless it is cash on delivery);
only confirmed or packed orders can be cancelled, which restores
every item's stock in one transaction. Images must be real JPEG, PNG or WebP files
up to 2 MB (checked by content); otherwise choose a seeded demo illustration.

Admin v2 (M13): the dashboard shows orders to confirm, payments to verify, sales today,
this month and overall (rejected and cancelled orders excluded) and orders by status.
Orders filter by status, payment status, method and date; the detail groups items by
weaver and lists every status/payment change. A pending order is confirmed (transfer
orders only once their payment is accepted) or **rejected with a reason**; confirmed or
packed orders can be **cancelled with a reason**; both restore stock with audit rows.
Transfer proofs are viewable only by signed-in admins (`/admin/orders/{number}/proof`) and
are accepted or refused (reason required); cash on delivery is marked paid once shipped or
delivered. If another admin changed the order meanwhile, the action is refused ("Review
it again").

| Screen | Purpose |
|---|---|
| Products | Weaver (required for new bags), category, fiber, community, region, technique, story, optional 3D model; **Approve** or deactivate weavers' pending listings (filter *Pending review*) |
| Weavers | Create accounts (enter a password or leave it empty to generate one, shown once), edit profiles, set a new password, deactivate/reactivate |
| Categories | Add and rename; deactivate instead of delete — refused while the category has active or pending products |
| Customers | Orders grouped by checkout email, with search |
| Journal | Plain-text articles with sources (one per line, http(s) links), draft/publish |

Profile stories, product stories and journal text are plain text: HTML is refused, and
paragraphs are separated by a blank line.

### Weaver module

Weavers sign in at `/weaver/login` (M12, PRD R34–R39). There is no self-registration:
admins create weaver accounts and set or reset passwords under **Admin → Weavers** (M13);
seeded weavers start with an unusable hash until an admin sets one. Sign-in uses the admin rules (generic error, five failures
per email+IP lock it for 60 s) with separate counters, and a session holds one staff
role: signing in as a weaver signs out the administrator and the reverse. Deactivated
weavers cannot sign in and are signed out on their next request.

| Route | Purpose |
|---|---|
| `/weaver` | Dashboard: earned, pending, units sold, listings pending review, own low-stock bags, recent orders |
| `/weaver/profile` | Own public profile: name, community, region, fibers, techniques, story, photo |
| `/weaver/products…` | Own bags: add (starts **Pending review**, hidden from the shop until approved), edit, remove (archive); no 3D config, SKU or status fields |
| `/weaver/stock…`, `POST /weaver/products/{id}/stock` | Two-step stock change with reason (audited with the weaver as actor); Mark sold out / available |
| `/weaver/orders…` | Orders containing own items: reference, date, own lines, status, payment, delivery city/region (no customer contact or address) |
| `/weaver/earnings?from=&to=` | Earned (delivered and paid), pending, units sold, itemized lines; share 100%, shipping excluded |

Every query filters by the signed-in weaver; another weaver's bag or order answers
404. A listing an admin deactivated is read-only for its weaver. A bag marked sold
out shows as sold out in the shop. Weaver pages are `noindex`.

### Viewer dependencies

Three.js **0.160.1 / r160** (MIT) is an npm dependency pinned to that exact version and bundled by
Vite; the viewer (`resources/js/viewer/`) is loaded on demand as its own chunk, so the rest of the
site does not download it. Upgrade `three` and `@types/three` together. No CDN is contacted at
runtime. Geometry and canvas-generated material patterns are original Habi demo artwork, not
supplied reference photographs or downloaded models.

Requirements: [PRD](docs/PRD.md) · architecture: [SDD](docs/SDD.md) · deployment: [Deploy](#deploy) · open work: [BUILD](docs/BUILD.md). No real payments are processed. Local implementation does not imply human PR review, merge or deployment.
