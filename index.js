console.log("Starting server...");
const express = require("express");
const app = express();

const fs = require("fs");
const path = require("path");

const dotenv = require("dotenv");
const connectMongoDB = require("./config/mongodb-config");
const cors = require("cors");
const PDFDocument = require("pdfkit");
const ExcelJS = require("exceljs");
const AppointmentModel = require("./models/appointment-model");
dotenv.config();

connectMongoDB();

// Ensure uploads/avatars directory exists
const uploadsDir = path.join(__dirname, "uploads");
const avatarsDir = path.join(uploadsDir, "avatars");

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}
if (!fs.existsSync(avatarsDir)) {
  fs.mkdirSync(avatarsDir);
}

const userRoute = require("./routes/users-route");
const salonsRoute = require("./routes/salons-route");
const appointmentsRoute = require("./routes/appointments-route");
const dashboardRoute = require("./routes/dashboard-route");
var cookieParser = require('cookie-parser')
app.use(express.json()); // parse JSON data
app.use(cookieParser()) // allow node to parse cookies from the request
app.use("/uploads", express.static("uploads")); // serve static files from uploads directory

// allow CORS for all origins
app.use(
  cors({
    origin: "http://localhost:5173", // replace with your frontend URL
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  })
);
app.use("/api/users" , userRoute);
app.use("/api/salons", salonsRoute);
app.use("/api/appointments", appointmentsRoute);
app.use("/api/dashboard", dashboardRoute);

// PDF report endpoint
app.get("/api/pdf", async (req, res) => {
  try {
    const appointments = await AppointmentModel.find()
      .populate("user")
      .populate("salon")
      .sort({ createdAt: -1 });

    const doc = new PDFDocument();
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=report.pdf");
    doc.pipe(res);

    doc.fontSize(18).text("Salon Appointment Report", { align: "center" });
    doc.moveDown();

    appointments.forEach((a, idx) => {
      doc.fontSize(12).text(
        `${idx + 1}. ${a.user.name} booked ${a.salon.name} on ${a.date} | Status: ${a.status}`
      );
    });

    doc.end();
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// Excel report endpoint
app.get("/api/excel", async (req, res) => {
  try {
    const appointments = await AppointmentModel.find()
      .populate("user")
      .populate("salon")
      .sort({ createdAt: -1 });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Appointments");

    worksheet.addRow(["#", "Customer", "Salon", "Date", "Status"]);

    appointments.forEach((a, idx) => {
      worksheet.addRow([idx + 1, a.user.name, a.salon.name, a.date, a.status]);
    });

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", "attachment; filename=report.xlsx");

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

const port = process.env.PORT || 4000;

app.listen(port, () => {
  console.log(`Node.js + Express.js Server is running on port ${port}`);
});