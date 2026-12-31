# Future Roadmap & Technical Considerations (TBD)

## 1. Multi-Track Persona Architecture (Option C)

### Overview
Enable the portfolio to showcase two distinct technical profiles from a single deployment (`jrdichoso.vercel.app`) without fragmenting the codebase:
- **Primary Track**: Freelance Full-Stack Developer & Automation Specialist (Current Default).
- **Secondary Track**: Networks, Infrastructure & Data Center Engineering (Showcasing VITRO Academy Top 10% certification, Cisco networking, hardware engineering, and data center operations).

The track switcher remains an idea; the current site presents one portfolio track.

### Implementation Strategy

#### Phase 1: Track Switcher (Future)
- **UI Element**: A compact, high-contrast control in the header or hero context area to switch between `[Track: Full-Stack Developer]` and `[Track: Networks & Hardware]`.
- **State Handling**: Consider URL state (`?track=networks` vs `?track=dev`) and persistence for returning visitors.
- **Dynamic Content Swapping**:
  - **Hero**: Swap the headline and value proposition between client-focused automation engineering and systems/network engineering.
  - **Featured Projects**:
    - `dev`: Social Media Dashboard, Domain Selector Tool, OpsDeck.
    - `networks`: Modular Bench Power Supply (KiCAD PCB), Naga City Heat Map, VITRO Data Center Topology.
  - **Skills Matrix**: Reorder domain priority to elevate Cisco IOS, subnetting, tier standards and hardware diagnostics.
  - **Experience & Education**: Elevate VITRO Academy credentials and symphonic band operational leadership.

#### Phase 2: Domain-Level Routing (Future Custom Domain)
- When a custom domain is attached (e.g. `jrdichoso.com`), consider separate developer and networks subdomains or paths, with the root defaulting to the developer track.
- Routing would be configured for the static Blood deployment; the former Next.js `middleware.ts` approach does not apply.

---

## 2. Project Media & Confidentiality Protocols

### Commissioned Client Work
- Client tools (such as the Italian Agency Social Media Dashboard and the US SEO Domain Selector) involve proprietary business logic and client IP.
- Strategy: Present these projects through architectural flowcharts, technical specifications and concrete business outcomes. Omit screenshots and media controls when no shareable media exists.

### Personal & Open-Source Projects
- Personal projects (OpsDeck, Mnemosyne, Modular Power Supply, MuBrew) use image galleries.
- Each gallery is a drifting strip of thumbnails with a Pause button. A thumbnail opens its image in a native dialog with a caption; Escape, the close button or a click outside closes it. There is no previous/next navigation between images.

---

## 3. Switching Production to Blood (Not Scheduled)

The `blood` branch is complete but parked; production runs Next.js from `main`.

On 2027-01-01 the live site received its own versions of the fixes made here (mobile menu, tablet cards, marquee pause, contrast, contact form, monthly heatmap totals, WebP images). It now also has things this branch lacks:
- Previous/Next buttons and arrow keys in the image viewer.
- Section links that move keyboard focus to the section.
- Marquees that measure how many copies they need, and arrow keys that step between thumbnails.

Decide whether to port these before switching. The speed and accessibility advantage measured in December was against the old live site, so measure again.

Before deciding, deploy a preview (add `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` as GitHub secrets) and test it on real phones, with a screen reader and with one real contact form message.

To switch:
1. On `blood`, add `"main": false` to `git.deploymentEnabled` in `vercel.json`. In `.github/workflows/site.yml`, add `main` to the push branches, a daily `schedule`, and `--prod` when the ref is `main`. Without this, Vercel tries to build `main` as Next.js and fails.
2. Merge into `main`, which deploys to production. The branches have diverged and will conflict: keep the `blood` version of every file, and delete the Next.js files.
3. Once it is stable, remove `DATABASE_URL` and `CRON_SECRET` from Vercel, delete the Neon project, and update the resume line about Next.js and Neon.

To roll back, promote the previous Vercel deployment and revert the merge. Do step 3 only when a rollback is no longer needed. GitHub pauses scheduled runs after 60 days without repository activity.
