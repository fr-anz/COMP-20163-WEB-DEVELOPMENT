# Habi QA fixes

Source: Habi QA sheet. Numbers in brackets match the sheet's No. column.

## All / General

- [x] [1] No email is sent on order placement or on shipping status changes.
  Fixed: `OrderMailer` sends a confirmation when an order is placed and an update for every staff change to status or payment, after the change commits, in the language the order was placed in (new `orders.locale` column). Production needs real `MAIL_*` settings; with `MAIL_MAILER=log` the emails only go to the log.
- [x] [2] The 404 page has no footer and no site design.
  Cause: the Blade error page still had the old empty `<div class="v3-footer__weave">`, so the footer had no weave image. It now uses the weave `<img>` and has a warm background glow.
- [x] Fix mobile responsiveness.
  Checked every storefront, admin and weaver page at 375px and 768px: no horizontal overflow. The admin/weaver nav was the broken part (see Admin).

## User (storefront)

- [x] [3] Filipino translation error: change "4 bag" to "4 na bag".
  Also fixed the same missing linker in the item, weaver and category counts.
- [x] [4] The "g" in "Bags by X" is slightly cut off at the bottom. Confirmed on `/weavers/{slug}`: the gradient-text heading (`.v3-gradient-text--diagonal`) is 56px tall but its text needs 64px, so `background-clip: text` cuts off the descenders.
  Fixed for every gradient heading: shared padding below the text with a matching negative margin, so the layout does not move.
- [x] The faded design above the footer is cut off on the "Track Order" page. Confirmed: the second radial glow in `.v3-track-page::before` is centred at `40% 100%`, so the page's bottom edge cuts it in a flat line above the footer.
  The glow now fades out fully before the edge.
- [x] [5] The same footer problem is on the "Discover" page. Confirmed as the footer-edge problem, not text clipping: the woven background of `.v3-finale` stops in a hard line, then there is an 18px plain strip (`.v3-footer` `margin-top`) under the footer's drop shadow.
  The pattern now fades to white at the bottom of the last section.

## Admin

- [x] [6] Clearing the search does not reset to the default list of all items. Affects the "Inventory", "Orders" and "Customers" tabs.
  Cause: the search box only searched on Enter, so emptying it (deleting the text or the × button) sent nothing. Emptying it now reloads the full list. Orders has no search box, only filters; it now has a "Clear filters" button.
- [x] The nav bar is broken on mobile.
  The grid row stretched the nav bar into a tall band with the brand pushed below the links. Below 896px it is now a slim top bar (menu button, brand, current page) whose menu button opens the full sidebar nav as a drawer, like the storefront menu. Admin and weaver portals both use it.

## Weavers

- [x] Bags added by weavers do not show up in the catalogue.
  Weaver bags are "pending review" until an admin approves them (by design), and approved bags do appear (regression test added). Nothing in the admin area pointed out bags waiting for review, so the dashboard now shows a "Review bags" banner when any are pending. If QA saw an approved bag still missing on the live site, that needs a re-test there.

## Round 3 (sheet rows 11–16)

- [x] [11] The layout changes when FIL is selected.
  Confirmed between about 1024px and 1300px wide: the longer Filipino nav labels squeezed the header, so the EN | FIL pill shrank, "FIL" wrapped below the line and the links ran into the logo. The brand, pill and header tools no longer shrink, the header padding narrows on small desktops, and the Filipino nav link is now "Mga Manghahabi". The Meet the Weavers page heading keeps "Kilalanin ang mga Manghahabi".
- [x] [12] The hero is missing the "bayong edge" element.
  Added the design team's `bayong edge.png` as `hero-bayong-edge.webp`, plus an 800px version for phones. It sits over the bottom of the white panel and the photo cards, with the bag on top.
- [x] [13] Add a parallax effect to the Meet the Weavers collage.
  On scroll, the orange panels rise and each photo drifts the other way by its own depth. Each piece is at its design position when the collage is centred in the viewport. A small scroll listener (`useParallax` in `Home.tsx`) drives it, because Firefox-based browsers do not support CSS scroll-driven animations. Visitors who prefer reduced motion get the static collage.
- [x] [14] Make the footer shorter.
  It is now 230px tall on a 1440px screen, down from 424px, and the plaque is a little smaller.
- [x] [15] The mobile number field accepts more than 11 digits.
  The checkout now accepts only a Philippine mobile number: `09XX XXX XXXX` (11 digits) or `+63 9XX XXX XXXX`. The field stops accepting digits past that, and the server rejects any other number with "Enter an 11-digit mobile number, like 0917 123 4567."
- [x] [16] After an admin changes a product image, the previous image still shows on the storefront.
  Cause: "Replace photo" kept the old photo as a second, non-primary image, and the product page gallery lists every image. A new photo now replaces the old one, for both admins and weavers. The migration `2026_12_10_000000_drop_replaced_product_images` deletes the photos already left behind on the live site.
- [x] The filter dropdowns take too much space on phones.
  On every filtered list (Collection, admin Orders, Products, Inventory and Stock audit, weaver Earnings), the dropdowns now sit behind a "Filters" button on phones. The button shows how many filters are on, and the panel has a Clear button. On wider screens the fields stay in one row beside the title or search box. The layout lives in the `.v3-filterbar` and `.v3-filters` classes in `habi-v3.css`.
- [x] The chatbot feels slow, and cannot tell which bag the visitor is looking at.
  Replies now stream in as the model writes them (newline-delimited JSON from `POST /api/chat`; Groq's streamed completions, while Gemini still sends its reply in one piece). Each question also carries the page path: on a bag, weaver or journal page, that entry goes to the model first, marked as the current page, so "this bag" or "who made this?" is answered about it. A bag's entry then includes its weaver, materials, size and story. Only public catalog entries are looked up, and the current page is not repeated as a link under the reply. Replies follow the language of the question itself (`ChatService::questionLanguage()`, from common English and Filipino words, with Taglish counting as Filipino), so a Filipino question on the English site gets a Filipino answer; a question too short to tell uses the site language.
