"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ClinicController = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("./prisma.service");
const integration_gate_service_1 = require("./integration-gate.service");
let ClinicController = class ClinicController {
    prisma;
    gate;
    constructor(prisma, gate) {
        this.prisma = prisma;
        this.gate = gate;
    }
    async getAllFeatures() {
        return this.prisma.featureToggle.findMany();
    }
    async toggleFeature(key, body) {
        return this.prisma.featureToggle.update({
            where: { key },
            data: { enabled: body.enabled },
        });
    }
    async getOutcomes() {
        return this.prisma.integrationOutcome.findMany({
            orderBy: { createdAt: 'desc' },
            take: 20,
        });
    }
    async createPrescription(visitId, body) {
        await this.gate.evaluate('poli.create-prescription', 'pharmacy', 'BLOCK', visitId);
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
    async getAccountLedger(visitId) {
        const visit = await this.prisma.patientVisit.findUnique({
            where: { id: visitId },
            include: {
                patient: true,
                bills: { include: { payments: true }, orderBy: { version: 'asc' } },
                adjustments: { orderBy: { createdAt: 'asc' } },
                journals: { orderBy: { createdAt: 'asc' } },
            },
        });
        if (!visit)
            throw new common_1.NotFoundException('Kunjungan tidak ditemukan');
        const totalDebit = visit.journals.reduce((sum, j) => sum + j.debit, 0);
        const totalCredit = visit.journals.reduce((sum, j) => sum + j.credit, 0);
        const balance = totalDebit - totalCredit;
        return {
            visit,
            summary: {
                totalDebit,
                totalCredit,
                balance,
            },
        };
    }
    async payBill(billId, body) {
        const bill = await this.prisma.patientBill.findUnique({
            where: { id: billId },
        });
        if (!bill)
            throw new common_1.NotFoundException('Tagihan tidak ditemukan');
        await this.gate.evaluate('billing.post-journal', 'billing', 'BLOCK', bill.visitId);
        const existing = await this.prisma.paymentAllocation.findUnique({
            where: { requestId: body.requestId },
        });
        if (existing)
            return existing;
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
    async cancelAndReplace(billId, body) {
        const oldBill = await this.prisma.patientBill.findUnique({
            where: { id: billId },
            include: { visit: true },
        });
        if (!oldBill)
            throw new common_1.NotFoundException('Tagihan tidak ditemukan');
        if (oldBill.status === 'CANCELLED') {
            throw new common_1.BadRequestException('Tagihan ini sudah dibatalkan sebelumnya');
        }
        if (oldBill.visit.status === 'DISCHARGED') {
            throw new common_1.BadRequestException('Kunjungan sudah selesai, gunakan Catatan Manual');
        }
        await this.gate.evaluate('billing.post-journal', 'billing', 'BLOCK', oldBill.visitId);
        return this.prisma.$transaction(async (tx) => {
            await tx.patientBill.update({
                where: { id: billId },
                data: { status: 'CANCELLED' },
            });
            await tx.journalEntry.create({
                data: {
                    visitId: oldBill.visitId,
                    description: `Jurnal Balik Pembatalan Tagihan #${oldBill.version}: ${body.reason}`,
                    debit: 0,
                    credit: oldBill.totalAmount,
                },
            });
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
    async createAdjustment(visitId, body) {
        await this.gate.evaluate('billing.post-journal', 'billing', 'BLOCK', visitId);
        if (!body.reason || body.reason.trim() === '') {
            throw new common_1.BadRequestException('Alasan penyesuaian wajib diisi');
        }
        if (body.type === 'REFUND' && !body.proofUrl) {
            throw new common_1.BadRequestException('Bukti transfer wajib dilampirkan untuk REFUND');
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
};
exports.ClinicController = ClinicController;
__decorate([
    (0, common_1.Get)('admin/features'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ClinicController.prototype, "getAllFeatures", null);
__decorate([
    (0, common_1.Patch)('admin/features/:key'),
    __param(0, (0, common_1.Param)('key')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], ClinicController.prototype, "toggleFeature", null);
__decorate([
    (0, common_1.Get)('admin/integration-outcomes'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ClinicController.prototype, "getOutcomes", null);
__decorate([
    (0, common_1.Post)('poli/visits/:visitId/prescriptions'),
    __param(0, (0, common_1.Param)('visitId')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], ClinicController.prototype, "createPrescription", null);
__decorate([
    (0, common_1.Get)('billing/accounts/:visitId'),
    __param(0, (0, common_1.Param)('visitId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ClinicController.prototype, "getAccountLedger", null);
__decorate([
    (0, common_1.Post)('billing/bills/:billId/pay'),
    __param(0, (0, common_1.Param)('billId')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], ClinicController.prototype, "payBill", null);
__decorate([
    (0, common_1.Post)('billing/bills/:billId/cancel-replace'),
    __param(0, (0, common_1.Param)('billId')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], ClinicController.prototype, "cancelAndReplace", null);
__decorate([
    (0, common_1.Post)('billing/accounts/:visitId/adjustments'),
    __param(0, (0, common_1.Param)('visitId')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], ClinicController.prototype, "createAdjustment", null);
exports.ClinicController = ClinicController = __decorate([
    (0, common_1.Controller)('api/v1'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        integration_gate_service_1.IntegrationGateService])
], ClinicController);
//# sourceMappingURL=clinic.controller.js.map