# Contributing to SRGEC BusTrack

Start with the [local demo](README.md) and [development guide](docs/DEVELOPMENT.md).
Use synthetic students, routes and coordinates. Keep real credentials, exported rosters,
database copies and tracker logs out of commits and screenshots.

## Before opening a pull request

1. Describe the problem and the smallest steps that reproduce it. For a suspected vulnerability, follow the [private reporting guidance](SECURITY.md).
2. Add a regression test in `backend/*.test.js` or `tests/` when changing behavior.
3. Run the checks below from the repository root after installing dependencies.

```sh
node deployment/check-docs.mjs
npm run format:check
npm run lint
npm run build
npm run test:coverage
npm run test:browser
```

For changes to GPS ingestion or live updates, also run `npm run test:rush`.
For packaging changes, run `npm run release` followed by `npm run test:release`.
Check the [CI workflow](.github/workflows/check.yml) for the Linux browser and Docker setup.

In the pull request, record the checks you ran and any gaps. Include phone and desktop
screenshots for layout changes. Explain backup and rollback steps for database changes.
