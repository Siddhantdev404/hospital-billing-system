import { dateOffset, localDate } from './utils.js';

export function seedDatabase() {
  const departments = [
    [1, 'Cardiology', 'Block A, Floor 2'], [2, 'Orthopaedics', 'Block B, Floor 1'], [3, 'Neurology', 'Block A, Floor 3'],
    [4, 'General Medicine', 'Block C, Ground Floor'], [5, 'Paediatrics', 'Block B, Floor 2'], [6, 'Dermatology', 'Block C, Floor 1']
  ].map(([dept_id, dept_name, location]) => ({ dept_id, dept_name, location }));

  const doctors = [
    ['Dr. Meera Kapoor', 'Interventional Cardiology', 1, 1200], ['Dr. Arjun Menon', 'Sports Medicine', 2, 900],
    ['Dr. Neha Rao', 'Clinical Neurology', 3, 1100], ['Dr. Kabir Shah', 'Internal Medicine', 4, 650],
    ['Dr. Sana Iyer', 'General Paediatrics', 5, 750], ['Dr. Rohan Das', 'Clinical Dermatology', 6, 850],
    ['Dr. Tara Nair', 'Preventive Cardiology', 1, 1000], ['Dr. Dev Kulkarni', 'Orthopaedic Surgery', 2, 950],
    ['Dr. Ira Sen', 'Internal Medicine', 4, 700], ['Dr. Amit Bhat', 'Child Development', 5, 800],
    ['Dr. Leena Joshi', 'Clinical Neurology', 3, 1050], ['Dr. Noor Khan', 'Clinical Dermatology', 6, 825]
  ].map(([doctor_name, specialization, dept_id, consultation_fee], index) => ({
    doctor_id: index + 1, doctor_name, specialization, dept_id, consultation_fee,
    phone: String(8000000100 + index), email: doctor_name.slice(4).toLowerCase().replaceAll(' ', '.') + '@medaxis.example',
    joining_date: dateOffset(-700 - 29 * index)
  }));

  const firstNames = ['Aanya', 'Vivaan', 'Diya', 'Aditya', 'Ishita', 'Rishi', 'Myra', 'Neel', 'Kiara', 'Aarav', 'Anika', 'Reyansh', 'Tara', 'Sai', 'Nisha', 'Dhruv'];
  const lastNames = ['Sharma', 'Patel', 'Iyer', 'Verma', 'Nair', 'Reddy', 'Mehta', 'Das'];
  const bloodGroups = ['O+', 'A+', 'B+', 'AB+', 'O-', 'B-', 'A-', 'AB-'];
  const patients = Array.from({ length: 128 }, (_, index) => ({
    patient_id: index + 1,
    patient_name: firstNames[index % firstNames.length] + ' ' + lastNames[(index + Math.floor(index / firstNames.length)) % lastNames.length],
    gender: index % 27 === 26 ? 'Other' : index % 2 === 0 ? 'Female' : 'Male',
    dob: (1970 + index % 45) + '-' + String(1 + index % 12).padStart(2, '0') + '-' + String(1 + index % 27).padStart(2, '0'),
    phone: String(9000000100 + index),
    address: (index + 12) + ', ' + ['Lotus Avenue', 'Lake View Road', 'Silver Oak Lane'][index % 3] + ', Pune',
    blood_group: bloodGroups[(index * 3 + Math.floor(index / 7)) % bloodGroups.length],
    registered_on: dateOffset(-200 + index)
  }));

  const medicines = [
    ['Paracetamol 500 mg', 12.5], ['Cetirizine 10 mg', 9], ['Vitamin D3 60,000 IU', 36],
    ['Pantoprazole 40 mg', 18], ['Amoxicillin 250 mg', 22], ['Oral Rehydration Salts', 19.5],
    ['Calcium + Vitamin D', 15], ['Saline Nasal Spray', 125], ['Hydrocortisone Cream', 158], ['Ibuprofen 200 mg', 11]
  ].map(([medicine_name, unit_price], index) => ({ medicine_id: index + 1, medicine_name, unit_price }));

  const appointments = [];
  const prescriptions = [];
  const prescriptionItems = [];
  const bills = [];
  const reasons = ['Follow-up consultation', 'Routine check-up', 'Specialist consultation', 'Review of symptoms', 'Review of prior treatment'];

  function addAppointment(appointment_date, patient_id, doctor_id, time_slot, status) {
    const appointment_id = appointments.length + 1;
    appointments.push({ appointment_id, patient_id, doctor_id, appointment_date, time_slot, status, reason: reasons[(patient_id + doctor_id) % reasons.length] });
    if (status !== 'Completed') return;
    const consultation_charge = doctors[doctor_id - 1].consultation_fee;
    let medicine_charge = 0;
    if (appointment_id % 4 !== 0) {
      const prescription_id = prescriptions.length + 1;
      prescriptions.push({ prescription_id, appointment_id, diagnosis: 'Clinical follow-up', issued_on: appointment_date });
      for (const offset of [0, 3]) {
        const medicine = medicines[(appointment_id + offset) % medicines.length];
        const quantity = 3 + appointment_id % 8;
        prescriptionItems.push({ prescription_id, medicine_id: medicine.medicine_id, quantity, dosage: 'As directed', days: 5 });
        medicine_charge += medicine.unit_price * quantity;
      }
    }
    const isPaid = appointment_id % 5 !== 0 && appointment_id % 11 !== 0;
    bills.push({
      bill_id: bills.length + 1, appointment_id, consultation_charge, medicine_charge,
      total_amount: consultation_charge + medicine_charge, payment_status: isPaid ? 'Paid' : 'Pending',
      payment_mode: isPaid ? ['Cash', 'Card', 'UPI'][appointment_id % 3] : null, bill_date: appointment_date
    });
  }

  for (let offset = 5; offset >= 0; offset -= 1) {
    const count = [14, 30, 22, 26, 15, 18][offset];
    for (let index = 0; index < count; index += 1) {
      const month = new Date();
      month.setDate(1);
      month.setMonth(month.getMonth() - offset);
      if (month.getMonth() === new Date().getMonth() && new Date().getDate() <= 2) month.setDate(1);
      else month.setDate(offset === 0 ? 1 + index % (new Date().getDate() - 1) : 2 + index % 20);
      const patient = (index * 11 + offset * 7) % 128 + 1;
      const doctor = index % doctors.length + 1;
      const slot = String(9 + Math.floor(index / doctors.length)).padStart(2, '0') + ':00';
      const status = index % 11 === 0 ? 'Cancelled' : index % 7 === 0 ? 'Scheduled' : 'Completed';
      addAppointment(localDate(month), patient, doctor, slot, status);
    }
  }

  for (let index = 0; index < 9; index += 1) {
    addAppointment(localDate(), index + 1, index + 1, ['09:05', '09:15', '09:30', '10:00', '10:30', '11:00', '11:30', '14:00', '14:30'][index],
      ['Completed', 'Completed', 'Scheduled', 'Scheduled', 'Cancelled', 'Scheduled', 'Scheduled', 'Scheduled', 'Scheduled'][index]);
  }
  for (let index = 0; index < 11; index += 1) {
    addAppointment(dateOffset(1 + index % 5), 13 + index, index + 1, '10:00', 'Scheduled');
  }

  return { patients, doctors, departments, medicines, appointments, prescriptions, prescriptionItems, bills };
}
