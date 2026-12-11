/**
 * Seed script (plain JavaScript — no ts-node needed)
 * Run with: node prisma/seed.js
 */

const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // ─── Roles ────────────────────────────────────────────────────────────────
  const roleNames = [
    'student', 'staff', 'service_desk', 'technician',
    'supervisor', 'admin', 'management', 'verification_reviewer',
  ];

  const roleMap = {};
  for (const name of roleNames) {
    const role = await prisma.role.upsert({
      where: { name },
      update: {},
      create: { name, description: `Default ${name} role` },
    });
    roleMap[name] = role.id;
  }
  console.log('✓ Roles seeded');

  // ─── Categories ───────────────────────────────────────────────────────────
  const categories = [
    { name: 'Electrical', responsibleUnit: 'Facilities', defaultPriority: 'HIGH' },
    { name: 'Plumbing / Water', responsibleUnit: 'Facilities', defaultPriority: 'HIGH' },
    { name: 'ICT / Network', responsibleUnit: 'ICT Department', defaultPriority: 'HIGH' },
    { name: 'Furniture', responsibleUnit: 'Facilities', defaultPriority: 'LOW' },
    { name: 'Classroom Equipment', responsibleUnit: 'Facilities', defaultPriority: 'MEDIUM' },
    { name: 'Computer / Printer', responsibleUnit: 'ICT Department', defaultPriority: 'MEDIUM' },
    { name: 'Security', responsibleUnit: 'Security Office', defaultPriority: 'CRITICAL' },
    { name: 'Other', responsibleUnit: 'Service Desk', defaultPriority: 'MEDIUM' },
  ];

  const categoryMap = {};
  for (const cat of categories) {
    const c = await prisma.category.upsert({
      where: { name: cat.name },
      update: {},
      create: cat,
    });
    categoryMap[cat.name] = c.id;
  }
  console.log('✓ Categories seeded');

  // ─── Locations ────────────────────────────────────────────────────────────
  const locationList = [
    { campus: 'Main Campus', building: 'Library', room: 'Ground Floor' },
    { campus: 'Main Campus', building: 'Engineering Block', floor: '1', room: 'Lab 101' },
    { campus: 'Main Campus', building: 'Computer Science Block', room: 'Computer Lab 1' },
    { campus: 'Main Campus', building: 'Administration', room: 'Registrar Office' },
    { campus: 'Main Campus', building: 'Dormitory Block A', room: 'Common Area' },
    { campus: 'Main Campus', building: 'Cafeteria', room: 'Main Hall' },
  ];

  const locationMap = {};
  for (const loc of locationList) {
    const existing = await prisma.location.findFirst({ where: { campus: loc.campus, building: loc.building, room: loc.room } });
    const l = existing ?? await prisma.location.create({ data: loc });
    locationMap[loc.building] = l.id;
  }
  console.log('✓ Locations seeded');

  // ─── Test Users ───────────────────────────────────────────────────────────
  const testUsers = [
    { universityId: 'AMU/2022/001', fullName: 'John Student',        userType: 'STUDENT', role: 'student',      password: 'TestPass123' },
    { universityId: 'AMU/2021/002', fullName: 'Jane Admin',          userType: 'STAFF',   role: 'admin',        password: 'AdminPass123' },
    { universityId: 'AMU/2020/003', fullName: 'Bob Technician',      userType: 'STAFF',   role: 'technician',   password: 'TechPass123' },
    { universityId: 'AMU/2019/004', fullName: 'Alice Supervisor',    userType: 'STAFF',   role: 'supervisor',   password: 'SuperPass123' },
    { universityId: 'AMU/2018/005', fullName: 'Charlie ServiceDesk', userType: 'STAFF',   role: 'service_desk', password: 'ServicePass123' },
    { universityId: 'AMU/2017/006', fullName: 'Diana Staff',         userType: 'STAFF',   role: 'staff',        password: 'StaffPass123' },
  ];

  const userMap = {};
  for (const u of testUsers) {
    const passwordHash = await bcrypt.hash(u.password, 10);
    const user = await prisma.user.upsert({
      where: { universityId: u.universityId },
      update: { passwordHash, accountStatus: 'ACTIVE' },
      create: {
        universityId: u.universityId,
        fullName: u.fullName,
        userType: u.userType,
        passwordHash,
        email: `${u.universityId.replace(/\//g, '_').toLowerCase()}@amu.edu.et`,
        accountStatus: 'ACTIVE',
      },
    });
    userMap[u.role] = user.id;

    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: roleMap[u.role] } },
      update: {},
      create: { userId: user.id, roleId: roleMap[u.role] },
    });
  }
  console.log('✓ Test users seeded');

  // ─── Support Requests ─────────────────────────────────────────────────────
  const requestsData = [
    {
      requestNumber: 'SR-2026-00001',
      title: 'Classroom lights not working in Lab 101',
      description: 'Three ceiling lights in Lab 101 have been out for two days. Students are struggling to see during practical sessions.',
      priority: 'HIGH', status: 'IN_PROGRESS',
      categoryId: categoryMap['Electrical'],
      locationId: locationMap['Engineering Block'],
      reporterId: userMap['student'],
      assignedToId: userMap['technician'],
    },
    {
      requestNumber: 'SR-2026-00002',
      title: 'Water pipe leaking near computer lab',
      description: 'There is a visible water leak from a pipe near Computer Lab 1. Water is dripping on the floor and could damage equipment.',
      priority: 'CRITICAL', status: 'ASSIGNED',
      categoryId: categoryMap['Plumbing / Water'],
      locationId: locationMap['Computer Science Block'],
      reporterId: userMap['staff'],
      assignedToId: userMap['technician'],
    },
    {
      requestNumber: 'SR-2026-00003',
      title: 'Internet not working in the library',
      description: 'The Wi-Fi has been down in the library since yesterday morning. Students cannot access online resources.',
      priority: 'HIGH', status: 'UNDER_REVIEW',
      categoryId: categoryMap['ICT / Network'],
      locationId: locationMap['Library'],
      reporterId: userMap['student'],
    },
    {
      requestNumber: 'SR-2026-00004',
      title: 'Broken chair in cafeteria',
      description: 'Several chairs in the cafeteria main hall are broken and could cause injury to students.',
      priority: 'LOW', status: 'SUBMITTED',
      categoryId: categoryMap['Furniture'],
      locationId: locationMap['Cafeteria'],
      reporterId: userMap['student'],
    },
    {
      requestNumber: 'SR-2026-00005',
      title: 'Projector not displaying in Classroom 201',
      description: 'The projector in Engineering Block Classroom 201 shows a blank screen. Professors cannot deliver presentations.',
      priority: 'MEDIUM', status: 'RESOLVED',
      categoryId: categoryMap['Classroom Equipment'],
      locationId: locationMap['Engineering Block'],
      reporterId: userMap['staff'],
      assignedToId: userMap['technician'],
      resolutionNotes: 'Replaced the HDMI cable. Projector is now working.',
      resolvedAt: new Date(),
    },
    {
      requestNumber: 'SR-2026-00006',
      title: 'Computer Lab printer is offline',
      description: 'The main printer in Computer Lab 1 is showing offline status. Students cannot print their assignments.',
      priority: 'MEDIUM', status: 'SUBMITTED',
      categoryId: categoryMap['Computer / Printer'],
      locationId: locationMap['Computer Science Block'],
      reporterId: userMap['student'],
    },
  ];

  const requestMap = {};
  for (const req of requestsData) {
    const existing = await prisma.supportRequest.findUnique({ where: { requestNumber: req.requestNumber } });
    if (!existing) {
      const r = await prisma.supportRequest.create({ data: req });
      requestMap[req.requestNumber] = r.id;
    } else {
      requestMap[req.requestNumber] = existing.id;
    }
  }
  console.log('✓ Support requests seeded');

  // ─── Assets ───────────────────────────────────────────────────────────────
  const assetsData = [
    {
      assetTag: 'CS-PC-001', name: 'Dell Desktop PC', manufacturer: 'Dell', model: 'OptiPlex 7090',
      serialNumber: 'SN-DELL-001', status: 'ACTIVE',
      locationId: locationMap['Computer Science Block'],
      description: 'Student workstation in Computer Lab 1',
    },
    {
      assetTag: 'CS-PC-002', name: 'Dell Desktop PC', manufacturer: 'Dell', model: 'OptiPlex 7090',
      serialNumber: 'SN-DELL-002', status: 'UNDER_MAINTENANCE',
      locationId: locationMap['Computer Science Block'],
      description: 'Student workstation — currently under repair',
    },
    {
      assetTag: 'ENG-PROJ-001', name: 'Epson Projector', manufacturer: 'Epson', model: 'EB-X41',
      serialNumber: 'SN-EPSON-001', status: 'ACTIVE',
      locationId: locationMap['Engineering Block'],
      description: 'Lecture hall projector in Lab 101',
    },
    {
      assetTag: 'LIB-ROUTER-001', name: 'Cisco Wi-Fi Router', manufacturer: 'Cisco', model: 'Aironet 1815',
      serialNumber: 'SN-CISCO-001', status: 'UNDER_MAINTENANCE',
      locationId: locationMap['Library'],
      description: 'Main Wi-Fi access point for the library',
    },
    {
      assetTag: 'ADM-PRINTER-001', name: 'HP LaserJet Printer', manufacturer: 'HP', model: 'LaserJet Pro M404n',
      serialNumber: 'SN-HP-001', status: 'ACTIVE',
      locationId: locationMap['Administration'],
      description: 'Administrative office printer',
    },
    {
      assetTag: 'CS-SERVER-001', name: 'Dell PowerEdge Server', manufacturer: 'Dell', model: 'PowerEdge R740',
      serialNumber: 'SN-SERVER-001', status: 'ACTIVE',
      locationId: locationMap['Computer Science Block'],
      description: 'Main server for student lab services',
    },
  ];

  const assetMap = {};
  for (const asset of assetsData) {
    const existing = await prisma.asset.findUnique({ where: { assetTag: asset.assetTag } });
    const a = existing ?? await prisma.asset.create({ data: asset });
    assetMap[asset.assetTag] = a.id;
  }
  console.log('✓ Assets seeded');

  // ─── Maintenance Plans ────────────────────────────────────────────────────
  const maintenancePlans = [
    {
      assetId: assetMap['CS-SERVER-001'],
      title: 'Monthly Server Health Check',
      description: 'Check CPU temp, disk usage, RAM, running services, and backup status.',
      frequency: 'MONTHLY',
      responsibleTeam: 'ICT Department',
      checklist: JSON.stringify([
        { item: 'Check CPU temperature', required: true },
        { item: 'Check disk usage (< 80%)', required: true },
        { item: 'Verify backup completed', required: true },
        { item: 'Check running services', required: true },
        { item: 'Update OS patches', required: false },
      ]),
      nextDueAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
    {
      assetId: assetMap['ENG-PROJ-001'],
      title: 'Quarterly Projector Maintenance',
      description: 'Clean filters, check lamp hours, and test all connections.',
      frequency: 'QUARTERLY',
      responsibleTeam: 'Facilities',
      checklist: JSON.stringify([
        { item: 'Clean air filter', required: true },
        { item: 'Check lamp hours (replace if > 2000h)', required: true },
        { item: 'Test HDMI and VGA connections', required: true },
        { item: 'Clean lens', required: false },
      ]),
      nextDueAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
    {
      assetId: assetMap['LIB-ROUTER-001'],
      title: 'Weekly Network Equipment Check',
      description: 'Check connectivity, restart if needed, and verify uptime.',
      frequency: 'WEEKLY',
      responsibleTeam: 'ICT Department',
      checklist: JSON.stringify([
        { item: 'Ping test to internet', required: true },
        { item: 'Check connected devices count', required: true },
        { item: 'Review error logs', required: false },
      ]),
      nextDueAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
    },
  ];

  for (const plan of maintenancePlans) {
    await prisma.maintenancePlan.create({ data: plan }).catch(() => {});
  }
  console.log('✓ Maintenance plans seeded');

  // ─── Incidents ────────────────────────────────────────────────────────────
  const incidentsData = [
    {
      incidentNumber: 'INC-2026-00001',
      title: 'Campus-wide Power Outage',
      description: 'A major power outage affecting the entire main campus. Generator backup has been activated for critical systems only.',
      severity: 'CRITICAL', status: 'IN_PROGRESS',
      affectedLocations: locationMap['Engineering Block'] + ';' + locationMap['Library'],
      createdById: userMap['service_desk'],
      assignedToId: userMap['supervisor'],
    },
    {
      incidentNumber: 'INC-2026-00002',
      title: 'Network Switch Failure in CS Block',
      description: 'The main network switch in the Computer Science Block has failed. All computer labs are without internet.',
      severity: 'HIGH', status: 'OPEN',
      affectedLocations: locationMap['Computer Science Block'],
      createdById: userMap['service_desk'],
      assignedToId: userMap['technician'],
    },
    {
      incidentNumber: 'INC-2026-00003',
      title: 'Water Flooding in Dormitory A',
      description: 'A burst pipe has caused flooding in Dormitory Block A. Students have been evacuated from the ground floor.',
      severity: 'HIGH', status: 'RESOLVED',
      affectedLocations: locationMap['Dormitory Block A'],
      createdById: userMap['supervisor'],
      resolutionSummary: 'Pipe repaired by facilities team. Area cleaned and students returned.',
      restoredAt: new Date(),
    },
  ];

  for (const inc of incidentsData) {
    const existing = await prisma.incident.findUnique({ where: { incidentNumber: inc.incidentNumber } });
    if (!existing) {
      await prisma.incident.create({ data: inc });
    }
  }
  console.log('✓ Incidents seeded');

  // ─── Knowledge Articles ───────────────────────────────────────────────────
  const articles = [
    {
      title: 'How to Report a Maintenance Issue',
      content: `# How to Report a Maintenance Issue\n\nIf you notice a maintenance problem on campus, follow these steps:\n\n1. **Login** to SupportHub using your university ID\n2. Click **Requests** in the left menu\n3. Click **New Request**\n4. Select the appropriate **Category** (e.g. Electrical, Plumbing)\n5. Select the **Location** where the problem is\n6. Write a clear **Title** and **Description**\n7. Set the **Priority** based on urgency\n8. Click **Submit Request**\n\nYou will receive notifications as your request is processed.`,
      status: 'PUBLISHED',
      publishedAt: new Date(),
      authorId: userMap['admin'],
      categoryId: categoryMap['Other'],
    },
    {
      title: 'Troubleshooting Wi-Fi Connection Issues',
      content: `# Troubleshooting Wi-Fi Connection Issues\n\n## Common Fixes\n\n1. **Restart your device** — Turn Wi-Fi off and on again\n2. **Forget and reconnect** — Forget the AMU-WiFi network and reconnect\n3. **Check coverage** — Some areas have weaker signal; move closer to an access point\n4. **Use AMU-WiFi-5G** — If available, the 5GHz network is faster\n\n## Still Not Working?\n\nIf the issue persists, submit a support request under **ICT / Network** category and describe:\n- Your location\n- Device type\n- Error message (if any)`,
      status: 'PUBLISHED',
      publishedAt: new Date(),
      authorId: userMap['technician'],
      categoryId: categoryMap['ICT / Network'],
    },
    {
      title: 'Electrical Safety Guidelines on Campus',
      content: `# Electrical Safety Guidelines\n\n## Do NOT:\n- Overload power sockets\n- Use damaged electrical equipment\n- Tamper with electrical panels\n- Use personal heaters or kettles in classrooms\n\n## Do:\n- Report faulty wiring immediately via SupportHub\n- Unplug equipment when not in use\n- Use surge protectors for sensitive equipment\n\n## Emergency\n\nIf you see sparks or smell burning, **evacuate immediately** and call security at ext. 100.`,
      status: 'PUBLISHED',
      publishedAt: new Date(),
      authorId: userMap['admin'],
      categoryId: categoryMap['Electrical'],
    },
    {
      title: 'Asset QR Code Scanning Guide',
      content: `# How to Use Asset QR Codes\n\nEvery registered campus asset has a QR code sticker.\n\n## Scanning\n1. Open your phone camera\n2. Point at the QR code on the asset\n3. Tap the link that appears\n4. You will see the asset details in SupportHub\n\n## Reporting a Problem\nFrom the asset detail page, click **Report Issue** to submit a request directly linked to that asset.\n\n## Benefits\n- Faster problem reporting\n- Accurate asset tracking\n- Maintenance history visibility`,
      status: 'PUBLISHED',
      publishedAt: new Date(),
      authorId: userMap['technician'],
      categoryId: categoryMap['Other'],
    },
    {
      title: 'Plumbing Emergency Procedures',
      content: `# Plumbing Emergency Procedures\n\n## Burst Pipe or Major Leak\n1. **Turn off the nearest water valve** if safe to do so\n2. **Evacuate the area** if flooding is severe\n3. **Call facilities** at ext. 200 immediately\n4. **Submit an urgent request** in SupportHub under Plumbing / Water with CRITICAL priority\n\n## Minor Leaks\n- Submit a request in SupportHub\n- Place a bucket or towel if safe\n- Keep others away from the wet area`,
      status: 'PUBLISHED',
      publishedAt: new Date(),
      authorId: userMap['admin'],
      categoryId: categoryMap['Plumbing / Water'],
    },
  ];

  for (const article of articles) {
    await prisma.knowledgeArticle.create({ data: article }).catch(() => {});
  }
  console.log('✓ Knowledge articles seeded');

  // ─── Notifications ────────────────────────────────────────────────────────
  const notifications = [
    { userId: userMap['student'],      title: 'Request Updated',       body: 'Your request SR-2026-00001 has been assigned to a technician.', isRead: false },
    { userId: userMap['student'],      title: 'Request Resolved',      body: 'Your request SR-2026-00005 has been resolved. Please rate your experience.', isRead: false },
    { userId: userMap['technician'],   title: 'New Task Assigned',     body: 'You have been assigned to request SR-2026-00001 (Classroom lights).', isRead: false },
    { userId: userMap['technician'],   title: 'Maintenance Due',       body: 'Monthly Server Health Check is due in 7 days.', isRead: true },
    { userId: userMap['service_desk'], title: 'New Request Submitted', body: 'A new CRITICAL request has been submitted: Water pipe leaking near computer lab.', isRead: false },
    { userId: userMap['supervisor'],   title: 'Incident Assigned',     body: 'You have been assigned to manage INC-2026-00001 (Campus-wide Power Outage).', isRead: false },
    { userId: userMap['admin'],        title: 'New User Registered',   body: 'A new user John Student (AMU/2022/001) has registered and is pending verification.', isRead: true },
  ];

  for (const notif of notifications) {
    await prisma.notification.create({ data: notif }).catch(() => {});
  }
  console.log('✓ Notifications seeded');

  console.log('\n✅ Seed complete! All menus now have data.');
  console.log('─────────────────────────────────────────────');
  console.log('Student:      AMU/2022/001  /  TestPass123');
  console.log('Admin:        AMU/2021/002  /  AdminPass123');
  console.log('Technician:   AMU/2020/003  /  TechPass123');
  console.log('Supervisor:   AMU/2019/004  /  SuperPass123');
  console.log('Service Desk: AMU/2018/005  /  ServicePass123');
  console.log('Staff:        AMU/2017/006  /  StaffPass123');
}

main()
  .catch((e) => { console.error('Seed failed:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
