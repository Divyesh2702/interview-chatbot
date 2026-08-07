# Eduverse "Registrations Closed" deployment

Files used to update https://eduverse-app-mu.vercel.app/ after registration
for Eduverse Extravaganza 2.0 closed (5 August 2026).

The original Next.js source for the eduverse-app Vercel project was never
pushed to GitHub (it was deployed from a local machine via the Vercel CLI),
so this update works by re-deploying the site through a build step:

1. `build.mjs` runs on Vercel's build servers, mirrors every page and asset
   of the live site, and rewrites it:
   - every Google Form registration link becomes an inert
     `#registrations-closed` anchor,
   - the "Register" / "Register for Eduverse 2026" / "Initiate Launch —
     Register now" buttons become red "Registrations Closed" signs (styling
     appended to the site's stylesheet),
   - deadline copy and social-media meta descriptions are moved to past
     tense ("registrations are now closed").
2. The patched mirror is emitted to `dist/` and served as a static site.
3. The build fails if any registration link survives, so a bad deploy can
   never reach production.

To re-deploy: `vercel deploy --prod` from this directory (project
`eduverse-app`, team `divyesh-kumar-ns-projects`). The script is idempotent —
re-running it against the already-patched site changes nothing.

Deployed to production on 7 August 2026 (deployment
`dpl_8pjQiwNXpggCCL9gUvUw2QmFjutC`).
