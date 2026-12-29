# Daymark

**A daily spending coach you can talk to.** Daymark gives you a daily limit, records your bank debits automatically,
shows what is left to spend today, and answers money questions by voice or text in English and Hindi,
using Sarvam AI.

Built for the Sarvam Year-End Hackathon.

## The problem

Most people only find out where the money went at the end of the month. Budget apps need manual entry, so people stop using
them. Daymark works the other way round: you set a daily limit, every bank debit is captured without typing, and the app
tells you what you can still spend *today*, so you learn the value of each rupee and have more left to save and invest.

## What it does

- **Today screen:** money left today, total balance, today's spends, and spends by category.
- **Automatic capture:** bank SMS (iPhone Shortcut) and bank e-mail alerts (Gmail) land in a Google Sheet. No manual entry. Cash spends can be added in the app.
- **Analytics and Activity:** 7 or 30 day chart against your limit, categories, top payees, and a day by day list.
- **Ask Daymark (Sarvam voice AI):** tap the sparkle icon, ask "How much have I spent today?" by voice or text, and hear the answer.
- **Installable:** a PWA, so it can be added to the phone's Home Screen.

## Sarvam products used

| Step | Sarvam product | Model |
|---|---|---|
| Your voice to text | Speech-to-text | `saaras:v4` |
| Words the answer | Chat | `sarvam-105b-conversations` |
| Reads the answer aloud | Text-to-speech | `bulbul:v4-flash` |

The numbers never come from the AI. The server function adds up your real spends in code, hands the chat model a short list
of facts, and the model only words the reply. The bot stays on spending and does not give investment advice.
The Sarvam key lives only on the server.

## How it fits together

```
iPhone Shortcut (bank SMS) ─┐
Gmail capture (bank e-mail) ─┼─> Google Apps Script ─> Google Sheet (database)
In-app "Add spend" ─────────┘            ^
                                          │ read / write (secret key)
Phone (React PWA) ─> Vercel server functions ─> Sarvam: speech-to-text, chat, text-to-speech
```

- **Frontend:** React, Vite, Tailwind CSS, installable PWA (`src/`).
- **Server functions (Vercel):** `api/summary.ts` (read), `api/write.ts` (add spend, settings), `api/ask.ts` (voice bot).
- **Database:** a Google Sheet behind a Google Apps Script (`backend/apps-script/`).

## Demo mode

Anyone who opens the public link sees **made-up sample data**. Nothing real is read or saved, and the voice bot answers from the
sample data. Only the owner's PIN (Profile, then "Unlock") shows the real Sheet. If `APP_PIN` is not set, the app is demo only.

## Run it yourself

1. **Frontend locally**
   ```
   npm install
   npm run dev
   ```
   Local development shows sample numbers.
2. **Your own Sheet and script**
   - Create a Google Sheet, then Extensions, then Apps Script. Paste `backend/apps-script/Code.gs`.
   - Replace `SECRET` and `READ_KEY` at the top with your own values.
   - Deploy, then New deployment, type Web app, run as you, access Anyone. Copy the `/exec` link.
   - Optional: add `backend/apps-script/gmail-capture.gs` as a second file and run `installGmailTrigger` once.
   - Connect your bank SMS with an iPhone Shortcut that posts the message text to the `/exec` link.
3. **Deploy on Vercel** (free Hobby plan works). Import this repo and set these environment variables:

| Name | Value |
|---|---|
| `APPS_SCRIPT_URL` | The `/exec` link of your Apps Script |
| `READ_KEY` | The same `READ_KEY` you put in the script |
| `APP_PIN` | A PIN of your choice. It unlocks real data and writes |
| `SARVAM_API_KEY` | Your key from https://indus.sarvam.ai/key-management |
| `SARVAM_SPEAKER` | Optional. A Bulbul voice name |

Never commit keys or passwords. `.env*` files are ignored by git.

## Known limits (honest list)

- Capturing bank messages needs a one-time Shortcut setup on the phone. A self-serve sign-up is not built yet.
- Voice input from a phone browser was unreliable during testing. Typed questions and spoken answers work.
- Some payments send no SMS (for example Paytm payments from certain bank accounts). The Gmail capture covers the Union Bank e-mail alerts.
- Single user: one Google Sheet per deployment.

## What is next

Account Aggregator (consent based bank data through a regulated partner) to replace the Shortcut setup, safe-to-spend with EMIs and
card due dates, and an AI that labels spends automatically from behaviour.
