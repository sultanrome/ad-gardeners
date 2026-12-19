# Website Editor — setup and guide

The editor lives at **https://www.adgardeners.co.uk/admin**. Anyone with a login can change the website's
text, prices, reviews, FAQ and photos from a phone or laptop — no coding.

When someone presses **Save changes**, the editor saves the new text to the website's GitHub repository
and Vercel republishes the site automatically (about 1–2 minutes). Every save is kept in GitHub's history,
so any change can be undone.

---

## Part 1 — One-time setup (Sultan, about 10 minutes)

The editor needs three secret settings. Until they exist, `/admin` shows an "Almost ready" screen that
names whatever is missing.

### 1. Make a GitHub access key
This lets the editor save changes to your repository on your behalf.

1. GitHub → your profile picture → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**
2. Name: `AD Gardeners editor`
3. Expiration: pick the **longest** option (usually 1 year) and put a reminder in your calendar to renew it
4. Repository access: **Only select repositories** → `ad-gardeners`
5. Permissions → **Repository permissions** → **Contents: Read and write** (leave everything else)
6. **Generate token**, then copy it (it starts with `github_pat_`). GitHub shows it only once.

Keep it private. Don't paste it into chats or emails.

### 2. Add three settings in Vercel
Vercel → your **ad-gardeners** project → **Settings** → **Environment Variables**. Add these (leave all environments ticked):

| Name | Value |
|---|---|
| `GITHUB_TOKEN` | the `github_pat_…` key from step 1 |
| `SESSION_SECRET` | a long random string, 40+ characters (mash the keyboard or use a password generator). Never share it. |
| `ADMIN_USERS` | `sultan:YourStrongPassword,friendname:HisStrongPassword` |

Rules for `ADMIN_USERS`:
- Format is `username:password`, with a **comma** between people.
- Passwords must be at least **10 characters** and must **not contain a comma**.
- Usernames are not case-sensitive (use lowercase, no spaces).

Optional (only if you ever rename things): `GITHUB_REPO` (default `sultanrome/ad-gardeners`) and `GITHUB_BRANCH` (default `main`).

### 3. Redeploy so the settings take effect
Vercel → **Deployments** → the latest one → **⋯** → **Redeploy**.
(Vercel only applies new settings to new deployments.)

### 4. Try it
Open `https://www.adgardeners.co.uk/admin`, log in, change something small (for example the opening hours), press **Save changes**, and check the site after a couple of minutes.

---

## Part 2 — Giving your friend access (or taking it away)

**Add:** choose a username and password for him, add `,friendname:password` to `ADMIN_USERS` in Vercel, then **Redeploy**. Send him the link and his login privately (not in a public group).

**Remove:** delete his entry from `ADMIN_USERS` and **Redeploy**. His login stops working from that moment.

**Change a password:** edit it in `ADMIN_USERS` and **Redeploy**.

He does **not** need a GitHub or Vercel account.

---

## Part 3 — How to use the editor (send this to your friend)

1. Go to **www.adgardeners.co.uk/admin** and log in. (You stay logged in for a week on the same device.)
2. Pick a section: **Contact details**, **Services & prices**, **Photo gallery**, **Reviews**, and so on.
3. Change the text in the boxes. For lists (services, reviews, questions) tap an item to open it. Use ↑ ↓ to reorder and 🗑 to remove. **+ Add** creates a new one.
4. For photos tap **📷 Choose photo**. Big phone photos are shrunk automatically.
5. Press **Save changes** (top of the screen). You'll see "Saved!" and the website updates in 1–2 minutes.

Good to know:
- Nothing changes on the website until you press **Save changes**. If you leave with unsaved changes, the browser warns you.
- If two people save at the same time, the second gets a message to reload the page. Nothing is lost or overwritten.
- If the page says a field is not valid (for example an email address without an @), fix that field and save again.
- Use real customer reviews only. Writing fake reviews is illegal in the UK.

### What the editor can't change
Colours, layout, the logo, section order, the quote-form fields, and the text Google shows in search results
(it's in `public/index.html`). Ask Sultan for those.

---

## Undoing a mistake

- **Quickest:** Vercel → Deployments → pick an earlier deployment → **⋯** → **Promote to Production** (instant).
- **Properly:** GitHub → the repo → **Commits** → find the "Website update by …" commit → **Revert**.

## Troubleshooting

| What you see | What to do |
|---|---|
| "Almost ready" screen | The line under it names the missing setting. Add it in Vercel and Redeploy. |
| "GitHub access key is expired or missing permission" | Make a new key (Part 1, step 1), replace `GITHUB_TOKEN` in Vercel, Redeploy. |
| "Wrong username or password" | Check spelling. If the password was changed in Vercel, make sure it was redeployed. Too many wrong tries locks that connection for 15 minutes. |
| Saved, but the site hasn't changed | Wait 2 minutes, then refresh. If still nothing, check Vercel → Deployments for a failed build. |

## How it's protected

- Passwords live only in Vercel's private settings. They are never in the code or on the public site.
- Login creates a signed, `HttpOnly` cookie that expires after 7 days. Removing someone from `ADMIN_USERS` ends their access.
- 8 wrong passwords in 15 minutes locks that connection out.
- The editor can only change `src/content/site.json` and upload photos to `public/uploads/`. Every edit is checked
  against the website's expected structure before it is saved, so a bad edit can't break the live site.
- `/admin` and `/api` are hidden from Google.

## For developers

- Content: `src/content/site.json` (live) and `src/content/defaults.json` (original copy, used to validate structure).
  If you add a new field, add it to **both** files.
- API: `api/*.js` (Vercel serverless functions), shared code in `api/_lib/`.
- Editor UI: `src/admin/`. It builds its form automatically from `site.json`; friendly names are in `src/admin/labels.js`.
- Tests (fake GitHub, no internet needed): `npm run test:admin`
- Try it locally: `npm run build && npm run preview:admin`, then open http://localhost:3100/admin (login `sultan` / `preview-pass`).
