const AppointmentModel = require("../models/appointment-model");

async function getAppointmentsForReport() {
  return await AppointmentModel.find()
    .populate("user")
    .populate("salon")
    .sort({ createdAt: -1 });
}

module.exports = { getAppointmentsForReport };