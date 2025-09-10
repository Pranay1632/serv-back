const router = require("express").Router();
const UserModel = require("../models/user-model");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const middleware = require("../middleware/index");
const multer = require("multer");
const path = require("path");
const crypto = require("crypto");
const { sendPasswordResetEmail } = require("../utils/email");

// Configure multer for avatar uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/avatars/");
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"), false);
    }
  },
});

router.post("/register", async (req, res) => {
  try {
    // Check if user already exists , if yes then return error
    const existingUser = await UserModel.findOne({ email: req.body.email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User already exists",
      });
    }

    // hash the password
    const hashedPassword = await bcrypt.hash(req.body.password, 10);
    req.body.password = hashedPassword;

    // Create a new user
    await UserModel.create(req.body);
    return res.status(201).json({
      success: true,
      message: "User registered successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

router.post("/login", async (req, res) => {
  try {
    // step 1: find user by email , if not found then return error
    const user = await UserModel.findOne({ email: req.body.email });
    if (!user) {
      return res.status(400).json({
        success: false,
        message: "User not found",
      });
    }

    // step 2: compare the password with the hashed password in the database
    const isPasswordValid = await bcrypt.compare(
      req.body.password,
      user.password
    );
    if (!isPasswordValid) {
      return res.status(400).json({
        success: false,
        message: "Invalid password",
      });
    }

    // step 3 : check if user role is equal to required role
    if (user.role !== req.body.role) {
      return res.status(403).json({
        success: false,
        message: `You do not have ${req.body.role} access`,
      });
    }

    //     // step 3: if password matches, return success response with jwt token
    //     const token = jwt.sign(
    //       { userId: user._id, email: user.email },
    //       process.env.JWT_SECRET,
    //       { expiresIn: "1d" }
    //     );

    //     return res.status(200).json({
    //       success: true,
    //       message: "User logged in successfully",
    //       data: token,
    //       role: user.role,
    //     });
    //   } catch (error) {
    //     return res.status(500).json({
    //       success: false,
    //       message: error.message,
    //     });
    //   }
    // });

    // step 3: if password matches, return success response with jwt token
    const token = jwt.sign(
      { userId: user._id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    // ADD THIS LINE: Set the token as an HTTP cookie
    res.cookie('token', token, {
      httpOnly: false,  // Allow client-side access
      secure: false,    // Set to true in production with HTTPS
      sameSite: 'lax'   // CSRF protection
    });

    return res.status(200).json({
      success: true,
      message: "User logged in successfully",
      data: token,
      role: user.role,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

router.get("/get-logged-in-user", middleware, async (req, res) => {
  try {
    const userId = req.userId;
    const user = await UserModel.findById(userId).select("-password");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User fetched successfully",
      data: user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// Route to upload/set avatar
router.post("/upload-avatar", middleware, upload.single("avatar"), async (req, res) => {
  try {
    console.log("Upload avatar request received");
    console.log("User ID:", req.userId);
    console.log("Uploaded file:", req.file);

    const userId = req.userId;

    if (!req.file) {
      console.log("No file uploaded");
      return res.status(400).json({
        success: false,
        message: "No file uploaded",
      });
    }

    // Construct the avatar URL (assuming server serves static files from uploads/avatars/)
    const avatarUrl = `${req.protocol}://${req.get("host")}/uploads/avatars/${req.file.filename}`;

    console.log("Updating user avatar for userId:", userId);
    // Update user's avatar
    const updatedUser = await UserModel.findByIdAndUpdate(
      userId,
      { avatar: avatarUrl },
      { new: true }
    ).select("-password");

    if (!updatedUser) {
      console.log("User not found for userId:", userId);
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    console.log("Avatar updated successfully");
    return res.status(200).json({
      success: true,
      message: "Avatar updated successfully",
      data: updatedUser,
      avatarUrl: avatarUrl,
    });
  } catch (error) {
    console.error("Error in upload-avatar:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

router.post("/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    const user = await UserModel.findOne({ email });
    if (!user) {
      return res.status(400).json({
        success: false,
        message: "User not found",
      });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString("hex");
    const resetTokenExpiry = new Date(Date.now() + 3600000); // 1 hour

    // Update user with reset token
    user.resetToken = resetToken;
    user.resetTokenExpiry = resetTokenExpiry;
    await user.save();

    // Send reset email
    await sendPasswordResetEmail(email, resetToken);

    return res.status(200).json({
      success: true,
      message: "Password reset email sent",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// Optional: Pixabay API integration (requires API key)
// Uncomment and add axios dependency if using Pixabay API
/*
const axios = require("axios");

router.post("/upload-avatar-pixabay", middleware, async (req, res) => {
  try {
    const userId = req.userId;
    const { imageId } = req.body; // Pixabay image ID

    if (!imageId) {
      return res.status(400).json({
        success: false,
        message: "Image ID is required",
      });
    }

    // Fetch image from Pixabay API
    const pixabayApiKey = process.env.PIXABAY_API_KEY;
    const response = await axios.get(`https://pixabay.com/api/?key=${pixabayApiKey}&id=${imageId}`);

    if (response.data.hits.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Image not found on Pixabay",
      });
    }

    const imageUrl = response.data.hits[0].webformatURL;

    // Update user's avatar
    const updatedUser = await UserModel.findByIdAndUpdate(
      userId,
      { avatar: imageUrl },
      { new: true }
    ).select("-password");

    return res.status(200).json({
      success: true,
      message: "Avatar updated successfully",
      data: updatedUser,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});
*/

module.exports = router;
