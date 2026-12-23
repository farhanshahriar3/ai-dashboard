# ASTRO commerce concurrency test report

- Generated: 2026-12-23T19:49:46.576Z
- Results: 9 PASS, 0 FAIL
- Cleanup: PASS

| Test | Result | Expected |
| --- | --- | --- |
| Permission revocation overlaps a write | PASS | request-specific lock wait on holder 2701; revocation wins and nothing is stored |
| Location deactivation overlaps order creation | PASS | request-specific lock wait on holder 2742; deactivation wins and no order is stored |
| Two simultaneous orders for the last unit | PASS | one order succeeds, one gets 23514, nothing is oversold |
| Two simultaneous stock adjustments | PASS | only one removal fits, stock stays at 2 |
| The same order cancelled twice at once | PASS | its reservation is released exactly once |
| Shipping overlaps cancelling the same order | PASS | one wins, the other gets 23514, and stock matches the winner |
| The same order returned twice at once | PASS | stock is not restored automatically, so it cannot be restored twice |
| The same import submitted twice at once | PASS | both finish, one imports and one skips, one order exists |
| Duplicate webhook delivery at the database | PASS | the second copy of an event is ignored |
