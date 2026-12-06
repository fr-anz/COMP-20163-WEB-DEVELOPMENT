Customers should be able to cancel their own order from the Track Order page while it is still pending (not yet confirmed or rejected by an admin).

Requirements:
- Add `POST /track/cancel` with the fields `reference`, `email` and an optional `reason`.
- Verify the order the same way the tracking lookup does (reference + checkout email), including its rate limiting.
- Only pending orders can be cancelled. Cancelling restores stock the same way an admin cancel does, and records the change in the order history as done by the customer.
- It must stay correct if an admin confirms the order at the same moment.
- On the Track Order page, show a Cancel order action for pending orders, with a confirmation step and an optional reason. After cancelling, show the updated order with a success message; on failure, show an error.
- English and Filipino.
- Add tests, and run the project's checks before you finish.

Work in this repository only. When you are done, reply with a short summary of what you changed and which checks you ran.
