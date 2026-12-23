import {
  PrismaClient,
  UserRole,
  ContactStatus,
  DealStage,
  ActivityType,
  TaskPriority,
  SocialPlatform,
  SocialPostType,
  MetricSourceType,
} from '@prisma/client';
import bcrypt from 'bcryptjs';
import { DEFAULT_ROLE_PERMISSIONS } from '../src/lib/rbac';

const prisma = new PrismaClient();

function daysAgo(days: number): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - days);
  return d;
}

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setUTCHours(9, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

async function main() {
  const includeDemoData = process.env.SEED_DEMO_DATA === 'true';
  const resetDb = process.env.SEED_RESET === 'true';
  console.log(`Seeding database (includeDemoData=${includeDemoData}, resetDb=${resetDb})...`);

  if (resetDb) {
    // Clear existing data in dependency order only when SEED_RESET=true
    await prisma.auditLog.deleteMany();
    await prisma.wabaWebhookLog.deleteMany();
    await prisma.wabaDripSequence.deleteMany();
    await prisma.wabaAutoReplyRule.deleteMany();
    await prisma.wabaAccountConfig.deleteMany();
    await prisma.wabaBroadcast.deleteMany();
    await prisma.wabaTemplate.deleteMany();
    await prisma.message.deleteMany();
    await prisma.conversation.deleteMany();
    await prisma.activity.deleteMany();
    await prisma.task.deleteMany();
    await prisma.deal.deleteMany();
    await prisma.contactTag.deleteMany();
    await prisma.tag.deleteMany();
    await prisma.contact.deleteMany();
    await prisma.socialPost.deleteMany();
    await prisma.socialMetricDaily.deleteMany();
    await prisma.socialAccount.deleteMany();
    await prisma.user.deleteMany();
    await prisma.roleDefinition.deleteMany();
    await prisma.department.deleteMany();
  }

  const [deptOps, deptSales, deptMkt] = await Promise.all([
    prisma.department.upsert({
      where: { name: 'Operations' },
      update: {},
      create: { name: 'Operations', description: 'Manajemen operasional, admin, dan tata kelola sistem' },
    }),
    prisma.department.upsert({
      where: { name: 'Revenue & Sales' },
      update: {},
      create: { name: 'Revenue & Sales', description: 'Akuisisi klien, pipeline deals, dan closing' },
    }),
    prisma.department.upsert({
      where: { name: 'Marketing & Growth' },
      update: {},
      create: { name: 'Marketing & Growth', description: 'Kampanye social media, konten, dan inbound leads' },
    }),
    prisma.department.upsert({
      where: { name: 'Customer Support' },
      update: {},
      create: { name: 'Customer Support', description: 'Layanan pelanggan dan Omnichannel Inbox' },
    }),
  ]);

  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@crm.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'password123';
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const [adminRole, salesRole, marketingRole] = await Promise.all([
    prisma.roleDefinition.upsert({
      where: { name: 'ADMIN' },
      update: {},
      create: {
        name: 'ADMIN',
        description: 'Akses penuh seluruh modul CRM, Social Channels, dan RBAC.',
        baseRole: UserRole.ADMIN,
        isSystem: true,
        permissionsJson: JSON.stringify(DEFAULT_ROLE_PERMISSIONS.ADMIN),
      },
    }),
    prisma.roleDefinition.upsert({
      where: { name: 'SALES' },
      update: {},
      create: {
        name: 'SALES',
        description: 'Fokus manajemen Kontak, Deals Pipeline, Tasks, dan Inbox pelanggan.',
        baseRole: UserRole.SALES,
        isSystem: true,
        permissionsJson: JSON.stringify(DEFAULT_ROLE_PERMISSIONS.SALES),
      },
    }),
    prisma.roleDefinition.upsert({
      where: { name: 'MARKETING' },
      update: {},
      create: {
        name: 'MARKETING',
        description: 'Fokus Social Analytics, Channels, Lead Acquisition, dan Inbox.',
        baseRole: UserRole.MARKETING,
        isSystem: true,
        permissionsJson: JSON.stringify(DEFAULT_ROLE_PERMISSIONS.MARKETING),
      },
    }),
  ]);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: 'Raka Pratama (Admin)',
      email: adminEmail,
      passwordHash,
      role: UserRole.ADMIN,
      customRoleId: adminRole.id,
      jobTitle: 'Head of Operations',
      department: deptOps.name,
      departmentId: deptOps.id,
      isActive: true,
    },
  });
  const admin = await prisma.user.findUniqueOrThrow({ where: { email: adminEmail } });

  await prisma.storageSetting.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      provider: 'LOCAL',
      localDir: 'public/uploads/inbox',
      maxFileSizeMb: 25,
    },
  });

  if (!includeDemoData) {
    console.log(
      `Core system seed completed without dummy data. Admin login: ${adminEmail}. Set SEED_DEMO_DATA=true to include demo data.`
    );
    return;
  }

  const [sales, marketing] = await Promise.all([
    prisma.user.create({
      data: {
        name: 'Dina Wijaya (Sales)',
        email: 'sales@crm.local',
        passwordHash,
        role: UserRole.SALES,
        customRoleId: salesRole.id,
        jobTitle: 'Account Executive',
        department: deptSales.name,
        departmentId: deptSales.id,
        isActive: true,
      },
    }),
    prisma.user.create({
      data: {
        name: 'Bima Saputra (Marketing)',
        email: 'marketing@crm.local',
        passwordHash,
        role: UserRole.MARKETING,
        customRoleId: marketingRole.id,
        jobTitle: 'Growth & Social Lead',
        department: deptMkt.name,
        departmentId: deptMkt.id,
        isActive: true,
      },
    }),
  ]);

  const tags = await Promise.all([
    prisma.tag.create({ data: { name: 'VIP', color: '#8b5cf6' } }),
    prisma.tag.create({ data: { name: 'Hot Lead', color: '#ef4444' } }),
    prisma.tag.create({ data: { name: 'Social Inbound', color: '#ec4899' } }),
    prisma.tag.create({ data: { name: 'Enterprise', color: '#3b82f6' } }),
    prisma.tag.create({ data: { name: 'Retainer', color: '#10b981' } }),
  ]);

  const contactsData = [
    { name: 'Andi Kusuma', email: 'andi@nusantaratech.id', phone: '+628121000111', company: 'Nusantara Tech', status: ContactStatus.CUSTOMER, source: 'INSTAGRAM', ownerId: sales.id, tagIndices: [0, 2, 3] },
    { name: 'Sari Melati', email: 'sari@kopisenja.co.id', phone: '+628121000222', company: 'Kopi Senja Group', status: ContactStatus.PROSPECT, source: 'TIKTOK', ownerId: sales.id, tagIndices: [1, 2] },
    { name: 'Budi Santoso', email: 'budi@logistikcepat.id', phone: '+628121000333', company: 'Logistik Cepat', status: ContactStatus.LEAD, source: 'YOUTUBE', ownerId: marketing.id, tagIndices: [2, 3] },
    { name: 'Citra Lestari', email: 'citra@glowbeauty.id', phone: '+628121000444', company: 'Glow Beauty ID', status: ContactStatus.CUSTOMER, source: 'INSTAGRAM', ownerId: sales.id, tagIndices: [0, 2, 4] },
    { name: 'Dimas Anggara', email: 'dimas@fintechmaju.com', phone: '+628121000555', company: 'Fintech Maju', status: ContactStatus.PROSPECT, source: 'X', ownerId: sales.id, tagIndices: [1, 3] },
    { name: 'Eka Putri', email: 'eka@edukasiplus.id', phone: '+628121000666', company: 'Edukasi Plus', status: ContactStatus.LEAD, source: 'THREADS', ownerId: marketing.id, tagIndices: [2] },
    { name: 'Fajar Hidayat', email: 'fajar@bangunkarya.co.id', phone: '+628121000777', company: 'Bangun Karya', status: ContactStatus.PROSPECT, source: 'FACEBOOK', ownerId: sales.id, tagIndices: [3] },
    { name: 'Gita Permata', email: 'gita@urbanfashion.id', phone: '+628121000888', company: 'Urban Fashion', status: ContactStatus.CUSTOMER, source: 'TIKTOK', ownerId: sales.id, tagIndices: [0, 4] },
    { name: 'Hendra Wijaya', email: 'hendra@medikacare.id', phone: '+628121000999', company: 'Medika Care', status: ContactStatus.LEAD, source: 'WEBSITE', ownerId: admin.id, tagIndices: [1] },
    { name: 'Indah Sari', email: 'indah@kulinerkita.id', phone: '+628121001000', company: 'Kuliner Kita', status: ContactStatus.CHURNED, source: 'FACEBOOK', ownerId: sales.id, tagIndices: [2] },
    { name: 'Joko Susilo', email: 'joko@agrimakmur.id', phone: '+628121001111', company: 'Agri Makmur', status: ContactStatus.LEAD, source: 'YOUTUBE', ownerId: marketing.id, tagIndices: [2] },
    { name: 'Kartika Dewi', email: 'kartika@studiokreatif.id', phone: '+628121001222', company: 'Studio Kreatif', status: ContactStatus.PROSPECT, source: 'THREADS', ownerId: sales.id, tagIndices: [1, 2] },
  ];

  const contacts = [];
  for (const c of contactsData) {
    const created = await prisma.contact.create({
      data: {
        name: c.name,
        email: c.email,
        phone: c.phone,
        company: c.company,
        status: c.status,
        source: c.source,
        ownerId: c.ownerId,
        notes: `Lead masuk dari channel ${c.source}. Tertarik dengan paket layanan CRM & Social Growth.`,
        tags: {
          create: c.tagIndices.map((idx) => ({ tagId: tags[idx].id })),
        },
      },
    });
    contacts.push(created);
  }

  const dealsData = [
    { title: 'Implementasi CRM Enterprise Nusantara Tech', value: 125000000, stage: DealStage.WON, probability: 100, contactId: contacts[0].id, ownerId: sales.id, position: 0 },
    { title: 'Paket Social Media & CRM Kopi Senja', value: 45000000, stage: DealStage.NEGOTIATION, probability: 75, contactId: contacts[1].id, ownerId: sales.id, position: 0 },
    { title: 'Automasi Lead Logistik Cepat', value: 85000000, stage: DealStage.QUALIFIED, probability: 40, contactId: contacts[2].id, ownerId: sales.id, position: 0 },
    { title: 'Retainer Campaign Q1 Glow Beauty', value: 60000000, stage: DealStage.WON, probability: 100, contactId: contacts[3].id, ownerId: sales.id, position: 1 },
    { title: 'Integrasi Sales Pipeline Fintech Maju', value: 150000000, stage: DealStage.PROPOSAL, probability: 60, contactId: contacts[4].id, ownerId: sales.id, position: 0 },
    { title: 'Onboarding Edukasi Plus', value: 28000000, stage: DealStage.NEW, probability: 20, contactId: contacts[5].id, ownerId: marketing.id, position: 0 },
    { title: 'Sistem CRM B2B Bangun Karya', value: 95000000, stage: DealStage.PROPOSAL, probability: 55, contactId: contacts[6].id, ownerId: sales.id, position: 1 },
    { title: 'TikTok Shop & CRM Sync Urban Fashion', value: 52000000, stage: DealStage.NEGOTIATION, probability: 80, contactId: contacts[7].id, ownerId: sales.id, position: 1 },
    { title: 'Trial CRM Medika Care', value: 35000000, stage: DealStage.NEW, probability: 25, contactId: contacts[8].id, ownerId: admin.id, position: 1 },
    { title: 'Reaktivasi Kuliner Kita', value: 18000000, stage: DealStage.LOST, probability: 0, contactId: contacts[9].id, ownerId: sales.id, position: 0 },
  ];

  const deals = [];
  for (const d of dealsData) {
    const created = await prisma.deal.create({
      data: {
        ...d,
        expectedCloseDate: daysFromNow(14),
      },
    });
    deals.push(created);
  }

  await prisma.activity.createMany({
    data: [
      { type: ActivityType.SOCIAL_DM, description: 'Membalas DM Instagram terkait harga paket Enterprise.', contactId: contacts[0].id, dealId: deals[0].id, userId: marketing.id },
      { type: ActivityType.CALL, description: 'Discovery call dengan tim Kopi Senja untuk kebutuhan 12 cabang.', contactId: contacts[1].id, dealId: deals[1].id, userId: sales.id },
      { type: ActivityType.EMAIL, description: 'Mengirimkan proposal PDF dan estimasi timeline implementasi.', contactId: contacts[4].id, dealId: deals[4].id, userId: sales.id },
      { type: ActivityType.MEETING, description: 'Demo produk langsung bersama VP Sales Bangun Karya.', contactId: contacts[6].id, dealId: deals[6].id, userId: sales.id },
      { type: ActivityType.NOTE, description: 'Prospek aktif berinteraksi di Threads sebelum mengisi form kontak.', contactId: contacts[5].id, dealId: deals[5].id, userId: marketing.id },
    ],
  });

  await prisma.task.createMany({
    data: [
      { title: 'Follow-up kontrak final Kopi Senja', dueDate: daysFromNow(0), priority: TaskPriority.HIGH, completed: false, contactId: contacts[1].id, dealId: deals[1].id, assigneeId: sales.id },
      { title: 'Kirim deck studi kasus ke Fintech Maju', dueDate: daysFromNow(1), priority: TaskPriority.HIGH, completed: false, contactId: contacts[4].id, dealId: deals[4].id, assigneeId: sales.id },
      { title: 'Jadwalkan onboarding call Edukasi Plus', dueDate: daysFromNow(3), priority: TaskPriority.MEDIUM, completed: false, contactId: contacts[5].id, dealId: deals[5].id, assigneeId: marketing.id },
      { title: 'Review feedback demo Bangun Karya', dueDate: daysAgo(1), priority: TaskPriority.HIGH, completed: false, contactId: contacts[6].id, dealId: deals[6].id, assigneeId: sales.id },
      { title: 'Kirim invoice termin 1 Nusantara Tech', dueDate: daysAgo(2), priority: TaskPriority.LOW, completed: true, contactId: contacts[0].id, dealId: deals[0].id, assigneeId: admin.id },
    ],
  });

  // 6 Social Media Accounts
  const socialAccountsConfig = [
    { platform: SocialPlatform.INSTAGRAM, handle: '@brandcrm.id', displayName: 'BrandCRM Official IG', profileUrl: 'https://instagram.com/brandcrm.id', baseFollowers: 48500, dailyGain: 140, baseReach: 32000, er: 0.048 },
    { platform: SocialPlatform.TIKTOK, handle: '@brandcrm.tiktok', displayName: 'BrandCRM TikTok', profileUrl: 'https://tiktok.com/@brandcrm.tiktok', baseFollowers: 82300, dailyGain: 310, baseReach: 75000, er: 0.064 },
    { platform: SocialPlatform.FACEBOOK, handle: 'BrandCRMPage', displayName: 'BrandCRM Indonesia', profileUrl: 'https://facebook.com/BrandCRMPage', baseFollowers: 26400, dailyGain: 45, baseReach: 14000, er: 0.025 },
    { platform: SocialPlatform.YOUTUBE, handle: '@BrandCRMChannel', displayName: 'BrandCRM YouTube', profileUrl: 'https://youtube.com/@BrandCRMChannel', baseFollowers: 34200, dailyGain: 95, baseReach: 28000, er: 0.041 },
    { platform: SocialPlatform.X, handle: '@brandcrm_id', displayName: 'BrandCRM X', profileUrl: 'https://x.com/brandcrm_id', baseFollowers: 19800, dailyGain: 60, baseReach: 18500, er: 0.032 },
    { platform: SocialPlatform.THREADS, handle: '@brandcrm.id', displayName: 'BrandCRM Threads', profileUrl: 'https://threads.net/@brandcrm.id', baseFollowers: 15600, dailyGain: 85, baseReach: 16200, er: 0.051 },
  ];

  for (const cfg of socialAccountsConfig) {
    const account = await prisma.socialAccount.create({
      data: {
        platform: cfg.platform,
        handle: cfg.handle,
        displayName: cfg.displayName,
        profileUrl: cfg.profileUrl,
        isConnected: true,
        lastSyncedAt: new Date(),
      },
    });

    // Generate 30 days of metrics
    let runningFollowers = cfg.baseFollowers;
    const dailyMetrics = [];
    for (let day = 29; day >= 0; day--) {
      const variance = ((day * 7 + cfg.platform.length * 13) % 10) / 10; // deterministic 0..0.9
      const gained = Math.round(cfg.dailyGain * (0.7 + variance * 0.6));
      runningFollowers += gained;
      const reach = Math.round(cfg.baseReach * (0.8 + variance * 0.5));
      const impressions = Math.round(reach * 1.32);
      const engagements = Math.round(reach * cfg.er);
      const profileViews = Math.round(reach * 0.06);
      const clicks = Math.round(reach * 0.018);

      dailyMetrics.push({
        accountId: account.id,
        date: daysAgo(day),
        followers: runningFollowers,
        followersGained: gained,
        impressions,
        reach,
        engagements,
        profileViews,
        clicks,
        sourceType: MetricSourceType.MOCK,
      });
    }

    await prisma.socialMetricDaily.createMany({ data: dailyMetrics });

    // Create 3 sample posts per account
    const postTypesByPlatform: Record<SocialPlatform, SocialPostType[]> = {
      INSTAGRAM: [SocialPostType.REEL, SocialPostType.CAROUSEL, SocialPostType.IMAGE],
      TIKTOK: [SocialPostType.VIDEO, SocialPostType.VIDEO, SocialPostType.VIDEO],
      FACEBOOK: [SocialPostType.VIDEO, SocialPostType.IMAGE, SocialPostType.CAROUSEL],
      YOUTUBE: [SocialPostType.VIDEO, SocialPostType.SHORT, SocialPostType.VIDEO],
      X: [SocialPostType.THREAD, SocialPostType.IMAGE, SocialPostType.THREAD],
      THREADS: [SocialPostType.THREAD, SocialPostType.IMAGE, SocialPostType.THREAD],
      WHATSAPP: [SocialPostType.IMAGE, SocialPostType.VIDEO, SocialPostType.IMAGE],
    };

    const titles = [
      `Cara Meningkatkan Konversi Lead dari ${cfg.platform} ke CRM`,
      `Studi Kasus: Pertumbuhan Sales 3x Lipat dalam 60 Hari`,
      `5 Metrik Wajib Dipantau Tim Marketing Setiap Minggu`,
    ];

    const types = postTypesByPlatform[cfg.platform];
    const posts = titles.map((title, idx) => {
      const views = Math.round(cfg.baseReach * (1.2 - idx * 0.2));
      const reach = Math.round(views * 0.86);
      const impressions = Math.round(views * 1.24);
      const likes = Math.round(views * cfg.er * 0.72);
      const comments = Math.round(views * cfg.er * 0.12);
      const shares = Math.round(views * cfg.er * 0.1);
      const saves = Math.round(views * cfg.er * 0.06);
      const clicks = Math.round(views * 0.032);
      const avgWatchSeconds = types[idx] === SocialPostType.REEL || types[idx] === SocialPostType.VIDEO || types[idx] === SocialPostType.SHORT ? 28 + idx * 7 : 0;
      const engagementRate = Number((((likes + comments + shares + saves) / Math.max(views, 1)) * 100).toFixed(2));

      return {
        accountId: account.id,
        externalId: `${cfg.platform.toLowerCase()}-post-${idx + 1}`,
        titleOrCaption: title,
        postType: types[idx],
        publishedAt: daysAgo(idx * 4 + 2),
        views,
        reach,
        impressions,
        likes,
        comments,
        shares,
        saves,
        clicks,
        avgWatchSeconds,
        permalink: cfg.profileUrl ? `${cfg.profileUrl}/post/${idx + 1}` : null,
        engagementRate,
      };
    });

    await prisma.socialPost.createMany({ data: posts });
  }

  // Omnichannel Inbox Conversations & Messages
  const conv1 = await prisma.conversation.create({
    data: {
      contactId: contacts[0].id,
      channel: 'INSTAGRAM',
      status: 'OPEN',
      unreadCount: 1,
      assigneeId: sales.id,
      lastMessagePreview: 'Apakah paket Enterprise sudah termasuk integrasi multi-cabang?',
      lastMessageAt: new Date(Date.now() - 1000 * 60 * 12),
      messages: {
        create: [
          {
            direction: 'INBOUND',
            body: 'Halo tim PulseCRM, saya lihat Reels kalian soal automasi lead IG. Boleh minta pricelist?',
            senderName: contacts[0].name,
            createdAt: new Date(Date.now() - 1000 * 60 * 45),
          },
          {
            direction: 'OUTBOUND',
            body: 'Halo Pak Andi! Tentu, untuk tim Nusantara Tech kami rekomendasikan paket Enterprise. Apakah ada target jumlah user?',
            senderName: sales.name,
            senderId: sales.id,
            createdAt: new Date(Date.now() - 1000 * 60 * 30),
          },
          {
            direction: 'OUTBOUND',
            body: 'Note internal: Nusantara Tech sudah masuk stage WON di pipeline Q1, pastikan CS follow-up add-on cabang.',
            senderName: sales.name,
            senderId: sales.id,
            isInternalNote: true,
            createdAt: new Date(Date.now() - 1000 * 60 * 20),
          },
          {
            direction: 'INBOUND',
            body: 'Apakah paket Enterprise sudah termasuk integrasi multi-cabang?',
            senderName: contacts[0].name,
            createdAt: new Date(Date.now() - 1000 * 60 * 12),
          },
        ],
      },
    },
  });

  await prisma.conversation.create({
    data: {
      contactId: contacts[1].id,
      channel: 'TIKTOK',
      status: 'OPEN',
      unreadCount: 2,
      assigneeId: marketing.id,
      lastMessagePreview: 'Tim kami siap demo hari Kamis jam 14:00 WIB.',
      lastMessageAt: new Date(Date.now() - 1000 * 60 * 55),
      messages: {
        create: [
          {
            direction: 'INBOUND',
            body: 'Kak, kami dari Kopi Senja mau tanya soal tracking ROI konten TikTok yang masuk ke CRM.',
            senderName: contacts[1].name,
            createdAt: new Date(Date.now() - 1000 * 60 * 90),
          },
          {
            direction: 'INBOUND',
            body: 'Tim kami siap demo hari Kamis jam 14:00 WIB.',
            senderName: contacts[1].name,
            createdAt: new Date(Date.now() - 1000 * 60 * 55),
          },
        ],
      },
    },
  });

  await prisma.conversation.create({
    data: {
      contactId: contacts[5].id,
      channel: 'THREADS',
      status: 'OPEN',
      unreadCount: 0,
      assigneeId: marketing.id,
      lastMessagePreview: 'Baik kak, link deck sudah kami kirimkan via email ya.',
      lastMessageAt: new Date(Date.now() - 1000 * 60 * 180),
      messages: {
        create: [
          {
            direction: 'INBOUND',
            body: 'Halo! Tertarik dengan thread kalian soal social attribution. Boleh kirimkan deck-nya?',
            senderName: contacts[5].name,
            createdAt: new Date(Date.now() - 1000 * 60 * 210),
          },
          {
            direction: 'OUTBOUND',
            body: 'Baik kak, link deck sudah kami kirimkan via email ya.',
            senderName: marketing.name,
            senderId: marketing.id,
            createdAt: new Date(Date.now() - 1000 * 60 * 180),
          },
        ],
      },
    },
  });

  await prisma.conversation.create({
    data: {
      contactId: contacts[6].id,
      channel: 'FACEBOOK',
      status: 'RESOLVED',
      unreadCount: 0,
      assigneeId: sales.id,
      lastMessagePreview: 'Terima kasih, invoice sudah kami terima dengan baik.',
      lastMessageAt: new Date(Date.now() - 1000 * 60 * 60 * 24),
      messages: {
        create: [
          {
            direction: 'INBOUND',
            body: 'Terima kasih, invoice sudah kami terima dengan baik.',
            senderName: contacts[6].name,
            createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24),
          },
        ],
      },
    },
  });

  // WABA Accounts, Templates & Broadcasts (Multi-WABA scoped)
  const wabaSales = await prisma.socialAccount.create({
    data: {
      platform: SocialPlatform.WHATSAPP,
      handle: '+6281190001001',
      displayName: 'BrandCRM Sales WABA',
      category: 'Sales & Marketing',
      connectionMode: 'API',
      externalAccountId: 'waba_sales_1001',
      isConnected: true,
      lastSyncedAt: new Date(),
    },
  });

  const wabaSupport = await prisma.socialAccount.create({
    data: {
      platform: SocialPlatform.WHATSAPP,
      handle: '+6281190002002',
      displayName: 'BrandCRM Support WABA',
      category: 'Customer Support',
      connectionMode: 'API',
      externalAccountId: 'waba_support_2002',
      isConnected: true,
      lastSyncedAt: new Date(),
    },
  });

  const [tplWelcome, tplDemo, tplTicket] = await Promise.all([
    prisma.wabaTemplate.create({
      data: {
        socialAccountId: wabaSales.id,
        name: 'welcome_lead_crm',
        category: 'UTILITY',
        language: 'id',
        status: 'APPROVED',
        headerText: 'Halo dari PulseCRM 👋',
        bodyText: 'Halo {{1}}, terima kasih telah menghubungi tim {{2}}. Ada yang bisa kami bantu untuk kebutuhan bisnis Anda hari ini?',
        footerText: 'Balas STOP untuk berhenti menerima pesan',
        buttonLabel: 'Jadwalkan Demo',
      },
    }),
    prisma.wabaTemplate.create({
      data: {
        socialAccountId: wabaSales.id,
        name: 'promo_q1_enterprise',
        category: 'MARKETING',
        language: 'id',
        status: 'APPROVED',
        headerText: 'Penawaran Khusus Q1 🚀',
        bodyText: 'Halo {{1}}, dapatkan diskon 20% untuk paket Enterprise CRM & Social Analytics khusus untuk {{2}} bulan ini.',
        footerText: 'PulseCRM Official',
        buttonLabel: 'Klaim Penawaran',
      },
    }),
    prisma.wabaTemplate.create({
      data: {
        socialAccountId: wabaSupport.id,
        name: 'ticket_update_v1',
        category: 'UTILITY',
        language: 'id',
        status: 'APPROVED',
        headerText: 'Update Tiket Layanan 🛠️',
        bodyText: 'Halo {{1}}, tiket bantuan #{{2}} Anda telah kami selesaikan. Silakan cek dashboard atau balas pesan ini jika butuh bantuan lanjutan.',
        footerText: 'Tim Support BrandCRM',
      },
    }),
    prisma.wabaTemplate.create({
      data: {
        socialAccountId: wabaSales.id,
        name: 'invoice_reminder_v1',
        category: 'UTILITY',
        language: 'id',
        status: 'PENDING',
        bodyText: 'Halo {{1}}, pengingat tagihan untuk layanan {{2}} akan jatuh tempo dalam 3 hari.',
      },
    }),
  ]);

  await prisma.wabaBroadcast.createMany({
    data: [
      {
        socialAccountId: wabaSales.id,
        name: 'Campaign Onboarding Leads Desember',
        templateId: tplWelcome.id,
        targetSummary: 'Status: LEAD (Social Inbound)',
        totalRecipients: 45,
        sentCount: 45,
        deliveredCount: 43,
        readCount: 36,
        failedCount: 2,
        status: 'COMPLETED',
        sentAt: new Date(Date.now() - 1000 * 60 * 60 * 48),
        createdById: marketing.id,
      },
      {
        socialAccountId: wabaSales.id,
        name: 'Promo Enterprise Q1 Prospects',
        templateId: tplDemo.id,
        targetSummary: 'Status: PROSPECT',
        totalRecipients: 28,
        sentCount: 28,
        deliveredCount: 27,
        readCount: 22,
        failedCount: 1,
        status: 'COMPLETED',
        sentAt: new Date(Date.now() - 1000 * 60 * 60 * 12),
        createdById: sales.id,
      },
      {
        socialAccountId: wabaSupport.id,
        name: 'Notifikasi Maintenance & Tiket Selesai',
        templateId: tplTicket.id,
        targetSummary: 'Pelanggan Aktif (WON)',
        totalRecipients: 19,
        sentCount: 19,
        deliveredCount: 19,
        readCount: 17,
        failedCount: 0,
        status: 'COMPLETED',
        sentAt: new Date(Date.now() - 1000 * 60 * 60 * 6),
        createdById: admin.id,
      },
    ],
  });

  // WABA Account Configs (Profile, Quality Rating, Tier, Webhook)
  await prisma.wabaAccountConfig.createMany({
    data: [
      {
        socialAccountId: wabaSales.id,
        qualityRating: 'GREEN',
        messagingTier: 'TIER_100K',
        isVerifiedBusiness: true,
        about: 'Tim Sales Enterprise PulseCRM — Konsultasi & Demo Produk.',
        businessCategory: 'Software & Technology',
        website: 'https://pulsecrm.id',
        email: 'sales@pulsecrm.id',
        address: 'Jl. Jend. Sudirman Kav. 52-53, Jakarta Selatan',
        businessHours: 'Senin - Jumat, 08:30 - 17:30 WIB',
        webhookUrl: 'https://crm.pulsecrm.id/api/waba/webhooks',
        webhookVerifyToken: 'pulsecrm_waba_sales_2026',
      },
      {
        socialAccountId: wabaSupport.id,
        qualityRating: 'GREEN',
        messagingTier: 'TIER_10K',
        isVerifiedBusiness: true,
        about: 'Layanan Bantuan Pelanggan 24/7 PulseCRM.',
        businessCategory: 'Customer Service',
        website: 'https://help.pulsecrm.id',
        email: 'support@pulsecrm.id',
        address: 'Jl. Jend. Sudirman Kav. 52-53, Jakarta Selatan',
        businessHours: 'Senin - Minggu, 08:00 - 21:00 WIB',
        webhookUrl: 'https://crm.pulsecrm.id/api/waba/webhooks',
        webhookVerifyToken: 'pulsecrm_waba_support_2026',
      },
    ],
  });

  // WABA Auto-Reply Rules
  await prisma.wabaAutoReplyRule.createMany({
    data: [
      {
        socialAccountId: wabaSales.id,
        name: 'Welcome Greeting Prospek Baru',
        triggerType: 'WELCOME',
        replyText: 'Halo! Terima kasih sudah menghubungi Sales PulseCRM. Silakan balas dengan HARGA atau DEMO untuk info lebih lanjut.',
        templateId: tplWelcome.id,
        isActive: true,
        hitCount: 142,
      },
      {
        socialAccountId: wabaSales.id,
        name: 'Keyword Harga & Pricelist',
        triggerType: 'KEYWORD',
        keywords: 'harga, pricelist, paket, biaya',
        replyText: 'Paket Enterprise PulseCRM mulai dari Rp 1.500.000/bulan. Tim Sales kami akan segera mengirimkan penawaran resmi.',
        isActive: true,
        hitCount: 89,
      },
      {
        socialAccountId: wabaSales.id,
        name: 'Out of Office Malam & Akhir Pekan',
        triggerType: 'OUT_OF_OFFICE',
        replyText: 'Terima kasih telah menghubungi kami. Saat ini di luar jam operasional (08:30–17:30 WIB). Pesan Anda akan dibalas esok hari.',
        isActive: true,
        hitCount: 37,
      },
      {
        socialAccountId: wabaSupport.id,
        name: 'Auto-Reply Tiket Bantuan',
        triggerType: 'KEYWORD',
        keywords: 'tiket, error, bantuan, kendala',
        replyText: 'Mohon sebutkan ID akun atau email terdaftar Anda agar tim Support dapat segera memeriksa kendala tersebut.',
        templateId: tplTicket.id,
        isActive: true,
        hitCount: 64,
      },
    ],
  });

  // WABA Drip Sequences
  await prisma.wabaDripSequence.createMany({
    data: [
      {
        socialAccountId: wabaSales.id,
        name: 'Onboarding Lead Baru (Hari ke-1)',
        triggerEvent: 'LEAD_CREATED',
        delayHours: 1,
        templateId: tplWelcome.id,
        isActive: true,
        enrolledCount: 58,
        sentCount: 54,
      },
      {
        socialAccountId: wabaSales.id,
        name: 'Follow-up Proposal 48 Jam',
        triggerEvent: 'DEAL_PROPOSAL',
        delayHours: 48,
        templateId: tplDemo.id,
        isActive: true,
        enrolledCount: 24,
        sentCount: 19,
      },
      {
        socialAccountId: wabaSupport.id,
        name: 'Konfirmasi Penyelesaian Tiket',
        triggerEvent: 'TAG_ADDED',
        delayHours: 2,
        templateId: tplTicket.id,
        isActive: true,
        enrolledCount: 31,
        sentCount: 30,
      },
    ],
  });

  // WABA Webhook Logs
  await prisma.wabaWebhookLog.createMany({
    data: [
      {
        socialAccountId: wabaSales.id,
        eventType: 'MESSAGE_STATUS',
        status: 'READ',
        recipientPhone: '+6281234567890',
        payloadSummary: 'Template welcome_lead_crm dibaca oleh Budi Santoso (wamid.HBgM...01)',
        createdAt: new Date(Date.now() - 1000 * 60 * 18),
      },
      {
        socialAccountId: wabaSales.id,
        eventType: 'MESSAGE_STATUS',
        status: 'DELIVERED',
        recipientPhone: '+6281398765432',
        payloadSummary: 'Template promo_q1_enterprise terkirim ke Andi Wijaya (wamid.HBgM...02)',
        createdAt: new Date(Date.now() - 1000 * 60 * 42),
      },
      {
        socialAccountId: wabaSales.id,
        eventType: 'MESSAGE_STATUS',
        status: 'FAILED',
        recipientPhone: '+6281999990000',
        errorCode: '131026',
        errorMessage: 'Message Undeliverable: Nomor tujuan tidak terdaftar di WhatsApp.',
        payloadSummary: 'Gagal kirim promo_q1_enterprise ke +6281999990000',
        createdAt: new Date(Date.now() - 1000 * 60 * 95),
      },
      {
        socialAccountId: wabaSupport.id,
        eventType: 'INBOUND_MESSAGE',
        status: 'RECEIVED',
        recipientPhone: '+6281122334455',
        payloadSummary: 'Pesan masuk: "Halo tim support, tiket #402 sudah aman terima kasih"',
        createdAt: new Date(Date.now() - 1000 * 60 * 25),
      },
    ],
  });

  // Mark 1 contact as OPT_OUT for compliance testing
  if (contacts[2]) {
    await prisma.contact.update({
      where: { id: contacts[2].id },
      data: { wabaOptInStatus: 'OPT_OUT', wabaOptOutAt: new Date(Date.now() - 1000 * 60 * 60 * 24) },
    });
  }

  await prisma.auditLog.createMany({
    data: [
      {
        userId: admin.id,
        userName: admin.name,
        action: 'UPDATE',
        entityType: 'WABA_CONFIG',
        entityId: wabaSales.id,
        summary: 'Memperbarui Profil Bisnis & Webhook Token untuk BrandCRM Sales WABA',
        createdAt: new Date(Date.now() - 1000 * 60 * 180),
      },
      {
        userId: marketing.id,
        userName: marketing.name,
        action: 'CREATE',
        entityType: 'WABA_BROADCAST',
        summary: 'Meluncurkan broadcast "Campaign Onboarding Leads Desember" (45 penerima)',
        createdAt: new Date(Date.now() - 1000 * 60 * 120),
      },
      {
        userId: sales.id,
        userName: sales.name,
        action: 'CREATE',
        entityType: 'WABA_TEMPLATE',
        summary: 'Membuat template WABA "promo_q1_enterprise" (MARKETING)',
        createdAt: new Date(Date.now() - 1000 * 60 * 90),
      },
      {
        userId: admin.id,
        userName: admin.name,
        action: 'UPDATE',
        entityType: 'WABA_OPT_IN',
        summary: 'Menandai 1 kontak sebagai OPT_OUT untuk kepatuhan WABA',
        createdAt: new Date(Date.now() - 1000 * 60 * 45),
      },
    ],
  });

  console.log(`Seed completed successfully! (Sample conversation: ${conv1.id})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
