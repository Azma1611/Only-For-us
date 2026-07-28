import prisma from '../database/connection.js';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../services/jwt.service.js';
import { createOTP, verifyOTP } from '../services/otp.service.js';
import { sendOTPEmail, sendPasswordResetEmail, sendPasswordChangedEmail, sendWelcomeEmail } from '../services/email.service.js';
import { generateInviteCode } from '../utils/generateInviteCode.js';
import { sendSuccess, sendError } from '../utils/response.js';
import logger from '../utils/logger.js';
import crypto from 'crypto';
import bcrypt from 'bcrypt';

/**
 * Parses browser details from user-agent string.
 */
const parseBrowser = (ua) => {
  if (!ua) return 'unknown';
  if (ua.includes('Firefox')) return 'Firefox';
  if (ua.includes('Chrome')) return 'Chrome';
  if (ua.includes('Safari')) return 'Safari';
  if (ua.includes('Edge')) return 'Edge';
  return 'Other';
};

/**
 * Parses device details from user-agent string.
 */
const parseDevice = (ua) => {
  if (!ua) return 'unknown';
  if (ua.includes('Mobile') || ua.includes('Android') || ua.includes('iPhone')) return 'Mobile';
  if (ua.includes('Tablet') || ua.includes('iPad')) return 'Tablet';
  return 'Desktop';
};

/**
 * POST /api/auth/register
 */
export const register = async (req, res, next) => {
  try {
    logger.info('\n================ REGISTER FLOW ================');
    logger.info('Received register request');
    const { name, email, password } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'name is required' });
    }
    if (!email) {
      return res.status(400).json({ success: false, message: 'email is required' });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({ success: false, message: 'password minimum 8 characters' });
    }

    // Check if user exists
    let user = await prisma.user.findUnique({ where: { email } });

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    if (user) {
      if (user.emailVerified) {
        return res.status(400).json({ success: false, message: 'Email already exists' });
      } else {
        logger.info('User exists but not verified, updating user...');
        user = await prisma.user.update({
          where: { email },
          data: { name, password: hashedPassword }
        });
        logger.info(`User updated: ${user.id}`);
      }
    } else {
      logger.info('Creating user...');
      // Save the user in MySQL using Prisma
      user = await prisma.user.create({
        data: {
          name,
          email,
          password: hashedPassword,
        }
      });
      logger.info(`User created: ${user.id}`);
    }

    logger.info('Generating OTP...');
    const purpose = 'verification';
    const otp = await createOTP(email, purpose);

    logger.info('Sending email...');
    await sendOTPEmail(email, name, otp);

    logger.info('Registration completed');
    logger.info('======================\n');
    
    // Return a success response
    return res.status(201).json({ success: true, message: 'User registered successfully.' });
  } catch (error) {
    logger.error('Registration failed:', error);
    next(error);
  }
};

/**
 * POST /api/auth/login
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({ 
      where: { email },
      include: { relationship: true }
    });
    
    if (!user) {
      return sendError(res, 'Invalid email or password credentials.', 401);
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return sendError(res, 'Invalid email or password credentials.', 401);
    }

    // Block logins for unverified email accounts
    if (!user.emailVerified) {
      return res.status(403).json({
        success: false,
        message: 'Please verify your email before continuing.',
        emailVerified: false,
        email: user.email,
      });
    }

    // Sign Access and Refresh JWTs
    const accessToken = generateAccessToken(user.id);
    const refreshToken = generateRefreshToken(user.id);

    // Save session logs (multi-device tracking support)
    const ua = req.headers['user-agent'] || 'unknown';
    const browser = parseBrowser(ua);
    const device = parseDevice(ua);
    const ipAddress = req.ip || req.socket?.remoteAddress || 'unknown';
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days matching token lifespan

    await prisma.session.create({
      data: {
        userId: user.id,
        refreshToken,
        device,
        browser,
        ipAddress,
        expiresAt,
      }
    });

    logger.info(`User logged in: ${user.name} <${user.email}>`);

    // Remove password from user object before sending
    const safeUser = { ...user };
    delete safeUser.password;

    return sendSuccess(res, 'Login completed successfully.', {
      user: safeUser,
      accessToken,
      refreshToken,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/logout
 */
export const logout = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) {
      // Remove specific active session records matching token
      await prisma.session.deleteMany({ 
        where: { refreshToken }
      });
    }
    return sendSuccess(res, 'Logout completed successfully.');
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/send-otp
 */
export const sendOTP = async (req, res, next) => {
  try {
    const { email, purpose } = req.body;
    if (!email || !purpose) {
      return sendError(res, 'Email and purpose fields are required.', 400);
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return sendError(res, 'User account matching this email was not found.', 404);
    }

    const otp = await createOTP(email, purpose);
    await sendOTPEmail(email, user.name, otp);

    return sendSuccess(res, 'Verification code sent successfully.');
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/verify-otp
 */
export const verifyOTPEndpoint = async (req, res, next) => {
  try {
    const { email, otp, purpose } = req.body;
    if (!email || !otp || !purpose) {
      return sendError(res, 'Email, OTP code, and purpose fields are required.', 400);
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return sendError(res, 'User account matching this email was not found.', 404);
    }

    const isValid = await verifyOTP(email, otp, purpose);
    if (!isValid) {
      return sendError(res, 'Invalid or expired verification code.', 400);
    }

    // If verification was for registering, set account as emailVerified
    if (purpose === 'verification') {
      const updatedUser = await prisma.user.update({
        where: { id: user.id },
        data: { emailVerified: true }
      });
      await sendWelcomeEmail(updatedUser.email, updatedUser.name);

      // Sign tokens to auto-login verified users
      const accessToken = generateAccessToken(updatedUser.id);
      const refreshToken = generateRefreshToken(updatedUser.id);

      const ua = req.headers['user-agent'] || 'unknown';
      await prisma.session.create({
        data: {
          userId: updatedUser.id,
          refreshToken,
          device: parseDevice(ua),
          browser: parseBrowser(ua),
          ipAddress: req.ip || 'unknown',
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        }
      });

      const safeUser = { ...updatedUser };
      delete safeUser.password;

      return sendSuccess(res, 'Account verified and activated successfully!', {
        user: safeUser,
        accessToken,
        refreshToken,
      });
    }

    return sendSuccess(res, 'OTP verification successful.');
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/resend-otp
 */
export const resendOTP = async (req, res, next) => {
  try {
    const { email, purpose } = req.body;
    if (!email || !purpose) {
      return sendError(res, 'Email and purpose fields are required.', 400);
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return sendError(res, 'User account matching this email was not found.', 404);
    }

    const otp = await createOTP(email, purpose);
    await sendOTPEmail(email, user.name, otp);

    return sendSuccess(res, 'A new verification code has been dispatched.');
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/forgot-password
 */
export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;

    const user = await prisma.user.findUnique({ where: { email } });
    // Secure design: return success state even if account is not found to prevent user enumeration
    const genericSuccess = 'If an account matches that email, a password reset link has been dispatched.';
    if (!user) {
      return sendSuccess(res, genericSuccess);
    }

    // Generate random token for reset URL link
    const resetToken = crypto.randomBytes(32).toString('hex');
    
    // Hash token for db
    const salt = await bcrypt.genSalt(10);
    const hashedToken = await bcrypt.hash(resetToken, salt);
    
    // Save to OTP model as token reset
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await prisma.oTP.deleteMany({ where: { email, purpose: 'reset_password' } });
    
    await prisma.oTP.create({
      data: {
        email,
        otp: hashedToken,
        purpose: 'reset_password',
        expiresAt,
      }
    });

    const clientUrl = process.env.FRONTEND_URL;
    const resetUrl = `${clientUrl}/reset-password?token=${resetToken}&email=${encodeURIComponent(email)}`;

    await sendPasswordResetEmail(email, user.name, resetUrl);

    return sendSuccess(res, genericSuccess);
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/reset-password
 */
export const resetPassword = async (req, res, next) => {
  try {
    const { token, email, password } = req.body;

    const otpRecord = await prisma.oTP.findFirst({
      where: {
        email,
        purpose: 'reset_password',
        expiresAt: { gt: new Date() },
      }
    });

    if (!otpRecord) {
      return sendError(res, 'Invalid or expired password reset token.', 400);
    }

    const isMatch = await bcrypt.compare(token, otpRecord.otp);
    if (!isMatch) {
      return sendError(res, 'Invalid or expired password reset token.', 400);
    }

    // Reset password
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return sendError(res, 'Account not found.', 404);
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword }
    });

    // Clean up OTP token
    await prisma.oTP.delete({ where: { id: otpRecord.id } });

    // Invalidate all active sessions for security
    await prisma.session.deleteMany({ where: { userId: user.id } });

    await sendPasswordChangedEmail(email, user.name);

    return sendSuccess(res, 'Your password has been successfully reset! You can now log in.');
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/refresh-token
 */
export const refreshToken = async (req, res, next) => {
  try {
    const { refreshToken: clientToken } = req.body;
    if (!clientToken) {
      return sendError(res, 'Refresh token is required.', 400);
    }

    const savedSession = await prisma.session.findUnique({ where: { refreshToken: clientToken } });
    if (!savedSession) {
      return sendError(res, 'Session expired or invalid.', 401);
    }

    // Verify token payload
    let decoded;
    try {
      decoded = verifyRefreshToken(clientToken);
    } catch (err) {
      await prisma.session.delete({ where: { id: savedSession.id } });
      return sendError(res, 'Invalid refresh token.', 401);
    }

    // Token Rotation logic: delete old session token
    await prisma.session.delete({ where: { id: savedSession.id } });

    const user = await prisma.user.findUnique({ 
      where: { id: decoded.id },
      include: { relationship: true }
    });
    
    if (!user) {
      return sendError(res, 'User account not found.', 401);
    }

    // Sign new pair of tokens
    const newAccessToken = generateAccessToken(user.id);
    const newRefreshToken = generateRefreshToken(user.id);

    // Save rotated session log
    const ua = req.headers['user-agent'] || 'unknown';
    await prisma.session.create({
      data: {
        userId: user.id,
        refreshToken: newRefreshToken,
        device: parseDevice(ua),
        browser: parseBrowser(ua),
        ipAddress: req.ip || 'unknown',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      }
    });

    return sendSuccess(res, 'Token rotation successful.', {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/me
 */
export const getMe = async (req, res, next) => {
  try {
    // User already attached via protect middleware, but let's fetch fresh
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { relationship: true }
    });
    
    if (user) {
      delete user.password;
    }
    
    return sendSuccess(res, 'User profile fetched.', { user });
  } catch (error) {
    next(error);
  }
};
