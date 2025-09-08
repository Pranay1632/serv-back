const router = require("express").Router();
const AppointmentModel = require("../models/appointment-model");
const UserModel = require("../models/user-model");
const middleware = require("../middleware/index");
const dayjs = require("dayjs");
// const PDFDocument = require("pdfkit");
// const ExcelJS = require("exceljs");
// const { getAppointmentsForReport } = require("../utils/report-helper");
const { generateUserAppointmentReport, generateOwnerAppointmentReport } = require("../utils/reports");


router.get("/user-appointments", middleware, async (req, res) => {
  try {
    const userId = req.userId;
    const appointments = await AppointmentModel.find({ user: userId })
      .populate("salon")
      .sort({ createdAt: -1 });

    const previousVisits = appointments
      .filter((appointment) => appointment.status === "completed")
      .sort((a, b) => dayjs(b.date).diff(dayjs(a.date)))
      .map((appointment) => ({
        salonName: appointment.salon.name,
        date: appointment.date,
        time: appointment.time,
      }));

    const resultData = {
      totalAppointments: appointments.length,
      upcomingAppointments: appointments.filter(
        (appointment) =>
          dayjs(appointment.date).isAfter(dayjs()) &&
          appointment.status !== "cancelled"
      ).length,
      completedAppointments: appointments.filter(
        (appointment) => appointment.status === "completed"
      ).length,
      cancelledAppointments: appointments.filter(
        (appointment) => appointment.status === "cancelled"
      ).length,
      previousVisits,
    };

    return res.status(200).json({
      success: true,
      data: resultData,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.get("/owner-appointments", middleware, async (req, res) => {
  try {
    const userId = req.userId;
    const queryParams = req.query;
    let filter = {};
    if (queryParams.salonId && queryParams.salonId !== "all") {
      filter.salon = queryParams.salonId;
    }

    if (queryParams.date) {
      filter.date = queryParams.date;
    }
    const appointments = await AppointmentModel.find({
      owner: userId,
      ...filter,
    })
      .populate("user")
      .populate("salon")
      .sort({ createdAt: -1 });

    const resultData = {
      totalAppointments: appointments.length,
      upcomingAppointments: appointments.filter(
        (appointment) =>
          dayjs(appointment.date).isAfter(dayjs()) &&
          appointment.status !== "cancelled"
      ).length,
      completedAppointments: appointments.filter(
        (appointment) => appointment.status === "completed"
      ).length,
      cancelledAppointments: appointments.filter(
        (appointment) => appointment.status === "cancelled"
      ).length,
    };

    return res.status(200).json({
      success: true,
      data: resultData,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// // 📌 PDF report
// router.get("/pdf", async (req, res) => {
//   try {
//     const appointments = await getAppointmentsForReport();

//     const doc = new PDFDocument();
//     res.setHeader("Content-Type", "application/pdf");
//     res.setHeader("Content-Disposition", "attachment; filename=report.pdf");
//     doc.pipe(res);

//     doc.fontSize(18).text("Salon Appointment Report", { align: "center" });
//     doc.moveDown();

//     appointments.forEach((a, idx) => {
//       doc.fontSize(12).text(
//         `${idx + 1}. ${a.user.name} booked ${a.salon.name} on ${a.date} | Status: ${a.status}`
//       );
//     });

//     doc.end();
//   } catch (error) {
//     return res.status(500).json({ success: false, message: error.message });
//   }
// });

// // 📌 Excel report
// router.get("/excel", async (req, res) => {
//   try {
//     const appointments = await getAppointmentsForReport();

//     const workbook = new ExcelJS.Workbook();
//     const worksheet = workbook.addWorksheet("Appointments");

//     worksheet.addRow(["#", "Customer", "Salon", "Date", "Status"]);

//     appointments.forEach((a, idx) => {
//       worksheet.addRow([idx + 1, a.user.name, a.salon.name, a.date, a.status]);
//     });

//     res.setHeader(
//       "Content-Type",
//       "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
//     );
//     res.setHeader("Content-Disposition", "attachment; filename=report.xlsx");

//     await workbook.xlsx.write(res);
//     res.end();
//   } catch (error) {
//     return res.status(500).json({ success: false, message: error.message });
//   }
// });

// 📌 User Report
router.get("/reports/user", middleware, generateUserAppointmentReport);

// 📌 Owner Report
router.get("/reports/owner", middleware, generateOwnerAppointmentReport);

module.exports = router;
