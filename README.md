<p align="center">
  <a href="https://habi.theavenir.dev/"><img src="public/assets/img/email/footer.jpg" alt="Habi" width="100%"></a>
</p>

<p align="center">
  <a href="https://habi.theavenir.dev/"><img alt="Live demo" src="https://img.shields.io/badge/live-habi.theavenir.dev-A8462C?style=flat-square"></a>
  <img alt="Laravel 13" src="https://img.shields.io/badge/Laravel-13-FF2D20?style=flat-square&logo=laravel&logoColor=white">
  <img alt="Inertia 3" src="https://img.shields.io/badge/Inertia-3-9553E9?style=flat-square&logo=inertia&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white">
  <img alt="SQLite" src="https://img.shields.io/badge/SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white">
  <img alt="Three.js r160" src="https://img.shields.io/badge/Three.js-r160-000000?style=flat-square&logo=threedotjs&logoColor=white">
</p>

<p align="center">
  <b>Habi</b> (<i>"to weave"</i>) is an online shop for handwoven bags by native Filipino weavers,<br>
  presenting each bag like a museum piece and connecting weavers directly to buyers.
</p>

<p align="center"><sub>COMP-20163 Web Development · Group 1, BSIT 3-1N</sub></p>

> [!NOTE]
> This is a school prototype. Payments are simulated, and every product, price and weaver story is sample content.

## Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h4>🛍️ Heritage storefront</h4>
      Browse bags by fiber and region, read each bag's story, meet the weavers and explore the journal, in English or Filipino.
    </td>
    <td width="50%" valign="top">
      <h4>🧺 3D viewer</h4>
      Spin each bag in 3D and <b>Peek inside</b> to see the interior.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h4>💳 Checkout</h4>
      Cash on delivery, e-wallet or bank transfer with proof of payment, or card, plus order tracking.
    </td>
    <td valign="top">
      <h4>🧵 Weaver &amp; admin panels</h4>
      Weavers manage their listings, stock and earnings. Admins approve listings, fulfil orders and verify payments.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h4>💬 Shop assistant</h4>
      A chatbot that answers questions about the bags, fibers and weavers.
    </td>
    <td valign="top">
      <h4>🚀 Deploys itself</h4>
      Docker image, CI on GitHub Actions and automatic deploys to Google Cloud.
    </td>
  </tr>
</table>

## Getting started

**You need:** PHP 8.3+, Composer 2, Node 22.12+ and the PHP extensions `pdo_sqlite`, `mbstring`, `dom`, `xml`, `xmlwriter`, `fileinfo`, `sockets`, `pcntl`.

**1. Install**

```sh
composer install
npm install
vendor/bin/rr get-binary
```

**2. Configure**

```sh
cp .env.example .env
php artisan key:generate
```

Create a hashed admin password:

```sh
php -r 'fwrite(STDOUT, "Admin password: "); echo password_hash(rtrim(fgets(STDIN), "\r\n"), PASSWORD_DEFAULT), PHP_EOL;'
```

In `.env`, set `ADMIN_SEED_EMAIL` to your email and paste the hash into `ADMIN_SEED_PASSWORD_HASH`, inside **single quotes**.

**3. Create the database**

```sh
touch database/database.sqlite
php artisan migrate --seed
```

This adds four sample bags, four sample weavers, three journal articles and your admin account.

**4. Run**

```sh
composer run dev
```

Open <http://localhost:8000>. The admin panel is at <http://localhost:8000/admin>.

> [!TIP]
> To turn on the shop assistant, add a [GroqCloud](https://console.groq.com/keys) key to `.env` as `GROQ_API_KEY`.

### Test payments

No real money moves. At checkout, use any future expiry date and any CVC:

| Card | Result |
|---|---|
| `4242 4242 4242 4242` | Approved |
| `4000 0000 0000 0002` | Declined |
| `4000 0000 0000 9995` | Insufficient funds |

### Reset the demo data

```sh
php artisan migrate:fresh --seed
```

> [!CAUTION]
> This wipes everything, including orders and your admin account, and reseeds the sample data.

## Checks

```sh
vendor/bin/pint --test   # code style
npx tsc --noEmit         # TypeScript
npm run build            # production build
php artisan test         # tests
```

GitHub Actions runs these on every pull request.

## Run with Docker

```sh
docker build -t habi .
docker volume create habi-data
docker run --rm -p 8080:8080 -v habi-data:/app/data \
  -e ADMIN_SEED_EMAIL=admin@example.test \
  -e ADMIN_SEED_PASSWORD_HASH='<your hash>' habi
```

Open <http://localhost:8080>. The shop's data lives in the `habi-data` volume, so it survives restarts.

Production runs the same image on a Google Cloud VM behind Caddy for HTTPS, and every merge to `main` deploys automatically. The setup script is [`deploy/gce/setup.sh`](deploy/gce/setup.sh).

## Codebase guide

Read the [codebase guide](docs/CODEBASE.md) or [download the PDF](docs/Habi-Codebase-Guide.pdf) for the stack rationale, route and file maps, database schema, and walkthroughs of the storefront and staff workflows.

<br>

<p align="center">
  <img src="public/assets/img/v3/brand-mark.svg" alt="" width="36"><br>
  <sub>Woven bags, woven with care.</sub>
</p>
