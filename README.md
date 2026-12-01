# Vault Stockroom

A free, self-hosted trade and collection board for Fallout 76 players. List the plans you have learned, choose what you are offering, and let other players browse it. It is for in-game trading only. It never handles real money and it is not affiliated with Bethesda.

This is the database version. It runs entirely on Cloudflare's free plan: a Worker, a D1 database, and Cloudflare Access for the admin login. There is also a no-database "lite" version on the `static` branch.

## What you get

- Public catalog with search, a request builder, and five themes (Amber Phosphor, Green Phosphor, Daybreak, Gunmetal, Auto).
- Admin page with learned and offering checkboxes, section on/off switches, site settings, your own custom items, export and import, and an activity log.
- A PLANS list of tradeable plans (weapons, mods, armor, power armor, backpacks, CAMP). Tick the ones you know, and the rest show on a public WANTED board so visitors can offer them. A WANT box on every other item lets you list loot you are still hunting for as well. Visitors press OFFER on the Wanted Board page and the item is added to their request. The board has its own on/off switch on the Sections tab.
- Requests and orders: a visitor sends a request, you accept, decline or counter it, and an accepted request becomes an order. Visitors can also offer caps, up to a limit you set in Settings.
- A first-visit notice that the site is for in-game trading only.

## Set up

### Easiest: the deploy button

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/i-01000011-01001010/vault-stockroom)

It copies this project into your own GitHub and Cloudflare accounts, creates your database, loads the catalog, and deploys. Then lock the admin (step 2 below).

### By hand

You need a free Cloudflare account and Node 20 or newer.

1. **Clone** this repo and run `npm install`.
2. **Create the database:** `npx wrangler d1 create vault-stockroom`. It prints a `database_id`.
3. **Make your private settings file:** copy `wrangler.private.example.toml` to `wrangler.private.toml` and fill in the `[env.live]` section (see "Keeping your settings private" below).
4. **Deploy:** `npm run deploy:live`. This creates the tables, loads the catalog and deploys. Note your `*.workers.dev` address, or the domain you set.

### Lock the admin (everyone does this)

In the Cloudflare dashboard open Zero Trust, then Access, then Applications, and add a self-hosted application covering these two paths on your site:

- `/admin*`
- `/api/admin/*`

Allow only your own login (GitHub or Google, ideally with a passkey). Copy the application's **Audience (AUD) tag** and your **team domain** (for example `yourteam.cloudflareaccess.com`). Put them in the `[env.live.vars]` part of `wrangler.private.toml` as `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`, optionally list your email in `ADMIN_EMAILS`, and deploy again.

The Worker checks Access's signed token itself, so the admin API stays locked even if someone finds a way around Access. Until those two values are set, the admin refuses everyone.

Then open `/admin/`, fill in the **Site** tab, and tick what you have learned and are offering.

## Keeping your settings private

This repo is public, so it never holds your real ids, domains or emails.

- `wrangler.toml` is generic. It has an all-zero database id and empty login values. Anyone can read it.
- `wrangler.private.toml` is yours. It is listed in `.gitignore`, so git never sees it. It has one section per site you run, `[env.live]` for the real one and `[env.demo]` for the demo. Each section repeats the assets, database and vars, because Cloudflare does not inherit them from the top.
- `wrangler.private.example.toml` shows the shape with placeholders. Copy it to start.
- Secrets (none are needed today) go in with `npx wrangler secret put NAME -c wrangler.private.toml --env live`. Never in a file.

Before you push, search the files git tracks for your own name, domain, email and ids.

## Deploying

One repo, several sites. Each command applies new database migrations first, then deploys.

```
npm run deploy:live
npm run deploy:demo
```

If your network prefers IPv6 and Cloudflare times out, run `$env:NODE_OPTIONS="--dns-result-order=ipv4first"` first (PowerShell).

## Demo mode

A second deployment with `DEMO_MODE = "1"` is a safe public demo. It uses **no database at all**, so visitors can never use up your daily database limits. It shows made-up sample data, opens the admin without a login, and refuses every save, request and message (HTTP 403, "read-only demo"). A small DEMO MODE tag explains this to visitors.

How it works: the sample data is built from the migrations, the catalog and `seed/demo.sql`, then bundled with the Worker as fixed answers in `src/demo-data.generated.js`. A visit does no database work and almost no CPU.

1. Add an `[env.demo]` section to `wrangler.private.toml` like the one in `wrangler.private.example.toml`. It has no database binding.
2. `npm run deploy:demo` rebuilds the sample data and deploys. There are no migrations and no reset step.

`npm run demo:build` rebuilds just the sample data file. Run it, and commit the result, after you change the catalog, a migration or `seed/demo.sql`. The tests fail with a clear message if the file is out of date, if a new GET route has no demo answer, or if anything in demo mode touches a database. `npm run demo:local` loads the same sample data into your local writable database for development.

Demo mode only switches on when no Cloudflare Access values are set, so it cannot be turned on by accident for a real site that has its admin locked. It needs Node 22 or newer to build.

## Local development

Copy `.dev.vars.example` to `.dev.vars`, add the line `DEV_ADMIN=1`, then:

```
npm run db:migrate:local
npm run dev
```

`DEV_ADMIN=1` lets you into the admin on `localhost` only. Never put it in production. `npm run test:unit` runs the quick checks.

## Free plan limits

Visitors read one cached copy of the public data, so they cost almost nothing against the database. Saving in the admin only marks that copy as out of date, and it is rebuilt once on the next visit, so a busy admin session stays cheap too. Cloudflare's free plan stops serving a site if its daily quota runs out, so keep an eye on the dashboard if you share the link widely.

## Credits and license

MIT licensed, see `LICENSE`. Project by [i-01000011-01001010](https://i-01000011-01001010.dev/).
