# Braille Inspector Frontend

Web app for Braille inspection work. Type English text, get Grade 2 Braille (UEB), mark the inspection status, and keep a local history that can be exported as an image.

- Live: https://braille.aaconsultant.org
- Backend: https://github.com/yanapang/braille-be

## What it does

- Converts English text to Grade 2 Braille through the backend API, with a Grade 1 result for reference
- Records the inspection status and keeps the history in the browser (IndexedDB), so it needs no account
- Exports a result as an image
- Laid out for mobile use, following the flow agreed with a Braille inspector

## Architecture

```text
Browser -> CloudFront -+-> private S3 (this app)
                       +-> /api -> API Gateway -> Lambda (braille-be)
```

The infrastructure is created with Terraform, and deployment uses GitHub Actions with OIDC instead of long-lived AWS keys.

## Commands

```bash
pnpm install
pnpm run dev
pnpm test
pnpm build
```

This project expects Node.js 22.13.0 or newer.

## Runtime

- Local dev server: `http://127.0.0.1:4173`
- Production build output: `dist/`
- Translator API base URL: `VITE_TRANSLATOR_API_URL` (defaults to `/api`)
- Vite dev proxy target: `VITE_TRANSLATOR_PROXY_TARGET` (defaults to `http://127.0.0.1:8787`)
- Local prototype fallback: set `VITE_USE_LOCAL_TRANSLATOR=true` only when intentionally testing without the backend

For official Grade 2 conversion, run the backend first, then start this frontend. If the backend is not running, Vite may return `503` for `/api/translate`.

## Deployment

Recommended AWS deployment:
- build static files with `pnpm build`
- upload `dist/` to S3
- serve with CloudFront

The production workflow uses GitHub OIDC instead of long-lived AWS access
keys. Configure these GitHub Actions repository variables after Terraform has
created the infrastructure:

- `AWS_REGION`
- `AWS_DEPLOY_ROLE_ARN`
- `AWS_S3_BUCKET`
- `AWS_CLOUDFRONT_DISTRIBUTION_ID`

Production uses the same-origin `/api` path. CloudFront routes that path to API
Gateway, while all other requests use the private S3 origin.

## Docker

Build image from this directory:

```bash
docker build -t braille-frontend .
```

## CI Template

GitHub Actions template for this frontend repo lives at:
- `.github/workflows/deploy-frontend-s3.yml`
