const User = require('../model/user');
const Product = require('../model/product');
const Order = require('../model/order');
const Cart = require('../model/Cart');
const userSchema = require('../validations/registrationValidation');
const editProfileSchema = require('../validations/editProfileValidation');
const nodemailer = require('nodemailer');
const bcrypt = require('bcrypt');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

function isJsonRequest(req) {
  return (
    req.originalUrl.startsWith('/api') ||
    req.xhr ||
    (req.headers.accept && req.headers.accept.includes('application/json'))
  );
}

function sanitizeUser(user) {
  return {
    _id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    permissions: user.permissions || [],
    isBlocked: !!user.isBlocked,
    createdAt: user.createdAt
  };
}

// ================= REGISTER =================
async function showRegister(req, res) {
  try {
    if (req.session.user) return res.redirect('/');
    res.render('register', { layout: false, title: 'Register', errorMessage: null, old: null });
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
}

async function sendRegisterOtp(req, res) {
  try {
    const { email, name } = req.body;
    const { error } = userSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Email is already registered.' });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpiry = Date.now() + 600000; // 10 minutes

    req.session.registerTemp = {
      name: req.body.name.trim(),
      email: normalizedEmail,
      phone: req.body.phone.trim(),
      password: req.body.password,
      role: 'user',
      otp,
      otpExpiry
    };

    const mailOptions = {
      from: `"Nexus Hub" <${process.env.EMAIL_USER}>`,
      to: normalizedEmail,
      subject: 'Verify Your Account - Nexus Hub',
      html: `
        <div style="background-color: #f1f5f9; padding: 20px 10px; font-family: 'Segoe UI', Tahoma, sans-serif;">
          <div style="max-width: 500px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
            <div style="background: linear-gradient(135deg, #6366f1, #8b5cf6); padding: 25px 20px; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 22px;">Nexus Hub</h1>
            </div>
            <div style="padding: 25px 20px; color: #1e293b; line-height: 1.5;">
              <h2 style="margin-top: 0; color: #0f172a; font-size: 18px;">Verify Your Email</h2>
              <p style="font-size: 14px; margin-bottom: 20px;">Welcome, <strong>${name}</strong>! Use the code below to complete your registration:</p>
              <div style="background: #f8fafc; border: 1px dashed #6366f1; border-radius: 10px; padding: 20px; text-align: center; margin-bottom: 20px;">
                <span style="font-size: 32px; font-weight: 800; color: #6366f1; letter-spacing: 6px;">${otp}</span>
              </div>
              <p style="font-size: 12px; color: #64748b; text-align: center; margin-bottom: 0;">Valid for 10 minutes. If this wasn't you, ignore this email.</p>
            </div>
          </div>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    res.json({ success: true, message: 'Verification OTP sent to your email!', email: normalizedEmail });
  } catch (err) {
    console.error('Register OTP error:', err);
    res.status(500).json({ success: false, message: 'Error sending verification email. Please verify email configuration or try again.' });
  }
}

async function resendRegisterOtp(req, res) {
  try {
    const temp = req.session.registerTemp;
    if (!temp) {
      return res.status(400).json({ success: false, message: 'Registration session expired. Please register again.' });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    req.session.registerTemp.otp = otp;
    req.session.registerTemp.otpExpiry = Date.now() + 600000;

    await transporter.sendMail({
      from: `"Nexus Hub" <${process.env.EMAIL_USER}>`,
      to: temp.email,
      subject: 'New Verification Code - Nexus Hub',
      html: `
        <div style="background-color: #f1f5f9; padding: 20px 10px; font-family: 'Segoe UI', Tahoma, sans-serif;">
          <div style="max-width: 500px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #6366f1, #8b5cf6); padding: 25px 20px; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 22px;">Nexus Hub</h1>
            </div>
            <div style="padding: 25px 20px; color: #1e293b;">
              <p>Here is your new verification code:</p>
              <div style="background: #f8fafc; border: 1px dashed #6366f1; border-radius: 10px; padding: 20px; text-align: center; margin: 20px 0;">
                <span style="font-size: 32px; font-weight: 800; color: #6366f1; letter-spacing: 6px;">${otp}</span>
              </div>
            </div>
          </div>
        </div>
      `
    });

    res.json({ success: true, message: 'New OTP sent successfully!' });
  } catch (err) {
    console.error('Resend register OTP error:', err);
    res.status(500).json({ success: false, message: 'Failed to resend OTP.' });
  }
}

async function verifyRegisterOtp(req, res) {
  try {
    const { otp } = req.body;
    const temp = req.session.registerTemp;

    if (!temp) {
      return res.status(400).json({ success: false, message: 'Session expired. Please register again.' });
    }

    if (!otp || otp.trim() !== temp.otp || Date.now() > temp.otpExpiry) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP.' });
    }

    const existing = await User.findOne({ email: temp.email });
    if (existing) {
      req.session.registerTemp = null;
      return res.status(400).json({ success: false, message: 'Email already registered. Please log in.' });
    }

    const hashedPassword = await bcrypt.hash(temp.password, 10);
    const createdUser = await User.create({
      name: temp.name,
      email: temp.email,
      phone: temp.phone,
      password: hashedPassword,
      role: 'user'
    });

    req.session.registerTemp = null;
    req.session.user = sanitizeUser(createdUser);

    res.json({
      success: true,
      message: 'Account verified and created successfully!',
      user: req.session.user
    });
  } catch (err) {
    console.error('Verify register OTP error:', err);
    res.status(500).json({ success: false, message: 'Error creating account.' });
  }
}

// ================= LOGIN =================
async function showlogin(req, res) {
  try {
    if (req.session.user) return res.redirect('/');
    const messages = {
      error: (res.locals && res.locals.error && res.locals.error.length) ? res.locals.error : (req.flash('error') || []),
      success: (res.locals && res.locals.success && res.locals.success.length)
        ? res.locals.success
        : (req.query.success ? [req.query.success] : (req.flash('success') || []))
    };
    res.render('login', { error: null, layout: false, title: 'Login', activePage: 'login', messages });
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
}

async function userLogin(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    if (user.isBlocked) {
      return res.status(403).json({
        success: false,
        message: `Your account has been suspended. Reason: ${user.blockReason || 'Policy violation'}`
      });
    }

    req.session.user = sanitizeUser(user);
    const cart = await Cart.findOne({ userId: user._id });
    const cartCount = cart ? cart.items.reduce((acc, item) => acc + (item.quantity || 0), 0) : 0;

    res.json({ success: true, user: req.session.user, cartCount });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
}

// ================= LOGOUT =================
async function userLogout(req, res) {
  try {
    req.session.destroy(err => {
      if (err) {
        console.error(err);
        return res.status(500).json({ success: false, message: 'Failed to log out' });
      }
      res.clearCookie('connect.sid');
      res.json({ success: true, message: 'Logged out successfully' });
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
}

// ================= CURRENT USER =================
async function getCurrentUser(req, res) {
  try {
    if (!req.session || !req.session.user) {
      return res.status(401).json({ success: false, message: 'Not authenticated' });
    }
    const freshUser = await User.findById(req.session.user._id).lean();
    if (!freshUser || freshUser.isBlocked) {
      req.session.destroy(() => {});
      return res.status(401).json({ success: false, message: 'Session invalid or account suspended' });
    }

    const sanitized = sanitizeUser(freshUser);
    req.session.user = sanitized;

    const cart = await Cart.findOne({ userId: freshUser._id });
    const cartCount = cart ? cart.items.reduce((acc, item) => acc + (item.quantity || 0), 0) : 0;

    return res.json({ success: true, user: sanitized, cartCount });
  } catch (err) {
    console.error('Get current user error:', err);
    return res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
}

// ================= FORGOT PASSWORD =================
async function showForgotPassword(req, res) {
  try {
    res.render('forgot-password', { layout: false, title: 'Forgot Password', errorMessage: null });
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
}

async function handleForgotPassword(req, res) {
  const { email } = req.body;
  try {
    if (!email) {
      if (isJsonRequest(req)) return res.status(400).json({ success: false, message: 'Email is required.' });
      return res.render('forgot-password', { layout: false, title: 'Forgot Password', errorMessage: 'Email is required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      if (isJsonRequest(req)) {
        return res.status(404).json({ success: false, message: 'This email is not registered.' });
      }
      return res.render('forgot-password', { layout: false, title: 'Forgot Password', errorMessage: 'This email is not registered.' });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    req.session.resetEmail = normalizedEmail;
    req.session.resetOtp = otp;
    req.session.resetOtpExpiry = Date.now() + 10 * 60 * 1000;
    req.session.resetOtpVerified = false;

    await transporter.sendMail({
      from: `"Nexus Hub Security" <${process.env.EMAIL_USER}>`,
      to: normalizedEmail,
      subject: 'Password Reset Verification - Nexus Hub',
      html: `
        <div style="background-color: #f1f5f9; padding: 20px 10px; font-family: 'Segoe UI', Tahoma, sans-serif;">
          <div style="max-width: 500px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #6366f1, #8b5cf6); padding: 25px 20px; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 20px;">Security Verification</h1>
            </div>
            <div style="padding: 25px 20px; color: #1e293b;">
              <h2 style="margin-top: 0; color: #0f172a; font-size: 17px;">Reset Your Password</h2>
              <p style="font-size: 14px; margin-bottom: 20px;">Use the secure code below to proceed with your password reset:</p>
              <div style="background: #f8fafc; border: 1px dashed #6366f1; border-radius: 10px; padding: 20px; text-align: center; margin-bottom: 20px;">
                <span style="font-size: 32px; font-weight: 800; color: #6366f1; letter-spacing: 6px;">${otp}</span>
              </div>
              <p style="font-size: 12px; color: #64748b; text-align: center; margin-bottom: 0;">Expiring in 10 minutes.</p>
            </div>
          </div>
        </div>
      `
    });

    if (isJsonRequest(req)) {
      return res.json({ success: true, message: 'Password reset OTP sent to your email!', email: normalizedEmail });
    }
    res.redirect('/verify-otp');
  } catch (error) {
    console.error('Forgot password error:', error);
    if (isJsonRequest(req)) {
      return res.status(500).json({ success: false, message: 'Could not send reset email. Please try again.' });
    }
    res.render('forgot-password', { layout: false, title: 'Forgot Password', errorMessage: 'Something went wrong. Try again.' });
  }
}

async function resendForgotPasswordOtp(req, res) {
  try {
    const email = req.session.resetEmail;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Session expired. Please start again.' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ success: false, message: 'User not found.' });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    req.session.resetOtp = otp;
    req.session.resetOtpExpiry = Date.now() + 10 * 60 * 1000;

    await transporter.sendMail({
      from: `"Nexus Hub Security" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'New Password Reset OTP - Nexus Hub',
      html: `
        <div style="background-color: #f1f5f9; padding: 20px 10px; font-family: 'Segoe UI', Tahoma, sans-serif;">
          <div style="max-width: 500px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #6366f1, #8b5cf6); padding: 25px 20px; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 20px;">Nexus Hub</h1>
            </div>
            <div style="padding: 25px 20px; color: #1e293b;">
              <p>Here is your new password reset verification code:</p>
              <div style="background: #f8fafc; border: 1px dashed #6366f1; border-radius: 10px; padding: 20px; text-align: center; margin: 20px 0;">
                <span style="font-size: 32px; font-weight: 800; color: #6366f1; letter-spacing: 6px;">${otp}</span>
              </div>
            </div>
          </div>
        </div>
      `
    });

    res.json({ success: true, message: 'OTP resent successfully!' });
  } catch (error) {
    console.error('Resend forgot OTP error:', error);
    res.status(500).json({ success: false, message: 'Error resending OTP.' });
  }
}

// ================= VERIFY OTP =================
async function showVerifyOtp(req, res) {
  try {
    res.render('verify-otp', { layout: false, title: 'Verify OTP', errorMessage: null });
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
}

async function handleVerifyOtp(req, res) {
  const { otp } = req.body;
  if (otp && otp.trim() === req.session.resetOtp && Date.now() < req.session.resetOtpExpiry) {
    req.session.resetOtpVerified = true;
    return res.json({ success: true, redirectUrl: '/reset-password', message: 'OTP verified!' });
  }
  res.status(400).json({ success: false, message: 'Invalid or expired OTP.' });
}

// ================= RESET PASSWORD =================
async function showResetPassword(req, res) {
  try {
    res.render('reset-password', { layout: false, title: 'Reset Password', errorMessage: null });
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
}

async function handleResetPassword(req, res) {
  const { password, confirmPassword } = req.body;
  const email = req.session.resetEmail;

  try {
    if (!email || !req.session.resetOtpVerified) {
      if (isJsonRequest(req)) {
        return res.status(400).json({ success: false, message: 'Reset session expired. Please request a new OTP.' });
      }
      return res.redirect('/forgot-password');
    }

    if (!password || password.length < 6) {
      if (isJsonRequest(req)) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
      }
      return res.render('reset-password', { layout: false, title: 'Reset Password', errorMessage: 'Password must be at least 6 characters.' });
    }

    if (password !== confirmPassword) {
      if (isJsonRequest(req)) {
        return res.status(400).json({ success: false, message: 'Passwords do not match.' });
      }
      return res.render('reset-password', { layout: false, title: 'Reset Password', errorMessage: 'Passwords do not match.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await User.findOneAndUpdate({ email }, { password: hashedPassword });

    req.session.resetOtp = null;
    req.session.resetOtpExpiry = null;
    req.session.resetEmail = null;
    req.session.resetOtpVerified = false;

    if (isJsonRequest(req)) {
      return res.json({ success: true, message: 'Password reset successfully! Please sign in.' });
    }

    req.session.destroy(() => res.redirect('/login'));
  } catch (error) {
    console.error('Reset password error:', error);
    if (isJsonRequest(req)) {
      return res.status(500).json({ success: false, message: 'Something went wrong.' });
    }
    res.render('reset-password', { layout: false, title: 'Reset Password', errorMessage: 'Something went wrong.' });
  }
}

// ================= PURCHASE HISTORY / OWN ITEMS =================
async function showOwnItems(req, res) {
  try {
    if (!req.session.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    const userId = req.session.user._id;
    const orders = await Order.find({ buyer: userId })
      .populate('seller', 'name email')
      .populate('product', 'ratings name images')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, user: req.session.user, orders });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
}

async function showPurchaseHistory(req, res) {
  try {
    if (!req.session.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    const userId = req.session.user._id;
    const history = await Order.find({ buyer: userId })
      .populate('seller', 'name email')
      .populate('product', 'ratings name images')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, history });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
}

// ================= EDIT PROFILE =================
async function showEditProfile(req, res) {
  try {
    const user = await User.findById(req.session.user._id);
    res.render('editprofile', {
      user,
      layout: 'layouts/main',
      title: 'Edit Profile',
      activePage: 'profile',
      errorMessage: null,
      successMessage: null
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
}

async function handleEditProfile(req, res) {
  try {
    const { error } = editProfileSchema.validate(req.body);
    const { name, phone, currentPassword, newPassword, confirmPassword } = req.body;
    const userId = req.session.user._id;
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (error) {
      if (isJsonRequest(req)) {
        return res.status(400).json({ success: false, message: error.details[0].message });
      }
      return res.render('editprofile', {
        user: { ...user.toObject(), name, phone },
        layout: 'layouts/main',
        title: 'Edit Profile',
        activePage: 'profile',
        errorMessage: error.details[0].message,
        successMessage: null
      });
    }

    const updateData = { name: name.trim(), phone: phone.trim() };

    if (newPassword) {
      if (!currentPassword) {
        if (isJsonRequest(req)) {
          return res.status(400).json({ success: false, message: 'Current password is required to set a new password.' });
        }
      }
      const isMatch = await bcrypt.compare(currentPassword || '', user.password);
      if (!isMatch) {
        if (isJsonRequest(req)) {
          return res.status(400).json({ success: false, message: 'Incorrect current password.' });
        }
        return res.render('editprofile', {
          user,
          layout: 'layouts/main',
          title: 'Edit Profile',
          activePage: 'profile',
          errorMessage: 'Incorrect current password.',
          successMessage: null
        });
      }

      if (newPassword !== confirmPassword) {
        if (isJsonRequest(req)) {
          return res.status(400).json({ success: false, message: 'New passwords do not match.' });
        }
        return res.render('editprofile', {
          user,
          layout: 'layouts/main',
          title: 'Edit Profile',
          activePage: 'profile',
          errorMessage: 'New passwords do not match.',
          successMessage: null
        });
      }

      updateData.password = await bcrypt.hash(newPassword, 10);
    }

    const updatedUser = await User.findByIdAndUpdate(userId, updateData, { returnDocument: 'after' });
    req.session.user = sanitizeUser(updatedUser);

    if (isJsonRequest(req)) {
      return res.json({
        success: true,
        message: 'Profile updated successfully!',
        user: req.session.user
      });
    }

    req.flash('success', 'Profile updated successfully.');
    res.redirect('/viewprofile');
  } catch (err) {
    console.error('Edit profile error:', err);
    if (isJsonRequest(req)) {
      return res.status(500).json({ success: false, message: 'Failed to update profile.' });
    }
    res.status(500).send('Internal Server Error');
  }
}

module.exports = {
  showRegister,
  showlogin,
  userLogin,
  userLogout,
  showForgotPassword,
  handleForgotPassword,
  showVerifyOtp,
  handleVerifyOtp,
  showResetPassword,
  handleResetPassword,
  showOwnItems,
  showPurchaseHistory,
  sendRegisterOtp,
  resendRegisterOtp,
  verifyRegisterOtp,
  resendForgotPasswordOtp,
  showEditProfile,
  handleEditProfile,
  getCurrentUser
};
