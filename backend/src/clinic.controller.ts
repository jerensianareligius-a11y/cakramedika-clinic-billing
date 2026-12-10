import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { IntegrationGateService } from './integration-gate.service';

@Controller('api/v1')
export class ClinicController {
  constructor(
    private prisma: PrismaService,
    private gate: IntegrationGateService,
  ) {}

  // --- ENDPOINT PRD-002: FEATURE MANAGEMENT & GATING ---

  @Get('admin/features')
  async getAllFeatures() {
    return this.prisma.featureToggle.findMany();
  }

  @Patch('admin/features/:key')
  async toggleFeature(
    @Param('key') key: string,
    @Body() body: { enabled: boolean },
  ) {
    return this.prisma.featureToggle.update({
      where: { key },
      data: { enabled: body.enabled },
    });
  }

  @Get('admin/integration-outcomes')
  async getOutcomes() {
    return this.prisma.integrationOutcome.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  // Simulasi Dokter Poli Kirim Resep ke Farmasi (Terkena Gate 'pharmacy')
  @Post('poli/visits/:visitId/prescriptions')
  async createPrescription(
    @Param('visitId') visitId: string,
    @Body() body: { items: string; totalCost: number },
  ) {
    // BR-02: Cek gate SEBELUM transaksi database dimulai
    await this.gate.evaluate(
      'poli.create-prescription',
      'pharmacy',
      'BLOCK',
      visitId,
    );

    return this.prisma.$transaction(async (tx) => {
      const rx = await tx.prescription.create({
        data: { visitId, items: body.items, totalCost: Number(body.totalCost) },
      });

      const lastBill = await tx.patientBill.findFirst({
        where: { visitId },
        orderBy: { version: 'desc' },
      });

      const nextVersion = (lastBill?.version || 0) + 1;
      await tx.patientBill.create({
        data: {
          visitId,
          version: nextVersion,
          status: 'APPROVED',
          totalAmount: Number(body.totalCost),
          notes: `Resep Obat: ${body.items}`,
        },
      });

      await tx.journalEntry.create({
        data: {
          visitId,
          description: `Tagihan #${nextVersion} (Resep: ${body.items})`,
          debit: Number(body.totalCost),
          credit: 0,
        },
      });

      return rx;
    });
  }

  // --- ENDPOINT PRD-001: BILLING ACCOUNT LEDGER ---

  @Get('billing/accounts/:visitId')
  async getAccountLedger(@Param('visitId') visitId: string) {
    const visit = await this.prisma.patientVisit.findUnique({
      where: { id: visitId },
      include: {
        patient: true,
        bills: { include: { payments: true }, orderBy: { version: 'asc' } },
        adjustments: { orderBy: { createdAt: 'asc' } },
        journals: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!visit) throw new NotFoundException('Kunjungan tidak ditemukan');

    const totalDebit = visit.journals.reduce((sum, j) => sum + j.debit, 0);
    const totalCredit = visit.journals.reduce((sum, j) => sum + j.credit, 0);
    const balance = totalDebit - totalCredit;

    return {
      visit,
      summary: {
        totalDebit,
        totalCredit,
        balance, // Positif = Kurang bayar, Negatif = Saldo lebih (overpayment)
      },
    };
  }

  // Catat Pembayaran (Idempoten via requestId)
  @Post('billing/bills/:billId/pay')
  async payBill(
    @Param('billId') billId: string,
    @Body() body: { requestId: string; amount: number; paymentMethod?: string },
  ) {
    const bill = await this.prisma.patientBill.findUnique({
      where: { id: billId },
    });
    if (!bill) throw new NotFoundException('Tagihan tidak ditemukan');

    await this.gate.evaluate('billing.post-journal', 'billing', 'BLOCK', bill.visitId);

    // BR-06: Cek idempotensi
    const existing = await this.prisma.paymentAllocation.findUnique({
      where: { requestId: body.requestId },
    });
    if (existing) return existing;

    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.paymentAllocation.create({
        data: {
          billId,
          requestId: body.requestId,
          amount: Number(body.amount),
          paymentMethod: body.paymentMethod || 'TUNAI',
        },
      });

      await tx.journalEntry.create({
        data: {
          visitId: bill.visitId,
          description: `Pembayaran Tagihan #${bill.version} (${payment.paymentMethod})`,
          debit: 0,
          credit: Number(body.amount),
        },
      });

      return payment;
    });
  }

  // Batalkan Tagihan & Buat Tagihan Pengganti (BR-03 & BR-04)
  @Post('billing/bills/:billId/cancel-replace')
  async cancelAndReplace(
    @Param('billId') billId: string,
    @Body() body: { newAmount: number; reason: string },
  ) {
    const oldBill = await this.prisma.patientBill.findUnique({
      where: { id: billId },
      include: { visit: true },
    });
    if (!oldBill) throw new NotFoundException('Tagihan tidak ditemukan');
    if (oldBill.status === 'CANCELLED') {
      throw new BadRequestException('Tagihan ini sudah dibatalkan sebelumnya');
    }
    if (oldBill.visit.status === 'DISCHARGED') {
      throw new BadRequestException('Kunjungan sudah selesai, gunakan Catatan Manual');
    }

    await this.gate.evaluate('billing.post-journal', 'billing', 'BLOCK', oldBill.visitId);

    return this.prisma.$transaction(async (tx) => {
      await tx.patientBill.update({
        where: { id: billId },
        data: { status: 'CANCELLED' },
      });

      // Jurnal balik tagihan lama (BR-02)
      await tx.journalEntry.create({
        data: {
          visitId: oldBill.visitId,
          description: `Jurnal Balik Pembatalan Tagihan #${oldBill.version}: ${body.reason}`,
          debit: 0,
          credit: oldBill.totalAmount,
        },
      });

      // Buat tagihan pengganti
      const newVersion = oldBill.version + 1;
      const newBill = await tx.patientBill.create({
        data: {
          visitId: oldBill.visitId,
          version: newVersion,
          status: 'APPROVED',
          totalAmount: Number(body.newAmount),
          notes: `Pengganti #${oldBill.version}: ${body.reason}`,
        },
      });

      await tx.journalEntry.create({
        data: {
          visitId: oldBill.visitId,
          description: `Tagihan Pengganti #${newVersion} (${body.reason})`,
          debit: Number(body.newAmount),
          credit: 0,
        },
      });

      return newBill;
    });
  }

  // Catatan Penyesuaian Manual (BR-05)
  @Post('billing/accounts/:visitId/adjustments')
  async createAdjustment(
    @Param('visitId') visitId: string,
    @Body()
    body: {
      type: string;
      direction: 'INCREASE' | 'DECREASE';
      amount: number;
      reason: string;
      proofUrl?: string;
    },
  ) {
    await this.gate.evaluate('billing.post-journal', 'billing', 'BLOCK', visitId);

    if (!body.reason || body.reason.trim() === '') {
      throw new BadRequestException('Alasan penyesuaian wajib diisi');
    }
    if (body.type === 'REFUND' && !body.proofUrl) {
      throw new BadRequestException('Bukti transfer wajib dilampirkan untuk REFUND');
    }

    return this.prisma.$transaction(async (tx) => {
      const adj = await tx.billingAdjustment.create({
        data: {
          visitId,
          type: body.type,
          direction: body.direction,
          amount: Number(body.amount),
          reason: body.reason,
          proofUrl: body.proofUrl || null,
        },
      });

      await tx.journalEntry.create({
        data: {
          visitId,
          description: `Catatan Manual (${body.type}): ${body.reason}`,
          debit: body.direction === 'INCREASE' ? Number(body.amount) : 0,
          credit: body.direction === 'DECREASE' ? Number(body.amount) : 0,
        },
      });

      return adj;
    });
  }
}
