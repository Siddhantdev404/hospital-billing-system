-- =====================================================================
-- queries.sql  |  every query the project is judged on, in one place
-- Run schema.sql and seed.sql first. Each query has a number (Q1, Q2 ...)
-- and a tag: [JOIN] [NESTED] [AGGREGATE] [GROUP BY + HAVING] [FUNCTION] [DML]
-- Sample values are written as literals here; the API uses ? placeholders.
-- =====================================================================
USE hospital_db;

-- =====================================================================
-- SECTION 1. DML: INSERT, UPDATE, DELETE  (wrapped so nothing is saved)
-- =====================================================================
-- Q1 [DML] INSERT a patient, UPDATE the address, DELETE the patient.
START TRANSACTION;
INSERT INTO Patient (patient_name, gender, dob, phone, address, blood_group)
VALUES ('Demo Patient', 'Male', '2000-01-01', '9000000001', 'Pune', 'O+');
UPDATE Patient SET address = 'Kothrud, Pune' WHERE phone = '9000000001';
SELECT patient_id, patient_name, address, registered_on FROM Patient WHERE phone = '9000000001';
DELETE FROM Patient WHERE phone = '9000000001';
ROLLBACK;

-- =====================================================================
-- SECTION 2. SEARCH AND FILTER (LIKE, BETWEEN, IN, comparison, AND / OR)
-- =====================================================================
-- Q2 Search patients by partial name OR phone (multi-criteria search).
SELECT patient_id, patient_name, phone, gender, blood_group
FROM Patient
WHERE (patient_name LIKE '%an%' OR phone LIKE '%2000%')
  AND gender = 'Female'
ORDER BY patient_name;

-- Q3 Doctors by specialization keyword and fee range.
SELECT doctor_id, doctor_name, specialization, consultation_fee
FROM Doctor
WHERE specialization LIKE '%Cardio%' AND consultation_fee BETWEEN 1000 AND 1600
ORDER BY consultation_fee DESC;

-- Q4 Appointments in a date range with a status from a list.
SELECT appointment_id, patient_id, doctor_id, appointment_date, time_slot, status
FROM Appointment
WHERE appointment_date BETWEEN '2026-10-01' AND '2026-10-31'
  AND status IN ('Completed', 'Cancelled')
ORDER BY appointment_date, time_slot;

-- Q5 Medicines above a price (comparison operators >, <=, <>).
SELECT medicine_id, medicine_name, unit_price
FROM Medicine
WHERE unit_price > 20 OR (unit_price <= 2 AND medicine_name <> 'Aspirin 75mg')
ORDER BY unit_price DESC;

-- =====================================================================
-- SECTION 3. JOIN OPERATIONS
-- =====================================================================
-- Q6 [JOIN] INNER JOIN across 4 tables: full appointment details.
SELECT a.appointment_id, a.appointment_date, a.time_slot, a.status,
       p.patient_name, d.doctor_name, d.specialization, dp.dept_name
FROM Appointment a
JOIN Patient p     ON p.patient_id = a.patient_id
JOIN Doctor d      ON d.doctor_id  = a.doctor_id
JOIN Department dp ON dp.dept_id   = d.dept_id
WHERE a.status = 'Completed'
ORDER BY a.appointment_date DESC, a.time_slot DESC;

-- Q7 [JOIN] LEFT JOIN: doctors who have NO appointments.
SELECT d.doctor_id, d.doctor_name, dp.dept_name
FROM Doctor d
JOIN Department dp ON dp.dept_id = d.dept_id
LEFT JOIN Appointment a ON a.doctor_id = d.doctor_id
WHERE a.appointment_id IS NULL;

-- Q8 [JOIN] RIGHT JOIN: medicines that were NEVER prescribed.
SELECT m.medicine_id, m.medicine_name, m.unit_price
FROM PrescriptionItem pi
RIGHT JOIN Medicine m ON m.medicine_id = pi.medicine_id
WHERE pi.prescription_id IS NULL
ORDER BY m.medicine_name;

-- Q9 [JOIN] SELF JOIN: pairs of doctors working in the same department.
SELECT dp.dept_name, d1.doctor_name AS doctor_1, d2.doctor_name AS doctor_2
FROM Doctor d1
JOIN Doctor d2     ON d1.dept_id = d2.dept_id AND d1.doctor_id < d2.doctor_id
JOIN Department dp ON dp.dept_id = d1.dept_id
ORDER BY dp.dept_name, doctor_1;

-- Q10 [JOIN] Prescription details: prescription, patient, doctor, medicine, line total.
SELECT pr.prescription_id, p.patient_name, d.doctor_name, pr.diagnosis,
       m.medicine_name, pi.quantity, pi.dosage, pi.days,
       pi.quantity * m.unit_price AS line_total
FROM Prescription pr
JOIN Appointment a       ON a.appointment_id = pr.appointment_id
JOIN Patient p           ON p.patient_id = a.patient_id
JOIN Doctor d            ON d.doctor_id = a.doctor_id
JOIN PrescriptionItem pi ON pi.prescription_id = pr.prescription_id
JOIN Medicine m          ON m.medicine_id = pi.medicine_id
WHERE pr.prescription_id = 1;

-- =====================================================================
-- SECTION 4. NESTED QUERIES (subqueries)
-- =====================================================================
-- Q11 [NESTED] Scalar subquery: doctors who charge more than the average fee.
SELECT doctor_name, specialization, consultation_fee
FROM Doctor
WHERE consultation_fee > (SELECT AVG(consultation_fee) FROM Doctor)
ORDER BY consultation_fee DESC;

-- Q12 [NESTED] IN: patients who have consulted a Cardiology doctor.
SELECT patient_id, patient_name
FROM Patient
WHERE patient_id IN (
  SELECT a.patient_id
  FROM Appointment a
  JOIN Doctor d      ON d.doctor_id = a.doctor_id
  JOIN Department dp ON dp.dept_id = d.dept_id
  WHERE dp.dept_name = 'Cardiology')
ORDER BY patient_name;

-- Q13 [NESTED] EXISTS: patients who have at least one unpaid (Pending) bill.
SELECT p.patient_id, p.patient_name, p.phone
FROM Patient p
WHERE EXISTS (
  SELECT 1
  FROM Appointment a
  JOIN Bill b ON b.appointment_id = a.appointment_id
  WHERE a.patient_id = p.patient_id AND b.payment_status = 'Pending')
ORDER BY p.patient_name;

-- Q14 [NESTED] NOT EXISTS: patients who have never booked an appointment.
SELECT p.patient_id, p.patient_name
FROM Patient p
WHERE NOT EXISTS (SELECT 1 FROM Appointment a WHERE a.patient_id = p.patient_id);

-- Q15 [NESTED] CORRELATED: doctors busier than the average doctor of THEIR department.
SELECT d.doctor_id, d.doctor_name, dp.dept_name, COUNT(a.appointment_id) AS total_appointments
FROM Doctor d
JOIN Department dp ON dp.dept_id = d.dept_id
LEFT JOIN Appointment a ON a.doctor_id = d.doctor_id
GROUP BY d.doctor_id, d.doctor_name, d.dept_id, dp.dept_name
HAVING COUNT(a.appointment_id) > (
  SELECT COUNT(a2.appointment_id) / COUNT(DISTINCT d2.doctor_id)
  FROM Doctor d2
  LEFT JOIN Appointment a2 ON a2.doctor_id = d2.doctor_id
  WHERE d2.dept_id = d.dept_id)
ORDER BY total_appointments DESC;

-- Q16 [NESTED] Subquery in FROM: average bill of each patient, then only those above the overall average.
SELECT t.patient_id, t.patient_name, t.avg_bill
FROM (
  SELECT p.patient_id, p.patient_name, AVG(b.total_amount) AS avg_bill
  FROM Patient p
  JOIN Appointment a ON a.patient_id = p.patient_id
  JOIN Bill b        ON b.appointment_id = a.appointment_id
  GROUP BY p.patient_id, p.patient_name) t
WHERE t.avg_bill > (SELECT AVG(total_amount) FROM Bill)
ORDER BY t.avg_bill DESC;

-- Q17 [NESTED] Most expensive bill (subquery with MAX).
SELECT bill_id, appointment_id, total_amount
FROM Bill
WHERE total_amount = (SELECT MAX(total_amount) FROM Bill);

-- =====================================================================
-- SECTION 5. AGGREGATE FUNCTIONS, GROUP BY, HAVING
-- =====================================================================
-- Q18 [AGGREGATE] Totals, counts, averages, min and max over all bills.
SELECT COUNT(*) AS total_bills, SUM(total_amount) AS total_billed,
       ROUND(AVG(total_amount), 2) AS average_bill,
       MIN(total_amount) AS smallest_bill, MAX(total_amount) AS largest_bill
FROM Bill;

-- Q19 [GROUP BY] Appointments per status.
SELECT status, COUNT(*) AS appointments
FROM Appointment
GROUP BY status
ORDER BY appointments DESC;

-- Q20 [GROUP BY + HAVING] Departments whose revenue is at least 5000.
SELECT dp.dept_name, COUNT(b.bill_id) AS total_bills,
       SUM(b.total_amount) AS total_revenue, ROUND(AVG(b.total_amount), 2) AS average_bill
FROM Department dp
JOIN Doctor d      ON d.dept_id = dp.dept_id
JOIN Appointment a ON a.doctor_id = d.doctor_id
JOIN Bill b        ON b.appointment_id = a.appointment_id
GROUP BY dp.dept_id, dp.dept_name
HAVING SUM(b.total_amount) >= 5000
ORDER BY total_revenue DESC;

-- Q21 [GROUP BY + HAVING] Doctors with more than 2 completed appointments.
SELECT d.doctor_name, COUNT(*) AS completed_appointments
FROM Doctor d
JOIN Appointment a ON a.doctor_id = d.doctor_id
WHERE a.status = 'Completed'
GROUP BY d.doctor_id, d.doctor_name
HAVING COUNT(*) > 2
ORDER BY completed_appointments DESC;

-- Q22 [GROUP BY + HAVING] Medicines prescribed in at least 3 prescriptions.
SELECT m.medicine_name, COUNT(DISTINCT pi.prescription_id) AS prescriptions, SUM(pi.quantity) AS total_quantity
FROM Medicine m
JOIN PrescriptionItem pi ON pi.medicine_id = m.medicine_id
GROUP BY m.medicine_id, m.medicine_name
HAVING COUNT(DISTINCT pi.prescription_id) >= 3
ORDER BY prescriptions DESC, m.medicine_name;

-- Q23 [GROUP BY] Patients by gender and blood group.
SELECT gender, blood_group, COUNT(*) AS patients
FROM Patient
GROUP BY gender, blood_group
ORDER BY gender, blood_group;

-- Q24 [GROUP BY] Number of doctors and average fee per department.
SELECT dp.dept_name, COUNT(d.doctor_id) AS doctors, ROUND(AVG(d.consultation_fee), 2) AS average_fee
FROM Department dp
LEFT JOIN Doctor d ON d.dept_id = dp.dept_id
GROUP BY dp.dept_id, dp.dept_name
ORDER BY doctors DESC;

-- =====================================================================
-- SECTION 6. BUILT-IN FUNCTIONS (string and date)
-- =====================================================================
-- Q25 [FUNCTION] String functions CONCAT and UPPER; date function TIMESTAMPDIFF for age.
SELECT patient_id, UPPER(patient_name) AS patient_name_upper,
       CONCAT(patient_name, ' (', gender, ')') AS label,
       TIMESTAMPDIFF(YEAR, dob, CURDATE()) AS age
FROM Patient
ORDER BY age DESC
LIMIT 5;

-- Q26 [FUNCTION] Date functions YEAR, MONTH, DATE_FORMAT: appointments per month.
SELECT DATE_FORMAT(appointment_date, '%Y-%m') AS month_label,
       YEAR(appointment_date) AS yr, MONTH(appointment_date) AS mth,
       COUNT(*) AS appointments
FROM Appointment
GROUP BY DATE_FORMAT(appointment_date, '%Y-%m'), YEAR(appointment_date), MONTH(appointment_date)
ORDER BY month_label;

-- =====================================================================
-- SECTION 7. THE EIGHT REPORTS (R1 to R8) used by /api/reports/:name
-- Filters shown below are optional; the API adds each one only when given.
-- =====================================================================
-- R1 [JOIN] Appointment Details Report: 4 tables.
-- optional filters: from, to (appointment_date), status, dept_id, doctor_id
SELECT a.appointment_id, a.appointment_date, a.time_slot, a.status, a.reason,
       p.patient_id, p.patient_name,
       d.doctor_id, d.doctor_name, d.specialization,
       dp.dept_id, dp.dept_name
FROM Appointment a
JOIN Patient p     ON p.patient_id = a.patient_id
JOIN Doctor d      ON d.doctor_id  = a.doctor_id
JOIN Department dp ON dp.dept_id   = d.dept_id
WHERE a.appointment_date BETWEEN '2026-08-01' AND '2026-11-30'
  AND a.status = 'Completed'
  AND dp.dept_id = 1
ORDER BY a.appointment_date DESC, a.time_slot DESC;

-- R2 [GROUP BY + HAVING] Department Revenue Summary.
-- optional filters: from, to (bill_date), payment_status; min_revenue (HAVING, default 0)
SELECT dp.dept_id, dp.dept_name,
       COUNT(b.bill_id) AS total_bills,
       SUM(b.total_amount) AS total_revenue,
       ROUND(AVG(b.total_amount), 2) AS average_bill
FROM Department dp
JOIN Doctor d      ON d.dept_id = dp.dept_id
JOIN Appointment a ON a.doctor_id = d.doctor_id
JOIN Bill b        ON b.appointment_id = a.appointment_id
WHERE b.bill_date BETWEEN '2026-08-01' AND '2026-11-30'
  AND b.payment_status = 'Paid'
GROUP BY dp.dept_id, dp.dept_name
HAVING SUM(b.total_amount) >= 0
ORDER BY total_revenue DESC;

-- R3 [GROUP BY] Doctor Workload (doctors with no appointments still appear).
-- optional filters: dept_id (WHERE); from, to, status go in the LEFT JOIN condition
SELECT d.doctor_id, d.doctor_name, d.specialization, dp.dept_name, d.consultation_fee,
       COUNT(a.appointment_id) AS total_appointments,
       COUNT(CASE WHEN a.status = 'Completed' THEN 1 END) AS completed_count,
       COUNT(CASE WHEN a.status = 'Cancelled' THEN 1 END) AS cancelled_count,
       COUNT(CASE WHEN a.status = 'Scheduled' THEN 1 END) AS scheduled_count,
       ROUND(AVG(b.total_amount), 2) AS avg_bill
FROM Doctor d
JOIN Department dp ON dp.dept_id = d.dept_id
LEFT JOIN Appointment a ON a.doctor_id = d.doctor_id
     AND a.appointment_date BETWEEN '2026-08-01' AND '2026-12-31'
LEFT JOIN Bill b ON b.appointment_id = a.appointment_id
WHERE dp.dept_id = 1
GROUP BY d.doctor_id, d.doctor_name, d.specialization, dp.dept_name, d.consultation_fee
ORDER BY total_appointments DESC, d.doctor_name;

-- R4 [AGGREGATE] Monthly Billing Summary.
-- optional filters: from, to (bill_date), payment_mode, payment_status
SELECT DATE_FORMAT(b.bill_date, '%Y-%m') AS bill_month,
       COUNT(*) AS total_bills,
       SUM(b.total_amount) AS total_billed,
       SUM(CASE WHEN b.payment_status = 'Paid' THEN b.total_amount ELSE 0 END) AS total_paid,
       SUM(CASE WHEN b.payment_status = 'Pending' THEN b.total_amount ELSE 0 END) AS total_pending,
       ROUND(AVG(b.total_amount), 2) AS average_bill
FROM Bill b
WHERE b.bill_date BETWEEN '2026-08-01' AND '2026-11-30'
GROUP BY DATE_FORMAT(b.bill_date, '%Y-%m')
ORDER BY bill_month;

-- R5 [JOIN] Unpaid Bills (Pending).  optional filters: from, to (bill_date)
SELECT b.bill_id, b.appointment_id, p.patient_id, p.patient_name, p.phone,
       d.doctor_name, a.appointment_date, b.bill_date,
       b.consultation_charge, b.medicine_charge, b.total_amount
FROM Bill b
JOIN Appointment a ON a.appointment_id = b.appointment_id
JOIN Patient p     ON p.patient_id = a.patient_id
JOIN Doctor d      ON d.doctor_id = a.doctor_id
WHERE b.payment_status = 'Pending'
  AND b.bill_date BETWEEN '2026-08-01' AND '2026-11-30'
ORDER BY b.bill_date, b.bill_id;

-- R6 [GROUP BY + HAVING] Medicine Usage.
-- optional filters: from, to (issued_on); min_quantity (HAVING, default 0)
SELECT m.medicine_id, m.medicine_name, m.unit_price,
       COUNT(DISTINCT pi.prescription_id) AS times_prescribed,
       SUM(pi.quantity) AS total_quantity,
       SUM(pi.quantity * m.unit_price) AS total_value
FROM Medicine m
JOIN PrescriptionItem pi ON pi.medicine_id = m.medicine_id
JOIN Prescription p      ON p.prescription_id = pi.prescription_id
WHERE p.issued_on BETWEEN '2026-08-01' AND '2026-11-30'
GROUP BY m.medicine_id, m.medicine_name, m.unit_price
HAVING SUM(pi.quantity) >= 10
ORDER BY total_quantity DESC, m.medicine_name;

-- R7 [GROUP BY] Patient Summary (top patients first).
-- optional filters: gender, blood_group; limit (default 10)
SELECT p.patient_id, p.patient_name, p.gender, p.blood_group,
       COUNT(DISTINCT a.appointment_id) AS total_visits,
       COALESCE(SUM(b.total_amount), 0) AS total_spent,
       COALESCE(ROUND(AVG(b.total_amount), 2), 0) AS average_spent
FROM Patient p
LEFT JOIN Appointment a ON a.patient_id = p.patient_id AND a.status = 'Completed'
LEFT JOIN Bill b        ON b.appointment_id = a.appointment_id
GROUP BY p.patient_id, p.patient_name, p.gender, p.blood_group
ORDER BY total_spent DESC, p.patient_name
LIMIT 10;

-- R8 [NESTED + AGGREGATE] Dashboard Totals (no filters).
SELECT
  (SELECT COUNT(*) FROM Patient)                                        AS total_patients,
  (SELECT COUNT(*) FROM Doctor)                                         AS total_doctors,
  (SELECT COUNT(*) FROM Department)                                     AS total_departments,
  (SELECT COUNT(*) FROM Appointment WHERE appointment_date = CURDATE()) AS todays_appointments,
  (SELECT COUNT(*) FROM Appointment WHERE status = 'Scheduled')         AS scheduled_appointments,
  (SELECT COUNT(*) FROM Bill WHERE payment_status = 'Pending')          AS pending_bills,
  (SELECT COALESCE(SUM(total_amount), 0) FROM Bill WHERE payment_status = 'Pending') AS pending_amount,
  (SELECT COALESCE(SUM(total_amount), 0) FROM Bill WHERE payment_status = 'Paid')    AS revenue_collected;
