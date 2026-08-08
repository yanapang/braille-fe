# Braille Inspector Frontend

Vue + TypeScript web app for Braille inspection workflows.

## Commands

```bash
pnpm install
pnpm dev
pnpm test
pnpm build
```

## Runtime

- Local dev server: `http://127.0.0.1:4173`
- Production build output: `dist/`
- Backend API base URL in production: `VITE_TRANSLATOR_API_URL`

## Deployment

Recommended AWS deployment:
- build static files with `pnpm build`
- upload `dist/` to S3
- serve with CloudFront

## Docker

Build image from this directory:

```bash
docker build -t braille-frontend .
```

## CI Template

GitHub Actions template for this frontend repo lives at:
- `.github/workflows/deploy-frontend-s3.yml`
