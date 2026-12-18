# Deployment

`npm run build` writes the static app to `out/`. Serve the contents at the site root with HTTPS for installation and offline support. On localhost use `npm start`. Cloudflare Pages can build using the same command and output directory once publication is authorised.

The application runs in fictional demo mode. To evaluate the backend foundation, apply the SQL migration and seed in a disposable Supabase development project. Keep email verification enabled. External SMTP, approved adult membership provisioning, scoped API integration and separate-user testing are outstanding. Do not treat the presence of the schema as a production readiness signal.
