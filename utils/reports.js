import PDFDocument from 'pdfkit';
import AppointmentModel from '../models/appointment-model.js';

export const generateUserAppointmentReport = async (req, res, next) => {
  try {
    const userId = req.userId;

    // Fetch user's appointments
    const appointments = await AppointmentModel.find({ user: userId })
      .populate('salon')
      .sort({ createdAt: -1 });

    // Create PDF document
    const doc = new PDFDocument();
    const buffers = [];

    doc.on('data', buffers.push.bind(buffers));
    doc.on('end', () => {
      const pdfData = Buffer.concat(buffers);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename=user-appointment-report.pdf');
      res.send(pdfData);
    });

    // Add content to PDF
    doc.fontSize(20).text('User Appointment Report', { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).text(`Generated on: ${new Date().toLocaleDateString()}`, { align: 'right' });
    doc.moveDown(2);

    // Summary section
    doc.fontSize(14).text('Appointment Summary:');
    doc.moveDown();
    doc.fontSize(12).text(`Total Appointments: ${appointments.length}`);
    const bookedCount = appointments.filter(a => a.status === 'booked').length;
    const completedCount = appointments.filter(a => a.status === 'completed').length;
    const cancelledCount = appointments.filter(a => a.status === 'cancelled').length;
    doc.text(`Booked: ${bookedCount}`);
    doc.text(`Completed: ${completedCount}`);
    doc.text(`Cancelled: ${cancelledCount}`);
    doc.moveDown(2);

    // List of appointments
    doc.fontSize(14).text('Your Appointments:');
    doc.moveDown();

    appointments.forEach((appointment, index) => {
      doc.fontSize(12).text(`${index + 1}. Salon: ${appointment.salon ? appointment.salon.name : 'N/A'}`);
      doc.text(`   Date: ${appointment.date}, Time: ${appointment.time}`);
      doc.text(`   Status: ${appointment.status}`);
      doc.moveDown();
    });

    doc.end();
  } catch (error) {
    next(error);
  }
};

export const generateOwnerAppointmentReport = async (req, res, next) => {
  try {
    const ownerId = req.userId;

    // Fetch appointments for owner's salons
    const appointments = await AppointmentModel.find({ owner: ownerId })
      .populate('user')
      .populate('salon')
      .sort({ createdAt: -1 });

    // Create PDF document
    const doc = new PDFDocument();
    const buffers = [];

    doc.on('data', buffers.push.bind(buffers));
    doc.on('end', () => {
      const pdfData = Buffer.concat(buffers);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename=owner-appointment-report.pdf');
      res.send(pdfData);
    });

    // Add content to PDF
    doc.fontSize(20).text('Salon Owner Appointment Report', { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).text(`Generated on: ${new Date().toLocaleDateString()}`, { align: 'right' });
    doc.moveDown(2);

    // Summary section
    doc.fontSize(14).text('Appointment Summary:');
    doc.moveDown();
    doc.fontSize(12).text(`Total Appointments: ${appointments.length}`);
    const bookedCount = appointments.filter(a => a.status === 'booked').length;
    const completedCount = appointments.filter(a => a.status === 'completed').length;
    const cancelledCount = appointments.filter(a => a.status === 'cancelled').length;
    doc.text(`Booked: ${bookedCount}`);
    doc.text(`Completed: ${completedCount}`);
    doc.text(`Cancelled: ${cancelledCount}`);
    doc.moveDown();

    // Group by salon
    const salonMap = {};
    appointments.forEach(a => {
      const salonName = a.salon ? a.salon.name : 'Unknown Salon';
      if (!salonMap[salonName]) salonMap[salonName] = [];
      salonMap[salonName].push(a);
    });

    doc.fontSize(14).text('Appointments by Salon:');
    doc.moveDown();
    Object.keys(salonMap).forEach(salonName => {
      doc.fontSize(12).text(`Salon: ${salonName} (${salonMap[salonName].length} appointments)`);
      doc.moveDown();
    });

    doc.moveDown(2);

    // List of recent appointments
    doc.fontSize(14).text('Recent Appointments:');
    doc.moveDown();

    appointments.slice(0, 10).forEach((appointment, index) => {
      doc.fontSize(12).text(`${index + 1}. Customer: ${appointment.user ? appointment.user.name : 'N/A'}`);
      doc.text(`   Salon: ${appointment.salon ? appointment.salon.name : 'N/A'}`);
      doc.text(`   Date: ${appointment.date}, Time: ${appointment.time}`);
      doc.text(`   Status: ${appointment.status}`);
      doc.moveDown();
    });

    doc.end();
  } catch (error) {
    next(error);
  }
};
