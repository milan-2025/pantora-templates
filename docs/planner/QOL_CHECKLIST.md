# Wedding planner: quality-of-life checklist

Everything here is to be built. Tick an item when it is merged and checked on the live site, and note the PR.
Batches are the order of work. Each batch ships as one pull request.

Rules for every item:
- It works for every plan (trial to Grand). Only existing limits apply, such as the guest limit.
- It is hidden or disabled in view-only mode where it changes data.
- It never mentions email notifications.
- It's added to the README planner features, and to the landing page where it's worth selling.
- It has tests for the logic, and it's checked in a browser before the PR.

## Batch 1: quick wins (live, #92)

- [x] **1. WhatsApp send queue (Guest List).** Step through guests one by one for invites, RSVP reminders or thank-yous. Each step opens WhatsApp with the message filled in. Coming back marks the guest "Sent" (for invites) and moves to the next guest. You can skip, pause or resume. WhatsApp doesn't allow bulk sending, so this is the fastest allowed way.
- [x] **2. Add to calendar.** A private calendar link (webcal/.ics) that updates itself. It covers functions, run sheet items, task deadlines and payment due dates, and works with Google Calendar and iPhone. Each person turns it on in 🔔 Settings, and can reset the link.
- [x] **3. WhatsApp all of one person's open tasks.** One message listing their open tasks with deadlines, from the "Open tasks by person" chips and from Family & team. It uses an editable template.
- [x] **4. Pay by UPI.** A UPI ID on vendors (and payments). "Pay ₹X" opens GPay, PhonePe or Paytm with the amount and a note filled in. Afterwards it asks "Mark as paid?" and fills in the paid date.
- [x] **5. "My tasks".** A "Me" chip in Tasks and a "Your next tasks" card on the dashboard, using the name picked in 🔔 Settings.

## Batch 2: tasks (live, #93)

- [x] **6. Act from the phone notification.** "Mark done" and "Snooze 2 days" on task notifications, and "Mark paid" on payment notifications. They work without opening the app.
- [x] **7. Fixed date or postpone.** A task can have a fixed date instead of "days before the wedding". There's also a "Push by 1 day / 3 days / 1 week" option.
- [x] **8. Checklist inside a task.** Sub-steps with ticks, shown as "2/4" in the grid.
- [x] **9. Updates on a task.** A short thread of updates on a task. The person who assigned it is notified when the assignee posts, and the other way round.

## Batch 3: grids (live, #94)

- [x] **10. Select many rows, act once.** Tick boxes on any page, then: set a field, assign, mark invited, mark done or delete. One Undo reverses it.
- [x] **11. One-click merge of duplicate guests.** It merges the guests the Guest List flags as possible duplicates into the one entered first, keeping every filled-in field (other names and numbers go into Notes).

## Batch 4: money (live, #96)

- [x] **12. Receipt and contract photos.** Attach photos or PDFs to payments and vendors, using the photo storage the gallery already has.
- [x] **13. What's due when.** A 60-day view of payments due by week, with weekly totals.
- [x] **14. Bride side / groom side totals.** What each side has spent and committed, using "Paid by".

## Batch 5: family and permissions (live, #100)

- [x] **15. Hide pages for one person.** For each collaborator, choose pages they can't see, such as Budget, Payments or Shagun. The server enforces it too.
- [x] **16. Parents mode.** Large text, only Guests, Tasks and Contacts, and big buttons. Switched on per device.
- [x] **17. Hindi interface.** A Hindi option for the app's menus, buttons and help text, starting with the screens parents mode uses. (The whole-app switch came with #98; parents mode, quick add and voice follow it.)
- [x] **18. Quick add with voice.** A floating "+" to add a guest, task or payment, with a microphone (the browser's built-in speech recognition, Hindi and English).

## Batch 6: wedding days (live, #101)

- [x] **19. Run sheet "Now / Next".** A live card on wedding days. The person responsible gets a notification 15 minutes before their item.
- [x] **20. Each vendor's slice.** One tap sends a vendor only their timings, place and contact person on WhatsApp.
- [x] **21. Morning summary.** As the wedding gets close, one daily notification, for example: "12 days to go: 3 tasks today, ₹40,000 due Friday". Each person can mute it in 🔔 Settings.

## Batch 7: getting started (built, in review)

- [x] **22. Starter plans by tradition.** Punjabi, Marwari, Gujarati, Bengali and South Indian. Each has its own functions, rituals and tasks, and you pick one when setting up.
