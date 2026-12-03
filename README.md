# Hospital Appointment and Billing System

A college Database Systems project for managing hospital departments, doctors, patients, medicines, appointments, prescriptions and bills. It uses a readable Express API, a MariaDB schema with foreign keys and constraints, and a responsive plain HTML/CSS/JavaScript interface.

## Features

- Master data screens for departments, doctors, patients and medicines.
- Appointment scheduling, doctor availability, rescheduling and status changes.
- Prescriptions with medicine line items and automatic pending-bill recalculation.
- Bill review and payment recording.
- Eight reports and dashboard totals.
- MySQL/MariaDB schema, sample seed data, query examples, optional routines and API contract.
- Tailwind CSS is compiled locally, so pages do not depend on a CSS CDN at runtime.

## Stack

- Node.js 18 or newer, Express, `mysql2/promise`, `dotenv`, `cors` (CommonJS).
- XAMPP MariaDB/MySQL, database name `hospital_db`.
- Plain HTML, CSS and JavaScript modules. No frontend framework or JavaScript bundler.
- Tailwind CSS 3.4.17 CLI is used only to build the static stylesheet.

## Run locally on Windows

### 1. Install prerequisites

Install Git, Node.js 18+, and XAMPP. Start **MySQL** in the XAMPP Control Panel. Apache is only needed if you want to use phpMyAdmin. The default database port is 3306.

### 2. Clone and install

```powershell
git clone https://github.com/Siddhantdev404/hospital-billing-system.git
cd hospital-billing-system
npm ci
```

If you already have the project folder, use `git pull` on your team's shared branch instead of cloning it again.

### 3. Configure the local database connection

Create your own `.env` from the example. `.env` is ignored by Git; never commit or share it.

```powershell
Copy-Item .env.example .env
```

Open `.env` and set your local MariaDB values. For the default XAMPP root account, leave `DB_PASSWORD` empty:

```ini
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=hospital_db
PORT=3000
```

If your XAMPP installation is not under `C:\xampp`, replace that path in the commands below with your installation path.

### 4. Create and seed the database

> **Reset warning:** `schema.sql` drops the existing `hospital_db` before creating it. Back up any data you need before running it.

Run these commands from the repository root in PowerShell:

```powershell
& "C:\xampp\mysql\bin\mysql.exe" -u root -e "source sql/schema.sql"
& "C:\xampp\mysql\bin\mysql.exe" -u root -e "source sql/seed.sql"
& "C:\xampp\mysql\bin\mysql.exe" -u root -t -e "source sql/verify.sql"
```

The verification output should show 6 departments, 15 doctors, 25 patients, 20 medicines, 40 appointments, 20 prescriptions, 50 prescription items and 26 bills. The three consistency checks should be zero. Optional views, routines and triggers can be added after seeding:

```powershell
& "C:\xampp\mysql\bin\mysql.exe" -u root -e "source sql/routines.sql"
```

Load routines only after `schema.sql` and `seed.sql`. A schema reset removes them.

### 5. Build styles and start the app

```powershell
npm run build:css
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). For a normal run without file watching, use `npm start`. Check database connectivity at [http://localhost:3000/api/health](http://localhost:3000/api/health).

Rebuild CSS after adding or changing Tailwind class names in HTML or JavaScript:

```powershell
npm run build:css
```

### 6. Load the lab database backup

The repository backup is `docs/hospital_db_backup.sql`. It contains the seeded database, including routines and triggers when loaded by the project owner. To restore it, use a disposable/local database because the dump includes `DROP`/`CREATE` statements:

```powershell
& "C:\xampp\mysql\bin\mysql.exe" -u root -e "source docs/hospital_db_backup.sql"
```

To make a new lab backup after loading schema, seed and routines:

```powershell
& "C:\xampp\mysql\bin\mysqldump.exe" -u root --routines --triggers --result-file=docs/hospital_db_backup.sql hospital_db
```

Add `-p` to the MySQL commands if your root account has a password; enter it when prompted. Do not put database passwords in command history, project files, screenshots or Git.

## Project map

```text
config/db.js                 shared MySQL connection pool
routes/                      Express API routes, one file per resource
public/index.html             dashboard shell
public/pages/                 page shells
public/js/                    API helpers and page modules
public/css/input.css          Tailwind source directives
public/css/tailwind.css       generated styles served by Express
public/css/styles.css         project-specific styles and print rules
sql/schema.sql                database tables and constraints
sql/seed.sql                  sample data
sql/queries.sql               SQL learning/query examples
sql/routines.sql              optional procedures, functions, triggers and view
docs/API_CONTRACT.md          endpoint, field and screen contract
docs/EXECUTION_GUIDE.md       project phases and team workflow
docs/test-report.md           API/static verification results
```

## Team workflow

1. Pull the shared branch before starting work: `git pull`.
2. Create a branch for your change, for example `git switch -c member3/patient-search`.
3. Follow `AGENTS.md` and read `docs/API_CONTRACT.md` before changing a route or screen.
4. Keep changes focused and explainable. Do not edit `sql/` without agreement from the database owner. Never commit `.env` or real patient data.
5. Run the checks below, inspect `git diff`, then commit and open a pull request for review.

Suggested checks:

```powershell
node --check server.js
Get-ChildItem routes -Filter *.js | ForEach-Object { node --check $_.FullName }
Get-ChildItem public\js -Filter *.js | ForEach-Object { node --check $_.FullName }
npm run build:css
```

Use `docs/api-tests.http` with the VS Code REST Client extension, or test endpoints with `Invoke-RestMethod`. Do not use real patient information in sample data or screenshots.

## Where to change the interface

- **One screen's layout or copy:** edit its HTML shell in `public/pages/` (dashboard shell is `public/index.html`) and the matching page module in `public/js/`.
- **Shared navigation, toasts, dialogs and formatters:** edit `public/js/ui.js`.
- **API request helper:** edit `public/js/api.js`.
- **Colors, spacing, responsive tweaks and print behavior:** edit `public/css/styles.css`.
- **Tailwind utility classes:** edit HTML/JavaScript, then run `npm run build:css`. The scanner includes `public/**/*.{html,js}` via `tailwind.config.js`.
- **New custom Tailwind theme values:** edit `tailwind.config.js`, then rebuild.

Keep API paths, row fields, validation and behavior aligned with `docs/API_CONTRACT.md`. Add accessible labels and keyboard focus states when adding controls. The project serves static files directly, so no frontend build server is needed.

## Database and API notes

- API base: `/api`; health endpoint: `/api/health`.
- Database connection settings come from `.env` and are loaded by `server.js`.
- SQL is intentionally written in the route handlers for the database course. Use `pool.query` with `?` placeholders and whitelist any sort column.
- Deleting appointments cascades to their prescriptions and bills according to the schema. Other referenced records are protected by foreign keys.
- Sample data is for local development and lab demonstrations only.

## Troubleshooting

- **`Unknown database 'hospital_db'`:** start MySQL and load `schema.sql`, then `seed.sql`.
- **Access denied:** set the correct local `DB_USER`/`DB_PASSWORD` in `.env`.
- **Connection refused:** confirm MySQL is running and `DB_PORT` matches XAMPP.
- **Port 3000 is in use:** stop the other local process or change `PORT` in `.env`.
- **Styles look stale or missing:** run `npm run build:css`, then hard-refresh the page.
- **Missing CSS file after a fresh clone:** run `npm run build:css`; the generated stylesheet is also committed for immediate use.

## Project documentation

Start with `docs/EXECUTION_GUIDE.md` for the phase plan and `docs/API_CONTRACT.md` for exact endpoints and UI behavior. `docs/test-report.md` records the completed quality checks.
