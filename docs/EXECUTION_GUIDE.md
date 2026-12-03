# Execution guide for the project head

Follow this top to bottom. Each phase ends with a check. Do not start the next phase until the check passes.

---

## 0. Where you are now

**Done:** repository created and pushed to GitHub (`Siddhantdev404/hospital-billing-system`), Node packages installed (express, mysql2, dotenv, cors, nodemon), `.gitignore` and `.env.example` in place, `.env` created locally, empty folder tree scaffolded.

**Fix three small things first**
1. `README.md` in the repo is empty. The project pack contains the real one (step 1 below overwrites it).
2. Open `.env` and make sure it contains the five `DB_` lines and `PORT=3000`, with `DB_PASSWORD=` empty (XAMPP default).
3. `package.json` has no `start` and `dev` scripts yet. Prompt P1 adds them. (You can also run: `npm pkg set scripts.start="node server.js" scripts.dev="nodemon server.js"`.)

---

## 1. Who writes what

| Work | Who | Why |
|---|---|---|
| `schema.sql`, `seed.sql`, `queries.sql`, `routines.sql`, `verify.sql` | **Already written (this pack)** | You are the database owner and must be able to explain every line. The SQL is small and must be exact, so it is not left to the coding agent. |
| `docs/API_CONTRACT.md` and `AGENTS.md` | **Already written (this pack)** | They are what stops gaps and mismatches between back end and front end. |
| Back end routes (P1 to P5) | **Codex**, from `docs/CODEX_PROMPTS.md` | Plenty of repetitive code, fully specified by the contract. |
| Front end pages (P6 to P9) | **Codex**, from `docs/CODEX_PROMPTS.md` | Same. |
| Checking, bug reports, report writing, viva practice | **Claude** (when you come back) | Bring me errors and decisions, not code. |

**Rule:** Codex never edits `sql/`. If a SQL change is needed, tell me.

---

## 2. Phase 1: set up the database (you, about 1 hour)

### Step 1. Put the pack into the project
1. Download `hospital-project-pack.zip` and extract it into `D:\hospital-billing-system`, choosing **Replace** when asked. It fills `sql/`, creates `docs/` and `AGENTS.md`, and replaces the empty `README.md`.
2. Or in PowerShell, from the folder where you saved the zip:
   ```powershell
   Expand-Archive -Path .\hospital-project-pack.zip -DestinationPath D:\hospital-billing-system -Force
   ```

### Step 2. Start XAMPP
1. Open the **XAMPP Control Panel**. Click **Start** for **Apache** and **MySQL**. Both names turn green. (Apache is only needed for phpMyAdmin.)
2. Open `http://localhost/phpmyadmin`. Click the **SQL** tab and run `SELECT VERSION();`. You should see a MariaDB version such as `10.4` or higher. (Older than 10.2 would ignore CHECK rules.)
3. If Apache will not start (port 80 busy), click **Config, then Apache (httpd.conf)** and change `Listen 80` to `Listen 8080`, then open `http://localhost:8080/phpmyadmin`.

### Step 3. Load the database
Open PowerShell in the project folder and run the three commands (adjust the path if XAMPP is not on `C:`):
```powershell
cd D:\hospital-billing-system
& "C:\xampp\mysql\bin\mysql.exe" -u root -e "source sql/schema.sql"
& "C:\xampp\mysql\bin\mysql.exe" -u root -e "source sql/seed.sql"
& "C:\xampp\mysql\bin\mysql.exe" -u root -t -e "source sql/verify.sql"
```
(Alternative: phpMyAdmin, then the **Import** tab, then choose the file, then **Go**. Do `schema.sql`, then `seed.sql`.)

**Check:** the verify output must show these row counts: Department 6, Doctor 15, Patient 25, Medicine 20, Appointment 40, Prescription 20, PrescriptionItem 50, Bill 26; statuses Completed 26, Cancelled 6, Scheduled 8; and 0 for the three consistency checks.
In phpMyAdmin the left sidebar must show `hospital_db` with 8 tables.

### Step 4. Run the queries and take screenshots
In phpMyAdmin, open `hospital_db`, then the **SQL** tab. Paste **one query at a time** from `sql/queries.sql` (phpMyAdmin shows only the result of the last statement) and click **Go**. If you use MySQL Workbench or HeidiSQL, you can run the statement under the cursor instead.

Take screenshots for the report:
- The structure of each of the 8 tables (Structure tab).
- **Designer** view: `hospital_db`, then **More**, then **Designer**. It shows the tables with their foreign key lines.
- Q1 (the DML demo: it also proves the `DEFAULT (CURRENT_DATE)` works, because `registered_on` is filled in).
- Q6 (4-table join), Q8 (RIGHT JOIN), Q11 and Q15 (nested), Q20 (GROUP BY and HAVING), Q25 (functions), and R1 to R8.
- Constraint failures: run each commented test at the bottom of `sql/verify.sql` and screenshot the error.

If any statement gives an error, copy the full error text and the statement and send it to me.

### Step 5. Commit and tell the team
```powershell
git add .
git commit -m "Add database scripts, API contract, Codex prompts and README"
git push
```
Message the other two: "Database is ready. Run `git pull`, set up XAMPP, load `schema.sql` and `seed.sql`, read `README.md` and `docs/API_CONTRACT.md`."

**Phase 1 is finished when:** verify output is correct and the pack is on GitHub.

---

## 3. Phase 2: back end (prompts P1 to P5)

1. Open Codex in `D:\hospital-billing-system`. Paste **P1** from `docs/CODEX_PROMPTS.md`. When it finishes, run `npm run dev` and do the **Verify** step under P1.
2. Repeat for **P2, P3, P4, P5**, one at a time. After each, run its **Verify** step using `docs/api-tests.http` (install the VS Code extension **REST Client**, open the file, click **Send Request** above a request).
3. After each prompt that passes: `git add .` then `git commit -m "Back end: <what you finished>"`.
4. If a check fails, paste the failing request and the response back into Codex: "This request returned X, the contract says Y. Fix it." Do not move on until it is right.

**Phase 2 is finished when:** every request in `docs/api-tests.http` gives the expected status, and the P5 report numbers match phpMyAdmin.

---

## 4. Phase 3: front end (prompts P6 to P9)

Run **P6, P7, P8, P9** in order, with the **Verify** step after each, and commit after each.
Keep the server running (`npm run dev`) and test in the browser at `http://localhost:3000`. Press F12 and watch the Console for red errors.

**Phase 3 is finished when:** the full workflow in P8's Verify step works in the browser, and all eight reports run.

---

## 5. Phase 4: quality and extras

1. Run **P10** (quality pass). It produces `docs/test-report.md`. Every row must say Pass.
2. **Optional database extras** (only after P10 passes): load triggers, procedures and functions from the command line (they use `DELIMITER`, which the mysql client handles):
   ```powershell
   & "C:\xampp\mysql\bin\mysql.exe" -u root -e "source sql/routines.sql"
   ```
   Then run the commented tests at the bottom of `routines.sql` one at a time. The API still works the same, because the triggers are designed to be harmless alongside it. **Always load in this order: schema, seed, routines.** (Loading `schema.sql` again removes the extras, so reload `routines.sql` after any reset.)
3. **Optional P11** (offline styling): do this in the last week, before the demo.
4. Make a backup of the database for the lab computer:
   ```powershell
   & "C:\xampp\mysql\bin\mysqldump.exe" -u root --routines --triggers --result-file=docs/hospital_db_backup.sql hospital_db
   ```

---

## 6. Working as a team

**Plan A (recommended, shows each member's contribution):** after Phase 1, each member works on their own branch.
- Member 2 (Shaurya) runs P1 to P5 on branch `member2-backend`.
- Member 3 (Vighnesh) can start P6 and P7 on branch `member3-frontend` as soon as P2 is merged (P8 needs P3 and P4, P9 needs P5).
- You review each pull request, run the Verify steps, and merge to `main`.

**Plan B (you build everything first):** run all prompts yourself on `main`. Afterwards give Member 2 the back end and Member 3 the front end to read, run, test and improve, and have them commit their own fixes and additions. Each of them must be able to explain their part, because the teacher asks every member to show it.

**Git commands for the members**
```powershell
git clone https://github.com/Siddhantdev404/hospital-billing-system.git
cd hospital-billing-system
npm install
copy .env.example .env
git checkout -b member2-backend      # or member3-frontend
# work, then:
git add .
git commit -m "clear message"
git push -u origin member2-backend   # then open a Pull Request on GitHub
```
Each person loads the database on their own computer (README section 3). Before each work session: `git pull origin main` and, if `sql/` changed, reload `schema.sql` and `seed.sql`.

---

## 7. Suggested schedule

| Session | Work | Checkpoint |
|---|---|---|
| 1 | Phase 1 (database) | Verify output correct; pack pushed |
| 2 | P1 and P2 | Master data requests pass |
| 3 | P3 | Booking, conflict, completion pass |
| 4 | P4 | Prescription and bill rules pass |
| 5 | P5 | All 8 reports match phpMyAdmin |
| 6 | P6 and P7 | Master pages work in the browser |
| 7 | P8 | Full workflow works |
| 8 | P9 | Reports page and dashboard work |
| 9 | P10, then optional `routines.sql` and P11 | test-report.md all Pass |
| 10 | Screenshots and report | Report drafted |
| 11 | Viva rehearsal, backup | Everyone can explain and run queries |

If time is short, drop `routines.sql` and P11 first. Never drop P10.

---

## 8. Final week: report and review

**Screenshots:** the 8 table structures and Designer view; every query listed in Phase 1; every page; the double-booking error; a constraint error; each report with the "View SQL" panel open; `docs/test-report.md`.

**Review demo script (5 minutes):**
1. Show the ER diagram, then the tables in phpMyAdmin (keys and constraints).
2. Add a patient, then try a duplicate phone (error).
3. Book an appointment, then book the same slot (conflict).
4. Complete it, add a prescription, open the bill, pay it.
5. Search with two filters, show the empty-result message.
6. Open Reports: R1 (join of 4 tables) with "View SQL"; R2 (GROUP BY and HAVING); R6 (aggregates).
7. In phpMyAdmin, run Q11 (nested), Q15 (correlated) and explain them.

**Every member must be able to explain:** INNER vs LEFT vs RIGHT JOIN (Q6 to Q8); why Q15 is a correlated subquery; why HAVING and not WHERE in R2; what happens when you delete a doctor who has appointments (the foreign key blocks it); why the appointment delete also removes the bill (ON DELETE CASCADE).

---

## 9. Troubleshooting

| Problem | Fix |
|---|---|
| MySQL will not start in XAMPP | Port 3306 is used by another MySQL. Stop that service (Windows Services), or click **Config, then my.ini** and change the port to 3307 in both places, then set `DB_PORT=3307` in `.env`. |
| `Access denied for user 'root'` | A root password was set. Put it in `DB_PASSWORD` in `.env`, and use `-p` with the mysql commands. |
| `Unknown database 'hospital_db'` | Run `sql/schema.sql`. |
| Error near `DEFAULT (CURRENT_DATE)` or a CHECK error | Your MariaDB is too old. Send me the `SELECT VERSION();` result. |
| `Incorrect arguments to mysqld_stmt_execute` | The code uses `pool.execute` with `LIMIT ?`. Use `pool.query` (AGENTS.md rule 2). |
| `ECONNREFUSED` in the Node console | MySQL is not started in XAMPP. |
| Port 3000 in use | Change `PORT` in `.env`. |
| Page has no styling | The Tailwind CDN needs internet. Do P11 before the demo. |
| Data looks different from a teammate's | Reload `schema.sql`, then `seed.sql` (then `routines.sql` if used). |
| Codex changed a file it should not | `git checkout -- <file>` restores it. Always check `git status` before committing. |

---

## 10. Asking me for help without wasting tokens

- Codex can see your files, so do not paste code into the chat with me.
- Come to me for: a SQL error (paste the error and the statement), a change to the database or contract, report writing, viva practice, or a bug Codex could not fix after two tries (paste only the error and the one function).
- Start a new chat for each phase, and attach `docs/API_CONTRACT.md` or the specific file I need, so the context is small.
