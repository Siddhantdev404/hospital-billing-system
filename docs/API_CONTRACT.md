# API Contract: Hospital Appointment and Billing System

This file is the single source of truth for the back end (`routes/`) and the front end (`public/`).
The database is defined in `sql/schema.sql` (do not change it). If something here and the code disagree, this file wins.

---

## 1. General rules

### 1.1 Basics
- Base path `/api`. All requests and responses are JSON (`Content-Type: application/json`).
- Use `pool.query` (not `pool.execute`) with `?` placeholders for every query. Never build SQL from user input by string concatenation. Sort columns come from a whitelist.
- Pool options: `dateStrings: true`, `decimalNumbers: true`. So DATE is `"2026-11-25"`, TIME is `"10:30:00"`, and money and counts are JSON numbers.
- Input dates are `YYYY-MM-DD` (a real calendar date). Input times are `HH:MM`; store as `HH:MM:00`.
- Lists return a plain JSON array, `[]` when nothing matches (status 200). A single record returns an object.
- Filters are optional. A filter that is missing or an empty string is ignored. All given filters combine with AND.
- `from` and `to` mean `>= from` and `<= to`.
- `search` and other "partial" text filters use `LIKE '%text%'`. Escape `%` and `_` in the input.
- Sorting uses the query parameters `sort` (a column name from the resource's whitelist) and `order` (`asc` or `desc`). An invalid value falls back to the default sort.
- IDs in the path must be positive integers, otherwise 400.

### 1.2 Status codes
| Code | Use |
|---|---|
| 200 | OK (read, update, delete) |
| 201 | Created |
| 400 | Invalid input (missing field, wrong format, value out of range, referenced record does not exist) |
| 404 | Record not found |
| 409 | Conflict: duplicate value, doctor already booked, record is used by other records, action not allowed in the current state |
| 500 | Unexpected server error |

### 1.3 Error format
```json
{ "error": "Human readable message", "details": { "field_name": "what is wrong" } }
```
`details` is only present for validation errors (400). The front end shows `error` in a toast and `details` under the fields.

### 1.4 Database error mapping (`mapDbError` in `routes/helpers.js`)
| MariaDB / MySQL error | Status | Message |
|---|---|---|
| `ER_DUP_ENTRY` (1062) | 409 | `"<Field> already exists"` (read the key name from the error text: phone, email, dept_name, medicine_name) |
| `ER_ROW_IS_REFERENCED_2` (1451) | 409 | `"Cannot delete: this record is used by other records"` |
| `ER_NO_REFERENCED_ROW_2` (1452) | 400 | `"Referenced record does not exist"` |
| `ER_CHECK_CONSTRAINT_VIOLATED` (3819) or MariaDB `ER_CONSTRAINT_FAILED` (4025) | 400 | `"Value rejected by a database rule"` |
| SQLSTATE `45000` (trigger or procedure) | 409 | the error's message |
| anything else | 500 | `"Internal server error"` (log the real error to the console) |

### 1.5 Enumerations
- gender: `Male`, `Female`, `Other`
- blood_group: `A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-` (optional; empty means NULL)
- appointment status: `Scheduled`, `Completed`, `Cancelled`
- payment_status: `Pending`, `Paid`
- payment_mode: `Cash`, `Card`, `UPI`
- time slots: every 30 minutes from `09:00` to `17:30` (18 slots)

---

## 2. Master data

For every resource: `GET /api/<r>` (list + search), `GET /api/<r>/:id`, `POST /api/<r>` (201, returns the created row in list shape), `PUT /api/<r>/:id` (returns the updated row), `DELETE /api/<r>/:id` (returns `{ "message": "... deleted" }`). The response row shape is the list shape below. On `PUT`, all editable fields are sent.

### 2.1 Departments  (`/api/departments`)
- Row: `dept_id, dept_name, location, doctor_count` (doctor_count from `LEFT JOIN Doctor` + `COUNT`).
- Body: `dept_name` (required, max 50), `location` (optional, max 50).
- Filters: `search` (dept_name or location). Sort: `sort` in (`dept_name`, `dept_id`), `order` asc|desc. Default `dept_name asc`.
- Delete is blocked (409) while doctors belong to it.

### 2.2 Doctors  (`/api/doctors`)
- Row: `doctor_id, doctor_name, specialization, phone, email, dept_id, dept_name, consultation_fee, joining_date` (join Department).
- Body: `doctor_name` (required, max 60), `specialization` (required, max 60), `phone` (required, 10 to 15 digits), `email` (optional, valid format, max 80), `dept_id` (required, existing department), `consultation_fee` (required, number > 0, max 99999.99), `joining_date` (optional date).
- Filters: `search` (doctor_name), `specialization` (partial), `dept_id`, `min_fee`, `max_fee`. Sort: `doctor_name`, `consultation_fee`, `joining_date`, `doctor_id`. Default `doctor_name asc`.
- Delete is blocked (409) while the doctor has appointments.

### 2.3 Patients  (`/api/patients`)
- Row: `patient_id, patient_name, gender, dob, phone, address, blood_group, registered_on`.
- Body: `patient_name` (required, max 60), `gender` (required, enum), `dob` (required, date, not in the future), `phone` (required, 10 to 15 digits), `address` (optional, max 120), `blood_group` (optional, enum). `registered_on` is never sent (database default).
- Filters: `search` (patient_name OR phone), `gender`, `blood_group`, `from`, `to` (on registered_on). Sort: `patient_name`, `registered_on`, `dob`, `patient_id`. Default `patient_name asc`.
- Delete is blocked (409) while the patient has appointments.

### 2.4 Medicines  (`/api/medicines`)
- Row: `medicine_id, medicine_name, unit_price`.
- Body: `medicine_name` (required, max 60), `unit_price` (required, number >= 0, max 99999.99).
- Filters: `search` (medicine_name), `min_price`, `max_price`. Sort: `medicine_name`, `unit_price`. Default `medicine_name asc`.
- Delete is blocked (409) while the medicine is used in a prescription.

### 2.5 Free slots  (`GET /api/doctors/:id/slots?date=YYYY-MM-DD`)
Returns `{ "doctor_id": 1, "date": "2026-12-08", "slots": [ { "time": "09:00", "available": true }, ... 18 items ] }`. A slot is unavailable when the doctor has a non-Cancelled appointment at that date and time. 404 if the doctor does not exist; 400 if `date` is missing or invalid.

---

## 3. Appointments  (`/api/appointments`)

**Row (list and single):** `appointment_id, patient_id, patient_name, patient_phone, doctor_id, doctor_name, specialization, dept_id, dept_name, appointment_date, time_slot, status, reason, has_prescription (0 or 1), bill_id (number or null)`.
Joins: Patient, Doctor, Department, `LEFT JOIN Bill`; `has_prescription` is `EXISTS (SELECT 1 FROM Prescription ...)`.

**List filters:** `patient` (partial patient_name), `doctor_id`, `dept_id`, `status`, `from`, `to` (appointment_date), `has_prescription` (0 or 1). Sort: `appointment_date`, `time_slot`, `appointment_id`; default `appointment_date desc, time_slot desc`.

### 3.1 Book: `POST /api/appointments`
Body: `patient_id`, `doctor_id`, `appointment_date`, `time_slot` (all required), `reason` (optional, max 150).
Rules, in order:
1. Validate formats. `time_slot` must be one of the 18 slots (400).
2. Patient and doctor must exist (400 `"Patient does not exist"` / `"Doctor does not exist"`).
3. `appointment_date` must be today or later, compared with SQL `CURDATE()` (400 `"Appointment date cannot be in the past"`).
4. Run steps 5 and 6 inside a transaction and lock the doctor row first: `SELECT doctor_id FROM Doctor WHERE doctor_id = ? FOR UPDATE`.
5. Conflict check: `SELECT 1 FROM Appointment WHERE doctor_id = ? AND appointment_date = ? AND time_slot = ? AND status <> 'Cancelled' LIMIT 1`. If a row exists: **409** `"Doctor is already booked for this date and time"`.
6. Insert with status `Scheduled`. Commit. Return 201 with the full row.

### 3.2 Reschedule: `PUT /api/appointments/:id`
Body: `appointment_date`, `time_slot`, `reason`. Patient and doctor cannot be changed.
Only a `Scheduled` appointment can be rescheduled (otherwise 409 `"Only scheduled appointments can be changed"`). Same date, slot and conflict rules as booking, ignoring the appointment itself (`AND appointment_id <> ?`).

### 3.3 Change status: `PUT /api/appointments/:id/status`
Body: `{ "status": "Completed" }` or `{ "status": "Cancelled" }`.
- Allowed only from `Scheduled`. From `Completed` or `Cancelled` return 409 `"Appointment is already <status>"`.
- Any other status value: 400.
- Do everything in one transaction. When the new status is `Completed`, create the bill (idempotent):
```sql
INSERT INTO Bill (appointment_id, consultation_charge, medicine_charge, total_amount)
SELECT a.appointment_id, d.consultation_fee, 0, d.consultation_fee
FROM Appointment a JOIN Doctor d ON d.doctor_id = a.doctor_id
WHERE a.appointment_id = ?
  AND NOT EXISTS (SELECT 1 FROM Bill b WHERE b.appointment_id = a.appointment_id);
```
- Return the full appointment row (with `bill_id`).

### 3.4 Delete: `DELETE /api/appointments/:id`
Deletes the appointment. Its prescription, prescription items and bill are deleted by the database (`ON DELETE CASCADE`). Return `{ "message": "Appointment deleted" }`.

---

## 4. Prescriptions  (`/api/prescriptions`)

**List row:** `prescription_id, appointment_id, patient_id, patient_name, doctor_name, appointment_date, diagnosis, issued_on, item_count, items_total`
(`item_count = COUNT(pi.medicine_id)`, `items_total = COALESCE(SUM(pi.quantity * m.unit_price), 0)`, `GROUP BY` all selected columns).
**Single row:** the list row plus `items`: `[ { medicine_id, medicine_name, unit_price, quantity, dosage, days, line_total } ]` (`line_total = quantity * unit_price`).
**List filters:** `patient` (partial), `from`, `to` (issued_on). Default sort `issued_on desc, prescription_id desc`.

### 4.1 Create: `POST /api/prescriptions`
Body: `{ "appointment_id": 3, "diagnosis": "Viral fever", "items": [ { "medicine_id": 1, "quantity": 10, "dosage": "1 tablet twice daily", "days": 5 } ] }`
- `diagnosis` required, max 150. `items` must have at least 1 element; each needs `medicine_id` (existing), `quantity` (integer > 0); `dosage` optional (max 40); `days` optional (integer > 0). The same `medicine_id` twice is 400.
- The appointment must exist (404) and be `Completed` (409 `"Prescription can only be added to a completed appointment"`), and must not already have a prescription (409 `"This appointment already has a prescription"`).
- If its bill exists and is `Paid` (409 `"Bill is already paid; prescription cannot be changed"`).
- In one transaction: insert Prescription, insert items, then run **recalculateBill** (4.4). Return 201 with the single-row shape.

### 4.2 Update: `PUT /api/prescriptions/:id`
Body: `diagnosis` and the full `items` array (the new list replaces the old one: delete the old items, insert the new ones). Same item validation and the same Paid-bill rule. Then recalculateBill. Return the single-row shape.

### 4.3 Delete and item endpoints
- `DELETE /api/prescriptions/:id`: same Paid-bill rule; delete (items cascade); recalculateBill for its appointment (the medicine charge returns to 0). Return `{ "message": "Prescription deleted" }`.
- `POST /api/prescriptions/:id/items`: body `{ medicine_id, quantity, dosage, days }`; adds one item (409 if that medicine is already in the prescription); recalculateBill; return the single-row shape.
- `DELETE /api/prescriptions/:id/items/:medicine_id`: removes one item (404 if absent); a prescription must keep at least one item, otherwise 409 `"A prescription needs at least one medicine"`; recalculateBill; return the single-row shape.

### 4.4 recalculateBill(connection, appointment_id)
Runs only when a bill exists; it changes only `Pending` bills (that is why a Paid bill blocks the actions above):
```sql
UPDATE Bill
SET medicine_charge = (SELECT COALESCE(SUM(pi.quantity * m.unit_price), 0)
      FROM PrescriptionItem pi
      JOIN Medicine m ON m.medicine_id = pi.medicine_id
      JOIN Prescription pr ON pr.prescription_id = pi.prescription_id
      WHERE pr.appointment_id = ?),
    total_amount = consultation_charge + (SELECT COALESCE(SUM(pi.quantity * m.unit_price), 0)
      FROM PrescriptionItem pi
      JOIN Medicine m ON m.medicine_id = pi.medicine_id
      JOIN Prescription pr ON pr.prescription_id = pi.prescription_id
      WHERE pr.appointment_id = ?)
WHERE appointment_id = ? AND payment_status = 'Pending';
```
Parameters: `[appointment_id, appointment_id, appointment_id]`. `total_amount` must always equal `consultation_charge + medicine_charge` (a CHECK constraint enforces it).

---

## 5. Bills  (`/api/bills`)

Bills are created automatically (3.3). There is no `POST`.
**List row:** `bill_id, appointment_id, patient_id, patient_name, doctor_name, appointment_date, consultation_charge, medicine_charge, total_amount, payment_status, payment_mode, bill_date`.
**Single row:** the list row plus `items`: `[ { medicine_name, quantity, unit_price, line_total } ]` (empty array if no prescription).
**List filters:** `payment_status`, `payment_mode`, `from`, `to` (bill_date), `min_amount`, `max_amount` (total_amount), `patient` (partial). Default sort `bill_date desc, bill_id desc`.

- `PUT /api/bills/:id/pay`: body `{ "payment_mode": "UPI" }`. 400 if the mode is not Cash, Card or UPI; 409 `"Bill is already paid"` if Paid. Sets `payment_status = 'Paid'` and `payment_mode`. Returns the single row.
- `DELETE /api/bills/:id`: deletes the bill. Returns `{ "message": "Bill deleted" }`.

---

## 6. Reports  (`GET /api/reports/:name`)

The SQL for each report is in `sql/queries.sql` (R1 to R8). Copy it exactly and add each optional filter only when it is given, using placeholders. Keep the same column names (they are the JSON field names).
For `from`/`to` use `>= ?` and `<= ?` (not BETWEEN).

**Response (all reports):**
```json
{ "report": "department-revenue", "title": "Department Revenue Summary",
  "sql": "SELECT ... (the final SQL text with ? placeholders)", "params": [ "..." ],
  "count": 6, "summary": { }, "data": [ { } ] }
```
`sql` and `params` let the front end show a "View SQL" panel. `summary` is computed in JavaScript from `data` as listed below (rounded to 2 decimals). Unknown report name: 404.

| Name | R | Filters | Row fields | summary |
|---|---|---|---|---|
| `appointment-details` | R1 | `from`, `to`, `status`, `dept_id`, `doctor_id` | appointment_id, appointment_date, time_slot, status, reason, patient_id, patient_name, doctor_id, doctor_name, specialization, dept_id, dept_name | `total_appointments` |
| `department-revenue` | R2 | `from`, `to` (bill_date), `payment_status`, `min_revenue` (HAVING, default 0) | dept_id, dept_name, total_bills, total_revenue, average_bill | `total_bills`, `total_revenue`, `average_bill` (= total_revenue / total_bills, or 0) |
| `doctor-workload` | R3 | `dept_id`; `from`, `to`, `status` go in the LEFT JOIN condition of Appointment | doctor_id, doctor_name, specialization, dept_name, consultation_fee, total_appointments, completed_count, cancelled_count, scheduled_count, avg_bill (may be null) | `total_appointments`, `completed`, `cancelled`, `scheduled`, `average_fee` (mean of consultation_fee) |
| `monthly-billing` | R4 | `from`, `to` (bill_date), `payment_mode`, `payment_status` | bill_month, total_bills, total_billed, total_paid, total_pending, average_bill | `total_bills`, `total_billed`, `total_paid`, `total_pending`, `average_bill` |
| `unpaid-bills` | R5 | `from`, `to` (bill_date) | bill_id, appointment_id, patient_id, patient_name, phone, doctor_name, appointment_date, bill_date, consultation_charge, medicine_charge, total_amount | `pending_count`, `total_pending_amount` |
| `medicine-usage` | R6 | `from`, `to` (issued_on), `min_quantity` (HAVING, default 0) | medicine_id, medicine_name, unit_price, times_prescribed, total_quantity, total_value | `medicines`, `total_quantity`, `total_value` |
| `patient-summary` | R7 | `gender`, `blood_group`, `limit` (integer 1 to 100, default 10) | patient_id, patient_name, gender, blood_group, total_visits, total_spent, average_spent | `patients`, `total_spent` |
| `dashboard` | R8 | none | total_patients, total_doctors, total_departments, todays_appointments, scheduled_appointments, pending_bills, pending_amount, revenue_collected | `{}` (data has exactly one row) |

---

## 7. Front end pages

All pages use Tailwind CSS (CDN) and plain JavaScript modules. Shared code: `public/js/api.js` (fetch wrapper) and `public/js/ui.js` (navigation bar, toasts, confirm dialog, formatters, badges). Every page has the same top navigation: Dashboard, Patients, Doctors, Departments, Medicines, Appointments, Prescriptions, Bills, Reports.

| Page | File | Uses |
|---|---|---|
| Dashboard | `public/index.html` + `public/js/dashboard.js` | `/api/reports/dashboard`, today's and upcoming scheduled appointments (`/api/appointments?status=Scheduled`) |
| Patients | `public/pages/patients.html` + `js/patients.js` | section 2.3 |
| Doctors | `pages/doctors.html` + `js/doctors.js` | 2.2, departments for the dropdown |
| Departments | `pages/departments.html` + `js/departments.js` | 2.1 |
| Medicines | `pages/medicines.html` + `js/medicines.js` | 2.4 |
| Appointments | `pages/appointments.html` + `js/appointments.js` | section 3, 2.5 |
| Prescriptions | `pages/prescriptions.html` + `js/prescriptions.js` | section 4 |
| Bills | `pages/bills.html` + `js/bills.js` | section 5 |
| Reports | `pages/reports.html` + `js/reports.js` | section 6 |

**Behaviour every list page must have**
- Search/filter panel with the filters of its resource; a Search button and a Clear button; filters combine.
- A table; when the list is empty show: `No records match your search.`
- Add and Edit use one modal form with inline validation messages (same rules as the contract) and server `details` shown under the fields.
- Delete asks for confirmation in a dialog; a 409 message from the server is shown in a toast.
- Success and error toasts. Money is shown as Indian rupees (`Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`). Dates are shown as `25 Nov 2026`, times as `10:30`.
- Colour badges: appointment status (Scheduled blue, Completed green, Cancelled gray); payment status (Pending amber, Paid green).
- Responsive layout (usable on a phone).

**Links between pages**
- `/pages/prescriptions.html?appointment=<id>` opens the New prescription modal with that appointment selected.
- `/pages/bills.html?bill=<id>` opens that bill's View modal on load.
