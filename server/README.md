# ShoesApp API

The API is Node.js/TypeScript with MySQL. Setup and run commands are in the [root README](../README.md). It uses the root `.env` and the root `package-lock.json`; there is no second environment file or dependency install inside `server/`.

## Database

[`database.sql`](database.sql) defines the fresh schema and catalog seed. [`sql/002_users_rbac.sql`](sql/002_users_rbac.sql) is a one-time migration for existing databases whose application account cannot alter `users`. [`sql/003_inventory.sql`](sql/003_inventory.sql) creates the inventory tables when the application account lacks `CREATE` permission. `npm run db:setup` creates a fresh database and imports the schema and catalog; on an existing database it verifies core tables, creates missing inventory tables, and adds missing RBAC columns when permitted. A partially installed database must be inspected and backed up before migration; the setup command deliberately will not overwrite it. Older databases may still use FLOAT money columns; the command reports that case without modifying existing order values.

Google/Facebook login uses the `social_identities` table. For an existing database, apply [`sql/004_social_login.sql`](sql/004_social_login.sql) with a MySQL account that can create tables, or rerun `db:setup` with those privileges. Provider setup and development build instructions are in [`docs/social-login.md`](../docs/social-login.md).

The SQL seed contains products, categories, catalog photo paths, sample customers and an order. Sample customer passwords are bcrypt hashes of `1`; replace these accounts before real use. Customers and admins share `users`; `role` controls access, and bcrypt hashes stay in `users.password`. Existing MD5 customer hashes are upgraded to bcrypt after a successful login because hashes cannot be converted without the original password. Admin session signing uses a key derived from the server's `JWT_SECRET`; no admin account setting belongs in `.env`. On an existing database, `npm run db:setup` adds the role and account status columns when missing while preserving customer rows. It also initializes products without any stock rows to 10 pairs per size for sizes 35–45; existing stock values, including zero, are kept. Newly created admin products receive the same default stock. This requires `ALTER` on `users`; if the runtime DB account lacks it, run [`sql/002_users_rbac.sql`](sql/002_users_rbac.sql) once with a privileged MySQL account, then rerun `db:setup`. The API checks its database connection on startup.

Open `http://localhost:3000/admin` on the API computer after starting the server. If no admin row exists, the local-only setup form creates the first admin in `users`. It cannot be used from a remote browser, through a forwarded request, or after an admin has been created. Additional admins, activation, deactivation, and password changes are managed from the **Administrators** section. Deactivating the current admin or the last active admin is blocked. Password changes and status changes invalidate that account's existing admin sessions.

For local MySQL 8 using `caching_sha2_password` without trusted TLS, `DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true` can be used only when `DB_HOST` is loopback and `NODE_ENV` is not production. Use trusted TLS for a remote or production database.

## Routes and storage

The Expo app still calls routes such as `/login.php` and `/cart.php`; Express serves them. PHP is not installed or executed. Protected customer routes require a bearer token. The shared login endpoint returns either a customer token or a one-time admin handoff to the embedded portal. Admin APIs use a separate HttpOnly cookie.

Catalog photos are served from `server/catalog-images`. New admin product photos and account avatars are written to `server/uploads/products` and `server/uploads/avatars`. These uploads are ignored by Git, so back up or mount `server/uploads` on persistent storage when moving an existing deployment. Uploaded images are size limited, converted to JPEG, and stripped of metadata.

For production, build with `npm run server:build`, run the compiled API from `server/`, set `NODE_ENV=production`, use HTTPS through a reverse proxy, and restrict `CORS_ORIGINS`. Admin cookies are marked Secure in production.
