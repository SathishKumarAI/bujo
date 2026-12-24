<!-- See docs/engineering/RULES.md for the full "if you change X update Y" rules. -->

## What & why


## Source (for research-driven features)


## Checklist
- [ ] `npm run build` green · `npm run lint` clean on touched files · `npm test` green
- [ ] Tests added/updated for new pure logic
- [ ] `docs/TICKETS.md` ticket appended (if user-facing)
- [ ] the matching page in `docs/diagrams/` updated (data model / shell & views / storage & sync / pipeline)
- [ ] Schema docs updated (`docs/data-engineering/schema.sql`, `docker/initdb.sql`) if a persisted type changed
- [ ] `docs/WORKLOG.md` / session prompt dump updated (end of a working session)
- [ ] Re-aliased `bujo-journal.vercel.app` after deploy (if deployed)

🤖 Generated with [Claude Code](https://claude.com/claude-code)
