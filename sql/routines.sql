-- =====================================================================
-- routines.sql  |  OPTIONAL extras: view, functions, procedures, triggers
-- Run order:  schema.sql  ->  seed.sql  ->  routines.sql   (never before seed.sql,
-- because the double-booking trigger would reject the past-dated seed rows).
-- Running schema.sql again drops everything, including these.
-- The API already enforces the same rules, so these only add a second layer.
-- Every trigger below is safe to run together with the API logic.
-- =====================================================================
USE hospital_db;

-- ---------------------------------------------------------------------
-- VIEW: appointment details (patient, doctor and department joined)
-- ---------------------------------------------------------------------
DROP VIEW IF EXISTS vw_appointment_details;
CREATE VIEW vw_appointment_details AS
SELECT a.appointment_id, a.appointment_date, a.time_slot, a.status, a.reason,
       p.patient_id, p.patient_name, d.doctor_id, d.doctor_name, d.specialization,
       dp.dept_id, dp.dept_name
FROM Appointment a
JOIN Patient p     ON p.patient_id = a.patient_id
JOIN Doctor d      ON d.doctor_id  = a.doctor_id
JOIN Department dp ON dp.dept_id   = d.dept_id;

DELIMITER $$

-- ---------------------------------------------------------------------
-- FUNCTIONS
-- ---------------------------------------------------------------------
DROP FUNCTION IF EXISTS fn_patient_age$$
CREATE FUNCTION fn_patient_age(p_dob DATE) RETURNS INT
NOT DETERMINISTIC NO SQL
BEGIN
  RETURN TIMESTAMPDIFF(YEAR, p_dob, CURDATE());
END$$

DROP FUNCTION IF EXISTS fn_doctor_revenue$$
CREATE FUNCTION fn_doctor_revenue(p_doctor_id INT) RETURNS DECIMAL(12,2)
NOT DETERMINISTIC READS SQL DATA
BEGIN
  DECLARE v_total DECIMAL(12,2);
  SELECT COALESCE(SUM(b.total_amount), 0) INTO v_total
  FROM Bill b
  JOIN Appointment a ON a.appointment_id = b.appointment_id
  WHERE a.doctor_id = p_doctor_id;
  RETURN v_total;
END$$

-- ---------------------------------------------------------------------
-- PROCEDURES
-- ---------------------------------------------------------------------
-- sp_book_appointment: validates the patient and doctor, then inserts.
-- (The trigger trg_appt_before_insert rejects a double booking.)
DROP PROCEDURE IF EXISTS sp_book_appointment$$
CREATE PROCEDURE sp_book_appointment(
  IN p_patient_id INT, IN p_doctor_id INT, IN p_date DATE, IN p_slot TIME, IN p_reason VARCHAR(150))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM Patient WHERE patient_id = p_patient_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Patient does not exist';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM Doctor WHERE doctor_id = p_doctor_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Doctor does not exist';
  END IF;
  INSERT INTO Appointment (patient_id, doctor_id, appointment_date, time_slot, reason)
  VALUES (p_patient_id, p_doctor_id, p_date, p_slot, p_reason);
  SELECT LAST_INSERT_ID() AS appointment_id;
END$$

-- sp_record_payment: marks a Pending bill as Paid with a payment mode.
DROP PROCEDURE IF EXISTS sp_record_payment$$
CREATE PROCEDURE sp_record_payment(IN p_bill_id INT, IN p_mode VARCHAR(15))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM Bill WHERE bill_id = p_bill_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Bill does not exist';
  END IF;
  IF p_mode NOT IN ('Cash', 'Card', 'UPI') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Payment mode must be Cash, Card or UPI';
  END IF;
  IF EXISTS (SELECT 1 FROM Bill WHERE bill_id = p_bill_id AND payment_status = 'Paid') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Bill is already paid';
  END IF;
  UPDATE Bill SET payment_status = 'Paid', payment_mode = p_mode WHERE bill_id = p_bill_id;
END$$

-- sp_doctor_schedule: a doctor's appointments for one day (join).
DROP PROCEDURE IF EXISTS sp_doctor_schedule$$
CREATE PROCEDURE sp_doctor_schedule(IN p_doctor_id INT, IN p_date DATE)
BEGIN
  SELECT a.appointment_id, a.time_slot, a.status, p.patient_name, p.phone, a.reason
  FROM Appointment a
  JOIN Patient p ON p.patient_id = a.patient_id
  WHERE a.doctor_id = p_doctor_id AND a.appointment_date = p_date
  ORDER BY a.time_slot;
END$$

-- sp_recalculate_bill: sets medicine_charge and total_amount of the bill that
-- belongs to a prescription from its items. Safe to run any number of times.
DROP PROCEDURE IF EXISTS sp_recalculate_bill$$
CREATE PROCEDURE sp_recalculate_bill(IN p_prescription_id INT)
BEGIN
  UPDATE Bill b
  JOIN Prescription pr ON pr.appointment_id = b.appointment_id
                      AND pr.prescription_id = p_prescription_id
  SET b.medicine_charge = (SELECT COALESCE(SUM(pi.quantity * m.unit_price), 0)
                           FROM PrescriptionItem pi
                           JOIN Medicine m ON m.medicine_id = pi.medicine_id
                           WHERE pi.prescription_id = p_prescription_id),
      b.total_amount    = b.consultation_charge
                          + (SELECT COALESCE(SUM(pi.quantity * m.unit_price), 0)
                             FROM PrescriptionItem pi
                             JOIN Medicine m ON m.medicine_id = pi.medicine_id
                             WHERE pi.prescription_id = p_prescription_id)
  WHERE b.payment_status = 'Pending';
END$$

-- ---------------------------------------------------------------------
-- TRIGGERS
-- ---------------------------------------------------------------------
-- 1. Reject a booking in the past or a doctor double booking (INSERT).
DROP TRIGGER IF EXISTS trg_appt_before_insert$$
CREATE TRIGGER trg_appt_before_insert
BEFORE INSERT ON Appointment
FOR EACH ROW
BEGIN
  IF NEW.appointment_date < CURDATE() THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Appointment date cannot be in the past';
  END IF;
  IF NEW.status <> 'Cancelled' AND EXISTS (
       SELECT 1 FROM Appointment
       WHERE doctor_id = NEW.doctor_id
         AND appointment_date = NEW.appointment_date
         AND time_slot = NEW.time_slot
         AND status <> 'Cancelled') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Doctor is already booked for this date and time';
  END IF;
END$$

-- 2. Reject a double booking when an appointment is rescheduled (UPDATE).
DROP TRIGGER IF EXISTS trg_appt_before_update$$
CREATE TRIGGER trg_appt_before_update
BEFORE UPDATE ON Appointment
FOR EACH ROW
BEGIN
  IF NEW.status <> 'Cancelled'
     AND (NEW.doctor_id <> OLD.doctor_id OR NEW.appointment_date <> OLD.appointment_date
          OR NEW.time_slot <> OLD.time_slot) THEN
    IF NEW.appointment_date < CURDATE() THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Appointment date cannot be in the past';
    END IF;
    IF EXISTS (SELECT 1 FROM Appointment
               WHERE doctor_id = NEW.doctor_id
                 AND appointment_date = NEW.appointment_date
                 AND time_slot = NEW.time_slot
                 AND status <> 'Cancelled'
                 AND appointment_id <> OLD.appointment_id) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Doctor is already booked for this date and time';
    END IF;
  END IF;
END$$

-- 3. Create the bill when an appointment becomes Completed (only if none exists).
DROP TRIGGER IF EXISTS trg_appt_after_update_bill$$
CREATE TRIGGER trg_appt_after_update_bill
AFTER UPDATE ON Appointment
FOR EACH ROW
BEGIN
  IF NEW.status = 'Completed' AND OLD.status <> 'Completed' THEN
    INSERT INTO Bill (appointment_id, consultation_charge, medicine_charge, total_amount)
    SELECT NEW.appointment_id, d.consultation_fee, 0, d.consultation_fee
    FROM Doctor d
    WHERE d.doctor_id = NEW.doctor_id
      AND NOT EXISTS (SELECT 1 FROM Bill WHERE appointment_id = NEW.appointment_id);
  END IF;
END$$

-- 4-6. Keep the bill's medicine charge in step with the prescription items.
DROP TRIGGER IF EXISTS trg_item_after_insert$$
CREATE TRIGGER trg_item_after_insert AFTER INSERT ON PrescriptionItem
FOR EACH ROW
BEGIN
  CALL sp_recalculate_bill(NEW.prescription_id);
END$$

DROP TRIGGER IF EXISTS trg_item_after_update$$
CREATE TRIGGER trg_item_after_update AFTER UPDATE ON PrescriptionItem
FOR EACH ROW
BEGIN
  CALL sp_recalculate_bill(NEW.prescription_id);
END$$

DROP TRIGGER IF EXISTS trg_item_after_delete$$
CREATE TRIGGER trg_item_after_delete AFTER DELETE ON PrescriptionItem
FOR EACH ROW
BEGIN
  CALL sp_recalculate_bill(OLD.prescription_id);
END$$

DELIMITER ;

-- ---------------------------------------------------------------------
-- QUICK TESTS (run one at a time after loading this file)
-- ---------------------------------------------------------------------
-- SELECT fn_patient_age('2000-01-01'), fn_doctor_revenue(1);
-- CALL sp_doctor_schedule(1, '2026-12-08');
-- CALL sp_book_appointment(1, 1, '2027-01-12', '10:00:00', 'Trigger test');
-- CALL sp_book_appointment(2, 1, '2027-01-12', '10:00:00', 'Same slot');  -- must fail
-- SELECT * FROM vw_appointment_details LIMIT 5;
