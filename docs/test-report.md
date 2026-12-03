# Test Report

Project: Hospital Appointment and Billing System  
Verification date: 2026-12-03  
Environment: Windows, Node.js API, MariaDB 10.4.32, `hospital_db`

| Test | Steps | Expected | Result |
|---|---|---|---|
| Master data insert, view, update and delete | Use the API to create, read, update and delete a patient, department, doctor and medicine. | Each operation succeeds, reads return the matching row, and deleted rows return 404. | Pass |
| Appointment double booking | Book doctor 1 for 2027-01-12 at 10:00, then submit the same doctor/date/time again. | First booking returns 201; second returns 409 with a conflict. | Pass |
| Invalid values and duplicate constraint | Submit a patient with an invalid gender and attempt a second patient with the same phone. | Invalid value returns 400; duplicate phone returns 409. | Pass |
| Delete doctor used by appointments | Delete doctor 1, who has appointments. | Foreign key protection returns 409 and keeps the doctor. | Pass |
| Complete appointment creates bill | Complete the test appointment and inspect the returned appointment/bill. | Appointment is Completed and has a bill ID. | Pass |
| Prescription updates bill | Add two medicines to the completed appointment and read its bill. | Prescription has two items; medicine and total charges reflect both line totals. | Pass |
| Paid bill blocks prescription changes | Pay the bill by UPI, then attempt to update the prescription. | Payment is Paid; prescription update returns 409. | Pass |
| Appointment delete cascades | Delete the test appointment, then request its appointment, prescription and bill. | Delete succeeds and all three subsequent reads return 404. | Pass |
| Search using one criterion | Search patients by the unique test patient name. | Matching record is returned. | Pass |
| Search using multiple criteria | Search by patient name and gender together. | Matching record is returned with filters combined. | Pass |
| No-results search | Search for a unique name that is absent. | API returns HTTP 200 and an empty array; front-end empty state is present in the page code. | Pass |
| R1 Appointment Details | Request without filters and with `status=Completed`. | Both requests return the report response and expected report name. | Pass |
| R2 Department Revenue | Request without filters and with `min_revenue=5000`; compare unfiltered values with the equivalent SQL query. | Both requests succeed; API rows and SQL comparison agree. | Pass |
| R3 Doctor Workload | Request without filters and with `dept_id=1`. | Both requests return the report response and expected report name. | Pass |
| R4 Monthly Billing | Request without filters and with `payment_status=Paid`. | Both requests return the report response and expected report name. | Pass |
| R5 Unpaid Bills | Request without filters and with a `from` date. | Both requests return the report response and expected report name. | Pass |
| R6 Medicine Usage | Request without filters and with `min_quantity=20`. | Both requests return the report response and expected report name. | Pass |
| R7 Patient Summary | Request without filters and with `gender=Female&limit=5`. | Both requests return the report response and expected report name. | Pass |
| R8 Dashboard Totals | Request without filters (dashboard has no filter fields). | Request returns the dashboard totals row. | Pass |
| Dashboard API and health | Request `/api/health` and `/api/reports/dashboard`. | API reports healthy DB connectivity and current dashboard totals. | Pass |
| P7 browser sign-off | User manually checked Patients, Doctors, Departments and Medicines in an external browser. | Tables and filters work, modal validation works, and there are no console errors. | Pass (user verified) |
| P8/P9 static and API verification | Run `node --check` on server, routes and browser JavaScript; exercise the workflow and reports through HTTP. | All syntax checks and API checks pass. | Pass |

## Notes

- P8/P9 pages were not opened in a browser for this verification, as requested. The user-provided external browser sign-off covers P7 only.
- The full workflow test created temporary records and removed them afterward. The appointment delete cascade removed its prescription and bill; the temporary patient was also deleted.
- The API was verified against the existing loaded database. `sql/schema.sql` was not re-run because it begins with `DROP DATABASE IF EXISTS hospital_db` and would erase the current database before reseeding.
- No files in `sql/` were changed.
