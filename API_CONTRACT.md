# MedAxis REST API contract

## Audit scope and implementation status

Audited the four SQL scripts and repository layout on `main` at [e3c3246](https://github.com/Siddhantdev404/hospital-billing-system/tree/e3c32469c8ae2a5725a02cbc4256a1ee512e3f3b). All eight files under `routes/` and `server.js` are zero bytes at that revision. The SQL confirms storage constraints and query semantics. **Every HTTP route, request body, filter name, response envelope and report slug below is a proposed integration contract.**

## Confirmed database constraints

Each entity has a signed `INT AUTO_INCREMENT` primary key called `<entity>_id`, except Department uses `dept_id` and PrescriptionItem has the composite primary key `(prescription_id, medicine_id)`. All foreign keys are signed integers. The database uses `utf8mb4_unicode_ci`. Text lengths below are in characters. Fields described as optional accept SQL NULL. [schema.sql](https://github.com/Siddhantdev404/hospital-billing-system/blob/e3c32469c8ae2a5725a02cbc4256a1ee512e3f3b/sql/schema.sql)

| Table | Column types, defaults and checks |
| --- | --- |
| Department | Required unique `dept_name VARCHAR(50)`. Optional `location VARCHAR(50)`. |
| Doctor | Required `doctor_name VARCHAR(60)`, `specialization VARCHAR(60)`, unique `phone VARCHAR(15)`, `dept_id`, positive `consultation_fee DECIMAL(8,2)`. Optional unique `email VARCHAR(80)` and optional `joining_date DATE`. |
| Patient | Required `patient_name VARCHAR(60)`, `gender VARCHAR(10)` (Male, Female, Other), `dob DATE`, unique `phone VARCHAR(15)`. Optional `address VARCHAR(120)` and `blood_group VARCHAR(5)` (A+, A-, B+, B-, AB+, AB-, O+, O-). `registered_on DATE` defaults to CURRENT_DATE. Phone uniqueness applies within each table. The schema permits phone strings up to 15 characters. |
| Appointment | Required patient and doctor IDs, `appointment_date DATE`, `time_slot TIME` from 09:00:00 through 17:30:00 inclusive. `status VARCHAR(15)` defaults to Scheduled, with Completed and Cancelled also allowed. Optional `reason VARCHAR(150)`. SQL accepts seconds and imposes no half-hour increment. |
| Medicine | Required unique `medicine_name VARCHAR(60)` and nonnegative `unit_price DECIMAL(8,2)`. |
| Prescription | Required unique appointment ID and `diagnosis VARCHAR(150)`. `issued_on DATE` defaults to CURRENT_DATE. |
| PrescriptionItem | Required parent and medicine IDs and positive `quantity INT`. Optional `dosage VARCHAR(40)` and optional positive `days INT`. Positive signed INT values can reach 2,147,483,647. The composite key prevents duplicate medicines in one prescription. |
| Bill | Required unique appointment ID. Nonnegative `consultation_charge` and `medicine_charge` are DECIMAL(8,2), maximum 999,999.99 each. Medicine charge defaults to zero. Required `total_amount DECIMAL(10,2)` equals their sum. `payment_status VARCHAR(10)` defaults to Pending and also accepts Paid. Optional `payment_mode VARCHAR(15)` accepts Cash, Card or UPI. Paid requires a mode. `bill_date DATE` defaults to CURRENT_DATE. |

All foreign keys specify ON UPDATE CASCADE. Deleting a referenced department, doctor, patient or medicine is restricted. Deleting an appointment cascades to its bill and prescription, and deleting a prescription cascades to its medicine lines. The frontend confirmation identifies the records affected by appointment deletion.

### Seed and routines

The seed contains 6 departments, 15 doctors, 25 patients, 20 medicines, 40 appointments, 20 prescriptions, 50 lines and 26 bills. Completed appointments have bills, including visits without a prescription. Pending bills use NULL payment mode. MedAxis retains its independent persistent demo dataset. [seed.sql](https://github.com/Siddhantdev404/hospital-billing-system/blob/e3c32469c8ae2a5725a02cbc4256a1ee512e3f3b/sql/seed.sql)

The optional routines include the joined appointment view, booking, payment, schedule and recalculation procedures, and triggers for scheduling conflicts, completion billing and prescription-line changes. New bookings and changed schedules are checked for past dates and conflicting non-cancelled slots. Completion inserts a missing bill. Recalculation applies to pending bills only. On prescription deletion or reassignment, the backend must explicitly recalculate affected pending bills in its transaction. Cascaded item deletes do not run item triggers in MySQL. The doctor/date/time index is nonunique. Serialize competing bookings and make completion safe under retries. Confirm which routines are installed before wiring Express. [routines.sql](https://github.com/Siddhantdev404/hospital-billing-system/blob/e3c32469c8ae2a5725a02cbc4256a1ee512e3f3b/sql/routines.sql)

The UI also validates DOB through today, email syntax when supplied, and nonblank required text. Completed-visit prescription eligibility, at least one medicine per prescription and Scheduled-only rescheduling are application policies for the backend to confirm.

## Transport and responses

The default API prefix is `/api`. Request bodies are JSON. Identifiers are numeric database IDs. Serialize MySQL dates as `YYYY-MM-DD` and times as `HH:mm` or `HH:mm:ss`. The frontend accepts JSON numbers or decimal strings for monetary values. Return `null` for an unset payment mode.

This example shows the **proposed** list response.

```json
{ "data": [{ "dept_id": 1, "dept_name": "Cardiology", "location": "Block A" }], "pagination": { "total": 43 } }
```

List requests accept one-based `page`, `limit` (10 for UI tables and up to 100 for lookups), `sort_by` and `sort_order=asc|desc`. `pagination.total` counts matching records before pagination. Return a bare array or a `data` array without pagination metadata only when returning the full matching list. Single records can be direct objects or `{ "data": { ... } }`. Mutations can return the updated resource or `204 No Content`. Use stable tie-breakers for pagination, such as the primary key.

This example shows the **proposed** error response.

```json
{ "error": { "code": "DOCTOR_DOUBLE_BOOKED", "message": "This doctor already has an appointment at the selected time." } }
```

Use 400 or 422 for invalid fields, 404 for missing records, 409 for duplicate records, booking conflicts and dependent-record conflicts, and 5xx for server errors. Use friendly messages suitable for the form or toast. Recognized codes include `DOCTOR_DOUBLE_BOOKED`, `DUPLICATE_RECORD` and `FOREIGN_KEY_CONSTRAINT`. Validate IDs, sort columns, ranges, enum values and payloads on the server.

## Master records

For `patients`, `doctors`, `departments` and `medicines`, the frontend uses `GET /api/:resource`, `POST /api/:resource`, `GET /api/:resource/:id`, `PUT /api/:resource/:id` and `DELETE /api/:resource/:id`.

| Resource | Database fields in the response | Proposed POST/PUT JSON fields |
| --- | --- | --- |
| Patients | `patient_id`, `patient_name`, `gender`, `dob`, `phone`, `address`, `blood_group`, `registered_on` | `patient_name`, `gender`, `dob`, `phone`, `address`, `blood_group` |
| Doctors | `doctor_id`, `doctor_name`, `specialization`, `phone`, `email`, `dept_id`, `consultation_fee`, `joining_date` | All listed fields except `doctor_id` |
| Departments | `dept_id`, `dept_name`, `location` | `dept_name`, `location` |
| Medicines | `medicine_id`, `medicine_name`, `unit_price` | `medicine_name`, `unit_price` |

The server creates IDs and `registered_on`. Return joined `dept_name` on doctor rows and details. Deleting a department with associated doctors should return a dependency conflict.

## Appointments, prescriptions and bills

| Method and path | Body or returned records |
| --- | --- |
| `GET /api/appointments` | Appointment fields `appointment_id`, `patient_id`, `doctor_id`, `appointment_date`, `time_slot`, `status`, `reason`, plus joined columns below. The frontend opens details from the list record. |
| `POST /api/appointments` | **Proposed body** `{ patient_id, doctor_id, appointment_date, time_slot, reason }`. Default status to `Scheduled`. |
| `PUT /api/appointments/:id` | **Proposed body** same fields as booking. Keep status unchanged. |
| `PUT /api/appointments/:id/status` | **Proposed body** `{ status }`, where the requested state is `Completed` or `Cancelled`. |
| `DELETE /api/appointments/:id` | Delete the selected appointment or return a dependency conflict. |
| `GET /api/prescriptions` | Fields `prescription_id`, `appointment_id`, `diagnosis`, `issued_on`, plus joined columns below. |
| `GET /api/prescriptions/:id/items` | **Proposed items read**. Return `prescription_id`, `medicine_id`, `quantity`, `dosage`, `days` and joined `medicine_name` and `unit_price` for each line. |
| `POST /api/prescriptions` and `PUT /api/prescriptions/:id` | **Proposed atomic write** `{ appointment_id, diagnosis, items: [{ medicine_id, quantity, dosage, days }] }`. On PUT, replace the existing item set. Have the server assign `issued_on` on creation. No separate item writes are issued by this frontend. Confirm if the synopsis prescribes separate item mutations. |
| `DELETE /api/prescriptions/:id` | **Proposed detail route**. Delete the prescription and its items in one operation. |
| `GET /api/bills` | Fields `bill_id`, `appointment_id`, `consultation_charge`, `medicine_charge`, `total_amount`, `payment_status`, `payment_mode`, `bill_date`, plus joined columns below. The frontend opens details from the list record. |
| `PUT /api/bills/:id/pay` | **Proposed body** `{ payment_mode }`, one of `Cash`, `Card` or `UPI`. Set `payment_status` to `Paid` server-side. |
| `DELETE /api/bills/:id` | **Proposed deletion route requiring confirmation**. Delete the selected bill or return a conflict and explanation. |

Appointment list joins include `patient_name`, `doctor_name`, `dept_id` and `dept_name`. Prescription and bill joins include those names and IDs plus `patient_id` and `doctor_id`. Return the requested details in list rows, including when filtering by appointment ID from a prescription detail dialog.

Doctor conflict detection and completion belong in the backend. Completion must create at most one bill for the appointment, including on retries. The server calculates final medicine charges and bill totals after prescription writes or deletes. Demo mode assumes that completed visits can have one prescription, only scheduled visits can be rescheduled, completed or cancelled, and cancelling releases the slot. Demo billing follows the pending-only recalculation rule. Confirm the HTTP deletion policy and the workflow for corrections after payment.

## Proposed query parameters

The frontend combines supplied filters using AND and omits empty filters. `date_from` and `date_to` are inclusive. Money range boundaries are inclusive. Name and phone searches are partial matches. Time slot matches the SQL time, including seconds when supplied.

| Resource | Filter keys | Date column |
| --- | --- | --- |
| Patients | `patient_name`, `phone`, `gender`, `blood_group`, `date_from`, `date_to` | `registered_on` |
| Doctors | `doctor_name`, `specialization`, `dept_id`, `min_fee`, `max_fee` | |
| Departments | `dept_name` | |
| Medicines | `medicine_name`, `min_price`, `max_price` | |
| Appointments | `patient_name`, `doctor_id`, `dept_id`, `time_slot`, `status`, `date_from`, `date_to` | `appointment_date` |
| Prescriptions | `patient_name`, `doctor_id`, `appointment_id`, `date_from`, `date_to` | `issued_on` |
| Bills | `patient_name`, `doctor_id`, `appointment_id`, `payment_mode`, `payment_status`, `date_from`, `date_to`, `min_amount`, `max_amount` | `bill_date` |

The frontend uses the following sort keys.

| Resource | Sort keys |
| --- | --- |
| Patients | `patient_id`, `patient_name`, `gender`, `phone`, `blood_group`, `registered_on` |
| Doctors | `doctor_id`, `doctor_name`, `specialization`, `phone`, `consultation_fee` |
| Departments | `dept_id`, `dept_name`, `location` |
| Medicines | `medicine_id`, `medicine_name`, `unit_price` |
| Appointments | `appointment_date`, `time_slot`, `status` |
| Prescriptions | `issued_on` |
| Bills | `bill_date`, `total_amount`, `payment_status` |

## Proposed report slugs and fields

Serve `GET /api/reports/:name`. Return `{ rows: [], summary: {} }` directly or under `data`. Return the complete matching result set for print and CSV. Report charts use these returned rows and aggregate fields. Use SQL for joins, nested queries, totals, grouped results and aggregate predicates.

| Report slug | Query keys | Required row keys | Required summary keys |
| --- | --- | --- | --- |
| `appointment-details` | `date_from`, `date_to`, `status`, `dept_id`, `doctor_id` | `patient_name`, `doctor_name`, `dept_name`, `appointment_date`, `status` | `total_appointments`, `status_counts` with `Scheduled`, `Completed`, `Cancelled` keys |
| `department-revenue` | `date_from`, `date_to`, `payment_status`, `min_revenue` | `dept_name`, `bill_count`, `total_revenue`, `average_bill_amount` | `department_count`, `bill_count`, `total_revenue` |
| `doctor-workload` | `dept_id`, `date_from`, `date_to`, `status` | `doctor_name`, `dept_name`, `total_appointments`, `completed_appointments`, `cancelled_appointments`, `average_consultation_fee` | `doctor_count`, `total_appointments`, `completed_appointments` |
| `monthly-billing` | `month` as YYYY-MM, `payment_mode`, `payment_status`, `date_from`, `date_to` for dashboard periods | `month`, `total_billed`, `total_paid`, `total_pending`, `average_bill_amount` | `total_billed`, `total_paid`, `total_pending`, `average_bill_amount` |
| `unpaid-bills` | `date_from`, `date_to` | `bill_id`, `patient_name`, `patient_phone`, `patient_address`, `bill_date`, `total_amount` | `pending_bills`, `total_outstanding` |
| `medicine-usage` | `date_from`, `date_to`, `min_quantity` | `medicine_name`, `times_prescribed`, `total_quantity`, `total_value` | `medicine_count`, `total_quantity`, `total_value` |
| `patient-summary` | `gender`, `blood_group`, `top_limit` | `patient_name`, `visit_count`, `total_spent`, `average_spent` | `patient_count`, `total_visits`, `total_spent` |
| `dashboard-totals` | None | One row with the summary keys | `total_patients`, `total_doctors`, `today_appointments`, `pending_bills` |

### SQL report aliases and API responsibilities

The frontend retains its planned JSON keys. Map the SQL results as follows in Express. Return summaries for the full filtered group, including zero counts for an empty result. The example SQL uses literal filters. Bind parameters and apply only the supplied filters in the API. [queries.sql, R1 through R8](https://github.com/Siddhantdev404/hospital-billing-system/blob/e3c32469c8ae2a5725a02cbc4256a1ee512e3f3b/sql/queries.sql)

| Report | Mapping or extra result needed from the backend |
| --- | --- |
| R1 | Joined row fields match. Return total count and all three grouped status counts for the dashboard. |
| R2 | Map `total_bills` to `bill_count` and `average_bill` to `average_bill_amount`. Apply minimum revenue using HAVING. |
| R3 | Map `completed_count` and `cancelled_count` to the two appointment-count fields. Each group is one doctor, so its `consultation_fee` supplies the displayed average consultation fee. SQL's `avg_bill` is a different measure. Keep visit filters in the LEFT JOIN to retain idle doctors. |
| R4 | Map `bill_month` to `month` and `average_bill` to `average_bill_amount`. Translate the optional month filter to bill dates and compute the overall average from bills. |
| R5 | Map `phone` to `patient_phone` and include `Patient.address AS patient_address` for the existing report column. Supply outstanding amount and pending count. |
| R6 | Row aliases match. Apply the date range to `issued_on` and minimum summed quantity in HAVING. |
| R7 | Map `total_visits` to `visit_count`. Count completed appointments and include both paid and pending bills on those visits. Rank by billed amount then patient name. Default top limit is 10. |
| R8 | Map `todays_appointments` to `today_appointments`. Return the metrics as a row and a summary. Additional SQL metrics may be returned. |

Proposed HTTP `date_from` / `date_to` correspond to the SQL comments' `from` / `to`. R7's `top_limit` corresponds to SQL LIMIT. Agree on the hospital timezone before comparing browser, Express and MySQL calendar dates.

## Frontend transfer

Place the contents of this project's `public/` directly in the shared repository's `public/`. The three overlapping files in the audited revision are empty placeholders: `index.html`, `css/styles.css` and `js/api.js`. Keep the other placeholder files owned by the team. The MedAxis entry point uses hash navigation and relative asset imports. No package changes are required to serve the bundled frontend. Serve it over HTTP. Keep demo mode enabled until Express serves static files, mounts the proposed `/api` routes and passes end-to-end checks.
