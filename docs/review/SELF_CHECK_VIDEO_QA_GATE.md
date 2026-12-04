# Self-check: send an approved clip back, show QA_FAILED (04/12/2026)

- Branch: `fix/video-send-back-approved-20261204` (from origin/main ec7aef1..daa8e45)
- Code HEAD checked: `fd12dd7` (this file is committed on top of it)
- Back end used by E2E: STEMotion_BE `fix/video-qa-gate-20261204` at `6008e66` (BE self-check: ALL PASS, 741 tests)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | pass |
| `npm test` | 68 files, 424 passed, 0 failed |
| `npm run build` | pass |
| `npm run e2e` (`E2E_STEM=1`) | 34 passed, 3 skipped (YouTube specs, run below), 0 failed |
| `playwright test e2e/wf06-youtube.spec.ts` (`E2E_STEM=1 E2E_YOUTUBE=1`) | 3 passed |
| `git diff origin/main --stat -- docs/deliverables` | empty |
| new `.only(` / `.skip(` in src, e2e | none (the one `test.skip` in wf06 was already on main) |

## Notes

- **WF-05 on main:** the WF-05 spec failed because daa8e45 localized the rubric drawer labels after the spec was
  written. `fd12dd7` updates the three strings with the same checks. With that fix, WF-05 passes 7 of 7, including
  the STRICT video approval that now goes through the server QA gate.
- **Local `.env`:** E2E ran with `APP_YOUTUBE_ENABLED=false`, because the local BE `.env` turns YouTube on and CI has
  no `.env`. The YouTube spec ran separately with its fake Google endpoints, as in CI.

RESULT: ALL PASS
