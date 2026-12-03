# MedAxis execution guide

Use the README to set up a local copy. The API contract defines the behavior shared by the back end and front end. [Setup](../README.md) | [API contract](API_CONTRACT.md)

## Team workflow

- The database owner maintains `sql/` and `config/`. Shaurya (Member 2) maintains the back end. Vighnesh (Member 3) maintains the front end.
- Work on a feature branch and open a pull request to `main`. Follow the shared project rules and keep changes scoped to your module. [Team instructions](../AGENTS.md)

## Database lab and report evidence

Use the README's setup backup for a fresh local copy. The earlier lab snapshot contains the optional routines, triggers, and `vw_appointment_details` from the database phase. [Setup backup](../sql/hospital_db_backup.sql) | [Earlier lab snapshot](hospital_db_backup.sql)

In phpMyAdmin, select `hospital_db` and run one example at a time from `sql/queries.sql`. Use a disposable copy for DML and constraint tests. Collect the following evidence for the report.

- The structure of each of the eight tables and the Designer view showing the foreign keys.
- Q1 for DML and the `registered_on` default, Q6 for the four-table join, Q8 for RIGHT JOIN, Q11 and Q15 for nested queries, Q20 for GROUP BY and HAVING, and Q25 for functions.
- R1 to R8. Capture the reports with the **View SQL** panel open.
- A double-booking conflict, a database constraint failure, and screenshots of the application pages.

The API request collection is available for manual checks. The test report records the team's verification. [API requests](api-tests.http) | [Test report](test-report.md)

## Viva demo

Run this workflow on a disposable copy of the sample database.

1. Show the ER diagram, then the tables, keys, and constraints in phpMyAdmin.
2. Add a patient, then try a duplicate phone number to show the validation error.
3. Book an appointment, then try to book the same slot again to show the conflict.
4. Complete the appointment, add a prescription, open the bill, and pay it.
5. Search with two filters and show the empty-result message.
6. Show R1 with **View SQL**, R2 for GROUP BY and HAVING, and R6 for aggregates.
7. Run Q11 and Q15 in phpMyAdmin and explain how the nested queries work.

Each member should be able to explain INNER, LEFT, and RIGHT JOIN from Q6 to Q8, the correlated subquery in Q15, and how HAVING filters groups in R2. Explain why the foreign key blocks deleting a doctor with appointments and how deleting an appointment cascades to its bill.
