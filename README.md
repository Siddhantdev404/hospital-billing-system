# Hospital Appointment and Billing System

Database Systems Lab (ITH-301) mini project. A group project of three students.

A web application for managing patients, doctors, appointments, prescriptions and bills, with search and summary reports.

| Layer | Technology |
|---|---|
| Database | MySQL-compatible **MariaDB from XAMPP** (database name: `hospital_db`) |
| Back end | Node.js, Express, `mysql2` |
| Front end | HTML, CSS, JavaScript, Tailwind CSS (via CDN, no build step) |
| Tools | XAMPP, phpMyAdmin, Postman, Git and GitHub, VS Code |

---

## 1. Team and ownership

Each member owns one folder. Do not edit another member's folder without telling them.

| Member | Name | Owns | Main job |
|---|---|---|---|
| 1 | Siddhant Kerkar | `sql/`, `docs/`, `config/` | Database design, SQL scripts, queries, reports SQL |
| 2 | Shaurya Naik | `server.js`, `routes/` | Express API, validation, error handling |
| 3 | Vignesh Naik | `public/` | Screens, forms, tables, search panels, reports page |

Shared by all: testing, screenshots, the final report and viva preparation.

---

## 2. Project structure

```
hospital-billing-system/
├── README.md
├── package.json
├── .gitignore
├── .env.example            copy to .env (never commit .env)
├── server.js               Member 2: starts Express, mounts the routes
├── config/
│   └── db.js               MySQL connection pool (shared)
├── routes/                 Member 2: one file per resource
│   ├── departments.js
│   ├── doctors.js
│   ├── patients.js
│   ├── medicines.js
│   ├── appointments.js
│   ├── prescriptions.js
│   ├── bills.js
│   └── reports.js
├── sql/                    Member 1: the source of truth for the database
│   ├── schema.sql          CREATE DATABASE and CREATE TABLE (with constraints)
│   ├── seed.sql            sample data
│   ├── queries.sql         joins, nested queries, aggregates, GROUP BY and HAVING
│   └── routines.sql        optional: procedures, functions, triggers
├── public/                 Member 3: the web interface
│   ├── index.html          dashboard
│   ├── pages/              patients.html, doctors.html, appointments.html ...
│   ├── js/                 api.js (fetch helpers) and one JS file per page
│   └── css/                custom styles (Tailwind comes from the CDN)
└── docs/                   synopsis, ER diagram, screenshots, report
```

---

## 3. First-time setup (every member, on their own computer)

**Needed:** XAMPP, Node.js 18 or later, Git, VS Code.

1. **Clone the repo and install packages**
   ```
   git clone <repo-url>
   cd hospital-billing-system
   npm install
   ```
2. **Create your `.env` file** by copying `.env.example` and keeping the values:
   ```
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=hospital_db
   PORT=3000
   ```
3. **Start XAMPP.** Open the XAMPP Control Panel and click **Start** for **Apache** and **MySQL**. Both should turn green.
4. **Load the database.** Either use phpMyAdmin (`http://localhost/phpmyadmin`, then Import, then choose `sql/schema.sql`, then do the same for `sql/seed.sql`), or from the project folder in PowerShell:
   ```
   & "C:\xampp\mysql\bin\mysql.exe" -u root -e "source sql/schema.sql"
   & "C:\xampp\mysql\bin\mysql.exe" -u root -e "source sql/seed.sql"
   ```
5. **Run the app**
   ```
   npm run dev
   ```
6. **Check the connection:** open `http://localhost:3000/api/health`. You should see `{"status":"ok", ...}`.

---

## 4. How the database works in this team (important)

XAMPP's database lives **on each person's own computer**. It is not shared. So the team shares the **SQL files in Git**, not the database itself.

- `sql/schema.sql` and `sql/seed.sql` are the source of truth.
- `schema.sql` starts with `DROP DATABASE IF EXISTS hospital_db;`, so running it again resets everything.
- After pulling new SQL changes, re-run `schema.sql` and then `seed.sql`.
- Never change a table only in phpMyAdmin. Change `schema.sql`, tell the team, and everyone re-runs it.
- **Table and column names are frozen at the end of week 2.** Use the names exactly as in `schema.sql`.

---

## 5. Daily Git workflow

- Work on **your own branch**: `member1-database`, `member2-backend`, `member3-frontend`.
- Commit often with clear messages: `git commit -m "Add doctors CRUD routes"`.
- Before starting work each day: `git pull origin main`, then merge `main` into your branch.
- Push your branch, then open a pull request to `main` at least once a week. Another member reviews and merges it.
- Never commit `.env` or `node_modules`.

---

## 6. Conventions

**API**
- All data is JSON. Base path: `/api`.
- Status codes: `200` OK, `201` created, `400` bad input, `404` not found, `409` conflict (for example, doctor already booked), `500` server error.
- Errors look like: `{ "error": "Doctor is already booked for this slot" }`.
- Lists return an array. Searching with nothing found returns an empty array `[]`, and the front end shows a message.
- Always use **parameterised queries** (`?` placeholders), never string concatenation, to prevent SQL injection.

**SQL**
- Table names are singular and capitalised (`Doctor`), columns are `snake_case` (`consultation_fee`).
- Every query in `queries.sql` has a comment saying what it does and which requirement it meets (JOIN, nested, aggregate, GROUP BY and HAVING).

**Front end**
- All `fetch()` calls go through `public/js/api.js`.
- Every list screen shows a friendly message when there are no records.
- Every delete asks for confirmation.

---

## 7. Planned API

| Method | Endpoint | Purpose |
|---|---|---|
| GET, POST | `/api/patients`, `/api/doctors`, `/api/departments`, `/api/medicines` | List (with search and filters) and create |
| GET, PUT, DELETE | `/api/<resource>/:id` | Read, update and delete one record |
| GET, POST | `/api/appointments` | List with filters, book after the conflict check |
| PUT, DELETE | `/api/appointments/:id`, `/api/appointments/:id/status` | Reschedule, change status, delete |
| GET, POST, PUT, DELETE | `/api/prescriptions`, `/api/prescriptions/:id/items` | Prescriptions and their medicine items |
| GET, PUT, DELETE | `/api/bills`, `/api/bills/:id/pay` | List bills, record payment, delete |
| GET | `/api/reports/:name` | Reports R1 to R8 with filter parameters |

---

## 8. Definition of done (for every module)

1. The SQL works in phpMyAdmin.
2. The API returns the right JSON (tested in Postman).
3. The screen shows it and handles errors and empty results.
4. A screenshot for the report is saved in `docs/screenshots/`.

---

## 9. Timeline

| Week | Goal |
|---|---|
| 1 | Final ER diagram, `schema.sql` draft, Express skeleton, page layout |
| 2 | `schema.sql` and `seed.sql` finished, **design frozen**, first CRUD working end to end |
| 3 | All master data (patients, doctors, departments, medicines) and search working |
| 4 | Appointments with conflict check, prescriptions, billing |
| 5 | Reports R1 to R8 with filters; optional procedures and triggers |
| 6 | Testing, polish, screenshots, report, viva practice |

---

## 10. Troubleshooting

| Problem | Fix |
|---|---|
| `ECONNREFUSED` or the health route fails | MySQL is not started in XAMPP |
| `Unknown database 'hospital_db'` | Run `sql/schema.sql` |
| Port 3306 already in use | Another MySQL is running. Stop it, or change XAMPP's port and update `DB_PORT` |
| Port 3000 already in use | Change `PORT` in `.env` |
| `Cannot find module` | Run `npm install` |
| Data looks different from a teammate's | Re-run `schema.sql` and then `seed.sql` |
| phpMyAdmin will not open | Apache is not started in XAMPP |

---

## 11. Review preparation

Every member must be able to explain and run the joins, nested queries, aggregates and GROUP BY with HAVING from `sql/queries.sql`, and show them working in the app. Practise explaining queries you did not write.
