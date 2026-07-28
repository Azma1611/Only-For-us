import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const connectDB = async () => {
  try {
    console.log('🔄 Attempting MySQL connection via Prisma...');
    await prisma.$connect();
    console.log('✅ Connected successfully to MySQL');
  } catch (error) {
    console.error('❌ MySQL Connection Error:', error);
    process.exit(1);
  }
};

export const disconnectDB = async () => {
  try {
    await prisma.$disconnect();
    console.log('🔌 Database connection closed.');
  } catch (error) {
    console.error(`Error shutting down database connections: ${error.message}`);
  }
};

export default prisma;
