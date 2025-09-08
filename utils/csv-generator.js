const { Parser } = require('json2csv');

/**
 * Generates CSV content from appointment data
 * @param {Array} appointments - Array of appointment objects
 * @returns {string} CSV content as string
 */
function generateAppointmentsCSV(appointments) {
  try {
    // Define the fields for the CSV
    const fields = [
      'date',
      'time',
      'userName',
      'userEmail',
      'salonName',
      'salonAddress',
      'status'
    ];

    // Transform appointment data to match CSV fields
    const csvData = appointments.map(appointment => ({
      date: appointment.date,
      time: appointment.time,
      userName: appointment.user ? appointment.user.name : 'N/A',
      userEmail: appointment.user ? appointment.user.email : 'N/A',
      salonName: appointment.salon ? appointment.salon.name : 'N/A',
      salonAddress: appointment.salon ? appointment.salon.address : 'N/A',
      status: appointment.status
    }));

    // Create CSV parser
    const json2csvParser = new Parser({ fields });
    const csv = json2csvParser.parse(csvData);

    return csv;
  } catch (error) {
    console.error('Error generating CSV:', error);
    throw error;
  }
}

module.exports = { generateAppointmentsCSV };