/**
 * Database seed — creates roles, permissions, default categories, sample locations, and test users.
 * Run with: npx ts-node prisma/seed.ts
 */

import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // ─── Roles ────────────────────────────────────────────────────────────────
  const roleNames = [
    'student',
    'staff',
    'service_desk',
    'technician',
    'supervisor',
    'admin',
    'management',
    'verification_reviewer',
  ];

  const roleMap: { [key: string]: string } = {};

  for (const name of roleNames) {
    const role = await prisma.role.upsert({
      where: { name },
      update: {},
      create: { name, description: `Default ${name} role` },
    });
    roleMap[name] = role.id;
  }
  console.log('Roles seeded');

  // ─── Test Users with Different Roles ──────────────────────────────────────
  const testUsers = [
    { universityId: 'AMU/2022/001', fullName: 'John Student', userType: 'STUDENT', role: 'student', password: 'TestPass123' },
    { universityId: 'AMU/2021/002', fullName: 'Jane Admin', userType: 'STAFF', role: 'admin', password: 'AdminPass123' },
    { universityId: 'AMU/2020/003', fullName: 'Bob Technician', userType: 'STAFF', role: 'technician', password: 'TechPass123' },
    { universityId: 'AMU/2019/004', fullName: 'Alice Supervisor', userType: 'STAFF', role: 'supervisor', password: 'SuperPass123' },
    { universityId: 'AMU/2018/005', fullName: 'Charlie ServiceDesk', userType: 'STAFF', role: 'service_desk', password: 'ServicePass123' },
    { universityId: 'AMU/2017/006', fullName: 'Diana Staff', userType: 'STAFF', role: 'staff', password: 'StaffPass123' },
  ];

  for (const testUser of testUsers) {
    const passwordHash = await bcrypt.hash(testUser.password, 10);
    const user = await prisma.user.upsert({
      where: { universityId: testUser.universityId },
      update: { passwordHash, accountStatus: 'ACTIVE' },
      create: {
        universityId: testUser.universityId,
        fullName: testUser.fullName,
        userType: testUser.userType,
        passwordHash,
        email: `${testUser.universityId.replace('/', '_')}@amu.edu.et`,
        accountStatus: 'ACTIVE',
      },
    });

    // Assign role
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: roleMap[testUser.role] } },
      update: {},
      create: { userId: user.id, roleId: roleMap[testUser.role] },
    });

    console.log(`✓ Created user: ${testUser.universityId} (${testUser.role})`);
  }
  console.log('Test users seeded');

  // ─── Categories ───────────────────────────────────────────────────────────
  const categories = [
    { name: 'Electrical', responsibleUnit: 'Facilities', defaultPriority: 'HIGH' },
    { name: 'Plumbing / Water', responsibleUnit: 'Facilities', defaultPriority: 'HIGH' },
    { name: 'ICT / Network', responsibleUnit: 'ICT Department', defaultPriority: 'HIGH' },
    { name: 'Furniture', responsibleUnit: 'Facilities', defaultPriority: 'LOW' },
    { name: 'Classroom Equipment', responsibleUnit: 'Facilities', defaultPriority: 'MEDIUM' },
    { name: 'Laboratory Equipment', responsibleUnit: 'Lab Management', defaultPriority: 'MEDIUM' },
    { name: 'Computer / Printer', responsibleUnit: 'ICT Department', defaultPriority: 'MEDIUM' },
    { name: 'HVAC / Ventilation', responsibleUnit: 'Facilities', defaultPriority: 'MEDIUM' },
    { name: 'Doors / Windows', responsibleUnit: 'Facilities', defaultPriority: 'LOW' },
    { name: 'Outdoor / Infrastructure', responsibleUnit: 'Facilities', defaultPriority: 'LOW' },
    { name: 'Security', responsibleUnit: 'Security Office', defaultPriority: 'CRITICAL' },
    { name: 'Other', responsibleUnit: 'Service Desk', defaultPriority: 'MEDIUM' },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: { name: cat.name },
      update: {},
      create: cat,
    });
  }
  console.log('Categories seeded');

  // ─── Locations ────────────────────────────────────────────────────────────
  const locations = [
    { campus: 'Main Campus', building: 'Library', room: 'Ground Floor Reading Area' },
    { campus: 'Main Campus', building: 'Library', room: 'First Floor' },
    { campus: 'Main Campus', building: 'Engineering Block', floor: '1', room: 'Lab 101' },
    { campus: 'Main Campus', building: 'Engineering Block', floor: '2', room: 'Classroom 201' },
    { campus: 'Main Campus', building: 'Computer Science Block', room: 'Computer Lab 1' },
    { campus: 'Main Campus', building: 'Computer Science Block', room: 'Computer Lab 2' },
    { campus: 'Main Campus', building: 'Administration', room: 'Registrar Office' },
    { campus: 'Main Campus', building: 'Dormitory Block A', room: 'Common Area' },
    { campus: 'Main Campus', building: 'Dormitory Block B', room: 'Common Area' },
    { campus: 'Main Campus', description: 'Main Gate Area', building: 'Outdoor' },
    { campus: 'Main Campus', building: 'Cafeteria', room: 'Main Hall' },
    { campus: 'Shecha Campus', building: 'Science Block', room: 'Chemistry Lab' },
  ];

  for (const loc of locations) {
    await prisma.location.create({ data: loc }).catch(() => {}); // skip duplicates
  }
  console.log('Locations seeded');

  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
