# Lifetimes — website

The public site for the Lifetimes app: home, support, privacy policy and terms.
Plain HTML and one stylesheet, no build step. Every link is relative, so it
works both at `https://<user>.github.io/<repo>/` and on a custom domain.

| Page | Path | State |
| --- | --- | --- |
| Home | `index.html` | Placeholder (key art, "Coming soon") |
| Support | `support/` | Placeholder (feedback email) |
| Privacy Policy | `privacy/` | Done |
| Terms of Use | `terms/` | Placeholder |

## Preview

    python -m http.server 8000

then open http://localhost:8000.

## Deploy

1. Create a GitHub repo and push this folder to its `main` branch.
2. Repo Settings › Pages › Build and deployment › Source: **GitHub Actions**.
3. Every push to `main` deploys (`.github/workflows/deploy.yml`).

Then set `PRIVACY_URL` and `TERMS_URL` in the app's `constants/legal.ts` to
the deployed `privacy/` and `terms/` addresses.

## Keeping the privacy policy true

The policy describes what the app does today. Update it, and its date, before
releasing a version that:

- adds ads or in-app purchases (name the providers, what they collect, consent);
- sends anything new over the network;
- changes what a crash report contains (`services/crash/` in the app).
