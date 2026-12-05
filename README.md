# សៀវភៅចំណូលហាងម៉ូតូ — Motorbike Shop Income Book

A simple phone app for small motorbike repair shops in Cambodia. The mechanic records each repair or part sale, and the app shows the day's income and profit plus a monthly summary. The whole screen is in Khmer, with big text and big buttons.

- **Next.js 16** (App Router, TypeScript), hosted on **Vercel**
- **Supabase** for the database and for **Google** login
- Works as a **home-screen app** (PWA). Jobs typed while offline are saved on the phone and sent when the internet comes back.

---

## 1. Create the Supabase project through the Vercel Marketplace

1. Put this folder in a GitHub repository (GitHub Desktop is the easiest way).
2. Go to <https://vercel.com/new>, pick the repository and press **Deploy**. The first deploy may fail because the database isn't set up yet. That is fine.
3. Open the project in Vercel → **Storage** tab → **Create Database** → choose **Supabase** → **Continue**.
4. Choose the region **Singapore (ap-southeast-1)**, because it is closest to Cambodia. Give it a name and press **Create**.
5. When asked, connect it to your project for **all environments** (Production, Preview, Development).
   Vercel now adds the environment variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` automatically. (If you only see `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, that works too.)
6. Click **Open in Supabase** to get to the Supabase dashboard.

## 2. Run the SQL

1. In the Supabase dashboard open **SQL Editor** → **New query**.
2. Open the file `supabase/migrations/001_init.sql` from this project, copy **all** of it, paste it in, and press **Run**. You should see "Success. No rows returned".
3. (Recommended) Check the security rules: open a new query, paste all of `supabase/tests/rls_test.sql` and press **Run**.
   The result must say **ALL RLS TESTS PASSED**. The test only adds fake data inside a transaction and then undoes it, so nothing is kept.

## 3. Turn on Google login

**A. In Google Cloud** (<https://console.cloud.google.com>):

1. At the top, click the project picker → **New project**. Name it, e.g. `income`, and click **Create**. Make sure it is selected.
2. Go to **APIs & Services → OAuth consent screen** (also called **Google Auth Platform**) → **Get started**.
   - App name: `សៀវភៅចំណូលហាងម៉ូតូ` (or any name). Support email: your email.
   - Audience: **External**. Contact email: your email. Agree and **Create**.
3. Go to **Audience** and click **Publish app** → **Confirm**. While it stays in "Testing", only email addresses you add as test users can log in.
4. Go to **Clients** (or **Credentials → Create credentials → OAuth client ID**):
   - Application type: **Web application**, name: `income web`.
   - **Authorized redirect URIs** → **Add URI** → paste your Supabase callback address:
     `https://<your-project-ref>.supabase.co/auth/v1/callback`
     (Copy the exact address from Supabase → Authentication → Sign In / Providers → **Google** → "Callback URL".)
   - Click **Create**, then copy the **Client ID** and **Client secret**.

**B. In Supabase** → **Authentication**:

1. **Sign In / Providers → Google** → turn it **on**, paste the **Client ID** and **Client secret**, and click **Save**.
2. **URL Configuration**:
   - **Site URL**: your Vercel address, e.g. `https://your-app.vercel.app`
   - **Redirect URLs** → add each of these:
     - `https://your-app.vercel.app/auth/callback`
     - `http://localhost:3000/auth/callback` (only for running on your computer)
3. **Keep people logged in for a long time.** Under **Authentication → Sessions**:
   - leave **Time-box user sessions** at `0` / off
   - leave **Inactivity timeout** at `0` / off
   - Refresh tokens never expire by default, and the app keeps its login cookie for 400 days, so the user stays logged in unless they press ចាកចេញ (log out).

> If you later use your own domain (e.g. `income.example.com`), add `https://income.example.com/auth/callback` to the Redirect URLs too.

**Realtime** is already turned on for the `entries` table by the SQL. A second phone logged in with the same Google account sees new jobs within a second. The app also reloads whenever it comes back to the screen.

**Note:** Google blocks logins inside in-app browsers, such as links opened from Facebook Messenger or Telegram. Open the site in **Chrome** (Android) or **Safari** (iPhone), or from the home-screen icon.

## 4. Deploy to Vercel

1. In Vercel → your project → **Deployments** → the latest one → **⋯ → Redeploy**, so it picks up the Supabase variables.
2. Open your site (for example `https://your-app.vercel.app`), press **ចូលជាមួយហ្គូហ្គល** and choose your Google account.

To run it on your own computer:

```bash
npm install
cp .env.example .env.local   # then paste the two values from Supabase → Project Settings → API
npm run dev                   # open http://localhost:3000
npm run test:rls              # checks the security rules against a local test database
```

## 5. Add the app to the phone home screen

**Android (Chrome):**
1. Open the website in **Chrome**.
2. Tap the **⋮** menu (top right) → **Add to Home screen** / **Install app** → **Install**.
3. A red icon with a wrench appears on the home screen. It opens full screen like a normal app.

**iPhone (Safari):**
1. Open the website in **Safari** (it must be Safari, not Chrome).
2. Tap the **Share** button (square with an arrow) → **Add to Home Screen** → **Add**.
3. Open it from the new icon on the home screen.

After the first time it is opened with internet, the app also opens without internet.

---

## Test checklist

Use two phones (or one phone plus a computer) and two different Google accounts, **A** and **B**.

- [ ] **Log in**: Press ចូលជាមួយហ្គូហ្គល → choose Google account A → you come back to the app, logged in.
- [ ] **First login**: The app asks for ឈ្មោះហាង (shop name) only. After you type it, the main screen appears with the name in the red band.
- [ ] **Stays logged in**: Close the app completely, open it again the next day. It goes straight to the main screen with no login.
- [ ] **Add a job**: ជួសជុល → ប្តូរប្រេងម៉ាស៊ីន → 20,000 → រក្សាទុក. A green toast "✓ បានរក្សាទុក ប្តូរប្រេងម៉ាស៊ីន — 20,000 ៛" appears and the form clears.
- [ ] **Last price**: Tap ប្តូរប្រេងម៉ាស៊ីន again. The price fills in as 20,000 by itself.
- [ ] **Other name + suggestions**: Type a new name in "ឬ សរសេរឈ្មោះផ្សេង", save, then start typing it again. It appears as a suggestion.
- [ ] **Edit**: Press កែ on a job, change the price, press ✓ រក្សាទុកការកែ. The list and totals update.
- [ ] **Delete and undo**: Press លុប. The job disappears and a toast with ត្រឡប់វិញ shows for 6 seconds. Press it, and the job comes back.
- [ ] **Check the totals**: Add a sale with ចំនួន 2, price 5,000, ថ្លៃដើមគ្រឿង 6,000.
  The line shows 10,000 ៛ with profit 4,000 ៛. In the red band, ចំណូល and ចំណេញ (income − parts cost) and ចំនួនការងារ (number of jobs) are correct.
- [ ] **Days**: ‹ មុន goes to yesterday (the list is empty there). ថ្ងៃនេះ comes back. បន្ទាប់ › is disabled on today. The date shows like "ថ្ងៃសៅរ៍ 5 ធ្នូ 2026".
- [ ] **Early-morning date**: Add a job between midnight and 7 a.m. It must go on that new day (Cambodia time). UTC would still say yesterday.
- [ ] **Month summary**: The numbers match the days. Tapping a bar opens that day. ‹ ខែមុន / ខែក្រោយ › work. លក់ដាច់ជាងគេ (best sellers) lists the top items.
- [ ] **Second phone, same account**: Log in with Google account A on a second phone. Add a job on phone 1. It appears on phone 2 within a few seconds.
- [ ] **Other shop cannot see data**: Log in with Google account **B**. It asks for a new shop name and shows **none** of shop A's jobs. (Also run `supabase/tests/rls_test.sql` in the SQL Editor; it must say ALL RLS TESTS PASSED.)
- [ ] **Offline**: Turn on airplane mode. Add two jobs. A bar shows "គ្មានអ៊ីនធឺណិត — នឹងរក្សាទុកពេលមានអ៊ីនធឺណិតវិញ" and the jobs appear in the list and totals. Close and reopen the app; they are still there.
- [ ] **Back online**: Turn airplane mode off. The bar changes to "កំពុងរក្សាទុក…" and then "✓ បានរក្សាទុក". The jobs now show on the second phone too.
- [ ] **Currency**: Settings → ដុល្លារ $. Amounts show like `$12.50` and the quick price buttons change to 1 / 2 / 5 / 10.
- [ ] **Export CSV**: Settings → ទាញយកទិន្នន័យ. Open the file in Excel. The Khmer text is readable (not garbled) and every job is there.
- [ ] **Log out**: Settings → ចាកចេញ → confirm. The login screen appears.
- [ ] **Dark mode**: Turn on dark mode on the phone. The app switches to dark colours and the text is still easy to read.

## Project layout

```
app/                 pages (main screen, /login), manifest, icons, global CSS
components/          main screen parts: form, job list, month summary, settings, toast
lib/                 dates (Cambodia time), money, offline queue, Supabase client, data hook
proxy.ts             keeps the login session fresh on every page load
public/sw.js         service worker that lets the app open offline
supabase/migrations/001_init.sql   tables, indexes, security rules, realtime
supabase/tests/rls_test.sql        security test (run in the SQL Editor)
scripts/test-rls.mjs               runs the same test locally: npm run test:rls
```
