# Angpao

Pay day to pay day budgeting for iPhone, as a Home Screen web app. All data is encrypted (AES-256-GCM) on the phone. No account, no server, no tracking.

**Open:** https://belipede.github.io/budgetbuilder/

## Install
1. Open the link in Safari.
2. Share > Add to Home Screen. Always open it from the Home Screen icon (Safari tabs can wipe storage after 7 days unused).
3. Set a password, save the recovery code somewhere safe, then pick your budget format and amounts.

## Apple Pay auto-log (Shortcuts)
Shortcuts > Automation > + > Transaction > pick your cards > Run Immediately. Actions:
1. Text: `ANGPAO|[Amount]|[Merchant]|[Current Date]` (format the date as `yyyy-MM-dd HH:mm`).
2. Copy to Clipboard (and optionally Append to Text File `Angpao taps.txt`).

Then in Angpao: Settings > Apple Pay taps > Paste (or pick the file). Each tap is only added once.

## Tests
`npm install --no-save playwright && npx playwright install chromium && node tests/app.js && node tests/extras.js && node tests/claims.js`. They also run on every push and pull request.
