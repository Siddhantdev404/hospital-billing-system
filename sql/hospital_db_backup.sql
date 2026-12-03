/*M!999999\- enable the sandbox mode */
-- MariaDB dump 10.19  Distrib 10.11.16-MariaDB, for Win64 (AMD64)
--
-- Host: 127.0.0.1    Database: hospital_db
-- ------------------------------------------------------
-- Server version	10.11.16-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `hospital_db`
--

CREATE DATABASE `hospital_db` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */;

USE `hospital_db`;

--
-- Table structure for table `appointment`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `appointment` (
  `appointment_id` int(11) NOT NULL AUTO_INCREMENT,
  `patient_id` int(11) NOT NULL,
  `doctor_id` int(11) NOT NULL,
  `appointment_date` date NOT NULL,
  `time_slot` time NOT NULL,
  `status` varchar(15) NOT NULL DEFAULT 'Scheduled',
  `reason` varchar(150) DEFAULT NULL,
  PRIMARY KEY (`appointment_id`),
  KEY `idx_appt_doctor_slot` (`doctor_id`,`appointment_date`,`time_slot`),
  KEY `idx_appt_patient` (`patient_id`),
  KEY `idx_appt_date_status` (`appointment_date`,`status`),
  CONSTRAINT `fk_appt_doctor` FOREIGN KEY (`doctor_id`) REFERENCES `doctor` (`doctor_id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_appt_patient` FOREIGN KEY (`patient_id`) REFERENCES `patient` (`patient_id`) ON UPDATE CASCADE,
  CONSTRAINT `chk_appt_status` CHECK (`status` in ('Scheduled','Completed','Cancelled')),
  CONSTRAINT `chk_appt_slot` CHECK (`time_slot` between '09:00:00' and '17:30:00')
) ENGINE=InnoDB AUTO_INCREMENT=44 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `appointment`
--

INSERT INTO `appointment` VALUES
(1,21,8,'2026-08-05','11:00:00','Completed','Routine child check-up'),
(2,17,13,'2026-08-06','09:00:00','Cancelled','Headache'),
(3,11,11,'2026-08-07','13:30:00','Completed','Headache'),
(4,22,10,'2026-08-10','13:00:00','Cancelled','Hair fall'),
(5,23,14,'2026-08-11','10:30:00','Completed','Throat infection'),
(6,8,9,'2026-08-17','12:00:00','Completed','Skin rash'),
(7,15,1,'2026-08-18','09:00:00','Completed','Shortness of breath'),
(8,23,13,'2026-08-19','16:00:00','Completed','Routine health check'),
(9,22,14,'2026-08-24','16:00:00','Completed','Hearing check'),
(10,19,11,'2026-08-31','11:00:00','Completed','General weakness'),
(11,5,2,'2026-09-04','15:30:00','Completed','Routine heart check-up'),
(12,23,6,'2026-09-07','13:00:00','Completed','Stomach ache'),
(13,1,13,'2026-09-07','15:00:00','Completed','Fever'),
(14,20,9,'2026-09-08','15:30:00','Completed','Hair fall'),
(15,19,9,'2026-09-10','16:30:00','Completed','Acne treatment'),
(16,1,4,'2026-09-23','13:00:00','Completed','Knee pain'),
(17,11,6,'2026-09-24','16:00:00','Cancelled','Fever and cold'),
(18,13,11,'2026-09-25','16:30:00','Completed','Headache'),
(19,5,9,'2026-10-14','15:00:00','Completed','Allergic reaction'),
(20,17,5,'2026-10-15','16:30:00','Cancelled','Joint swelling'),
(21,14,5,'2026-10-21','11:30:00','Completed','Ankle sprain'),
(22,5,8,'2026-10-23','11:30:00','Cancelled','Routine child check-up'),
(23,3,6,'2026-10-23','15:30:00','Completed','Stomach ache'),
(24,16,7,'2026-10-26','11:00:00','Completed','Vaccination follow-up'),
(25,3,10,'2026-10-30','13:30:00','Completed','Itching'),
(26,14,8,'2026-11-02','16:30:00','Completed','Routine child check-up'),
(27,6,4,'2026-11-03','11:00:00','Completed','Back pain'),
(28,18,12,'2026-11-06','13:00:00','Completed','Headache'),
(29,4,10,'2026-11-09','16:30:00','Cancelled','Itching'),
(30,1,11,'2026-11-12','13:30:00','Completed','General weakness'),
(31,22,8,'2026-11-17','12:30:00','Completed','Fever and cold'),
(32,17,3,'2026-11-26','16:00:00','Completed','Routine heart check-up'),
(33,25,13,'2026-12-07','12:30:00','Scheduled','Diabetes check-up'),
(34,22,3,'2026-12-07','14:00:00','Scheduled','Shortness of breath'),
(35,12,7,'2026-12-08','09:30:00','Scheduled','Cough'),
(36,7,9,'2026-12-15','09:30:00','Scheduled','Acne treatment'),
(37,15,1,'2026-12-21','09:30:00','Scheduled','Palpitations'),
(38,16,2,'2026-12-21','13:00:00','Scheduled','High blood pressure check'),
(40,23,10,'2026-12-23','16:30:00','Scheduled','Acne treatment');

--
-- Table structure for table `bill`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `bill` (
  `bill_id` int(11) NOT NULL AUTO_INCREMENT,
  `appointment_id` int(11) NOT NULL,
  `consultation_charge` decimal(8,2) NOT NULL,
  `medicine_charge` decimal(8,2) NOT NULL DEFAULT 0.00,
  `total_amount` decimal(10,2) NOT NULL,
  `payment_status` varchar(10) NOT NULL DEFAULT 'Pending',
  `payment_mode` varchar(15) DEFAULT NULL,
  `bill_date` date DEFAULT curdate(),
  PRIMARY KEY (`bill_id`),
  UNIQUE KEY `appointment_id` (`appointment_id`),
  KEY `idx_bill_status_date` (`payment_status`,`bill_date`),
  CONSTRAINT `fk_bill_appt` FOREIGN KEY (`appointment_id`) REFERENCES `appointment` (`appointment_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_bill_charges` CHECK (`consultation_charge` >= 0 and `medicine_charge` >= 0),
  CONSTRAINT `chk_bill_total` CHECK (`total_amount` = `consultation_charge` + `medicine_charge`),
  CONSTRAINT `chk_bill_status` CHECK (`payment_status` in ('Pending','Paid')),
  CONSTRAINT `chk_bill_mode` CHECK (`payment_mode` is null or `payment_mode` in ('Cash','Card','UPI')),
  CONSTRAINT `chk_bill_paid` CHECK (`payment_status` = 'Pending' or `payment_mode` is not null)
) ENGINE=InnoDB AUTO_INCREMENT=29 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `bill`
--

INSERT INTO `bill` VALUES
(1,1,650.00,0.00,650.00,'Pending',NULL,'2026-08-05'),
(2,3,500.00,0.00,500.00,'Paid','Card','2026-08-07'),
(3,5,900.00,98.50,998.50,'Paid','Cash','2026-08-11'),
(4,6,800.00,0.00,800.00,'Paid','Card','2026-08-17'),
(5,7,1500.00,91.00,1591.00,'Paid','UPI','2026-08-18'),
(6,8,700.00,268.50,968.50,'Pending',NULL,'2026-08-19'),
(7,9,900.00,232.00,1132.00,'Pending',NULL,'2026-08-24'),
(8,10,500.00,178.50,678.50,'Pending',NULL,'2026-08-31'),
(9,11,1800.00,133.00,1933.00,'Paid','Cash','2026-09-04'),
(10,12,700.00,159.00,859.00,'Paid','Cash','2026-09-07'),
(11,13,700.00,149.50,849.50,'Paid','Cash','2026-09-07'),
(12,14,800.00,160.00,960.00,'Pending',NULL,'2026-09-08'),
(13,15,800.00,90.00,890.00,'Pending',NULL,'2026-09-10'),
(14,16,1200.00,165.00,1365.00,'Pending',NULL,'2026-09-23'),
(15,18,500.00,135.00,635.00,'Pending',NULL,'2026-09-25'),
(16,19,800.00,93.00,893.00,'Pending',NULL,'2026-10-14'),
(17,21,1000.00,0.00,1000.00,'Paid','Cash','2026-10-21'),
(18,23,700.00,220.50,920.50,'Paid','UPI','2026-10-23'),
(19,24,900.00,0.00,900.00,'Pending',NULL,'2026-10-26'),
(20,25,900.00,200.00,1100.00,'Paid','UPI','2026-10-30'),
(21,26,650.00,148.00,798.00,'Paid','Cash','2026-11-02'),
(22,27,1200.00,85.00,1285.00,'Paid','UPI','2026-11-03'),
(23,28,500.00,24.00,524.00,'Paid','UPI','2026-11-06'),
(24,30,500.00,105.00,605.00,'Paid','Card','2026-11-12'),
(25,31,650.00,0.00,650.00,'Paid','UPI','2026-11-17'),
(26,32,1400.00,264.00,1664.00,'Pending',NULL,'2026-11-26');

--
-- Temporary table structure for view `cardiology_doctors`
--

SET @saved_cs_client     = @@character_set_client;
SET character_set_client = utf8mb4;
/*!50001 CREATE VIEW `cardiology_doctors` AS SELECT
 1 AS `doctor_name`,
  1 AS `consultation_fee` */;
SET character_set_client = @saved_cs_client;

--
-- Table structure for table `department`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `department` (
  `dept_id` int(11) NOT NULL AUTO_INCREMENT,
  `dept_name` varchar(50) NOT NULL,
  `location` varchar(50) DEFAULT NULL,
  PRIMARY KEY (`dept_id`),
  UNIQUE KEY `dept_name` (`dept_name`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `department`
--

INSERT INTO `department` VALUES
(1,'Cardiology','Block A, Floor 2'),
(2,'Orthopedics','Block B, Floor 1'),
(3,'Pediatrics','Block A, Floor 1'),
(4,'Dermatology','Block C, Floor 3'),
(5,'General Medicine','Block A, Ground Floor'),
(6,'ENT','Block B, Floor 2');

--
-- Table structure for table `doctor`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `doctor` (
  `doctor_id` int(11) NOT NULL AUTO_INCREMENT,
  `doctor_name` varchar(60) NOT NULL,
  `specialization` varchar(60) NOT NULL,
  `phone` varchar(15) NOT NULL,
  `email` varchar(80) DEFAULT NULL,
  `dept_id` int(11) NOT NULL,
  `consultation_fee` decimal(8,2) NOT NULL,
  `joining_date` date DEFAULT NULL,
  PRIMARY KEY (`doctor_id`),
  UNIQUE KEY `phone` (`phone`),
  UNIQUE KEY `email` (`email`),
  KEY `idx_doctor_specialization` (`specialization`),
  KEY `fk_doctor_dept` (`dept_id`),
  CONSTRAINT `fk_doctor_dept` FOREIGN KEY (`dept_id`) REFERENCES `department` (`dept_id`) ON UPDATE CASCADE,
  CONSTRAINT `chk_doctor_fee` CHECK (`consultation_fee` > 0)
) ENGINE=InnoDB AUTO_INCREMENT=17 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `doctor`
--

INSERT INTO `doctor` VALUES
(1,'Dr. Rajesh Menon','Cardiologist','9822010001','rajesh.menon@cityhospital.in',1,1500.00,'2014-06-10'),
(2,'Dr. Anita Deshpande','Interventional Cardiologist','9822010002','anita.deshpande@cityhospital.in',1,1800.00,'2016-03-21'),
(3,'Dr. Sameer Kulkarni','Cardiologist','9822010003','sameer.kulkarni@cityhospital.in',1,1400.00,'2019-08-05'),
(4,'Dr. Vikram Joshi','Orthopedic Surgeon','9822010004','vikram.joshi@cityhospital.in',2,1200.00,'2013-01-15'),
(5,'Dr. Neha Patil','Sports Medicine Specialist','9822010005','neha.patil@cityhospital.in',2,1000.00,'2020-11-02'),
(6,'Dr. Sunita Rao','Pediatrician','9822010006','sunita.rao@cityhospital.in',3,700.00,'2012-07-19'),
(7,'Dr. Arjun Nair','Neonatologist','9822010007','arjun.nair@cityhospital.in',3,900.00,'2018-04-12'),
(8,'Dr. Kavita Sharma','Pediatrician','9822010008','kavita.sharma@cityhospital.in',3,650.00,'2021-09-27'),
(9,'Dr. Priya Iyer','Dermatologist','9822010009','priya.iyer@cityhospital.in',4,800.00,'2017-02-08'),
(10,'Dr. Rohit Bansal','Trichologist','9822010010','rohit.bansal@cityhospital.in',4,900.00,'2022-05-16'),
(11,'Dr. Manoj Gupta','General Physician','9822010011','manoj.gupta@cityhospital.in',5,500.00,'2011-10-03'),
(12,'Dr. Farah Sheikh','General Physician','9822010012','farah.sheikh@cityhospital.in',5,500.00,'2015-12-14'),
(13,'Dr. Ashok Pawar','Internal Medicine Specialist','9822010013','ashok.pawar@cityhospital.in',5,700.00,'2010-08-30'),
(14,'Dr. Deepa Bhatt','ENT Surgeon','9822010014','deepa.bhatt@cityhospital.in',6,900.00,'2016-09-09'),
(15,'Dr. Imran Qureshi','Audiologist','9822010015','imran.qureshi@cityhospital.in',6,800.00,'2023-01-23');

--
-- Table structure for table `medicine`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `medicine` (
  `medicine_id` int(11) NOT NULL AUTO_INCREMENT,
  `medicine_name` varchar(60) NOT NULL,
  `unit_price` decimal(8,2) NOT NULL,
  PRIMARY KEY (`medicine_id`),
  UNIQUE KEY `medicine_name` (`medicine_name`),
  CONSTRAINT `chk_medicine_price` CHECK (`unit_price` >= 0)
) ENGINE=InnoDB AUTO_INCREMENT=22 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `medicine`
--

INSERT INTO `medicine` VALUES
(1,'Paracetamol 500mg',2.50),
(2,'Amoxicillin 250mg',8.00),
(3,'Azithromycin 500mg',22.00),
(4,'Ibuprofen 400mg',3.50),
(5,'Cetirizine 10mg',2.00),
(6,'Pantoprazole 40mg',6.00),
(7,'Metformin 500mg',3.00),
(8,'Atorvastatin 10mg',7.00),
(9,'Amlodipine 5mg',4.00),
(10,'Aspirin 75mg',1.50),
(11,'Clopidogrel 75mg',9.00),
(12,'Diclofenac 50mg',3.00),
(13,'Calcium with Vitamin D3',6.00),
(14,'ORS Sachet',12.00),
(15,'Cough Syrup 100ml',85.00),
(16,'Multivitamin Tablet',5.00),
(17,'Betamethasone Cream 15g',45.00),
(18,'Clotrimazole Cream 15g',60.00),
(19,'Nasal Decongestant Drops',55.00),
(20,'Omeprazole 20mg',5.00);

--
-- Table structure for table `patient`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `patient` (
  `patient_id` int(11) NOT NULL AUTO_INCREMENT,
  `patient_name` varchar(60) NOT NULL,
  `gender` varchar(10) NOT NULL,
  `dob` date NOT NULL,
  `phone` varchar(15) NOT NULL,
  `address` varchar(120) DEFAULT NULL,
  `blood_group` varchar(5) DEFAULT NULL,
  `registered_on` date DEFAULT curdate(),
  PRIMARY KEY (`patient_id`),
  UNIQUE KEY `phone` (`phone`),
  KEY `idx_patient_name` (`patient_name`),
  CONSTRAINT `chk_patient_gender` CHECK (`gender` in ('Male','Female','Other')),
  CONSTRAINT `chk_patient_blood` CHECK (`blood_group` is null or `blood_group` in ('A+','A-','B+','B-','AB+','AB-','O+','O-'))
) ENGINE=InnoDB AUTO_INCREMENT=30 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `patient`
--

INSERT INTO `patient` VALUES
(1,'Rahul Sharma','Male','1988-04-12','9765020001','Kothrud, Pune','B+','2026-06-23'),
(2,'Priya Deshmukh','Female','1992-09-30','9765020002','Baner, Pune','O+','2026-02-14'),
(3,'Amit Verma','Male','1979-01-25','9765020003','Hadapsar, Pune','AB+','2026-05-15'),
(4,'Sneha Kulkarni','Female','1995-06-18','9765020004','Wakad, Pune','O-','2026-01-31'),
(5,'Rohan Patil','Male','2001-11-05','9765020005','Shivajinagar, Pune','A-','2026-01-26'),
(6,'Neha Joshi','Female','1986-03-14','9765020006','Aundh, Pune','B-','2026-02-10'),
(7,'Vikram Singh','Male','1969-12-02','9765020007','Viman Nagar, Pune','AB-','2026-07-11'),
(8,'Anjali Rao','Female','1998-08-21','9765020008','Kharadi, Pune','A+','2026-04-14'),
(9,'Suresh Nair','Male','1955-05-09','9765020009','Katraj, Pune','B+','2026-03-31'),
(10,'Kavita Mehta','Female','1983-10-27','9765020010','Kothrud, Pune','O+','2026-05-25'),
(11,'Manoj Gupta','Male','1974-07-16','9765020011','Baner, Pune','AB+','2026-03-12'),
(12,'Pooja Iyer','Female','1990-02-11','9765020012','Wakad, Pune','O-','2026-03-25'),
(13,'Arjun Reddy','Male','2015-03-03','9765020013','Hadapsar, Pune','A-','2026-01-15'),
(14,'Divya Bansal','Female','2018-09-19','9765020014','Aundh, Pune','B-','2026-07-12'),
(15,'Sanjay Kapoor','Male','1962-06-23','9765020015','Shivajinagar, Pune','AB-','2026-06-05'),
(16,'Meera Pillai','Female','1971-04-04','9765020016','Viman Nagar, Pune','A+','2026-06-23'),
(17,'Karan Malhotra','Male','2003-01-29','9765020017','Kharadi, Pune','B+','2026-02-22'),
(18,'Ritu Agarwal','Female','1994-12-15','9765020018','Katraj, Pune','O+','2026-02-15'),
(19,'Siddharth Bose','Male','1981-08-08','9765020019','Kothrud, Pune','AB+','2026-03-20'),
(20,'Tanvi Gokhale','Female','2010-05-25','9765020020','Baner, Pune','O-','2026-03-21'),
(21,'Harsh Vora','Male','1999-10-10','9765020021','Wakad, Pune','A-','2026-05-23'),
(22,'Lata Mangeshkar','Female','1950-09-28','9765020022','Hadapsar, Pune','B-','2026-03-19'),
(23,'Yash Thakur','Male','2012-02-17','9765020023','Aundh, Pune','AB-','2026-04-06'),
(24,'Isha Chopra','Female','1987-11-30','9765020024','Shivajinagar, Pune','A+','2026-02-08'),
(25,'Nikhil Rane','Male','1993-07-07','9765020025','Viman Nagar, Pune','B+','2026-04-14');

--
-- Table structure for table `prescription`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `prescription` (
  `prescription_id` int(11) NOT NULL AUTO_INCREMENT,
  `appointment_id` int(11) NOT NULL,
  `diagnosis` varchar(150) NOT NULL,
  `issued_on` date DEFAULT curdate(),
  PRIMARY KEY (`prescription_id`),
  UNIQUE KEY `appointment_id` (`appointment_id`),
  CONSTRAINT `fk_presc_appt` FOREIGN KEY (`appointment_id`) REFERENCES `appointment` (`appointment_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=23 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `prescription`
--

INSERT INTO `prescription` VALUES
(1,5,'Sinusitis','2026-08-11'),
(2,7,'Arrhythmia','2026-08-18'),
(3,8,'Type 2 diabetes','2026-08-19'),
(4,9,'Otitis media','2026-08-24'),
(5,10,'Viral infection','2026-08-31'),
(6,11,'Arrhythmia','2026-09-04'),
(7,12,'Acute bronchitis','2026-09-07'),
(8,13,'Viral infection','2026-09-07'),
(9,14,'Acne vulgaris','2026-09-08'),
(10,15,'Fungal infection','2026-09-10'),
(11,16,'Ligament sprain','2026-09-23'),
(12,18,'Vitamin deficiency','2026-09-25'),
(13,19,'Fungal infection','2026-10-14'),
(14,23,'Viral fever','2026-10-23'),
(15,25,'Contact dermatitis','2026-10-30'),
(16,26,'Viral fever','2026-11-02'),
(17,27,'Ligament sprain','2026-11-03'),
(18,28,'Tension headache','2026-11-06'),
(19,30,'Vitamin deficiency','2026-11-12'),
(20,32,'Angina','2026-11-26');

--
-- Table structure for table `prescriptionitem`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `prescriptionitem` (
  `prescription_id` int(11) NOT NULL,
  `medicine_id` int(11) NOT NULL,
  `quantity` int(11) NOT NULL,
  `dosage` varchar(40) DEFAULT NULL,
  `days` int(11) DEFAULT NULL,
  PRIMARY KEY (`prescription_id`,`medicine_id`),
  KEY `fk_item_medicine` (`medicine_id`),
  CONSTRAINT `fk_item_medicine` FOREIGN KEY (`medicine_id`) REFERENCES `medicine` (`medicine_id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_item_presc` FOREIGN KEY (`prescription_id`) REFERENCES `prescription` (`prescription_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_item_qty` CHECK (`quantity` > 0),
  CONSTRAINT `chk_item_days` CHECK (`days` is null or `days` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `prescriptionitem`
--

INSERT INTO `prescriptionitem` VALUES
(1,1,5,'1 tablet once daily',5),
(1,3,3,'1 tablet once daily',3),
(1,5,10,'1 tablet once daily',10),
(2,9,7,'1 tablet once daily',7),
(2,11,7,'1 tablet once daily',7),
(3,1,15,'1 tablet thrice daily',5),
(3,6,21,'1 tablet thrice daily',7),
(3,16,21,'1 tablet thrice daily',7),
(4,3,10,'1 tablet twice daily',5),
(4,5,6,'1 tablet twice daily',3),
(5,1,9,'1 tablet thrice daily',3),
(5,5,15,'1 tablet thrice daily',5),
(5,6,21,'1 tablet thrice daily',7),
(6,6,14,'1 tablet twice daily',7),
(6,8,7,'1 tablet once daily',7),
(7,1,20,'1 tablet twice daily',10),
(7,2,3,'1 tablet once daily',3),
(7,15,1,'10 ml twice daily',5),
(8,1,7,'1 tablet once daily',7),
(8,3,6,'1 tablet twice daily',3),
(9,5,15,'1 tablet thrice daily',5),
(9,16,14,'1 tablet twice daily',7),
(9,18,1,'Apply twice daily',7),
(10,16,9,'1 tablet thrice daily',3),
(10,17,1,'Apply twice daily',7),
(11,6,10,'1 tablet once daily',10),
(11,12,7,'1 tablet once daily',7),
(11,13,14,'1 tablet twice daily',7),
(12,1,6,'1 tablet twice daily',3),
(12,6,20,'1 tablet twice daily',10),
(13,5,9,'1 tablet thrice daily',3),
(13,16,3,'1 tablet once daily',3),
(13,18,1,'Apply twice daily',7),
(14,1,21,'1 tablet thrice daily',7),
(14,2,21,'1 tablet thrice daily',7),
(15,5,20,'1 tablet twice daily',10),
(15,16,20,'1 tablet twice daily',10),
(15,18,1,'Apply twice daily',7),
(16,2,5,'1 tablet once daily',5),
(16,14,9,'1 sachet thrice daily',3),
(17,1,3,'1 tablet once daily',3),
(17,4,5,'1 tablet once daily',5),
(17,12,20,'1 tablet twice daily',10),
(18,5,3,'1 tablet once daily',3),
(18,6,3,'1 tablet once daily',3),
(19,5,6,'1 tablet twice daily',3),
(19,6,3,'1 tablet once daily',3),
(19,16,15,'1 tablet thrice daily',5),
(20,6,30,'1 tablet thrice daily',10),
(20,9,21,'1 tablet thrice daily',7);

--
-- Dumping events for database 'hospital_db'
--

--
-- Dumping routines for database 'hospital_db'
--

--
-- Current Database: `hospital_db`
--

USE `hospital_db`;

--
-- Final view structure for view `cardiology_doctors`
--

/*!50001 DROP VIEW IF EXISTS `cardiology_doctors`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_general_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 SQL SECURITY DEFINER */
/*!50001 VIEW `cardiology_doctors` AS select `d`.`doctor_name` AS `doctor_name`,`d`.`consultation_fee` AS `consultation_fee` from (`doctor` `d` join `department` `dp` on(`d`.`dept_id` = `dp`.`dept_id`)) where `dp`.`dept_name` = 'Cardiology' */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed
