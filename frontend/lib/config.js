// Where the backend API runs. Override with NEXT_PUBLIC_API_BASE_URL in frontend/.env.local
// Empty (the default) = the same address as this website: Next.js forwards /api/... to the
// backend (see next.config.mjs). That is how the single-URL setup works.
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

// Which environment this build is for (dev / prod / sandbox / uat).
// Empty = one build for every environment: the badge shows the one you signed in to.
export const APP_ENV = (process.env.NEXT_PUBLIC_APP_ENV || "").toLowerCase();
