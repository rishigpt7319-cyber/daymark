# Daymark

A daily spending coach. It records bank payments automatically (iPhone Shortcut and e-mail alerts into a Google Sheet),
shows what is left to spend today, and, in the next step, answers spending questions by voice using Sarvam AI.

## How it fits together

- **Frontend:** React, Vite, Tailwind CSS. An installable web app (PWA).
- **Server function:** `api/summary.ts` on Vercel. Holds the secrets and calls the Apps Script.
- **Database:** a Google Sheet, written and read through a Google Apps Script (`upi-tracker.gs`).
- **Voice AI:** Sarvam speech-to-text, chat and text-to-speech (next step).

## Run it on your own computer

```
npm install
npm run dev
```

Local development shows demo numbers. A published build reads your live Sheet.

## Settings (Vercel > Project > Settings > Environment Variables)

| Name | Value |
|---|---|
| `APPS_SCRIPT_URL` | The `/exec` link of your deployed Apps Script |
| `READ_KEY` | The `READ_KEY` value inside your Apps Script |

Never put either value in the code or in a screenshot.
