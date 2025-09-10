const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: process.env.SMTP_PORT || 587,
  secure: process.env.SMTP_SECURE === "true", // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Verify transporter configuration (non-blocking)
transporter.verify((error, success) => {
  if (error) {
    console.warn("SMTP Transporter verification failed - emails may not send:", error.message);
  } else {
    console.log("SMTP Transporter is ready to send emails");
  }
});

async function sendAppointmentEmail(to, appointmentDetails) {
  const { userName, salonName, salonAddress, date, time, type, attachments } = appointmentDetails;

  let subject, body;

  if (type === "owner") {
    subject = "New Appointment Booked in Your Salon";
    body = `
      <h3>New Appointment Notification</h3>
      <p>Dear Salon Owner,</p>
      <p>User <strong>${userName}</strong> has booked an appointment in your salon <strong>${salonName}</strong>.</p>
      <ul>
        <li>Date: ${date}</li>
        <li>Time: ${time}</li>
        <li>Salon Address: ${salonAddress}</li>
      </ul>
      <p>Please prepare accordingly.</p>
    `;
  } else if (type === "owner-cancelled") {
    subject = "Appointment Cancelled";
    body = `
      <h3>Appointment Cancellation Notification</h3>
      <p>Dear Salon Owner,</p>
      <p>The appointment for user <strong>${userName}</strong> in your salon <strong>${salonName}</strong> has been cancelled.</p>
      <ul>
        <li>Date: ${date}</li>
        <li>Time: ${time}</li>
        <li>Salon Address: ${salonAddress}</li>
      </ul>
      <p>The slot is now available.</p>
    `;
  } else if (type === "cancelled") {
    subject = "Appointment Cancelled";
    body = `
      <h3>Your appointment has been cancelled</h3>
      <p>Dear ${userName},</p>
      <p>Your appointment at ${salonName} on ${date} at ${time} has been cancelled.</p>
      <p>We hope to see you again soon!</p>
    `;
  } else if (type === "monthly-report") {
    subject = "Monthly Appointment History Report";
    body = `
      <h3>Monthly Appointment History</h3>
      <p>Dear Salon Owner,</p>
      <p>Please find attached the monthly appointment history for your salon.</p>
    `;
  } else {
    subject = "New Appointment Confirmation";
    body = `
      <h3>Your appointment is confirmed!</h3>
      <p>Dear ${userName},</p>
      <p>Thank you for booking an appointment at ${salonName}.</p>
      <ul>
        <li>Date: ${date}</li>
        <li>Time: ${time}</li>
        <li>Salon Address: ${salonAddress}</li>
      </ul>
      <p>We look forward to seeing you!</p>
    `;
  }

  const mailOptions = {
    from: process.env.SMTP_FROM || '"Salon SPA" <noreply@salonspa.com>',
    to,
    subject,
    html: body,
    attachments: attachments || [],
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`Appointment email (${type || "confirmed"}) sent to ${to}, ID: ${info.messageId}`);
    return info;
  } catch (error) {
    console.error(`Failed to send appointment email to ${to}:`, error);
    throw error;
  }
}

async function sendPasswordResetEmail(to, resetToken) {
  const subject = "Password Reset Request";
  const resetLink = `${process.env.FRONTEND_URL || "http://localhost:3000"}/reset-password?token=${resetToken}`;
  const body = `
    <h3>Password Reset</h3>
    <p>You requested a password reset for your account.</p>
    <p>Click the link below to reset your password:</p>
    <a href="${resetLink}">Reset Password</a>
    <p>This link will expire in 1 hour.</p>
    <p>If you did not request this, please ignore this email.</p>
  `;

  const mailOptions = {
    from: process.env.SMTP_FROM || '"Salon SPA" <noreply@salonspa.com>',
    to,
    subject,
    html: body,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`Password reset email sent to ${to}, ID: ${info.messageId}`);
    return info;
  } catch (error) {
    console.error(`Failed to send password reset email to ${to}:`, error);
    throw error;
  }
}

module.exports = { sendAppointmentEmail, sendPasswordResetEmail };
