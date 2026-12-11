# The Ledger: a free Splitwise alternative for trips

**The Ledger is a free, open-source web app for splitting shared trip expenses with friends.** Keep one shared ledger per trip, log expenses in any currency, split them equally, by exact amounts or by percentage, and see exactly who owes whom. No ads, no paywall, no daily expense limit.

**Use it now: https://splitwise-free.vercel.app**

Built with Next.js, React, Tailwind CSS and Supabase. Self-hosting takes about ten minutes and is free on the Supabase and Vercel free tiers.

## Features

- **Trips:** one ledger per trip; friends join with an 8-character invite code.
- **Multi-currency expenses:** pick a base currency per trip, add other currencies with your own conversion rates, and log each expense in the currency you actually paid in. Supported: INR, USD, EUR, GBP, THB, AED, SGD, JPY, AUD, CAD, CHF, IDR, MYR, VND.
- **Flexible splits:** equal, exact amounts or percentages, with exact rounding (shares always add up to the total to the last paisa or cent).
- **Balances and settle-up:** per-person paid, share and net balance, plus a suggested set of payments to settle the trip with few transfers.
- **Partial settlements:** record any payment between two members; settlements are kept separate from expenses.
- **Your share at a glance:** the trip summary shows how much of the total is yours.
- **Edit and delete:** creators can edit or delete their own expenses.
- **Private by design:** database row-level security means you can only see trips you belong to.
- **Username sign-in:** no email address needed.

## How to use the hosted site

1. Open **https://splitwise-free.vercel.app**.
2. Choose **Create account**, pick a username (3-20 characters: lowercase letters, digits, underscore) and a password of at least 8 characters.
   - This is a personal project. There is **no password recovery** and passwords are not specially protected, so use a random password that you do not use anywhere else, and save it in a password manager.
3. **Start a trip:** click to create a trip, name it, choose the base currency (the currency balances are shown in) and add any other currencies you will spend in, with a rate for each (how many base-currency units one unit of that currency is worth).
4. **Invite friends:** open the trip and copy the **invite code**. Each friend creates an account, then pastes the code under **Join trip** on their dashboard.
5. **Add expenses:** enter what it was, the date, the amount and currency, who paid, and how to split it (equal, exact or percent, choosing who is included).
6. **Settle up:** the settlements panel shows who should pay whom. When someone pays, record it as a settlement; partial payments are fine.
7. **Rates:** the trip creator can change currency rates later. A change affects expenses saved from then on; existing expenses keep the rate they were entered with.

## Self-hosting

You need a free [Supabase](https://supabase.com) project (database and auth) and somewhere to run a Next.js app (your machine, or [Vercel](https://vercel.com)). Node.js 20 or newer is required.

### 1. Create the Supabase project

1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, then **New query**, paste the full contents of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. This creates the tables, row-level security policies and the functions the app uses.
3. Go to **Authentication**, then **Providers**, then **Email**, and turn **off "Confirm email"**. The app signs users in with a username mapped to a placeholder address, so confirmation emails can never be delivered.
4. Go to **Project Settings**, then **API**, and copy the **Project URL** and the **anon public key**.

### 2. Run it locally

```bash
git clone https://github.com/spurjhattam2207/splitwise-web.git
cd splitwise-web
npm install
cp .env.example .env.local
```

Edit `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your anon public key>
```

Then:

```bash
npm run dev      # development at http://localhost:3000
# or
npm run build && npm start   # production build
```

### 3. Deploy to Vercel

1. Push your copy to your own GitHub account (fork or import).
2. On [vercel.com](https://vercel.com), click **Add New Project** and import the repository. The Next.js preset is detected automatically.
3. Under **Environment Variables**, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` with your values.
4. Click **Deploy**.

The anon key is designed to be public; access is enforced by the row-level security policies in `schema.sql`. Never put your Supabase **service role** key in this app.

## Tech stack

Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, Supabase (Postgres, Auth, row-level security), deployed on Vercel. All money is stored as integer minor units; splitting uses a largest-remainder method so totals are exact. The settlement logic lives in [`lib/settle.ts`](lib/settle.ts).

## Limitations

- Every currency is treated as having two decimal places, so zero-decimal currencies such as JPY and VND are off by a factor of 100. Avoid them until this is fixed.
- No password recovery and no email; losing a password means losing the account.
- Rates are entered by hand, not fetched live.
- Only the creator of an expense can edit or delete it.

## FAQ

**Is this really free?**
Yes, the code is MIT licensed and runs on free tiers of Supabase and Vercel.

**Can I use it instead of Splitwise for a group holiday?**
That is what it is built for: trips, shared expenses in several currencies, and a clear settle-up.

**Is my data private?**
Only members of a trip can read it. If privacy matters to you, self-host with your own Supabase project.

## License

[MIT](LICENSE): free for anyone to use, modify and share.

---

*Keywords: Splitwise alternative, free expense splitter, split trip expenses, group expense tracker, multi-currency expense sharing, settle up app, open source, self-hosted, Next.js, Supabase, Vercel.*
