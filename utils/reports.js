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
    doc.font("Times-Bold").fontSize(20).text('User Appointment Report', { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).text(`Generated on: ${new Date().toLocaleDateString()}`, { align: 'right' });
    doc.moveDown(2);

    // Summary section
    doc.font("Times-Bold").fontSize(14).text('Appointment Summary:');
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
    doc.font("Times-Bold").fontSize(14).text('Your Appointments:');
    doc.moveDown();

    // Prepare table data
    const table = {
      headers: ['Salon', 'Date', 'Status'],
      rows: appointments.map((appointment) => {
        const salonName = appointment.salon ? appointment.salon.name : 'N/A';
        const dateTime = `${appointment.date}, ${appointment.time}`;
        const status = appointment.status;
        return [salonName, dateTime, status];
      })
    };

    // Manual table rendering
    const tableTop = doc.y;
    const columnWidths = [150, 200, 150];
    const rowHeight = 20;
    const tableWidth = columnWidths.reduce((a, b) => a + b, 0);

    // Draw header background
    doc.fillColor('lightblue').rect(50, tableTop, tableWidth, rowHeight).fill();
    doc.fillColor('black');

    // Draw header
    doc.font('Helvetica-Bold').fontSize(12);
    let x = 50;
    table.headers.forEach((header, i) => {
      doc.text(header, x, tableTop + 5, { width: columnWidths[i], align: 'center' });
      x += columnWidths[i];
    });

    // Draw header border
    doc.lineWidth(1.5);
    doc.moveTo(50, tableTop).lineTo(50 + tableWidth, tableTop).stroke();  // top border line
    doc.moveTo(50, tableTop + rowHeight).lineTo(50 + tableWidth, tableTop + rowHeight).stroke();

    // Draw rows
    doc.font('Helvetica').fontSize(10);
    let y = tableTop + rowHeight;
    table.rows.forEach((row) => {
      x = 50;
      row.forEach((cell, i) => {
        doc.text(cell, x, y + 5, { width: columnWidths[i], align: 'center' });
        x += columnWidths[i];
      });
      y += rowHeight;
      // Draw row border
      doc.moveTo(50, y).lineTo(50 + tableWidth, y).stroke();
    });

    // Draw vertical lines
    x = 50;
    columnWidths.forEach((width) => {
      doc.moveTo(x, tableTop).lineTo(x, y).stroke();
      x += width;
    });
    doc.moveTo(x, tableTop).lineTo(x, y).stroke();

    // Move cursor below table
    doc.y = y + 10;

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
    doc.font("Times-Bold").fontSize(20).text('Salon Owner Appointment Report', { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).text(`Generated on: ${new Date().toLocaleDateString()}`, { align: 'right' });
    doc.moveDown(2);

    // Summary section
    doc.font("Times-Bold").fontSize(14).text('Appointment Summary:', 50);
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

    doc.font("Times-Bold").fontSize(14).text('Appointments by Salon:', 50);
    doc.moveDown();
    Object.keys(salonMap).forEach(salonName => {
      doc.fontSize(12).text(`Salon: ${salonName} (${salonMap[salonName].length} appointments)`);
      doc.moveDown();
    });

    doc.moveDown(2);

    // List of recent appointments
    // doc.fontSize(14).text('Recent Appointments:');
    doc.font("Times-Bold").fontSize(14).text('Recent Appointments:', 50)
    doc.moveDown();

    // Prepare table data
    const table = {
      headers: ['Salon', 'Date', 'Status'],
      rows: appointments.slice(0, 10).map((appointment) => {
        const salonName = appointment.salon ? appointment.salon.name : 'N/A';
        const dateTime = `${appointment.date}, ${appointment.time}`;
        const status = appointment.status;
        return [salonName, dateTime, status];
      })
    };

    // Manual table rendering
    const tableTop = doc.y;
    const columnWidths = [150, 200, 150];
    const rowHeight = 20;
    const tableWidth = columnWidths.reduce((a, b) => a + b, 0);

    // Draw header background
    doc.fillColor('lightblue').rect(50, tableTop, tableWidth, rowHeight).fill();
    doc.fillColor('black');

    // Draw header
    doc.font('Helvetica-Bold').fontSize(12);
    let x = 50;
    table.headers.forEach((header, i) => {
      doc.text(header, x, tableTop + 5, { width: columnWidths[i], align: 'center' });
      x += columnWidths[i];
    });

    // Draw header border
    doc.lineWidth(1.5);
    doc.moveTo(50, tableTop).lineTo(50 + tableWidth, tableTop).stroke();  // top border line
    doc.moveTo(50, tableTop + rowHeight).lineTo(50 + tableWidth, tableTop + rowHeight).stroke();

    // Draw rows
    doc.font('Helvetica').fontSize(10);
    let y = tableTop + rowHeight;
    table.rows.forEach((row) => {
      x = 50;
      row.forEach((cell, i) => {
        doc.text(cell, x, y + 5, { width: columnWidths[i], align: 'center' });
        x += columnWidths[i];
      });
      y += rowHeight;
      // Draw row border
      doc.moveTo(50, y).lineTo(50 + tableWidth, y).stroke();
    });

    // Draw vertical lines
    x = 50;
    columnWidths.forEach((width) => {
      doc.moveTo(x, tableTop).lineTo(x, y).stroke();
      x += width;
    });
    doc.moveTo(x, tableTop).lineTo(x, y).stroke();

    // Move cursor below table
    doc.y = y + 10;
    doc.moveDown();

    // Customers visited section
    doc.font("Times-Bold").fontSize(14).text('Customers visited:', 50);
    doc.moveDown();

    // Extract unique customers
    const customerMap = {};
    appointments.forEach(a => {
      if (a.user && a.user.name && a.user.email) {
        const key = `${a.user.name}-${a.user.email}`;
        if (!customerMap[key]) {
          customerMap[key] = { name: a.user.name, email: a.user.email };
        }
      }
    });
    const customers = Object.values(customerMap);

    // Prepare table data for customers
    const customerTable = {
      headers: ['Name', 'Email'],
      rows: customers.map((customer) => [customer.name, customer.email])
    };

    // Manual table rendering for customers
    const customerTableTop = doc.y;
    const customerColumnWidths = [200, 300];
    const customerRowHeight = 20;
    const customerTableWidth = customerColumnWidths.reduce((a, b) => a + b, 0);

    // Draw header background
    doc.fillColor('lightblue').rect(50, customerTableTop, customerTableWidth, customerRowHeight).fill();
    doc.fillColor('black');

    // Draw header
    doc.font('Helvetica-Bold').fontSize(12);
    let cx = 50;
    customerTable.headers.forEach((header, i) => {
      doc.text(header, cx, customerTableTop + 5, { width: customerColumnWidths[i], align: 'center' });
      cx += customerColumnWidths[i];
    });

    // Draw header border
    doc.lineWidth(1.5);
    doc.moveTo(50, customerTableTop).lineTo(50 + customerTableWidth, customerTableTop).stroke();
    doc.moveTo(50, customerTableTop + customerRowHeight).lineTo(50 + customerTableWidth, customerTableTop + customerRowHeight).stroke();

    // Draw rows
    doc.font('Helvetica').fontSize(10);
    let cy = customerTableTop + customerRowHeight;
    customerTable.rows.forEach((row) => {
      cx = 50;
      row.forEach((cell, i) => {
        doc.text(cell, cx, cy + 5, { width: customerColumnWidths[i], align: 'center' });
        cx += customerColumnWidths[i];
      });
      cy += customerRowHeight;
      // Draw row border
      doc.moveTo(50, cy).lineTo(50 + customerTableWidth, cy).stroke();
    });

    // Draw vertical lines
    cx = 50;
    customerColumnWidths.forEach((width) => {
      doc.moveTo(cx, customerTableTop).lineTo(cx, cy).stroke();
      cx += width;
    });
    doc.moveTo(cx, customerTableTop).lineTo(cx, cy).stroke();

    // Move cursor below table
    doc.y = cy + 10;

    doc.end();
  } catch (error) {
    next(error);
  }
};
