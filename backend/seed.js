import fs from 'fs';
import path from 'path';

const BASE_URL = 'http://127.0.0.1:5000/api';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function getOTPFromDatabase(email) {
  await new Promise(r => setTimeout(r, 500));
  const otpRecord = await prisma.oTP.findFirst({
    where: { email },
    orderBy: { createdAt: 'desc' }
  });
  if (!otpRecord) {
    throw new Error(`Could not extract OTP code for email ${email} from database`);
  }
  return otpRecord.code;
}

async function runTests() {
  console.log('🌱 Starting Seed Script...');

  const emailA = `azma@example.com`;
  const emailB = `partner@example.com`;
  const password = 'Password123!';

  let tokenA = '';
  let tokenB = '';

  // 1. Register User A
  console.log(`\n1. Registering User A (${emailA})...`);
  const regARes = await fetch(`${BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Azma',
      email: emailA,
      password: password,
      username: `azma`
    }),
  });
  if (!regARes.ok) {
    console.log('User might already exist. Proceeding...');
  }

  // 2. Register User B
  console.log(`\n2. Registering User B (${emailB})...`);
  const regBRes = await fetch(`${BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Partner',
      email: emailB,
      password: password,
      username: `partner`
    }),
  });
  if (!regBRes.ok) {
    console.log('User might already exist. Proceeding...');
  }

  await delay(1000);

  // 3. Extract and Verify OTP for User A
  console.log('\n3. Extracting and verifying OTP for User A...');
  try {
    const otpA = await getOTPFromDatabase(emailA);
    await fetch(`${BASE_URL}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailA, otp: otpA, purpose: 'verification' }),
    });
  } catch (e) {
    console.log('OTP A verification skipped or failed', e.message);
  }

  // 4. Extract and Verify OTP for User B
  console.log('\n4. Extracting and verifying OTP for User B...');
  try {
    const otpB = await getOTPFromDatabase(emailB);
    await fetch(`${BASE_URL}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailB, otp: otpB, purpose: 'verification' }),
    });
  } catch (e) {
    console.log('OTP B verification skipped or failed', e.message);
  }

  await delay(1500);

  // 5. Log in User A
  console.log('\n5. Logging in User A...');
  const loginARes = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: emailA, password: password }),
  });
  const loginA = await loginARes.json();
  if (!loginARes.ok) throw new Error(`User A login failed: ${JSON.stringify(loginA)}`);
  tokenA = loginA.data.accessToken;

  // 6. Log in User B
  console.log('\n6. Logging in User B...');
  const loginBRes = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: emailB, password: password }),
  });
  const loginB = await loginBRes.json();
  if (!loginBRes.ok) throw new Error(`User B login failed: ${JSON.stringify(loginB)}`);
  tokenB = loginB.data.accessToken;

  // Check if already paired
  const statusARes = await fetch(`${BASE_URL}/partner/status`, {
    method: 'GET',
    headers: { 'Authorization': `Bearer ${tokenA}` },
  });
  const statusA = await statusARes.json();
  if (statusA.data.connected) {
    console.log('Already paired!');
    return;
  }

  // 7. User A generates invite code
  console.log('\n7. User A generating invite code...');
  const inviteRes = await fetch(`${BASE_URL}/partner/create-invite`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${tokenA}`
    },
  });
  const inviteData = await inviteRes.json();
  if (!inviteRes.ok) throw new Error(`Generate invite failed: ${JSON.stringify(inviteData)}`);
  const inviteCode = inviteData.data.inviteCode;

  // 9. User B joins User A's invite code
  console.log(`\n9. User B joining invite code ${inviteCode}...`);
  const joinRes = await fetch(`${BASE_URL}/partner/join`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${tokenB}`
    },
    body: JSON.stringify({ code: inviteCode }),
  });
  const joinData = await joinRes.json();
  if (!joinRes.ok) throw new Error(`Join failed: ${JSON.stringify(joinData)}`);
  console.log('✅ Successfully paired relationship!');

  console.log('\n 🎉 Seeded successfully. Login with azma@example.com / Password123!');
}

runTests().catch((err) => {
  console.error('\n❌ Seed failed:', err.message);
  process.exit(1);
});
