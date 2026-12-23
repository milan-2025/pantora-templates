# Automatic WhatsApp messages

Built, and switched off. Couples see **Auto WhatsApp · Coming soon** in the planner, with a preview and a "Tell me when it's ready" button. Nothing can be sent or bought until you finish the steps below.

## What it does when it is on
- Sends invitations, RSVP reminders, stay and pickup details, updates and thank-yous from Pandora's own WhatsApp Business number.
- Invitations and reminders have two buttons, **Yes we are coming** and **Sorry cannot come**. A tap updates the Guest List by itself.
- One message per phone number, even when a family shares it. Only between 9 am and 8 pm India time.
- One credit per message. A message that fails gives its credit back.
- Anyone who replies **STOP** gets no more messages, from any wedding. **START** brings them back.

## How many couples want it
Admin → **Customer planners** → filter by **Asked for auto WhatsApp**.

## Switching it on
1. **Meta business account.** At business.facebook.com, verify Enigma Master (or the business you'll use) and add a WhatsApp Business account with a phone number that isn't used in the normal WhatsApp app. Add a payment method: Meta charges for each message delivered.
2. **Meta app.** At developers.facebook.com, make an app with the WhatsApp product. Create a system user with a permanent token that has `whatsapp_business_messaging` and `whatsapp_business_management`.
3. **Environment variables** in Hostinger (hPanel → Websites → Node.js → Environment variables):

   | Name | Where to find it |
   |---|---|
   | `WA_TOKEN` | the system user's permanent token |
   | `WA_PHONE_ID` | WhatsApp → API setup → Phone number ID |
   | `WA_BUSINESS_ID` | WhatsApp → API setup → WhatsApp Business Account ID |
   | `WA_APP_SECRET` | App settings → Basic → App secret |
   | `WA_VERIFY_TOKEN` | any long random text you choose |
   | `WA_GRAPH_VERSION` | optional, e.g. `v25.0` |

4. **Webhook.** WhatsApp → Configuration: address `https://pandoratemplates.com/api/wa/webhook`, the same verify token, and subscribe to **messages**.
5. **Approve the messages.** Run `npm run wa-templates` to read them, then `npm run wa-templates -- --send` to send all ten (five messages, English and Hindi) to Meta. Approval can take from minutes to a day or two. Meta may move a message from Utility to Marketing, which costs more.
6. **Test.** Admin → **Automatic WhatsApp**: choose *Testing*, add your own email, and give your planner some credits (Customer planners → your planner → WhatsApp credits). Send yourself an invitation and tap a button.
7. **Go live.** Choose *Everyone*, check the credit packs' prices, and email the couples who asked.

## What it costs you
In December 2026 Meta's published India rates were about ₹0.86 for a marketing message (invitations, reminders, thank-yous) and ₹0.115 for a utility one (stay details, updates), plus GST. Check the current card at developers.facebook.com/documentation/business-messaging/whatsapp/pricing before you set prices. A new number can only message a limited number of people a day at first; Meta raises the limit as you send good messages.

## Code
Rules and wording: `lib/waAuto/core.ts`. Queue, credits, replies: `lib/waAuto/server.ts`. The queue runs when someone presses Send and on the five-minute `/api/hostbook/cron` job. Page: `planner-app/autowa.js`. Tests: `tests/wa-auto.test.ts`.
