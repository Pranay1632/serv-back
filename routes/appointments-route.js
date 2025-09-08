const router = require("express").Router();
const AppointmentModel = require("../models/appointment-model");
const middleware = require("../middleware/index");
const SalonModel = require("../models/salon-model");
const UserModel = require("../models/user-model");
const { sendAppointmentEmail } = require("../utils/email");
const { generateAppointmentsCSV } = require("../utils/csv-generator");

router.post("/book-appointment", middleware, async (req, res) => {
  try {
    const appointment = await AppointmentModel.create(req.body);

    // Fetch user and salon details for email
    const user = await UserModel.findById(appointment.user);
    const salon = await SalonModel.findById(appointment.salon);

    // Prepare appointment details for email
    const appointmentDetails = {
      userName: user.name,
      salonName: salon.name,
      salonAddress: salon.address,
      date: appointment.date,
      time: appointment.time,
      type: "confirmed",
    };

    // Send confirmation email to user
    try {
      await sendAppointmentEmail(user.email, appointmentDetails);
    } catch (emailError) {
      console.error("Error sending appointment confirmation email:", emailError);
      // Do not fail the booking if email sending fails
    }

    // Send monthly appointment history to salon owner
    try {
      // Get current month and year
      const now = new Date();
      const currentMonth = now.getMonth() + 1; // getMonth() returns 0-11
      const currentYear = now.getFullYear();

      // Query appointments for the current month
      const monthlyAppointments = await AppointmentModel.find({
        owner: appointment.owner,
        date: {
          $regex: new RegExp(`^${currentYear}-${String(currentMonth).padStart(2, '0')}`)
        }
      })
      .populate("user")
      .populate("salon")
      .sort({ createdAt: -1 });

      // Generate CSV from monthly appointments
      const csvContent = generateAppointmentsCSV(monthlyAppointments);

      // Get owner details
      const owner = await UserModel.findById(appointment.owner);

      // Prepare email details for owner
      const ownerEmailDetails = {
        userName: user.name,
        salonName: salon.name,
        salonAddress: salon.address,
        date: appointment.date,
        time: appointment.time,
        type: "monthly-report",
        attachments: [{
          filename: `monthly-appointments-${currentYear}-${String(currentMonth).padStart(2, '0')}.csv`,
          content: csvContent,
          contentType: 'text/csv'
        }]
      };

      // Send monthly report email to owner
      await sendAppointmentEmail(owner.email, ownerEmailDetails);
    } catch (emailError) {
      console.error("Error sending monthly report email to owner:", emailError);
      // Do not fail the booking if email sending fails
    }

    return res.status(200).json({
      success: true,
      message: "Appointment booked successfully",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.get("/get-appointments-by-user", middleware, async (req, res) => {
  try {
    const userId = req.userId;
    const appointments = await AppointmentModel.find({ user: userId })
      .populate("salon")
      .sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      data: appointments,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.post("/get-salon-availability", middleware, async (req, res) => {
  try {
    const { salonId, date, time } = req.body;
    const salonData = await SalonModel.findById(salonId);
    if (!salonData) {
      return res
        .status(404)
        .json({ success: false, message: "Salon not found" });
    }

    const appointmentsBookedInGivenDateTime = await AppointmentModel.find({
      salon: salonId,
      date: date,
      time: time,
      status: "booked",
    });

    if (
      appointmentsBookedInGivenDateTime.length >= salonData.maxBookingsPerSlot
    ) {
      return res.status(200).json({
        success: false,
        message: "No slots available for the selected date and time",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Slots available for the selected date and time",
      data:
        salonData.maxBookingsPerSlot - appointmentsBookedInGivenDateTime.length,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.put("/update-appointment/:id", middleware, async (req, res) => {
  try {
    const appointmentId = req.params.id;
    const updateData = req.body;

    // Check if this is a cancellation
    const isCancellation = updateData.status === "cancelled";

    const appointment = await AppointmentModel.findByIdAndUpdate(appointmentId, updateData, { new: true });

    if (isCancellation) {
      // Fetch user and salon details for email
      const user = await UserModel.findById(appointment.user);
      const salon = await SalonModel.findById(appointment.salon);

      // Prepare cancellation details for email
      const cancellationDetails = {
        userName: user.name,
        salonName: salon.name,
        salonAddress: salon.address,
        date: appointment.date,
        time: appointment.time,
        type: "cancelled",
      };

      // Send cancellation email to user
      try {
        await sendAppointmentEmail(user.email, cancellationDetails);
      } catch (emailError) {
        console.error("Error sending appointment cancellation email:", emailError);
        // Do not fail the cancellation if email sending fails
      }

      // Send updated monthly appointment history to salon owner
      try {
        // Get current month and year
        const now = new Date();
        const currentMonth = now.getMonth() + 1; // getMonth() returns 0-11
        const currentYear = now.getFullYear();

        // Query appointments for the current month
        const monthlyAppointments = await AppointmentModel.find({
          owner: appointment.owner,
          date: {
            $regex: new RegExp(`^${currentYear}-${String(currentMonth).padStart(2, '0')}`)
          }
        })
        .populate("user")
        .populate("salon")
        .sort({ createdAt: -1 });

        // Generate CSV from monthly appointments
        const csvContent = generateAppointmentsCSV(monthlyAppointments);

        // Get owner details
        const owner = await UserModel.findById(appointment.owner);

        // Prepare email details for owner
        const ownerEmailDetails = {
          userName: user.name,
          salonName: salon.name,
          salonAddress: salon.address,
          date: appointment.date,
          time: appointment.time,
          type: "monthly-report",
          attachments: [{
            filename: `monthly-appointments-${currentYear}-${String(currentMonth).padStart(2, '0')}.csv`,
            content: csvContent,
            contentType: 'text/csv'
          }]
        };

        // Send monthly report email to owner
        await sendAppointmentEmail(owner.email, ownerEmailDetails);
      } catch (emailError) {
        console.error("Error sending monthly report email to owner:", emailError);
        // Do not fail the cancellation if email sending fails
      }
    }

    return res.status(200).json({
      success: true,
      message: "Appointment updated successfully",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.get("/get-appointments-by-owner", middleware, async (req, res) => {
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
      .populate("user")
      .populate("salon")
      .sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      data: appointments,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.get("/get-unique-customers", middleware, async (req, res) => {
  try {
    const ownerId = req.userId;
    const appointments = await AppointmentModel.find({ owner: ownerId })
      .populate("user")
      .sort({ createdAt: -1 });

    const uniqueCustomers = [];
    appointments.forEach((appointment) => {
      if (
        !uniqueCustomers.some(
          (cus) => cus._id.toString() === appointment.user._id.toString()
        )
      ) {
        uniqueCustomers.push(appointment.user);
      }
    });

    return res.status(200).json({
      success: true,
      data: uniqueCustomers,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;