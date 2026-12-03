# MedAxis — Hospital Appointment and Billing System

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

Install Git, Node.js 18+, and XAMPP with MariaDB. Start **MySQL** in the XAMPP Control Panel. Apache is only needed for phpMyAdmin. The default database port is 3306. Export and restore were verified with MariaDB 10.11.16.

### 2. Clone and install

```powershell
git clone https://github.com/Siddhantdev404/hospital-billing-system.git
cd hospital-billing-system
npm.cmd ci
```

If you already have the project folder, use `git pull` on your team's shared branch instead of cloning it again.

### 3. Configure the local database connection

If you are setting up a fresh checkout, copy `.env.example` to `.env`. Git ignores your local `.env`.

```powershell
Copy-Item .env.example .env
```

Open `.env` and set your local MariaDB values. Leave `DB_PASSWORD` empty only if your local account has no password.

```ini
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=hospital_db
PORT=3000
```

If your XAMPP installation is not under `C:\xampp`, replace that path in the commands below with your installation path.

### 4. Import the MedAxis database backup

The setup backup creates `hospital_db` and includes the eight tables, their constraints, fictional sample records, and the `Cardiology_Doctors` view. MariaDB on Windows displays the view name as `cardiology_doctors`. [Database backup](sql/hospital_db_backup.sql)

Import on a local MariaDB instance where `hospital_db` is absent. If you already have a working `hospital_db`, keep it and skip the import. Use a separate MariaDB instance to try the backup alongside an existing database.

Run these commands from the repository root in PowerShell. Set the port and user to match your installation. If the account has a password, append `--password` to `$mysqlArgs` and enter the password at each prompt.

Use a MariaDB client that supports the dump's sandbox command, such as the client bundled with MariaDB 10.11.16. If an older XAMPP client reports `Unknown command '\-'`, set `$mysql` to the path of a supported `mariadb.exe` or `mysql.exe` and retry on a fresh database. [MariaDB dump compatibility](https://mariadb.com/docs/server/clients-and-utilities/backup-restore-and-import-clients/mariadb-dump)

```powershell
$mysql = 'C:\xampp\mysql\bin\mysql.exe'
$mysqlArgs = @('--protocol=TCP', '--host=127.0.0.1', '--port=3306', '--user=root')
& $mysql @mysqlArgs --abort-source-on-error -e "source sql/hospital_db_backup.sql"
if ($LASTEXITCODE -ne 0) { throw 'Database import failed. Check the MariaDB output above.' }
& $mysql @mysqlArgs --table -e "source sql/verify.sql"
& $mysql @mysqlArgs --table --database=hospital_db -e "SELECT COUNT(*) AS cardiology_doctors FROM Cardiology_Doctors"
```

The backup contains 6 departments, 15 doctors, 25 patients, 20 medicines, 39 appointments, 20 prescriptions, 50 prescription items, and 26 bills. It captures the current database, which has one fewer appointment than the original seed. The three consistency checks should report zero and the Cardiology view should return three doctors.

The course SQL files remain available for database exercises. For a manual build on a disposable instance, load `schema.sql` and then `seed.sql`. `schema.sql` drops any existing `hospital_db`. Use `routines.sql` after seeding if you need the optional routines and triggers for the lab.

### 5. Start the app

```powershell
npm.cmd start
```

Open the app and confirm that the health endpoint reports `status: ok` and `database: hospital_db`. For development with file watching, run `npm.cmd run dev`. [MedAxis](http://localhost:3000) · [Database health](http://localhost:3000/api/health)

The repository includes the compiled Tailwind stylesheet. Rebuild it after changing Tailwind classes in HTML or JavaScript.

```powershell
npm.cmd run build:css
```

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
sql/hospital_db_backup.sql    MedAxis setup backup with sample data and Cardiology_Doctors
docs/API_CONTRACT.md          endpoint, field and screen contract
docs/EXECUTION_GUIDE.md       team workflow and submission demo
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

- **`Unknown database 'hospital_db'`** Confirm the database name and port in `.env`, then follow the backup import step for a fresh instance.
- **Access denied:** set the correct local `DB_USER`/`DB_PASSWORD` in `.env`.
- **Connection refused:** confirm MySQL is running and `DB_PORT` matches XAMPP.
- **Port 3000 is in use:** stop the other local process or change `PORT` in `.env`.
- **Styles look stale or missing:** run `npm run build:css`, then hard-refresh the page.
- **Missing CSS file after a fresh clone:** run `npm run build:css`; the generated stylesheet is also committed for immediate use.

## Project documentation

The execution guide covers the team workflow, report evidence, and viva demo. The API contract specifies endpoints and UI behavior. The test report records the completed quality checks. [Execution guide](docs/EXECUTION_GUIDE.md) · [API contract](docs/API_CONTRACT.md) · [Test report](docs/test-report.md)
