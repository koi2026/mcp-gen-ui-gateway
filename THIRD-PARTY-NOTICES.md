# Third-Party Notices

`mcp-gen-ui-gateway` is distributed under the [Apache License 2.0](LICENSE). It bundles or
builds upon the third-party open-source components listed below. This file is provided to
satisfy the attribution and license-notice obligations of those components (MIT, ISC, and
Apache-2.0 all require that the original copyright and permission notices be preserved).

Each component remains under **its own license**, held by **its own copyright owners**. The
license names below link to the upstream project, where the full license text is available.

The component set and license/copyright data were reconciled with an SCA (Software
Composition Analysis) scan and verified against the workspace `package.json` files. Versions
follow the ranges declared in those manifests and the resolved `pnpm-lock.yaml`.

## Distributed / runtime dependencies

| Component | License | Copyright | Source |
|-----------|---------|-----------|--------|
| @modelcontextprotocol/sdk | MIT | © Anthropic, PBC | https://github.com/modelcontextprotocol/typescript-sdk |
| better-sqlite3 | MIT | © Joshua Wise | https://github.com/WiseLibs/better-sqlite3 |
| DefinitelyTyped (`@types/*`) | MIT | Copyright property of respective owners | https://github.com/DefinitelyTyped/DefinitelyTyped |
| React (`react`, `react-dom`) | MIT | © Meta Platforms, Inc. and affiliates (2013–present, Facebook, Inc.) | https://github.com/facebook/react |
| jest-dom (`@testing-library/jest-dom`) | MIT | © 2017 Kent C. Dodds | https://github.com/testing-library/jest-dom |
| jsdom | MIT | © 2010 Elijah Insua | https://github.com/jsdom/jsdom |
| React Testing Library (`@testing-library/react`) | MIT | © 2017 Kent C. Dodds | https://github.com/testing-library/react-testing-library |
| tsx | MIT | © Hiroki Osame | https://github.com/privatenumber/tsx |
| TypeScript | Apache-2.0 | © 2012–2020 Microsoft | https://github.com/microsoft/TypeScript |
| Vite | MIT | © 2019–present Yuxi (Evan) You and Vite contributors | https://github.com/vitejs/vite |
| Vite Plugin React (`@vitejs/plugin-react`) | MIT | © 2019–present Yuxi (Evan) You and Vite contributors | https://github.com/vitejs/vite-plugin-react |
| Vitest | MIT | © 2021–present Anthony Fu; © 2021–present Matias Capeletto | https://github.com/vitest-dev/vitest |
| zod | MIT | © Colin McDonnell | https://github.com/colinhacks/zod |
| zod-to-json-schema | ISC | © Stefan Terdell | https://github.com/StefanTerdell/zod-to-json-schema |

## Build-time / optional dependencies

These are not part of any published artifact, so they fall outside the SCA report of the
distributed set above. They are listed here for completeness.

| Component | License | Copyright | Source | Role |
|-----------|---------|-----------|--------|------|
| sharp | Apache-2.0 | © 2013 Lovell Fuller and contributors | https://github.com/lovell/sharp | Build-time only — embedded-asset image compression in `packages/pretotype-server`. |
| Playwright | Apache-2.0 | © Microsoft Corporation | https://github.com/microsoft/playwright | Optional peer dependency for the experimental, isolated `packages/browser-assist` boundary. |

## License obligations summary

- **MIT** / **ISC** — permissive; require that the copyright notice and permission notice be
  retained in copies and substantial portions. Preserving the entries above satisfies this.
- **Apache-2.0** — permissive; requires retaining notices and stating significant changes.
  TypeScript, sharp, and Playwright are used unmodified.

If you redistribute this project, keep this file alongside the distribution. To regenerate
the list after dependency changes, re-run the SCA scan and reconcile against the workspace
`package.json` manifests.
