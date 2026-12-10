# Habi codebase guide

Habi is a heritage storefront for Filipino woven bags. A guest can explore the collection, read about the craft, inspect a bag in 3D, place a simulated order, and track it. Weavers manage their own listings, stock, and profiles. Administrators manage the wider catalog, review listings and transfer proofs, and move orders through fulfillment. The sample catalog and payment flows support a classroom prototype.

- [Technology stack and rationale](#technology-stack-and-rationale)
- [How the application fits together](#how-the-application-fits-together)
- [Storefront and public routes](#storefront-and-public-routes)
- [Cart, checkout, and orders](#cart-checkout-and-orders)
- [Administration](#administration)
- [Weaver portal](#weaver-portal)
- [SQLite schema and data lifecycle](#sqlite-schema-and-data-lifecycle)
- [Frontend and visual assets](#frontend-and-visual-assets)
- [Language content and search metadata](#language-content-and-search-metadata)
- [Caching and live data](#caching-and-live-data)
- [Files and external integrations](#files-and-external-integrations)
- [Configuration and deployment](#configuration-and-deployment)
- [Tests and change entry points](#tests-and-change-entry-points)

## Technology stack and rationale

Habi uses a single application deployment built around Laravel and SQLite. The project moved from Slim and Twig to Laravel, Inertia, and React to reduce custom web framework plumbing and make the screens easier to develop as components. It retained the existing PHP service logic and SQLite data model. The [System Design](SDD.md#stack-and-why) records the architecture decisions, while [`composer.json`](../composer.json) and [`package.json`](../package.json) specify the dependency ranges for this checkout.

| Layer and choice | Why it fits Habi |
| --- | --- |
| **PHP 8.3+ and Laravel 13** | Laravel supplies routing, sessions, CSRF protection, migrations, localization, file handling, and mail. The shop services can focus on rules such as stock and order transitions. CI and the production image use PHP 8.5. |
| **Inertia 3 and Blade** | Each Laravel route can send a React page and its props through the same application and session. This keeps page data and navigation together. Blade emits the initial HTML and social metadata, while the browser renders the React UI. This keeps a separate Node rendering service out of the small VM's runtime. |
| **React 19 and TypeScript** | React lets the storefront and portals compose interactive screens from reusable components such as the bag drawer and staff dialog. TypeScript checks page props and the expected shapes of product, cart, and order data as those screens evolve. PHP still validates incoming requests. |
| **SQLite and PDO** | A file database keeps local setup simple and fits the single-VM deployment. PDO lets services express the existing SQL and transaction boundaries directly. SQLite gives checkout and inventory changes an atomic commit, with one writer at a time. The application stores the database with the persistent shop data and uses a reserved write transaction to make competing order placements safe. |
| **Vite, Node.js, and local CSS** | Vite provides fast feedback during development and builds production CSS and JavaScript in separate page chunks. The project keeps its design rules and visual assets in the repository. Node.js powers the frontend tooling and asset build, and the production application serves the resulting files from Laravel's public directory. |
| **Three.js, WebGL, GLB, and Blender** | Three.js renders rotatable bags and their interiors. Authored GLBs preserve modeled details. Headless Blender builds models for new bags from their settings. Browser-generated geometry covers bags without a GLB, and photos cover browsers without WebGL. |
| **Laravel Octane and RoadRunner** | Long-running PHP workers reuse the booted Laravel application across requests. Development and Docker use RoadRunner, which keeps the server model consistent. The container recycles each worker after 500 requests. Code keeps visitor-specific data in the request or session to suit this lifecycle. |
| **Docker, Caddy, and a Google Cloud VM** | Docker packages the same build and PHP runtime for deployment and local smoke testing. Caddy terminates HTTPS and forwards traffic to the app. The single VM uses a mounted data directory so replacing a container preserves orders, stock, and files. Render is the repository's alternative deployment target. |
| **PHPUnit, Pint, TypeScript, and GitHub Actions** | PHPUnit verifies service behavior, HTTP workflows, and schema upgrades. Pint checks PHP style. TypeScript and Vite verify the frontend contract and production build. GitHub Actions also boots the container on a clean volume and verifies that the catalog survives a restart. |

Laravel's configured mail transport delivers order email. The optional chatbot uses Groq by default or Gemini when configured. In-memory keyword search selects supporting text from Habi's guide and public catalog.

## How the application fits together

```mermaid
flowchart LR
    Browser[Browser] --> Routes[Laravel routes and middleware]
    Routes --> Controllers[PHP controllers]
    Controllers --> Services[Business services]
    Services --> SQLite[(SQLite)]
    Services --> Files[(Uploads and proofs)]
    Services --> Integrations[Mail and chat providers]
    Controllers --> Inertia[Inertia page name and props]
    Inertia --> React[React page and shared components]
    React --> Browser
```

Laravel 13 owns URLs, server-side validation, sessions, permissions, and database writes. React 19 and TypeScript own the screens and interactive controls. Inertia 3 connects them. A controller names a React page and sends its **props**, the data that page needs. For example, `GET /product/lakapati-buslo` runs `StorefrontController::product()`, which gets the product through `ProductService` and renders `Product` with its photos, price, stock, and shipping rates. The same route serves the initial HTML and subsequent Inertia navigation. Vite bundles CSS and JavaScript, and Three.js renders the optional 3D view in the browser.

| Location | What it owns |
| --- | --- |
| [`public/index.php`](../public/index.php), [`bootstrap/app.php`](../bootstrap/app.php) | HTTP entry point and Laravel setup. Registers the web and console routes, the `/up` health route, and the locale and Inertia middleware. Laravel's web middleware provides sessions and CSRF protection. Habi disables automatic trimming and empty-string conversion so services can validate raw inputs consistently. Errors on `/api/*` use JSON. |
| [`routes/`](../routes/), [`app/Console/Commands/`](../app/Console/Commands/) | URL and HTTP-method registry and Artisan commands. `web.php` includes the admin and weaver route groups. `console.php` contains `inspire`. `GenerateBagModels` registers `bags:model` for building 3D assets. |
| [`app/Http/Controllers/`](../app/Http/Controllers/) | Adapts HTTP to the business rules. Reads query or form inputs, calls services, and returns an Inertia page, redirect, JSON response, or file. [`Controller.php`](../app/Http/Controllers/Controller.php) is the minimal framework base used by some controllers. |
| [`app/Http/Middleware/`](../app/Http/Middleware/) | Cross-request concerns. `SetLocale` selects the language, `HandleInertiaRequests` provides shared data, and `AdminAuth`, `WeaverAuth`, and `NoIndex` protect or annotate staff routes. |
| [`app/Services/`](../app/Services/) | Business rules and data access. Services use PHP Data Objects (PDO) and SQL through Laravel's database connection, returning associative arrays. Find the persistence logic here when tracing a feature. Habi uses no Eloquent models. |
| [`AppServiceProvider.php`](../app/Providers/AppServiceProvider.php) | Supplies PDO, session access, file directories, order mail, the model generator, and the selected chat provider. Also registers the numeric `{id}` route constraint, chat throttling, production URL rules, and periodic removal of expired cache rows. |
| [`app/Support/`](../app/Support/) | Shared helpers. `Catalog` defines fibers and the placeholder weaver, `CatalogCache` versions reads, `Locale` and `LocalDate` handle language and dates, `Meta` builds page metadata, and `PlainText` validates editorial text. |
| [`database/`](../database/) | Migrations define tables and upgrade older SQLite files. Seeders supply initial sample data and the first administrator. |
| [`resources/js/`](../resources/js/), [`resources/css/`](../resources/css/) | React pages, components, layouts, browser helpers, TypeScript data types, styles, and the Three.js viewer. |
| [`resources/views/`](../resources/views/) | Blade templates for the HTML shell, error pages, and email. React renders the interactive pages after the shell loads. |
| [`public/assets/`](../public/assets/), [`storage/`](../storage/) | `public/assets/` contains shipped art, fonts, product photos, and GLB models. Laravel uses `storage/` for framework working files and logs. Runtime uploads, proofs, and generated models live under `HABI_DATA_DIR`. |
| [`config/`](../config/), [`tests/`](../tests/) | Environment-driven runtime settings and automated checks for HTTP flows, data rules, upgrades, localization, and repository conventions. |

On the first page load, [`app.blade.php`](../resources/views/app.blade.php) emits the metadata, Inertia payload, stylesheet references, and current page's JavaScript entry. [`app.tsx`](../resources/js/app.tsx) resolves the page name to `Pages/<Name>.tsx` and mounts React. It loads page modules individually, so a shopper's browser only needs the pages they visit and their shared dependencies. Inertia links can request page data and swap screens without reloading the HTML shell. [`HandleInertiaRequests.php`](../app/Http/Middleware/HandleInertiaRequests.php) shares locale, translations, cart, toast, and chat availability, plus staff-specific props such as notices, the signed-in email, and shipping region labels.

## Storefront and public routes

The public route definitions are in [`routes/web.php`](../routes/web.php). An **Inertia page** in the tables below is the filename under [`resources/js/Pages/`](../resources/js/Pages/). A mutation typically returns a `303` redirect, telling the browser to load the destination with `GET`.

| Method and URL | Controller | Page or response |
| --- | --- | --- |
| `GET /` | [`StorefrontController::home`](../app/Http/Controllers/StorefrontController.php) | `Home.tsx` shows the brand story, animated hero, material carousel, featured bags, and journal preview. The preview uses deferred Inertia props so articles can load after the initial response. |
| `GET /products` | `StorefrontController::products` | `Products.tsx` combines `q`, `category`, `fiber`, `region`, `sort`, `hide_sold_out=1`, and `page`. [`FilterToggle.tsx`](../resources/js/components/FilterToggle.tsx) helps reveal the filters on small screens. |
| `GET /product/{slug}` | `StorefrontController::product` | `Product.tsx` shows the gallery, optional 3D view, quantity controls, shipping rates, and the bag's materials and maker story. A slug is the readable part of the URL. |
| `GET /api/product/{slug}/stock` | `StorefrontController::stock` | JSON with `slug`, effective `stock`, and `low_stock_threshold`. An unknown or hidden product returns `404`. |
| `GET /api/product/{slug}/3d` | `StorefrontController::config3d` | JSON with the bag configuration and the matching authored or generated GLB URL when available. A missing product or configuration returns `404`. |
| `GET /models/{slug}.glb` | [`BagModelController`](../app/Http/Controllers/BagModelController.php) | Serves a generated GLB from the persistent models directory. The 3D config includes a modification-time query parameter so a rebuilt file gets a new URL. |
| `GET /weavers`, `GET /weavers/{slug}` | [`WeaversController`](../app/Http/Controllers/WeaversController.php) | `Weavers.tsx` lists public maker profiles. `Weaver.tsx` shows a maker and their visible bags. |
| `GET /journal`, `GET /journal/{slug}` | [`JournalController`](../app/Http/Controllers/JournalController.php) | `Journal.tsx` lists published articles. `Article.tsx` shows the body, sources, and a related bag when one is found. |
| `GET /cart`, `POST /cart/{add,update,remove}` | [`CartController`](../app/Http/Controllers/CartController.php) | `Cart.tsx` and the shared drawer use the same bag data. Mutations redirect with feedback. |
| `GET /checkout`, `POST /checkout/shipping` | [`CheckoutController`](../app/Http/Controllers/CheckoutController.php) | `CheckoutShipping.tsx` collects the contact and delivery information. |
| `GET` or `POST /checkout/payment`, `POST /api/payment/simulate` | `CheckoutController` | `CheckoutPayment.tsx` collects the payment choice or proof. The simulation route participates in the checkout redirect flow. |
| `GET /checkout/review`, `POST /checkout/place`, `GET /order/{orderNumber}` | `CheckoutController` | `CheckoutReview.tsx` summarizes the purchase. Successful placement redirects to `Order.tsx`. |
| `GET` or `POST /track` | [`TrackController`](../app/Http/Controllers/TrackController.php) | `Track.tsx` looks up an order by reference and checkout email and displays the timeline. |
| `POST /lang` | [`LanguageController`](../app/Http/Controllers/LanguageController.php) | Saves English or Filipino and redirects back. |
| `GET /uploads/{name}` | [`UploadController`](../app/Http/Controllers/UploadController.php) | Serves a recognized public image upload with its MIME type. |
| `POST /api/chat`, `POST /api/chat/reset` | [`ChatController`](../app/Http/Controllers/ChatController.php) | Streams answer text and source links as newline-delimited JSON, or clears the visitor's chat history. Both endpoints depend on chat being enabled. |

### What the collection can show

- [`ProductService.php`](../app/Services/ProductService.php) is the public catalog reader. It validates filters, returns eight results per page, clamps pagination, joins image and category data, and shapes product summaries and details. Default `featured` order is by ascending ID. The other supported sorts are `newest`, `price_asc`, and `price_desc`. Search matches names, descriptions, or materials and can be combined with the other filters.
- Public visibility requires an `active` listing and an active weaver. The `unassigned` placeholder is a deliberate exception that keeps eligible legacy products visible while withholding the placeholder profile. Deactivating an ordinary weaver also hides their listings from public product reads and purchasing. [`Catalog.php`](../app/Support/Catalog.php) defines the placeholder and [`ProductService::VISIBLE`](../app/Services/ProductService.php) shares the rule with cart and order queries.
- `listing_status`, `is_available`, and `stock` describe different things. The listing status controls publication. Turning off availability leaves an active listing visible as sold out and preserves its stored inventory. A listing with zero stock also displays as sold out. The optional hide-sold-out filter removes both cases from the collection.
- [`WeaverDirectoryService.php`](../app/Services/WeaverDirectoryService.php) selects public fields for active maker profiles. [`JournalService.php`](../app/Services/JournalService.php) selects published editorial content. Public routes use the plural `/weavers`. The signed-in workspace uses the singular `/weaver`.

## Cart, checkout, and orders

### From adding a bag to placing an order

1. **Bag.** [`CartService.php`](../app/Services/CartService.php) stores a `product_id → quantity` map in the visitor's session. It fetches current prices and stock when reading or changing the bag. It clamps quantities to available inventory and removes lines that can no longer be bought. Stock-change notices can persist across page visits, while mutation feedback is a one-time message. Adding an item holds no inventory.
2. **Shipping.** [`ShippingService.php`](../app/Services/ShippingService.php) validates the contact and address fields, including a Philippine mobile number with a `09` or `63` prefix, and calculates the authoritative fee. The rates are ₱120 for Metro Manila, ₱180 for Luzon, ₱220 for Visayas, and ₱250 for Mindanao. Shipping is free strictly above a ₱5,000 subtotal. Saving shipping clears the previous payment choice and stores the validated address in `checkout` session state.
3. **Payment.** Cash on delivery records the method. Bank and e-wallet transfers both use `transfer` and require a sender reference and staged image proof. [`PaymentSimulator.php`](../app/Services/PaymentSimulator.php) validates card fields and generates an outcome locally in PHP. On approval the checkout keeps the result, last four digits, and brand. Full card details are used only for the simulation request.
4. **Review.** `CheckoutController` enforces the step order on the server. The payment step saves a fingerprint, a hash of the payment method and reviewed product IDs, quantities, and prices. Review checks that the bag still matches and issues an **idempotency key**, a unique token that lets retries identify the same purchase.
5. **Place.** [`OrderService::placeOrder()`](../app/Services/OrderService.php) starts `BEGIN IMMEDIATE`, obtaining SQLite's write reservation up front so competing writes run one at a time. It checks for an already committed order with the key, revalidates payment, shipping and line snapshots, then uses guarded updates to decrement stock. It writes the order, item snapshots, stock audit, and opening status events together. A transfer also records the promoted proof. A failed transaction rolls back database writes and removes any promoted proof copy made by that attempt.
6. **Confirmation.** The controller saves the reference in the session's `completed_orders` and clears the bag and checkout state. A repeat of a completed submission returns the same reference. `GET /order/{orderNumber}` requires the session that recorded that order. The order number has the form `H-YYYYMMDD-NNNN`, with its sequence allocated under the placement transaction.

Money is stored and computed as integer **centavos**. ₱120 is `12000`, which avoids floating-point rounding in totals. An order item's **snapshot** preserves the product name, unit price, quantity, line total, and weaver attribution at placement. That is why a later rename, price change, or weaver reassignment leaves the historical order intact. A change in stock or price during checkout can send the visitor back to the bag to review the updated purchase. See [`CheckoutFlowTest.php`](../tests/Http/CheckoutFlowTest.php) and [`PlacementV2Test.php`](../tests/Services/PlacementV2Test.php).

[`CheckoutException.php`](../app/Services/CheckoutException.php) identifies a recoverable business failure with a reason such as `stock`, `changed`, or `invalid` and a shopper-facing message. The controller returns the shopper to the appropriate step. An unexpected placement failure returns the review screen with a retry message and keeps the submission key so a retry can recover the same order if the first attempt committed.

### Fulfillment, payment, and stock

```mermaid
flowchart LR
    pending --> confirmed --> packed --> shipped --> delivered
    pending --> rejected
    confirmed --> cancelled
    packed --> cancelled
```

Every order starts `pending` for fulfillment. Payment has an independent state. The admin order page sends the displayed status pair back as `expected`; `OrderService` checks it inside the write transaction before changing anything. This prevents an old tab from applying a decision to a newer order state.

| Payment method | Initial payment status | What staff can do |
| --- | --- | --- |
| Cash on delivery (`cod`) | `unpaid` | Confirm without prior payment and mark cash paid after the order has shipped or been delivered. |
| Bank or e-wallet transfer (`transfer`) | `for_verification` | Accept the proof to set `paid` and allow confirmation. Refusing the proof sets payment to `rejected` and leaves the order pending for a separate fulfillment decision. |
| Approved simulated card (`card`) | `paid` | Confirm and advance fulfillment normally. |

Rejection requires a pending order and a reason. Cancellation requires a confirmed or packed order and a reason. Both return the purchased quantities and write a stock audit record per item plus the order event in the same transaction. Refusing a payment proof alone does not return stock. Tracking reads the resulting events and statuses. [`StockService.php`](../app/Services/StockService.php) handles staff-initiated inventory adjustments, validating the change and reason, checking the current stock at commit, and writing its own `stock_audit` record.

### Tracking and notifications

[`TrackingService.php`](../app/Services/TrackingService.php) matches the reference against the checkout email and builds the customer-facing order view. It uses `login_attempts` to limit repeated lookup failures. Five failed lookups lock tracking for that client IP for 60 seconds. `TrackController` formats event times in Philippine time. Ordinary requests receive `404`, `422`, or `429` for applicable failures, including `Retry-After` on a lockout. Inertia responses use `200` for the screen so it can display the error inline.

[`OrderMailer.php`](../app/Services/OrderMailer.php) sends placement and update emails after their database changes commit. It uses the locale stored on the order even when the update comes from an English admin screen. The two messages come from [`OrderPlaced.php`](../app/Mail/OrderPlaced.php) and [`OrderUpdated.php`](../app/Mail/OrderUpdated.php), both using [`mail/order.blade.php`](../resources/views/mail/order.blade.php). A transport failure is reported and the committed order remains in place.

## Administration

[`routes/admin.php`](../routes/admin.php) groups the English staff area at `/admin`. [`AdminAuth.php`](../app/Http/Middleware/AdminAuth.php) checks the signed-in administrator's session, and sign-in is handled by [`AuthService.php`](../app/Services/AuthService.php). The service verifies password hashes, locks the role, email, and IP combination for 60 seconds after five failures, and clears the failure counter on success. The sign-in controller regenerates the session ID. Admin and weaver sign-ins have separate session keys and throttle namespaces. [`AdminScreen.php`](../app/Http/Controllers/Admin/AdminScreen.php) supplies admin page naming and actor identity, using the shared [`StaffController.php`](../app/Http/Controllers/Staff/StaffController.php) for page rendering, flash messages, and form-scoped errors and safe old input.

| Area under `/admin` | Controller | Service and React pages |
| --- | --- | --- |
| `/login`, `/logout`, `/`, `/audit` | [`AdminController`](../app/Http/Controllers/Admin/AdminController.php) | `AuthService` handles sign-in. `AdminProductService` and `OrderService` provide dashboard metrics. `StockService` provides history. `Login.tsx`, `Dashboard.tsx`, and `Audit.tsx` render these screens. |
| `/products` and its create, edit, archive, restore, approve, deactivate, and stock actions | [`AdminProductController`](../app/Http/Controllers/Admin/AdminProductController.php) | [`AdminProductService`](../app/Services/AdminProductService.php) validates listings, prices, media configuration, ownership, and publication state. `ImageUploadService` handles photos. `Products.tsx` hosts the table and related dialogs. |
| `/inventory`, `/inventory/{id}/adjust`, `/inventory/{id}/review` | `AdminProductController` | `StockService` previews and applies stock deltas with audit records. `Inventory.tsx` renders the stock list and the adjust and review dialogs. The write endpoint is `POST /admin/products/{id}/stock`. |
| `/orders`, `/orders/{number}`, and status, cancel, reject, payment, and proof actions | [`AdminOrderController`](../app/Http/Controllers/Admin/AdminOrderController.php) | `OrderService` handles filters, order items, status transitions, and event history. The controller groups items for display and uses `PaymentProofService` to locate the private file. `Orders.tsx` lists orders and `Order.tsx` provides detail and review actions. |
| `/weavers` and account actions | [`AdminWeaverController`](../app/Http/Controllers/Admin/AdminWeaverController.php) | [`AdminWeaverService`](../app/Services/AdminWeaverService.php) creates and edits maker identities, sets initial or replacement passwords, and activates or deactivates accounts. `Weavers.tsx` shows the list and action dialogs. `WeaverForm.tsx` handles create and edit. |
| `/categories` and category actions | [`AdminCategoryController`](../app/Http/Controllers/Admin/AdminCategoryController.php) | [`CategoryService`](../app/Services/CategoryService.php) manages category names, order, and active status. It prevents deactivation while active or pending listings use the category. `Categories.tsx` contains the list and dialogs. |
| `/customers`, `/customers/{key}` | [`AdminCustomerController`](../app/Http/Controllers/Admin/AdminCustomerController.php) | [`CustomerService`](../app/Services/CustomerService.php) derives customer records from orders grouped by checkout email. The detail URL uses a hash of the normalized email. `Customers.tsx` and `Customer.tsx` show history and the sum of order totals excluding rejected and cancelled orders. |
| `/journal` and article actions | [`AdminJournalController`](../app/Http/Controllers/Admin/AdminJournalController.php) | [`AdminJournalService`](../app/Services/AdminJournalService.php) validates article text, sources, slugs, and publication state. `Journal.tsx` manages the list and `ArticleForm.tsx` handles authoring. |

The React pages in this table live in [`resources/js/Pages/Admin/`](../resources/js/Pages/Admin/). Staff actions that need a confirmation or preview use `GET` to render a dialog on the existing screen and `POST` to perform the write. Server-side services enforce the underlying rules even if a button is hidden or a previously loaded screen is stale.

[`AdminActionException.php`](../app/Services/AdminActionException.php) carries an expected staff-facing failure, such as a stock adjustment based on an outdated count. It can include a field to highlight and fresh values to show. Admin and weaver controllers use it to return actionable feedback on the relevant screen.

## Weaver portal

[`routes/weaver.php`](../routes/weaver.php) groups the English weaver workspace at `/weaver`. [`WeaverAuth.php`](../app/Http/Middleware/WeaverAuth.php) reloads the active account for each protected request and attaches it to the request. If the account is deactivated, the next request clears its sign-in. [`WeaverScreen.php`](../app/Http/Controllers/Weaver/WeaverScreen.php) exposes the current weaver to the portal controllers through the shared staff conventions.

| Area under `/weaver` | Controller | Service and React pages |
| --- | --- | --- |
| `/login`, `/logout`, `/`, `/profile` | [`WeaverController`](../app/Http/Controllers/Weaver/WeaverController.php) | `AuthService` handles sign-in and [`WeaverService`](../app/Services/WeaverService.php) handles the active account and editable profile. `Login.tsx`, `Dashboard.tsx`, and `Profile.tsx` show the entry, recent activity, and profile editing. |
| `/products` and create, edit, archive, and availability actions | [`WeaverProductController`](../app/Http/Controllers/Weaver/WeaverProductController.php) | [`WeaverProductService`](../app/Services/WeaverProductService.php) checks ownership when reading or writing. `Products.tsx` lists the maker's bags and opens the listing dialogs. |
| `/stock`, `/stock/{id}/adjust`, `/stock/{id}/review` | `WeaverProductController` | `StockService` applies the same adjustment and audit rules with a weaver ownership check. `Stock.tsx` hosts the two-step adjustment flow. The write goes to `POST /weaver/products/{id}/stock`. |
| `/orders`, `/orders/{number}` | `WeaverController` | [`WeaverOrderService`](../app/Services/WeaverOrderService.php) reads only order lines attributed to the weaver at placement. `Orders.tsx` and `Order.tsx` show those lines, statuses, and delivery city and region. |
| `/earnings` | `WeaverController` | [`EarningsService`](../app/Services/EarningsService.php) adds up the weaver's own lines and supports inclusive date filters based on the stored order date. `Earnings.tsx` presents the totals and line breakdown. |

These pages live in [`resources/js/Pages/Weaver/`](../resources/js/Pages/Weaver/). A new weaver listing starts `pending_review` with a generated SKU and a primary photo. An administrator can approve it to `active`. A weaver can archive their own pending or active listings and toggle availability separately. An administrator's `deactivated` status makes the listing read-only for the weaver. A request for another weaver's product or an order containing none of their items returns `404`. Weaver order queries expose fulfillment and payment status, city and region, and the maker's own items. Customer contact details, full addresses, proofs, and other makers' lines are excluded from that view.

Earnings count as **earned** when the order is both delivered and paid. Other eligible orders contribute to **pending**. Rejected and cancelled orders are excluded. The calculation uses the weaver's item totals at a 100% share and excludes order-level shipping fees. The same item attribution is used after a product moves to a different weaver.

## SQLite schema and data lifecycle

SQLite puts the shop in a file. [`config/database.php`](../config/database.php) selects it, and the application uses foreign keys plus checks on values such as nonnegative stock and valid status names. This diagram shows the main catalog and purchase relationships. An order has at most one transfer proof, and legacy order items can have an empty weaver reference.

```mermaid
erDiagram
    weavers ||--o{ products : makes
    categories ||--o{ products : groups
    products ||--o{ product_images : has
    products ||--o{ stock_audit : records
    products ||--o{ order_items : references
    weavers |o--o{ order_items : credited_on
    orders ||--o{ order_items : contains
    orders ||--o{ order_events : records
    orders ||--o| payment_proofs : may_have
```

| Table or group | Meaning |
| --- | --- |
| `admins`, `weavers` | Separate staff identities and password hashes. A weaver row also contains the public profile and an account activity flag. |
| `categories`, `products`, `product_images` | Categories define names, visibility of the category option, and sort order. Products link owners and categories and record a SKU, public slug, price, stock, availability, publication state, and heritage fields. Dimensions and optional 3D configuration are JSON text. Images are separate rows with primary and sort flags. |
| `orders`, `order_items` | The order header holds the customer, address, shipping fee, totals, locale, payment and fulfillment states, reference, and unique placement key. Each item captures what was purchased and the original maker attribution. Customer history is queried from these tables. |
| `order_events`, `payment_proofs` | Events store changes to fulfillment and payment, their actor, time, and optional note. Proof rows link an order to the stored transfer image and its review details. |
| `stock_audit` | Before and after stock, reason, timestamp, and an admin or weaver ID where applicable. Placement, restoration, and manual adjustments leave entries here. |
| `journal_articles` | Article title, excerpt, body, sources, optional cover, publication status, and publishing timestamps. |
| `login_attempts`, `catalog_state` | Shared table for sign-in and tracking throttles, with distinct keys. `catalog_state` is a single version row advanced by catalog writes. |
| `sessions`, `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`, `migrations` | Laravel infrastructure. With the database session driver, the guest cart is stored inside the Laravel session payload. There are no dedicated cart or customer tables. |

### Migrations and seed content

| File | Role |
| --- | --- |
| [`0001_01_01_000000_create_sessions_table.php`](../database/migrations/0001_01_01_000000_create_sessions_table.php), [`0001_01_01_000001_create_cache_table.php`](../database/migrations/0001_01_01_000001_create_cache_table.php), [`0001_01_01_000002_create_jobs_table.php`](../database/migrations/0001_01_01_000002_create_jobs_table.php) | Create Laravel's session, cache, and queue tables. |
| [`2026_12_01_000000_create_habi_schema.php`](../database/migrations/2026_12_01_000000_create_habi_schema.php) and [`SchemaV2Upgrade.php`](../app/Database/SchemaV2Upgrade.php) | Create the Habi tables and upgrade older Slim-era databases. The upgrade adds the default categories, can rebuild products and orders while preserving IDs, and adds missing columns and indexes. The migration checks foreign-key integrity before committing. |
| [`2026_12_02_000000_use_sample_bag_photos.php`](../database/migrations/2026_12_02_000000_use_sample_bag_photos.php) | Switches matching historical sample image paths from drawings to photos while preserving later image choices. |
| [`2026_12_06_000000_track_catalog_changes.php`](../database/migrations/2026_12_06_000000_track_catalog_changes.php) | Creates the catalog version row and triggers on products, product images, weavers, categories, and journal articles. |
| [`2026_12_08_000000_add_locale_to_orders.php`](../database/migrations/2026_12_08_000000_add_locale_to_orders.php) | Persists the placement language, with English as the default for earlier orders. |
| [`2026_12_09_000000_rename_sample_bags.php`](../database/migrations/2026_12_09_000000_rename_sample_bags.php) | Refreshes matching sample bags and weavers to the reviewed dataset. It matches specific existing names and slugs and retains price, stock, and listing status. |
| [`2026_12_10_000000_drop_replaced_product_images.php`](../database/migrations/2026_12_10_000000_drop_replaced_product_images.php) | Removes older secondary photo records where a primary photo exists. Admin and weaver forms now replace a product's photo and its image records together. |
| [`DatabaseSeeder.php`](../database/seeders/DatabaseSeeder.php), [`ProductCatalog.php`](../database/seeders/ProductCatalog.php), [`SampleContent.php`](../database/seeders/SampleContent.php) | On a database without an admin, insert the configured first administrator, four sample weavers, four bags, and three published articles. Missing or invalid seed credentials raise [`MissingAdminCredentialsException.php`](../database/seeders/MissingAdminCredentialsException.php). Sample weavers have public profiles and need an admin-assigned password to sign in. |

Editing a seeder changes what future seed runs insert. Existing shops have an administrator, so `db:seed` skips them. The photo and rename migrations show how Habi updates an established catalog while preserving data outside the targeted rows. The [README reset instructions](../README.md#reset-the-demo-data) describe the destructive local reset command.

## Frontend and visual assets

### Shared UI and browser helpers

| Source | Purpose |
| --- | --- |
| [`layouts/StorefrontLayout.tsx`](../resources/js/layouts/StorefrontLayout.tsx) | Customer shell with navigation, mobile menu, bag drawer, toast feedback, footer, chat launcher, and page metadata. [`LanguageSwitch.tsx`](../resources/js/components/LanguageSwitch.tsx) posts language changes to `/lang`. |
| [`layouts/StaffLayout.tsx`](../resources/js/layouts/StaffLayout.tsx), [`components/weaver/WeaverShell.tsx`](../resources/js/components/weaver/WeaverShell.tsx) | Staff navigation, status messages, and dialogs. `WeaverShell` supplies the weaver-specific navigation and identity to the shared staff layout. |
| [`components/cart/`](../resources/js/components/cart/), [`lib/cart.ts`](../resources/js/lib/cart.ts) | `CartDrawer.tsx` renders the header bag panel, `CartLineItem.tsx` shares item controls with the full bag page, `CartBits.tsx` shows notices and the empty state, and `Toasts.tsx` shows short feedback. The helper sends Inertia posts, serializes client-side bag changes, and supplies display rates for estimates. The checkout server computes the final shipping charge. |
| [`components/checkout/CheckoutParts.tsx`](../resources/js/components/checkout/CheckoutParts.tsx) | Shared checkout structure, progress, field feedback, and totals. The individual checkout pages own step-specific fields and submit actions. |
| [`components/admin/`](../resources/js/components/admin/) | Staff form and table primitives in `ui.tsx`, photo selection and upload preview in `ImagePicker.tsx`, catalog filter controls in `ProductFilters.tsx`, and status chip styles in `chips.tsx`. |
| [`components/`](../resources/js/components/) | Common UI pieces such as `ProductCard`, `StockChip`, `WeaverPortrait`, `Breadcrumb`, `Icon`, `PageHead`, and `OrderLabels`. `Content` renders paragraphs and journal sources. |
| [`types/index.ts`](../resources/js/types/index.ts) | TypeScript shapes for common Inertia data, including products, weavers, articles, cart, metadata, and customer-facing order details. Staff page-specific types often sit beside their components. |
| [`lib/`](../resources/js/lib/) | In addition to cart calls, `i18n.tsx` looks up translated labels and fills placeholders, `format.ts` presents centavos and text, `focusField.ts` helps field error links move focus, and `useMediaQuery.ts` observes viewport or motion preferences. |
| [`app.css`](../resources/css/app.css), [`habi-v3.css`](../resources/css/habi-v3.css) | Base typography, design roles, utilities and shared UI in `app.css`. Storefront-specific layouts, textures and visual treatment in `habi-v3.css`. The [Design System](DSD.md) records UI conventions. |
| [`vite.config.ts`](../vite.config.ts), [`tsconfig.json`](../tsconfig.json) | Vite builds both stylesheets and the React entry and proxies `/assets` to Laravel during development. TypeScript config defines the `@/` alias for `resources/js/` and the type-checking options. |

Product photos and their SVG counterparts live in [`public/assets/img/products/`](../public/assets/img/products/). Storefront artwork, hero imagery and editorial portraits live in [`public/assets/img/v3/`](../public/assets/img/v3/). [`public/assets/fonts/`](../public/assets/fonts/) contains the fonts and licenses. [`public/assets/img/email/`](../public/assets/img/email/) contains assets for the branded mail template. The built Vite assets are generated under `public/build/`.

### 3D viewer from page to model

1. [`Product.tsx`](../resources/js/Pages/Product.tsx) starts with the photo gallery. The Inertia `has_3d` prop decides whether to offer the 3D control.
2. [`ProductViewer.tsx`](../resources/js/components/ProductViewer.tsx) loads the viewer module in the background and fetches `/api/product/{slug}/3d`. It handles the loading deadline, retry, and WebGL fallback. It reuses one canvas holder for the inline viewer at 900 px and above and the full-screen dialog below that width. It handles keyboard controls and returns focus when the dialog closes.
3. `ProductService` decodes the `three_config` JSON. Model lookup first checks [`public/assets/models/`](../public/assets/models/) for a matching authored GLB, then checks the generated-model directory. With a configuration and no model URL, the viewer builds a procedural bag in the browser. The model URL is resolved outside the configuration cache so a newly generated file can show up on the next request.
4. [`viewer3d.js`](../resources/js/viewer/viewer3d.js) owns the Three.js scene, camera, lights, orbit controls, motion, and disposal of graphics resources. The authored models use named elements such as `Interior` and `InteriorTarget` to direct the Peek inside camera and animate hardware where present. [`bagFactory.js`](../resources/js/viewer/bagFactory.js) builds the geometry and generated textures for procedural bags. [`viewer3d.d.ts`](../resources/js/viewer/viewer3d.d.ts) describes the JavaScript interface for TypeScript callers.
5. The wrapper keeps animation inactive when the 3D mode or page is hidden. The viewer respects reduced motion. An unavailable WebGL renderer falls back to the product image, while other loading failures expose retry or the option to return to photos. The [3D Modeling Handoff](BLENDER-3D-HANDOFF.md) describes the model hierarchy, pivots, and export requirements.

### How the server generates a bag model

After a successful admin product save, [`GenerateBagModel.php`](../app/Jobs/GenerateBagModel.php) can dispatch generation after the HTTP response when Blender is available and automatic generation is enabled. It reads the latest configuration and leaves shipped models alone. If the 3D view was disabled, it deletes the generated copy. If a build fails, the job logs the failure and the browser can still use procedural geometry.

[`BagModelService.php`](../app/Services/BagModelService.php) passes the shape, size, textures, handles, and lining settings from `three_config` to [`generate.py`](../tools/bag-models/generate.py) in headless Blender. The script exports a GLB using the viewer's node names. The service atomically renames the finished file into `HABI_DATA_DIR/models/`, so visitors receive a complete file. [`GenerateBagModels.php`](../app/Console/Commands/GenerateBagModels.php) exposes `php artisan bags:model` with explicit slugs, `--missing`, or `--all` for manual builds. The [Blender setup notes](BLENDER-3D-HANDOFF.md#setup) cover configuration and small-VM memory constraints.

## Language content and search metadata

- **Language selection.** [`LanguageController.php`](../app/Http/Controllers/LanguageController.php) writes the selected language to the session and a one-year `habi_lang` cookie. [`SetLocale.php`](../app/Http/Middleware/SetLocale.php) checks the session first, then the cookie, then defaults to English. Admin and weaver routes always use English.
- **Interface copy.** [`lang/en.json`](../lang/en.json) and [`lang/fil.json`](../lang/fil.json) share flat keys, `:name` placeholders, and `.one` and `.other` plural forms. PHP looks up strings with `__()` and React uses `useT()`. Inertia sends translations as a once prop keyed by locale and a hash of the strings so the browser can reuse the same catalog on later visits. [`Locale.php`](../app/Support/Locale.php) supplies the English fallback.
- **Editorial copy.** Product descriptions and stories, weaver stories, category names, and journal titles, excerpts, and bodies have optional `*_fil` fields. Public services fall back to English if the Filipino field is empty. [`PlainText.php`](../app/Support/PlainText.php) normalizes paragraphs, rejects markup in editorial text, and validates source links. The public components render escaped text and build links for allowed source URLs.
- **Metadata.** [`Meta.php`](../app/Support/Meta.php) supplies title, description, social image, and indexing flags. Blade prints initial metadata and canonical URLs before any JavaScript, so previews get their tags with the first HTML. [`PageHead.tsx`](../resources/js/components/PageHead.tsx) updates the browser tab title during Inertia navigation. Customer bag, checkout, confirmation, and tracking pages set `noindex` metadata. Staff pages also get an `X-Robots-Tag` header from [`NoIndex.php`](../app/Http/Middleware/NoIndex.php). The deployed app serves the React UI in the browser.

## Caching and live data

| Layer | What it keeps and how it stays current |
| --- | --- |
| `CatalogCache` | Reuses public product, category, weaver, and journal reads for up to 600 seconds. Keys include the SQLite catalog version and, for localized queries, the locale. Triggers increment the version as part of the same transaction as the catalog write, including changes to stock. Old keys become unreachable and expire. Free-text product searches skip this cache. |
| Spatie response cache | Reuses full HTML for eligible `GET` requests on the seven public page routes. [`StorefrontCacheProfile.php`](../app/Http/ResponseCache/StorefrontCacheProfile.php) gates both lookup and storage, excluding Inertia requests, search and unknown query keys, and visitor sessions with a bag or feedback. The response key also includes locale, catalog version, and Inertia build version. Settings live in [`config/responsecache.php`](../config/responsecache.php). |
| Inertia browser state | Public links can prefetch page props for 30 seconds by default. [`app.tsx`](../resources/js/app.tsx) flushes those prefetched copies after a non-GET visit finishes, so a bag mutation or language switch drops the old props. |

The stock and 3D JSON routes send `Cache-Control: no-store` to the browser. Their underlying catalog reads can still use versioned server-side caching. The cart and order services use current SQLite rows when validating quantities, prices, and visibility. An old page showing an item in stock cannot authorize a purchase by itself.

The collection URL currently uses `hide_sold_out`. The full HTML cache's query allowlist spells it `hide_soldout`, so requests with the working filter bypass the shared HTML cache. See [`StorefrontController.php`](../app/Http/Controllers/StorefrontController.php) and [`StorefrontCacheProfile.php`](../app/Http/ResponseCache/StorefrontCacheProfile.php).

## Files and external integrations

### Public image uploads and private transfer proofs

[`ImageUploadService.php`](../app/Services/ImageUploadService.php) validates JPEG, PNG, or WebP from the file bytes, with a 2 MB limit. Product photos, weaver photos, and journal covers can be stored under `HABI_DATA_DIR/uploads/` with generated filenames. [`UploadController.php`](../app/Http/Controllers/UploadController.php) serves valid known names at `/uploads/`.

[`PaymentProofService.php`](../app/Services/PaymentProofService.php) uses the same image validation. It stages a transfer proof in `HABI_DATA_DIR/proofs/tmp/` and removes staged files older than 24 hours on a best-effort basis when staging new ones. Placement copies the staged image into `proofs/`, then removes the staged original after commit. If placement rolls back, the promoted copy is removed so the staged image can support a retry. The private proof is served by `GET /admin/orders/{number}/proof`, behind admin authentication, with a `no-store` response. See [`AdminOrderController.php`](../app/Http/Controllers/Admin/AdminOrderController.php).

### Shop chatbot

[`ChatWidget.tsx`](../resources/js/components/chat/ChatWidget.tsx) renders the storefront launcher and conversation. It sends the question and the current page's path to `ChatController` and displays streamed text as it arrives. The endpoint sends `delta` text lines followed by `done` with source links or `error` if the reply fails partway. A failure before the first text returns `503`. Successful replies keep up to six recent user or assistant messages in the session. Reset clears that history. The ask limits default to six requests per minute per visitor, keyed by session when available or IP otherwise, and 30 per minute site-wide.

| Backend file | Responsibility |
| --- | --- |
| [`KnowledgeBase.php`](../app/Services/Chat/KnowledgeBase.php) | Builds reference documents from [`resources/chatbot/guide.md`](../resources/chatbot/guide.md), public product data, active public weavers, and published journal articles. It also resolves the public product, weaver, or article page currently in view. |
| [`Document.php`](../app/Services/Chat/Document.php), [`Retriever.php`](../app/Services/Chat/Retriever.php) | Represent each reference and rank them with BM25, a keyword-relevance score that gives more weight to distinctive matches. The index is built in memory. |
| [`ChatService.php`](../app/Services/Chat/ChatService.php) | Prepares matching references, the current public page when known, and recent conversation for the model. It uses the current page title to improve keyword retrieval and selects up to three storefront links from strong matches. |
| [`ChatModel.php`](../app/Services/Chat/ChatModel.php), [`GroqChatModel.php`](../app/Services/Chat/GroqChatModel.php), [`GeminiChatModel.php`](../app/Services/Chat/GeminiChatModel.php) | Define the model interface and the two HTTP adapters. Groq yields chunks from server-sent events, while the Gemini adapter yields its complete reply as one chunk. [`ChatUnavailableException.php`](../app/Services/Chat/ChatUnavailableException.php) lets the endpoint handle provider failures consistently. |

Groq is the default. Setting `HABI_CHAT_PROVIDER=gemini` selects Gemini. Chat requires the selected provider's API key and can be disabled through `HABI_CHAT_ENABLED`. The model request contains the question, recent chat, and selected reference text. The knowledge base has access to public content and does not read orders, contact records, carts, or payment proofs. Provider settings are in [`config/habi.php`](../config/habi.php) and [`config/services.php`](../config/services.php).

## Configuration and deployment

| Source | Where it fits |
| --- | --- |
| [`.env.example`](../.env.example), [`config/habi.php`](../config/habi.php) | Local template and app-specific settings for the data directory, admin seed identity, sample transfer accounts, and chat. `APP_URL` determines the production URL root, and `APP_KEY` protects framework cookies and other encrypted data. |
| [`config/database.php`](../config/database.php), [`config/session.php`](../config/session.php), [`config/cache.php`](../config/cache.php) | Connection, session, and cache stores. `DB_DATABASE` identifies the SQLite file. The supplied local and Docker environment defaults use database-backed sessions and cache. |
| [`config/app.php`](../config/app.php), [`config/auth.php`](../config/auth.php), [`config/inertia.php`](../config/inertia.php), [`config/octane.php`](../config/octane.php) | Framework settings for application defaults, Laravel's guard configuration, page delivery, and persistent workers. Habi's staff sign-ins use `AuthService` and its two role middleware classes. |
| [`config/logging.php`](../config/logging.php), [`config/filesystems.php`](../config/filesystems.php), [`config/queue.php`](../config/queue.php) | Laravel log channels, disk definitions, and queue settings. Habi's image and proof services take their own directory from `habi.data_dir`. The order mailer sends synchronously after the database commit. |
| [`config/mail.php`](../config/mail.php), [`resources/views/vendor/mail/`](../resources/views/vendor/mail/) | Mail transport, sender configuration, and branded HTML and text templates. The local example uses the log mailer. Real delivery depends on the configured transport. |
| [`composer.json`](../composer.json), [`package.json`](../package.json) | PHP and JavaScript dependencies and commands. `composer run dev` launches the Laravel development workflow. `npm run build` produces browser assets. The lockfiles pin the dependency trees used by CI. |
| [`Dockerfile`](../Dockerfile), [`docker/entrypoint.sh`](../docker/entrypoint.sh) | The build compiles assets in Node and runs PHP with Composer production dependencies, pinned RoadRunner, and Blender 4.5 LTS. Startup provides an app key, backs up a pre-Laravel database when detected, runs migrations and seeding, caches configuration and views, and starts Octane. |
| [`deploy/gce/`](../deploy/gce/) | The Google Cloud deployment has an app container and Caddy reverse proxy in `compose.yaml`. `setup.sh` prepares the VM, `update.sh` updates and restarts the stack, and `caddy/Caddyfile` handles HTTPS and proxies to the app. |
| [`render.yaml`](../render.yaml) | Defines the alternative Render Docker deployment, health check and persistent disk at `/app/data`. |
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) | Runs application checks and a separate Docker job that exercises Blender generation and checks that the app boots and preserves data across a restart. A configured `main` push can deploy after both jobs pass. |

The Docker runtime keeps `app.sqlite`, `uploads/`, `proofs/`, `models/`, and an app key generated when needed under `/app/data`. On the VM, `/srv/habi/data` is mounted there. Keeping the mount preserves the store across deployments. Octane keeps Laravel workers alive across requests, so request or visitor state belongs in the request, session, or request-scoped service instances. The application has `/up` as its framework health route. The deployment smoke checks use `/` to confirm the storefront responds. See the [README Docker instructions](../README.md#run-with-docker) for setup.

## Tests and change entry points

The PHP suite is configured in [`phpunit.xml`](../phpunit.xml). HTTP tests send requests through Laravel's kernel with an in-memory database, migrated and seeded for each test case that uses `HttpTestCase`. Service tests that use `IsolatedDatabaseTestCase` get temporary SQLite files. [`tests/TestSupport/`](../tests/TestSupport/) contains the test session wrapper, fake chat model, images helper, weaver fixtures, and an order worker for concurrency tests. [`tests/Fixtures/`](../tests/Fixtures/) contains sample image files and older SQLite schema SQL. These tests isolate writes from local shop data.

| If you change | Start reading here | Tests that exercise it |
| --- | --- | --- |
| Collection filters, product display, or public visibility | `StorefrontController`, `ProductService`, `Products.tsx`, and `Product.tsx` | [`StorefrontPagesTest.php`](../tests/Http/StorefrontPagesTest.php), [`ProductServiceTest.php`](../tests/Services/ProductServiceTest.php), [`DeactivatedWeaverVisibilityTest.php`](../tests/Services/DeactivatedWeaverVisibilityTest.php) |
| Bag, payment, or placement | `CartService`, `CheckoutController`, `ShippingService`, `PaymentSimulator`, and `OrderService` | [`CartServiceTest.php`](../tests/Services/CartServiceTest.php), [`CheckoutFlowTest.php`](../tests/Http/CheckoutFlowTest.php), [`PlacementV2Test.php`](../tests/Services/PlacementV2Test.php) |
| Admin actions, fulfillment, or inventory | `routes/admin.php`, the specific admin controller, `OrderService`, and `StockService` | [`AdminRoutesTest.php`](../tests/Http/AdminRoutesTest.php), [`OrderTransitionTest.php`](../tests/Services/OrderTransitionTest.php), [`StockServiceTest.php`](../tests/Services/StockServiceTest.php) |
| Weaver access, listings, or orders | `routes/weaver.php`, `WeaverAuth`, `WeaverProductService`, and `WeaverOrderService` | [`WeaverRoutesTest.php`](../tests/Http/WeaverRoutesTest.php), [`WeaverProductServiceTest.php`](../tests/Services/WeaverProductServiceTest.php), [`WeaverOrderServiceTest.php`](../tests/Services/WeaverOrderServiceTest.php) |
| Tracking, emails, language, or SEO | `TrackController`, `OrderMailer`, `lang/`, and the Blade shell | [`TrackingServiceTest.php`](../tests/Services/TrackingServiceTest.php), [`OrderEmailTest.php`](../tests/Http/OrderEmailTest.php), [`FilipinoFlowTest.php`](../tests/Http/FilipinoFlowTest.php), [`tests/I18n/`](../tests/I18n/), [`NoIndexTest.php`](../tests/Http/NoIndexTest.php) |
| Caching, chatbot, or uploads | `CatalogCache`, `StorefrontCacheProfile`, `ChatService`, and both file services | [`ResponseCacheTest.php`](../tests/Http/ResponseCacheTest.php), [`CatalogCacheTest.php`](../tests/Support/CatalogCacheTest.php), [`ChatEndpointTest.php`](../tests/Http/ChatEndpointTest.php), [`tests/Services/Chat/`](../tests/Services/Chat/), [`ImageUploadServiceTest.php`](../tests/Services/ImageUploadServiceTest.php), [`PaymentProofServiceTest.php`](../tests/Services/PaymentProofServiceTest.php) |
| Modeling or 3D delivery | `ProductService`, `BagModelService`, `GenerateBagModel`, and `viewer3d.js` | [`GeneratedBagModelTest.php`](../tests/Http/GeneratedBagModelTest.php), [`GeneratedBagModelsTest.php`](../tests/Conventions/GeneratedBagModelsTest.php), [`BagModelsTest.php`](../tests/Conventions/BagModelsTest.php) |
| Migration, seeded changes, styles, models, or docs | `database/`, `resources/css/`, `public/assets/models/`, and `docs/` | [`tests/Schema/`](../tests/Schema/), [`tests/Conventions/`](../tests/Conventions/) |

Run the repository's standard application checks from the project root.

```sh
php artisan test
vendor/bin/pint --test
npx tsc --noEmit
npm run build
```

PHPUnit verifies PHP rules and HTTP contracts. Pint checks PHP style. TypeScript verifies interface and component types, and the Vite build verifies that production assets bundle. The [Design System](DSD.md#reviewing-a-screen) and [3D Modeling Handoff](BLENDER-3D-HANDOFF.md) describe the browser checks for layout, keyboard navigation, motion preferences, and model interaction.

For the intended requirements, read the [PRD](PRD.md). For design decisions and invariants, see the [System Design](SDD.md). For role-based scenarios, use the [User Journey](USER-JOURNEY.md). The [Build Plan](BUILD.md) records project process and open work.
