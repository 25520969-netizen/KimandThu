# Triage: dating-app, Milestone 1, round 1

- Plan: `docs/plans/2026-12-01-dating-app.md` (Status APPROVED, Revision 3)
- Input: `docs/room/out/09-coder.md` (Status: blocked)
- Date: 2026-12-02

| ID | Decision | Reason | Instruction |
|----|----------|--------|-------------|
| BLOCKED | replan | Confirmed. The plan contradicts itself. It writes every browser check as a checkbox step (`- [ ] BC` at plan lines 274, 358, 472, 544, 681, 749, 799, 826, 978, 1011). Its own BC rule 8 (line 68) and A8 (line 1036) then say that without `preview_*` tools those checks must be reported as Not verified and never marked done, and Task 1.4 Done-when (line 276) accepts that. The router accepts `done` only when every step of the milestone is ticked (protocol §6), and it flagged exactly this at 04:56 (`docs/room/log.md`). The coder has no preview tool, and the permission system refused the headless Chrome substitute (`docs/room/out/09-coder.md:9`). Ticking the box would break BC rule 8 and H5. So no fix inside the plan unblocks the coder, and every later milestone will block the same way. Plan sections to change: Conventions › Browser check (BC) rule 8, Assumptions A8, the BC steps and Done-when lines of Tasks 1.4, 2.1, 2.3, 2.4, 3.2, 3.3, 3.4, 3.5, 4.3, 4.4, and Final verification. The rest of M1 is verified: `sh scripts/test.sh` → exit 0, `258 passed, 0 failed`. Options for the planner, with the user's choice where needed: (a) move BC out of the checkbox Steps into an untickable "Browser check" block, reported as Not verified when no tool is available; (b) hand BC to the user as a manual checklist; (c) name a browser tool the user has allowed. | — |
