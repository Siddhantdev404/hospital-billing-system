-- =====================================================================
-- schema.sql  |  Hospital Appointment and Billing System
-- Database: hospital_db   |  Server: XAMPP MariaDB (MySQL compatible)
-- Run this FIRST. It drops and recreates the whole database, so running
-- it again resets everything. Then run seed.sql.
-- Requirements shown here: CREATE DATABASE, CREATE TABLE, PRIMARY KEY,
-- FOREIGN KEY, NOT NULL, UNIQUE, CHECK, DEFAULT.
-- =====================================================================

DROP DATABASE IF EXISTS hospital_db;
CREATE DATABASE hospital_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE hospital_db;

-- ---------------------------------------------------------------------
-- 1. Department
-- ---------------------------------------------------------------------
CREATE TABLE Department (
  dept_id    INT AUTO_INCREMENT PRIMARY KEY,
  dept_name  VARCHAR(50) NOT NULL UNIQUE,
  location   VARCHAR(50)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 2. Doctor  (many doctors belong to one department)
-- ---------------------------------------------------------------------
CREATE TABLE Doctor (
  doctor_id         INT AUTO_INCREMENT PRIMARY KEY,
  doctor_name       VARCHAR(60)  NOT NULL,
  specialization    VARCHAR(60)  NOT NULL,
  phone             VARCHAR(15)  NOT NULL UNIQUE,
  email             VARCHAR(80)  UNIQUE,
  dept_id           INT          NOT NULL,
  consultation_fee  DECIMAL(8,2) NOT NULL,
  joining_date      DATE,
  INDEX idx_doctor_specialization (specialization),
  CONSTRAINT chk_doctor_fee CHECK (consultation_fee > 0),
  CONSTRAINT fk_doctor_dept FOREIGN KEY (dept_id) REFERENCES Department(dept_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 3. Patient
-- ---------------------------------------------------------------------
CREATE TABLE Patient (
  patient_id     INT AUTO_INCREMENT PRIMARY KEY,
  patient_name   VARCHAR(60)  NOT NULL,
  gender         VARCHAR(10)  NOT NULL,
  dob            DATE         NOT NULL,
  phone          VARCHAR(15)  NOT NULL UNIQUE,
  address        VARCHAR(120),
  blood_group    VARCHAR(5),
  registered_on  DATE DEFAULT (CURRENT_DATE),
  INDEX idx_patient_name (patient_name),
  CONSTRAINT chk_patient_gender CHECK (gender IN ('Male','Female','Other')),
  CONSTRAINT chk_patient_blood  CHECK (blood_group IS NULL OR blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-'))
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 4. Appointment  (patient books a doctor for a date and time slot)
-- The "doctor is not double-booked" rule is checked by the API and,
-- optionally, by a trigger in routines.sql.
-- ---------------------------------------------------------------------
CREATE TABLE Appointment (
  appointment_id    INT AUTO_INCREMENT PRIMARY KEY,
  patient_id        INT          NOT NULL,
  doctor_id         INT          NOT NULL,
  appointment_date  DATE         NOT NULL,
  time_slot         TIME         NOT NULL,
  status            VARCHAR(15)  NOT NULL DEFAULT 'Scheduled',
  reason            VARCHAR(150),
  INDEX idx_appt_doctor_slot (doctor_id, appointment_date, time_slot),
  INDEX idx_appt_patient (patient_id),
  INDEX idx_appt_date_status (appointment_date, status),
  CONSTRAINT chk_appt_status CHECK (status IN ('Scheduled','Completed','Cancelled')),
  CONSTRAINT chk_appt_slot   CHECK (time_slot BETWEEN '09:00:00' AND '17:30:00'),
  CONSTRAINT fk_appt_patient FOREIGN KEY (patient_id) REFERENCES Patient(patient_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_appt_doctor FOREIGN KEY (doctor_id) REFERENCES Doctor(doctor_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 5. Medicine
-- ---------------------------------------------------------------------
CREATE TABLE Medicine (
  medicine_id    INT AUTO_INCREMENT PRIMARY KEY,
  medicine_name  VARCHAR(60)  NOT NULL UNIQUE,
  unit_price     DECIMAL(8,2) NOT NULL,
  CONSTRAINT chk_medicine_price CHECK (unit_price >= 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 6. Prescription  (0 or 1 per appointment; deleted with its appointment)
-- ---------------------------------------------------------------------
CREATE TABLE Prescription (
  prescription_id  INT AUTO_INCREMENT PRIMARY KEY,
  appointment_id   INT          NOT NULL UNIQUE,
  diagnosis        VARCHAR(150) NOT NULL,
  issued_on        DATE DEFAULT (CURRENT_DATE),
  CONSTRAINT fk_presc_appt FOREIGN KEY (appointment_id) REFERENCES Appointment(appointment_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 7. PrescriptionItem  (resolves the many-to-many Prescription <-> Medicine)
-- ---------------------------------------------------------------------
CREATE TABLE PrescriptionItem (
  prescription_id  INT NOT NULL,
  medicine_id      INT NOT NULL,
  quantity         INT NOT NULL,
  dosage           VARCHAR(40),
  days             INT,
  PRIMARY KEY (prescription_id, medicine_id),
  CONSTRAINT chk_item_qty  CHECK (quantity > 0),
  CONSTRAINT chk_item_days CHECK (days IS NULL OR days > 0),
  CONSTRAINT fk_item_presc FOREIGN KEY (prescription_id) REFERENCES Prescription(prescription_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_item_medicine FOREIGN KEY (medicine_id) REFERENCES Medicine(medicine_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 8. Bill  (one per completed appointment; deleted with its appointment)
-- total_amount must always equal consultation_charge + medicine_charge.
-- A Paid bill must have a payment_mode.
-- ---------------------------------------------------------------------
CREATE TABLE Bill (
  bill_id              INT AUTO_INCREMENT PRIMARY KEY,
  appointment_id       INT           NOT NULL UNIQUE,
  consultation_charge  DECIMAL(8,2)  NOT NULL,
  medicine_charge      DECIMAL(8,2)  NOT NULL DEFAULT 0,
  total_amount         DECIMAL(10,2) NOT NULL,
  payment_status       VARCHAR(10)   NOT NULL DEFAULT 'Pending',
  payment_mode         VARCHAR(15),
  bill_date            DATE DEFAULT (CURRENT_DATE),
  INDEX idx_bill_status_date (payment_status, bill_date),
  CONSTRAINT chk_bill_charges CHECK (consultation_charge >= 0 AND medicine_charge >= 0),
  CONSTRAINT chk_bill_total   CHECK (total_amount = consultation_charge + medicine_charge),
  CONSTRAINT chk_bill_status  CHECK (payment_status IN ('Pending','Paid')),
  CONSTRAINT chk_bill_mode    CHECK (payment_mode IS NULL OR payment_mode IN ('Cash','Card','UPI')),
  CONSTRAINT chk_bill_paid    CHECK (payment_status = 'Pending' OR payment_mode IS NOT NULL),
  CONSTRAINT fk_bill_appt FOREIGN KEY (appointment_id) REFERENCES Appointment(appointment_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;
