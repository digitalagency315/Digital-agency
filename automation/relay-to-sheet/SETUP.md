# Relay → Google Sheet (Lead Tracker)

Relay me jo bhi hota hai (nayi chat, customer ka message, chat resolve, rating), woh turant sheet me aa jata hai.
Free hai, Claude ki limit nahi lagti.

## Setup (10 minute)
1. Nayi Google Sheet banao: **Lead Tracker**.
2. **Extensions → Apps Script** → `Code.gs` ka pura code paste → Save.
3. ⚙️ **Project Settings → Script Properties → Add**: `RELAY_HOOK_KEY` = koi lamba random text (jaise `gz7Kq92mXvP4tR8w`). Ise kisi ko mat batana.
4. **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Deploy → Allow → jo URL mile (`https://script.google.com/macros/s/.../exec`) copy karo.
5. Relay → **API & Webhooks → Send events to other apps**:
   - Your URL: `<copy kiya URL>?key=<RELAY_HOOK_KEY wala text>`
   - Chaaro box tick → **Add webhook**.
6. Test: apne doosre number se Relay WhatsApp pe "hi" bhejo. Sheet me **Leads** tab me row aa jayegi, **Raw** tab me poora event.

## Qualified / Not qualified
- Qualified = stage Interested / Demo / Negotiation / Won, ya tag Hot
- Not qualified = stage Lost, ya tag Not interested

**Dhyan do:** Relay ke webhook me "stage badla" wala event nahi hai (sirf New chat, Customer message, Chat resolved, Rating).
Isliye stage tabhi sheet me update hoga jab us chat pe in 4 me se koi event aaye **aur** Relay us event me stage bhejta ho.
Pehla event aane ke baad **Raw** tab dekh ke pakka karenge. Agar stage nahi aata, to stage ke liye alag hourly sync lagega.
