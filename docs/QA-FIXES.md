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
  The grid row stretched the nav bar into a tall band with the brand pushed below the links. It is now one compact scrolling row, and the current page is scrolled into view.

## Weavers

- [x] Bags added by weavers do not show up in the catalogue.
  Weaver bags are "pending review" until an admin approves them (by design), and approved bags do appear (regression test added). Nothing in the admin area pointed out bags waiting for review, so the dashboard now shows a "Review bags" banner when any are pending. If QA saw an approved bag still missing on the live site, that needs a re-test there.
