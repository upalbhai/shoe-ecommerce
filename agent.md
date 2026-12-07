# VECTR (formerly Kix)

3D sneaker store. Shoppers browse, spin every shoe in 3D, recolor each of its parts, and buy the result with a design code on the order. Built with Astro (SSR), Node.js (TypeScript), Supabase (Postgres, Auth, Storage), and Razorpay.

This file is the project's memory: it holds every decision that is still true. Plans in `prompts/` are history; `prompts/README.md` indexes them. Products, prices and stock live in Supabase, never in hardcoded files.

## Brand

- VECTR is a made-up brand with a Nike-style look. The page designs show Nike's logo and product names as references only: use a Kix wordmark (a marked placeholder until a real asset exists) and our own product data. Never use real brands' names, logos or shoe designs. One exception: Google's official G on a Continue with Google button, which Google's sign-in guidelines require.
- Look (one8.com-inspired palette): crisp white (`#FFFFFF`) and light neutral (`#F5F5F5`) backgrounds, deep charcoal/near-black type and buttons (`#303030` / `#111111`), muted gray secondary (`#A9A9A9`), and a deep athletic red primary (`#8B1D1D`), with condensed uppercase headlines and product-first layouts. Once `src/styles/global.css` exists, its tokens are the source of truth.
- Voice: confident, short sentences, motion words. Never invent reviews, ratings, stock levels or delivery promises.

## Commands

```bash
npm run dev       # Astro dev server → http://localhost:4321
npm run check     # astro check (types)
npm run build     # astro build
npm run preview   # astro preview
```

## Docs first

Every tool here changes fast. Never assume a version. Read declared ranges in `package.json` and resolved versions in `package-lock.json` or `npm ls`, then read the docs for those versions before writing any Astro, Supabase, Razorpay, or PostHog code.

- **Astro:** check the official docs for the installed major before writing Astro code; use the Astro Docs MCP (`astro-docs`) when connected.
- **Supabase:** check `@supabase/supabase-js` and `@supabase/ssr` docs for the installed version.
- **Razorpay:** check Razorpay Node SDK / Standard Checkout docs for order creation and HMAC-SHA256 signature verification.
- **PostHog:** when connected, use the PostHog plugin's skills and MCP. Docs: https://posthog.com/docs (Astro page; JS config for the current `defaults` value).
- **Browser:** use available browser tooling / Playwright to open pages and take screenshots.

## Who owns what

Each tool has one job. Ask before moving a responsibility to a different tool. Close-outs fill in details here.

- **Server & API:** Astro SSR (`@astrojs/node`) + Astro API routes (`src/pages/api/*`) in TypeScript.
- **UI:** our own primitives in `src/components/ui/`, built from the design system sheet. Pages compose them; callers pass layout classes only, and a caller needing a new color means a variant is missing. React islands use React twins of the primitives with the same classes; keep them in step.
- **Mock data:** until a page is wired to Supabase, it reads `src/data/mock.ts`, shaped like our database DTOs, so wiring it is a swap, not a rewrite.
- **Catalog, cart, orders, checkout:** Supabase Postgres (products, variants, stock, orders, order items with custom design codes) + **Razorpay** (create order on server, verify payment signature on server before marking order paid).
- **Images (product, category and page photos):** before any image work, ask the user where images come from, unless this file already records the answer (local folder, AI generation, or stock source with license/credit). Store in **Supabase Storage**; remove unused local copies from `public/` once uploaded.
- **Other data (3D model links, saved designs):** Supabase Postgres tables, with Row Level Security (RLS) so members only read/write their own saved designs (`auth.uid() = user_id`).
- **Accounts:** Supabase Auth (email/password + Google OAuth) with `@supabase/ssr` cookie-based sessions in Astro middleware.
- **3D models:** one per product, exported as GLB to `models/raw/<product-slug>.glb` (git-ignored). Each model needs: real shoe proportions; separate meshes for recolorable parts (upper, sole, laces, accent); PBR textures. A project script shrinks each under 5 MB with parts kept, bakes neutral shading so color presets show true, uploads it to **Supabase Storage**, and saves the model URL, part-to-zone map, and color presets in Postgres. Rendered in a React island with React Three Fiber, loaded lazily on demand behind an `import.meta.env.SSR` guard so `three` stays out of the server build. Match the R3F major to the installed React major (R3F 9 needs React 19). Load no decoders or environment maps from CDNs.
- **Analytics, replay, flags, experiments:** PostHog through one `track()` wrapper in `src/scripts/analytics.ts` with a typed event catalog. Experiments pick each visitor's version on the server and bootstrap `posthog-js` with it, so the page never flickers.
- **Styling:** tokens and primitive styles in `src/styles/global.css`; page layout in `src/styles/site.css` (sizes and grids only).

## Rules

- Secrets (`SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, PostHog server key) never reach the browser, because anything `PUBLIC_` ships in the bundle.
- **Credentials in DB:** All integration credentials (Razorpay keys, PostHog keys, etc.) are stored in Supabase Postgres (an `app_secrets` table with RLS denying all client access, read only on the server via `SUPABASE_SERVICE_ROLE_KEY`), not in `.env`. Only the bootstrap Supabase connection (`PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) lives in `.env`.
- Never trust client-side payment status: always verify Razorpay's `razorpay_signature` on the server using `RAZORPAY_KEY_SECRET` before confirming an order.
- Never process 3D files on the server at request time.
- Analytics never sends personal data or text the shopper typed (search terms included); mask `$referrer` in `before_send`. Pin PostHog's `defaults` to a dated value. Analytics failures never block the UI.
- A page whose HTML differs per visitor (a server-picked experiment version) sends `Cache-Control: private, no-store`.
- Colors, fonts, radii and motion values live only in `src/styles/global.css`. A missing value means a missing token. Shoe color data (DB presets) isn't UI styling.
- Ask before adding a dependency or service, changing a database schema once it holds content, deleting data, or deploying.
- Whenever you need input, use the tool's question panel: two to four options, recommended first. Batch questions into one round.

## Building from designs

Designs arrive as images attached to the prompt (design system, home, sign in, create account, explore, product, cart). Pages must match them: layout, spacing, sizes, colors, type, radii, icons and copy, except brand marks and product data.

- A UI plan describes its design (every section, element, state, token and asset) well enough to build without the image. If you build in a fresh session and need the image, ask the user to attach it again.
- Measure the design's canvas scale against the target width (1440) before planning sizes; don't infer it from text sizes.
- Map every value to a token. List values with no token in the plan as proposed new tokens instead of hardcoding them.
- Icons come from the chosen icon library, never redrawn from a screenshot. A missing asset gets a marked placeholder, listed in the report.
- Anything in a design without a data source yet (reviews, ratings, wishlist, member perks, shipping promises) is a decision in the plan, never faked.
- Designs are desktop. Derive phone layouts by stacking and keeping the hierarchy, and list the choices in the plan.
- After building, open the page at 1440px and 390px, screenshot it, compare with the design, list every difference, fix, and repeat. Report which values were estimated from an image.

## Known gotchas

- **Tailwind preflight** strips link underlines (links the design underlines set `text-decoration`) and a `<dialog>`'s `margin: auto`. Test new primitives inside a real `<button>`, not only on links.
- **CSS order:** in `global.css`, a variant declared before its base rule loses at equal specificity; check order when a state style doesn't apply.
- **React islands:** commit range inputs on the native `change` event, not React's per-step `onChange`. Async results that update state need a revision check.
- **3D:** check a model's separate parts before writing color presets; fused parts can't be recolored apart. Neutral shading needs local normalization, or two-tone parts turn gray. glTF Transform's `simplify` needs an explicit `error`. Frame a model standing on the floor yourself (drei `Bounds` misframes it). List lazily imported 3D packages in `vite.optimizeDeps.include`, or the dev server reloads mid-request.

## How we build features

The user describes what they want in a sentence or two. You work out the how.

**Small change** (you can describe the diff in one sentence), or the user says "just do it": do it, run the checks, report. If unsure, treat it as bigger.

**Anything bigger:**

1. **Understand.** Load every relevant skill. Study any attached design. Read the code involved and the current docs for every API you'll use. Open an earlier plan only if this one builds on it.
2. **Ask.** If scope, visible behavior, data shape or cost is unclear, ask in the question panel. Pick sensible defaults for the rest and list them in the plan.
3. **Plan.** Copy `prompts/TEMPLATE.md` to `prompts/NN-feature-name.md` (next number), fill it in, set `Status: review`, and add it to `prompts/README.md`. The plan must be self-contained: a fresh session can build it from this file plus the plan.
4. **IMPORTANT: stop for approval.** Write no app code until the user approves. Summarize the plan in five lines and ask in the question panel: "Approve and build now", "Approve, I'll build in a fresh session", or "Change something". On approval set `Status: approved`.
5. **Build** step by step (in a fresh session, the user says "build plan NN": start here). Tick each step in the plan as its check passes and commit it. If a step turns out wrong, or needs something the plan didn't approve, stop and ask instead of redesigning.
6. **Verify** with evidence: run every check in the plan's Verification and show the output.
7. **Close out.** Write the plan's `## Result` with what differed from the plan and the lessons learned, set `Status: done`, and update the index. Then propose edits to this file: rewrite or delete lines that are no longer true rather than appending, and move lasting lessons into Known gotchas. Show the proposed edits and ask before saving them. Keep this file under 150 lines.

## Reporting

End every change to code with these headings, in this order, leaving out empty ones:

- **Done:** the outcome in one line, then each file changed and how.
- **Verified:** each check with ✅ or ❌ and its evidence (command output, screenshots). Never mark ✅ without running it.
- **You need to:** actions only the user can take (Supabase/Razorpay dashboard settings, 3D models, DNS).
- **Test it yourself:** numbered steps from a fresh start, ending with `Expected:`.
- **Notes:** defaults picked, trade-offs, follow-ups.

## Checks

- `npm run check` and `npm run build` pass before any task is called done.
- Pages that load data handle loading, empty and error states.
- Pages are compared with their design at 1440px and 390px before they're called done.
- 3D: model files stay under 5 MB, load lazily, and fall back to photos when WebGL is unavailable.
