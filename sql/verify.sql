-- =====================================================================
-- verify.sql  |  run after schema.sql + seed.sql to check the database
-- Expected results are written in the comments.
-- =====================================================================
USE hospital_db;

-- 1. Row counts. Expected: 6, 15, 25, 20, 40, 20, 50, 26
SELECT 'Department' AS table_name, COUNT(*) AS row_count FROM Department
UNION ALL SELECT 'Doctor', COUNT(*) FROM Doctor
UNION ALL SELECT 'Patient', COUNT(*) FROM Patient
UNION ALL SELECT 'Medicine', COUNT(*) FROM Medicine
UNION ALL SELECT 'Appointment', COUNT(*) FROM Appointment
UNION ALL SELECT 'Prescription', COUNT(*) FROM Prescription
UNION ALL SELECT 'PrescriptionItem', COUNT(*) FROM PrescriptionItem
UNION ALL SELECT 'Bill', COUNT(*) FROM Bill;

-- 2. Appointment status split. Expected: Completed 26, Cancelled 6, Scheduled 8
SELECT status, COUNT(*) AS appointments FROM Appointment GROUP BY status;

-- 3. Consistency checks. Every value below must be 0.
SELECT COUNT(*) AS bill_total_mismatch
FROM Bill WHERE total_amount <> consultation_charge + medicine_charge;

SELECT COUNT(*) AS bill_on_non_completed_appointment
FROM Bill b JOIN Appointment a ON a.appointment_id = b.appointment_id WHERE a.status <> 'Completed';

SELECT COUNT(*) AS double_bookings FROM (
  SELECT doctor_id, appointment_date, time_slot
  FROM Appointment WHERE status <> 'Cancelled'
  GROUP BY doctor_id, appointment_date, time_slot HAVING COUNT(*) > 1) t;

-- 4. Constraint tests. Run each line ALONE. Every one must FAIL with an error.
-- INSERT INTO Doctor (doctor_name, specialization, phone, dept_id, consultation_fee) VALUES ('X', 'Y', '1', 1, -5);   -- CHECK fee > 0
-- INSERT INTO Patient (patient_name, gender, dob, phone) VALUES ('X', 'Male', '2000-01-01', '9765020001');           -- UNIQUE phone
-- INSERT INTO Patient (patient_name, gender, dob, phone) VALUES ('X', 'M', '2000-01-01', '1');                        -- CHECK gender
-- INSERT INTO Appointment (patient_id, doctor_id, appointment_date, time_slot, status) VALUES (1, 1, '2026-12-30', '10:00:00', 'Done'); -- CHECK status
-- INSERT INTO Bill (appointment_id, consultation_charge, medicine_charge, total_amount) VALUES (1, 100, 0, 50);       -- CHECK total
-- DELETE FROM Doctor WHERE doctor_id = 1;                                                                              -- FOREIGN KEY blocks delete
