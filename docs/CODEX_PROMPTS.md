# Codex prompts (copy and paste, in order)

**How to use:** open Codex in the project folder `D:\hospital-billing-system`. Paste ONE prompt at a time. When Codex finishes, run the check listed under "Verify" yourself, then commit. Do not start the next prompt until the check passes. Codex reads `AGENTS.md` automatically, so the prompts stay short.

Prompts P1 to P5 are the back end (Member 2). P6 to P10 are the front end (Member 3). P11 is optional (offline styling). Run them in this order if one person builds everything.

---

## P1. Back end foundation

```text
Read AGENTS.md and docs/API_CONTRACT.md (sections 1 and 7 only). Build the back end foundation. Do not write any resource endpoints yet.

1. package.json: add scripts "start": "node server.js" and "dev": "nodemon server.js". No new dependencies.
2. config/db.js: a mysql2/promise pool from .env (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME) with waitForConnections true, connectionLimit 10, dateStrings true, decimalNumbers true, charset utf8mb4. Export the pool.
3. routes/helpers.js exporting: asyncHandler(fn); class ApiError(status, message, details); validators isValidDate (real calendar date YYYY-MM-DD), isValidSlot (the 18 slots 09:00 to 17:30), isPhone (10 to 15 digits), isEmail, isPositiveInt, requiredString; parseId(value) (positive integer or throw ApiError 400); normalizeSlot('10:30' -> '10:30:00'); escapeLike(text); mapDbError(err) exactly as in contract section 1.4.
4. server.js: load dotenv, express, cors, express.json, serve the public folder, GET /api/health returning {status:"ok", database:<DATABASE()>, version:<VERSION()>} (query the pool), mount routers at /api/departments, /api/doctors, /api/patients, /api/medicines, /api/appointments, /api/prescriptions, /api/bills, /api/reports. Each file in routes/ currently empty: make each export an empty express.Router() so the server starts. Unknown /api/* returns 404 JSON. Add a final error middleware that turns ApiError and database errors into the JSON error format of contract section 1.3 (use mapDbError, log unexpected errors with console.error). Listen on PORT (default 3000).
5. Create docs/api-tests.http (VS Code REST Client format) with a first request: GET http://localhost:3000/api/health.

Final message: files changed, how you tested, assumptions.
```

**Verify:** XAMPP MySQL running, database loaded, then `npm run dev`. Open `http://localhost:3000/api/health` (status ok, database hospital_db). Open `http://localhost:3000/api/nothing` (JSON 404, not an HTML page).

---

## P2. Master data endpoints

```text
Read AGENTS.md and docs/API_CONTRACT.md (sections 1 and 2). Implement the master data endpoints exactly as specified:
- routes/departments.js (2.1), routes/doctors.js (2.2 and the slots endpoint 2.5), routes/patients.js (2.3), routes/medicines.js (2.4).
For each resource: list with search, filters and whitelisted sorting; get one; create (201); update; delete. Use the row shapes, validation rules, field limits, error messages and status codes from the contract. Use helpers from routes/helpers.js (do not duplicate validation code). Write the SQL out explicitly with a short comment above each query (for example the department list uses LEFT JOIN Doctor with COUNT and GROUP BY). Return validation problems as 400 with a details object keyed by field name.
Then append to docs/api-tests.http, per resource: list, list with two filters combined, get one, get missing id (404), create valid, create invalid (400), create duplicate phone/name (409), update, and a delete that must be blocked (for example DELETE /api/departments/1 gives 409). Add requests for GET /api/doctors/1/slots?date=2026-12-08.
Only edit routes/departments.js, doctors.js, patients.js, medicines.js and docs/api-tests.http.
Final message: files changed, how you tested (with the actual responses), assumptions.
```

**Verify:** run the requests in `docs/api-tests.http` (VS Code extension "REST Client": click "Send Request"). Check: list returns seed data (6 departments, 15 doctors, 25 patients, 20 medicines); filters combine; duplicate phone gives 409; `DELETE /api/departments/1` gives 409; slots returns 18 items.

---

## P3. Appointments

```text
Read AGENTS.md and docs/API_CONTRACT.md (sections 1 and 3). Implement routes/appointments.js exactly as specified: list with filters and sorting, get one, book (3.1), reschedule (3.2), change status (3.3, including the idempotent bill creation SQL), delete (3.4).
Requirements: use a transaction (connection from pool.getConnection, release in finally) for booking, rescheduling and status change; lock the doctor row with SELECT ... FOR UPDATE before the conflict check; compare dates with SQL CURDATE(); return 409 "Doctor is already booked for this date and time" on conflict. The list row must include has_prescription (EXISTS subquery) and bill_id (LEFT JOIN Bill). Comment each query.
Append to docs/api-tests.http: book valid (date 2027-01-12, slot 10:00, doctor 1, patient 1), book the same slot again (409), book in the past (400), book with an invalid slot 10:15 (400), reschedule, complete (check a bill exists afterwards via GET /api/appointments/:id and the bill_id), complete again (409), cancel a scheduled one, delete one, filters: ?patient=an&status=Completed&from=2026-10-01&to=2026-11-30.
Only edit routes/appointments.js and docs/api-tests.http.
Final message: files changed, results of your tests, assumptions.
```

**Verify:** booking the same slot twice gives 409; a past date gives 400; completing a Scheduled appointment returns it with a `bill_id`; completing again gives 409; in phpMyAdmin the new row exists in `Bill` with `total_amount` = the doctor's fee.

---

## P4. Prescriptions and bills

```text
Read AGENTS.md and docs/API_CONTRACT.md (sections 1, 4 and 5). Implement routes/prescriptions.js (4.1 to 4.4, including the recalculateBill helper with the exact SQL from 4.4) and routes/bills.js (section 5).
Requirements: transactions for create, update and item changes; reject a duplicate medicine_id in one prescription (400); enforce every 409 rule in the contract (appointment not Completed, prescription already exists, bill already Paid, last item removal). The single-row shape includes the items array with line_total. Bills single-row includes items. Comment each query (the prescription list uses JOINs with COUNT and SUM and GROUP BY).
Append to docs/api-tests.http: create prescription for a Completed appointment that has none (use the one you completed in P3), create again (409), create for a Scheduled appointment (409), update items, add one item, remove one item, remove the last item (409), delete prescription, bill list with filters (?payment_status=Pending&from=2026-10-01), bill single, pay the bill (UPI), pay again (409), then try to add a prescription item to the paid bill's prescription (409).
Only edit routes/prescriptions.js, routes/bills.js and docs/api-tests.http.
Final message: files changed, results of your tests, assumptions.
```

**Verify:** after creating a prescription with 2 medicines, `GET /api/bills/:id` shows `medicine_charge` = sum of the line totals and `total_amount` = fee + medicine charge; deleting the prescription brings `medicine_charge` back to 0; a paid bill cannot be changed (409).

---

## P5. Reports

```text
Read AGENTS.md and docs/API_CONTRACT.md (sections 1 and 6) and open sql/queries.sql (section 7, queries R1 to R8). Implement routes/reports.js: GET /api/reports/:name for the eight reports (appointment-details, department-revenue, doctor-workload, monthly-billing, unpaid-bills, medicine-usage, patient-summary, dashboard).
Copy each report's SQL from sql/queries.sql exactly (same tables, joins, aggregates, GROUP BY, HAVING and column aliases). Build only the WHERE / HAVING / LEFT JOIN conditions for the filters that are given, using ? placeholders and pool.query; use >= and <= for from and to. Respond with {report, title, sql, params, count, summary, data} as in the contract, where sql is the final SQL text with ? placeholders and summary is computed in JavaScript from data. Validate filters (dates, numbers, enums) and return 400 on bad input; unknown report names return 404. Keep each report in its own small function with a comment naming the concepts it shows.
Append to docs/api-tests.http one request per report, plus these with filters: department-revenue?min_revenue=5000, doctor-workload?dept_id=1&from=2026-10-01, monthly-billing?payment_status=Paid, medicine-usage?min_quantity=20, patient-summary?gender=Female&limit=5, appointment-details?status=Completed&dept_id=1&from=2026-09-01&to=2026-11-30.
Only edit routes/reports.js and docs/api-tests.http.
Final message: files changed, results of your tests, assumptions.
```

**Verify:** the dashboard report returns `total_patients` 25 (plus any you added); `department-revenue` rows match what the same SQL gives in phpMyAdmin; `unpaid-bills` count matches `SELECT COUNT(*) FROM Bill WHERE payment_status='Pending'`. This finishes the back end: commit and push.

---

## P6. Front end foundation

```text
Read AGENTS.md and docs/API_CONTRACT.md (sections 1 and 7). Build the shared front end code. Use Tailwind CSS from the CDN (<script src="https://cdn.tailwindcss.com"></script>) and plain JavaScript ES modules (<script type="module">). No frameworks.
1. public/js/api.js: export api.get(url, params), api.post, api.put, api.del. They call fetch with JSON, drop empty params, throw an Error (with .status and .details) built from the server's {error, details} when the response is not ok.
2. public/js/ui.js: export renderNav(activePage) (top navigation bar with links to /index.html and /pages/<name>.html for Dashboard, Patients, Doctors, Departments, Medicines, Appointments, Prescriptions, Bills, Reports; highlights the active page; responsive with a menu button on phones); toast(message, type) (success/error, auto-hide, stacked top right); confirmDialog(message) returning a Promise<boolean> (a modal with Cancel and Delete buttons); openModal(id)/closeModal(id); formatDate('2026-11-25' -> '25 Nov 2026'); formatTime('10:30:00' -> '10:30'); formatMoney (Intl en-IN, INR); statusBadge(status) and paymentBadge(status) returning HTML for the colour badges in contract section 7; escapeHtml(text) (use it for every value inserted into innerHTML); debounce(fn, ms); showFieldErrors(formElement, details) and clearFieldErrors(formElement) that show messages under inputs named by field.
3. public/css/styles.css: only small extras (modal backdrop, spinner, print styles); Tailwind does the rest.
4. Re-create every page file in public/pages/ (patients, doctors, departments, medicines, appointments, prescriptions, bills, reports) and public/index.html as a clean shell: head with Tailwind CDN and styles.css, a nav container, a page title, a main area, a toast container, and a module script that imports /js/<page>.js. Create empty-but-valid js files public/js/<page>.js (dashboard.js, patients.js, doctors.js, departments.js, medicines.js, appointments.js, prescriptions.js, bills.js, reports.js) that only call renderNav for now.
Final message: files created, how you checked each page loads with no console errors, assumptions.
```

**Verify:** open `http://localhost:3000/` and click every navigation link. Each page opens with the nav bar highlighted correctly, and the browser console (F12) has no red errors.

---

## P7. Master data pages

```text
Read AGENTS.md and docs/API_CONTRACT.md (sections 2 and 7). Implement the four master data screens using api.js and ui.js: public/js/patients.js, doctors.js, departments.js, medicines.js and update their HTML files if needed.
Each page: a search/filter panel with exactly the filters of its resource in the contract (search box, selects for enums, department dropdown loaded from /api/departments, date and number inputs) with Search and Clear buttons and a sort selector; a results table with the row fields from the contract and Edit/Delete buttons; a result count ("Showing N patients"); the empty message "No records match your search."; an Add button opening one modal form used for both Add and Edit (pre-filled when editing) with client side validation that mirrors the contract rules and shows messages under the fields, plus server details via showFieldErrors; delete through confirmDialog; success and error toasts; reload the list after each change. Doctors: show dept_name and format the fee as rupees. Departments: show doctor_count. Patients: show age computed from dob next to the date of birth, and the blood group.
Only edit the files for these four pages.
Final message: files changed, what you tested in the browser (add, edit, delete, search, empty result, a duplicate phone, a blocked delete), assumptions.
```

**Verify:** add a patient (valid), try a short phone number (inline error), try a duplicate phone (409 toast), search by name part, filter by gender + blood group together, search a nonsense word (empty message), delete a department that has doctors (error toast).

---

## P8. Appointments, prescriptions and bills pages

```text
Read AGENTS.md and docs/API_CONTRACT.md (sections 3, 4, 5 and 7). Implement public/js/appointments.js, prescriptions.js, bills.js and their HTML pages.
Appointments page: filters (patient name, department, doctor, status, from, to) combined; table with status badges and action buttons that depend on the status: Scheduled gets Complete, Cancel, Reschedule, Delete; Completed gets "Add prescription" (only when has_prescription is 0, links to the prescriptions page modal) and "View bill" (when bill_id exists, links to /pages/bills.html?bill=<id>); all get Delete (with confirm). Book modal: patient dropdown, department dropdown that filters the doctor dropdown, date input with min = today, and after doctor and date are chosen load /api/doctors/:id/slots and show the 18 slots as buttons (unavailable ones disabled), reason textarea. Reschedule modal uses the same slot picker. Show the server's 409 message in a toast.
Prescriptions page: filters (patient, from, to); table (patient, doctor, date, diagnosis, item_count, items_total); "New prescription" modal: dropdown of Completed appointments without a prescription (GET /api/appointments?status=Completed&has_prescription=0), diagnosis, and a dynamic list of medicine rows (medicine dropdown, quantity, dosage, days, remove button, "Add medicine" button, live line total and grand total); View modal with items and line totals; Edit (same form, replaces the items); Delete with confirm. If the URL has ?appointment=<id>, open the New prescription modal on load with that appointment selected.
Bills page: filters (payment status, payment mode, patient, from, to, min and max amount); a summary strip above the table showing the number of bills shown and the total of their amounts; table with payment badges; View modal (charges and items); "Mark as paid" modal with payment mode select; Delete with confirm; if the URL has ?bill=<id>, open that bill's View modal on load.
Only edit these three pages and their JS files.
Final message: files changed, what you tested end to end in the browser, assumptions.
```

**Verify (full workflow):** book an appointment, try the same slot again (slot button is disabled, or a 409 toast), complete it, add a prescription with 2 medicines, open the bill (charges match), pay it, try to edit the prescription (blocked message), delete the appointment (bill and prescription disappear).

---

## P9. Reports page and dashboard

```text
Read AGENTS.md and docs/API_CONTRACT.md (sections 6 and 7). Implement public/js/reports.js and pages/reports.html, and public/js/dashboard.js and index.html.
Reports page: a report selector (cards or tabs) for the eight reports with their titles. Choosing one shows only the filter inputs that report supports (see the table in section 6; dates as date inputs, enums as selects, dept_id and doctor_id as dropdowns loaded from the API) with Run and Clear buttons. Running calls /api/reports/<name> and shows: summary cards built from the summary object (friendly labels, money formatted as rupees), a results table built from the row fields (friendly column headers, money, dates and status values formatted), the row count, the empty message "No records match your filters.", a collapsible "View SQL" panel showing the sql text and the params, a "Download CSV" button (client side, from data) and a Print button (window.print; print styles hide the nav and filters).
Dashboard (index.html): cards from /api/reports/dashboard (patients, doctors, departments, today's appointments, scheduled appointments, pending bills, pending amount, revenue collected); a table of the next 10 Scheduled appointments (GET /api/appointments?status=Scheduled&sort=appointment_date&order=asc then take the first 10); quick links to Book appointment, Add patient and Reports.
Only edit these four files (and styles.css if print styles are needed).
Final message: files changed, what you tested for every report with and without filters, assumptions.
```

**Verify:** run all eight reports; compare one report's numbers with the same SQL in phpMyAdmin; "View SQL" shows the query; the empty state works (for example `min_revenue=999999`).

---

## P10. Final quality pass (no new features)

```text
Read AGENTS.md, docs/API_CONTRACT.md and README.md. Do a quality pass. Do not add features.
1. Compare every endpoint in routes/ with the contract (paths, params, row fields, status codes, messages) and fix any difference.
2. Compare every page in public/ with section 7 of the contract and fix any difference.
3. Run this scenario against the running server and fix any bug it exposes: create a patient, book an appointment for doctor 1 at 10:00 on 2027-01-12, book the same slot (409), complete it (bill created), add a prescription with two medicines (bill updated), pay the bill, try to change the prescription (409), delete the appointment (prescription and bill gone), run all eight reports.
4. Search the code for string-built SQL with user input, missing parameter placeholders, missing try/catch or asyncHandler, unescaped values in innerHTML, and console errors in the browser; fix them.
5. Make sure the app works after a restart with a freshly loaded database (schema.sql then seed.sql).
6. Create docs/test-report.md: a table of the test cases from the synopsis section 23 (insert, update, delete, view, double booking, constraint errors, delete blocked by foreign key, completion creates a bill, search with one and several criteria, no-results message, reports with and without filters) with columns Test, Steps, Expected, Result (Pass or Fail).
Do not edit anything in sql/.
Final message: list of bugs found and fixed, anything still failing.
```

**Verify:** open `docs/test-report.md`; every row should say Pass. Run the demo script yourself once.

---

## P11 (optional, last). Make styling work without internet

```text
Read AGENTS.md. The Tailwind CDN needs internet, and the college lab may not have it. Switch to a locally built stylesheet.
1. Run: npm install -D tailwindcss@3.4.17
2. Create tailwind.config.js with content ["./public/**/*.{html,js}"] and an input file public/css/input.css containing the three @tailwind directives.
3. Add the npm script "build:css": "tailwindcss -i ./public/css/input.css -o ./public/css/tailwind.css --minify" and run it.
4. In every HTML file under public/, replace the Tailwind CDN script tag with <link rel="stylesheet" href="/css/tailwind.css"> (keep styles.css).
5. Check that every page still looks the same (open each one) and that no request goes to an external site (browser Network tab).
6. Add public/css/tailwind.css to the repository (do not ignore it) and add a line to README.md: "Run npm run build:css after changing HTML or JS classes."
Final message: what changed and how you checked.
```

**Verify:** turn off Wi-Fi, reload every page: the styling must be unchanged.
