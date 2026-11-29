# Contributing to Community Hub

Thank you for your interest in contributing. Community Hub is **source-available** (MIT licence plus Commons Clause — see [`LICENSE`](LICENSE)). By contributing, you agree that your contributions are licensed under the same terms.

## Local setup

Follow [`README.md`](README.md) for install, local D1/KV, tests, and build. You do not need remote Cloudflare resources to develop locally.

## Branch and pull request flow

1. Fork the repository (if you are not a direct collaborator).
2. Create a branch from `main` with a short, descriptive name (for example `fix/login-validation`).
3. Make focused changes; keep pull requests small when possible.
4. Run `npm test` and `npm run typecheck` before opening a PR.
5. Open a pull request against `main` and fill out the PR template.
6. Address review feedback; maintainers will merge when ready.

## Developer Certificate of Origin (DCO)

Every commit must include a [Developer Certificate of Origin](https://developercertificate.org/) sign-off. Use:

```bash
git commit -s -m "Your commit message"
```

The `-s` flag adds a `Signed-off-by:` line to the commit message, certifying that you have the right to submit the work under the project licence.

## Questions

Open an issue using the appropriate template, or start a draft PR for early feedback on larger changes.