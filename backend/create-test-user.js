import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

dotenv.config();
const prisma = new PrismaClient();

const createTestUser = async () => {
  try {
    const emailA = 'test@example.com';
    const passwordA = 'Password123!';
    
    // Check if exists
    let user = await prisma.user.findUnique({ where: { email: emailA } });
    if (user) {
      console.log(`User ${emailA} already exists.`);
      // Update password just in case
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(passwordA, salt);
      await prisma.user.update({
        where: { email: emailA },
        data: {
          password: hashedPassword,
          emailVerified: true
        }
      });
      console.log('Password reset to Password123!');
    } else {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(passwordA, salt);
      
      user = await prisma.user.create({
        data: {
          name: 'Test User',
          email: emailA,
          password: hashedPassword,
          username: 'testuser',
          emailVerified: true
        }
      });
      console.log(`Created new test user: ${emailA}`);
    }

    console.log('\n--- CREDENTIALS ---');
    console.log(`Email: ${emailA}`);
    console.log(`Password: ${passwordA}`);
    console.log('-------------------\n');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
    process.exit(0);
  }
};

createTestUser();
