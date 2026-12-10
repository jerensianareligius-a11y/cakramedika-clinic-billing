import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const features = [
    { key: 'outpatient', name: 'Poli Rawat Jalan', enabled: true },
    { key: 'pharmacy', name: 'Farmasi & Apotek', enabled: true },
    { key: 'laboratory', name: 'Laboratorium Klinik', enabled: true },
    { key: 'billing', name: 'Billing & Kasir', enabled: true },
  ];

  for (const f of features) {
    await prisma.featureToggle.upsert({
      where: { key: f.key },
      update: {},
      create: f,
    });
  }

  const patient = await prisma.patient.upsert({
    where: { medicalRecordNo: 'RM-2026-001' },
    update: {},
    create: {
      medicalRecordNo: 'RM-2026-001',
      fullName: 'Budi Santoso',
      insuranceType: 'UMUM',
    },
  });

  await prisma.patientVisit.upsert({
    where: { id: 'VIS-001' },
    update: {},
    create: {
      id: 'VIS-001',
      patientId: patient.id,
      polyclinicName: 'Poli Umum',
      status: 'OPEN',
    },
  });

  await prisma.patientBill.create({
    data: {
      visitId: 'VIS-001',
      version: 1,
      status: 'APPROVED',
      totalAmount: 150000,
      notes: 'Konsultasi Dokter Umum + Paket Obat Awal',
    },
  });

  await prisma.journalEntry.create({
    data: {
      visitId: 'VIS-001',
      description: 'Tagihan Awal #1 (Konsultasi + Obat)',
      debit: 150000,
      credit: 0,
    },
  });

  console.log('Seed data CakraMedika berhasil dijalankan!');
}

main()
  .catch((e) => console.error(e))
  .finally(async () => await prisma.$disconnect());
