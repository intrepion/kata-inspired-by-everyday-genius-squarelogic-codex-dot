# Lantern Ledger coverage

On Node 24, run `npm ci --prefix tools/coverage --ignore-scripts`, then
`npm run coverage`. The report includes all three authored browser modules
(logic, main, state) and the local preview server. The server is not launched:
its executable lines and branches remain in the denominator at zero hits.
GitHub Pages publishes only Vite's static dist directory.

The domain tests and app event handlers run using Node; UI checks use DOM
stand-ins and do not claim browser or CSS behavior. Puzzle JSON is verified
input data, not executable code. The existing CI suite and hosting workflow
are unchanged. Reported coverage percentages are not pass/fail thresholds.
