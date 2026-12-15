# Roommate Receipts

Roommate Receipts helps college students and young adults who live together manage
shared household expenses: monthly bills split equally, shared household purchases, and
a fair "whose turn is it to buy next?" recommendation.

*Made for MIS325.*

**Built with:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Postgres + Auth) · Vercel

## Features

| Page | What it does |
| --- | --- |
| **Dashboard** | Total bills this month, total household purchases, upcoming bills with paid/unpaid/overdue status, a contribution bar chart, and a big card showing whose turn it is to buy next. |
| **Roommates** | Create a household, add, edit, and remove roommates. Removed roommates move to "Former roommates" (with a Restore button), so their history is kept. |
| **Monthly Bills** | Add rent, utilities, Wi-Fi, Ring, Netflix, and so on, with a total and due date. Choose how it's paid: **split equally** between the roommates you pick, a **custom split** (amounts must add up to the total), or **one person pays**. Each roommate's share has its own Paid/Unpaid status; each bill shows total, paid, remaining, and an overall status of Unpaid, Partially paid, or Paid. **Monthly** bills create next month's copy (everyone unpaid) once fully paid. |
| **Household Purchases** | Log shared supplies (item, cost, date, who paid). Edit or delete them. Shows each roommate's total. |
| **Inventory** | Optionally tick **Track in inventory** when logging a purchase (quantity, unit, low-stock number). The Inventory page shows what's left with a progress bar and In stock / Running low / Out of stock. Use **Used one**, **Add one** (fix the count), or **Restock** (logs a new purchase, so its cost counts once toward whoever paid). Items running low appear on an automatic **Shopping list** on the Dashboard. |
| **Next purchase** | The current roommate who has spent the **least on household purchases** (bills don't count) is recommended. Ties go to whoever bought something longest ago, then whoever joined first, then alphabetical order. The card explains why. |

No real payments, bank accounts, or Venmo are involved.

## How the data is protected

- Every account owns exactly one household. Every roommate, bill, and purchase row belongs to a household.
- **Row Level Security** policies in [`supabase/schema.sql`](supabase/schema.sql) only let the logged-in owner read or change their household's rows. Logged-out visitors can't read anything.
- Bills and purchases can only point at roommates **in the same household** (enforced by a composite foreign key).
- The app only uses the Supabase **publishable (anon) key**, which is safe to put in a browser. The service-role/secret key and database password are **never** used.
- `.env.local` is ignored by git, so your keys never go to GitHub.

## Project structure

```
app/
  page.tsx              Dashboard
  roommates/            Roommates page + forms
  bills/                Monthly Bills page, bill form (3 payment types), per-roommate shares
  inventory/            Inventory page: counts, used/add/restock buttons
  purchases/            Household Purchases page + forms
  login/                Log in / sign up
  setup/                "Create your household" (first visit)
  actions.ts            Server Actions: every database change goes through here
components/             Header, nav, chart, recommendation card, shared UI
lib/
  calc.ts               Equal shares, contributions, next-buyer recommendation
  data.ts               Loads the household's data from Supabase
  format.ts             Money and date helpers
supabase/schema.sql     Tables + security policies (run once in Supabase)
supabase/migrations/    Later database updates (run each once, in order)
proxy.ts                Sends logged-out visitors to /login
```

---

## Setup guide (step by step)

### 1. Create the Supabase project

1. Go to <https://supabase.com/dashboard> and sign in.
2. Click **New project**.
3. Pick your organization, name it **roommate-receipts**, and create a database password.
   Save it in a password manager. **The app never needs this password**, so don't put it anywhere in the code.
4. Choose a region near you (for example *West US*) and click **Create new project**. Wait about a minute.

### 2. Create the tables

1. In the left sidebar, click **SQL Editor**, then **New query**.
2. Open [`supabase/schema.sql`](supabase/schema.sql), copy **everything**, and paste it into the editor.
3. Click **Run**. You should see "Success. No rows returned."
4. Click **New query** again, paste everything from [`supabase/migrations/002_bill_shares.sql`](supabase/migrations/002_bill_shares.sql), and click **Run**. Then do the same with [`supabase/migrations/003_inventory.sql`](supabase/migrations/003_inventory.sql).
5. Optional check: click **Table Editor** in the sidebar. You should see `households`, `roommates`, `bills`, `bill_shares`, `purchases`, and `inventory_items`.

### 3. Turn off email confirmation (simpler for a class project)

1. Click **Authentication** in the sidebar, then **Sign In / Providers**.
2. Click **Email** and turn **Confirm email** off. Click **Save**.

(If you leave it on, new users must click a link in their inbox before they can log in.)

### 4. Copy your two keys into `.env.local`

1. Click **Connect** at the top of the project page, or go to **Project Settings → API Keys**.
2. Copy the **Project URL** (looks like `https://abcd1234.supabase.co`).
3. Copy the **Publishable key** (starts with `sb_publishable_`). The older **anon public** key also works.
   Do **not** copy the *secret* or *service_role* key.
4. In the project folder, make a copy of `.env.example` named `.env.local` and fill in:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://abcd1234.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

### 5. Run it locally

```bash
npm install
npm run dev
```

Open <http://localhost:3000>, click **Create an account**, then create your household.

### 6. Put the code on GitHub (public repo)

1. Go to <https://github.com/new>, name the repository **roommate-receipts**, choose **Public**,
   and **don't** add a README (this project has one). Click **Create repository**.
2. In the project folder, run the commands GitHub shows under "…or push an existing repository".
   `.env.local` is ignored by git, so your keys stay on your computer.

### 7. Deploy on Vercel

1. Go to <https://vercel.com/new> and import the **roommate-receipts** GitHub repo.
2. Before clicking Deploy, open **Environment Variables** and add both:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
3. Click **Deploy**. If you add or change variables later, go to **Deployments → ⋯ → Redeploy**.
4. In Supabase, go to **Authentication → URL Configuration** and set **Site URL** to your Vercel URL
   (for example `https://roommate-receipts.vercel.app`).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app at http://localhost:3000 |
| `npm run build` | Production build (what Vercel runs) |
| `npm run lint` | Check the code for problems |
