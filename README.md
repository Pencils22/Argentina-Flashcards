# Argentine Spanish flashcards

A static site: `docs/` is everything that gets served (GitHub Pages: main branch, /docs folder). `app.js`, `style.css` and `words.txt` are edited by hand.

- `docs/config.js`: Firebase web config. Not secret; `firestore.rules` protects the data.
- `docs/words.txt`: one card a line (the part above `---` is learned first): Spanish|English;alternatives|Spanish alternatives|c/a/s/r tag|sentence|translation|note|how it sounds (Buenos Aires, capitals for stress)|category key from `CATS` in app.js. Don't rename a card's Spanish word: saved progress is keyed on it.
- `firestore.rules`: paste into the Firebase console, Firestore > Rules, after any change.
- `docs/cloud.js`: built from `dev/cloud-src.js` with firebase 13.5.1:
  `npx esbuild cloud-src.js --bundle --minify --format=esm --external:./config.js --outfile=cloud.js`
- `dev/`: rules checks and a two-person browser test against the Firebase emulators. The scripts assume a scratch folder (`/tmp/fb`) with the site copied to `www` and an emulator config.

The first person to sign in becomes the manager and gets the invite link. Data: `config/owner`, `config/invite`, `people/{uid}`, `progress/{uid}` (private), `deck/fixes` (shared card corrections and flags).
Vocabulary, sentences and notes were written by Claude.
