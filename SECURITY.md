# Security Policy

## Reporting a vulnerability

Please **do not** open a public issue for security vulnerabilities. Instead, report privately to the maintainers via the security contact for the One Million Lines organization, or open a GitHub security advisory on the repository.

Include: affected version/build, reproduction steps, and impact. We aim to acknowledge within a few days.

## Scope

SaveAIChat runs entirely on-device with no backend, which removes most server-side risk. Areas of particular interest:

- **Content sanitization** — HTML pulled from provider pages must be sanitized (scripts, event handlers, forms, iframes, unsafe URL schemes removed) before reaching an extension context.
- **CSV formula injection** — cells beginning with `=`, `+`, `-`, `@` are prefixed with `'`.
- **ZIP path traversal / filename safety** — filenames are sanitized; no `..` path components.
- **Asset fetching** — only URLs already present in the exported conversation and safe schemes.
- **Permissions** — the extension must never expand beyond the documented minimal set.

## Non-goals

- The extension only exports conversations the signed-in user can already view. It does not bypass provider access controls.
- It never reads hidden chain-of-thought — only content visibly rendered to the user.
