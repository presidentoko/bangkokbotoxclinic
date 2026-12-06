# bangkokfillers.com — Cloudflare Workers (2026-12-06)

Vercel (seoulvera team) answers 402 DEPLOYMENT_DISABLED. This serves the same
prerendered build from Cloudflare.

## Deploy
    npm run build && node scripts/cf-export.mjs
    powershell -File C:\Users\yn\.cf-tokens\cf.ps1 -Account xiaomi -Path <this folder> -Rest deploy
    powershell -File C:\Users\yn\.cf-tokens\cf.ps1 -Account xiaomi -Path <this folder> -Rest deploy,-c,cloudflare/www/wrangler.jsonc

Token (owner creates it, account that holds the bangkokfillers.com zone):
Workers Scripts: Edit, Workers Routes: Edit (zone bangkokfillers.com), Account Settings: Read.

Then purge the zone cache (old 402 / old HTML).

## Optional secrets (forms return 503 without them)
    wrangler secret put TELEGRAM_BOT_TOKEN
    wrangler secret put TELEGRAM_CHAT_ID

## Not available on this host
/admin, Redis ad slots / stored leads, Vercel crons (run indexnow by hand),
Vercel Analytics.

## Rollback
Delete the two Worker routes; traffic goes back to Vercel through the existing DNS.
