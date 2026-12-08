# Habi QA fixes

Source: Habi QA sheet. Numbers in brackets match the sheet's No. column.

## All / General

- [ ] [1] No email is sent on order placement or on shipping status changes.
- [ ] [2] The 404 page has no footer and no site design.
- [ ] Fix mobile responsiveness.

## User (storefront)

- [ ] [3] Filipino translation error: change "4 bag" to "4 na bag".
- [ ] [4] The "g" in "Bags by X" is slightly cut off at the bottom. Confirmed on `/weavers/{slug}`: the gradient-text heading (`.v3-gradient-text--diagonal`) is 56px tall but its text needs 64px, so `background-clip: text` cuts off the descenders.
- [ ] The faded design above the footer is cut off on the "Track Order" page. Confirmed: the second radial glow in `.v3-track-page::before` is centred at `40% 100%`, so the page's bottom edge cuts it in a flat line above the footer.
- [ ] [5] The same footer problem is on the "Discover" page. Confirmed as the footer-edge problem, not text clipping: the woven background of `.v3-finale` stops in a hard line, then there is an 18px plain strip (`.v3-footer` `margin-top`) under the footer's drop shadow.

## Admin

- [ ] [6] Clearing the search does not reset to the default list of all items. Affects the "Inventory", "Orders" and "Customers" tabs.
- [ ] The nav bar is broken on mobile.

## Weavers

- [ ] Bags added by weavers do not show up in the catalogue.
