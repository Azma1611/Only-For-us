import prisma from '../database/connection.js';
import generateOTP from '../utils/generateOTP.js';
import bcrypt from 'bcrypt';

/**
 * Creates a new OTP for a given email, invalidating previous pending OTPs.
 * Returns the raw OTP string so it can be sent via email.
 */
export const createOTP = async (email, purpose) => {
  // Invalidate previous OTPs for same email & purpose
  await prisma.oTP.deleteMany({
    where: { email, purpose }
  });

  const rawOtp = generateOTP();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  const salt = await bcrypt.genSalt(10);
  const hashedOtp = await bcrypt.hash(rawOtp, salt);

  await prisma.oTP.create({
    data: {
      email,
      otp: hashedOtp,
      purpose,
      expiresAt,
    }
  });

  console.log("OTP stored in database");

  return rawOtp;
};

/**
 * Verifies a candidate OTP. Returns true on success and deletes the validated OTP.
 */
export const verifyOTP = async (email, otpCode, purpose) => {
  // Query active, non-expired OTPs for the user
  const otpRecords = await prisma.oTP.findMany({
    where: {
      email,
      purpose,
      expiresAt: { gt: new Date() }
    }
  });

  for (const record of otpRecords) {
    const isMatch = await bcrypt.compare(otpCode, record.otp);
    if (isMatch) {
      // OTP works only once — delete immediately
      await prisma.oTP.delete({ where: { id: record.id } });
      return true;
    }
  }

  return false;
};
