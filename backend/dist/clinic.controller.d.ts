import { PrismaService } from './prisma.service';
import { IntegrationGateService } from './integration-gate.service';
export declare class ClinicController {
    private prisma;
    private gate;
    constructor(prisma: PrismaService, gate: IntegrationGateService);
    getAllFeatures(): Promise<{
        key: string;
        name: string;
        enabled: boolean;
    }[]>;
    toggleFeature(key: string, body: {
        enabled: boolean;
    }): Promise<{
        key: string;
        name: string;
        enabled: boolean;
    }>;
    getOutcomes(): Promise<{
        id: string;
        integrationId: string;
        featureKey: string;
        policy: string;
        outcome: string;
        entityId: string;
        createdAt: Date;
    }[]>;
    createPrescription(visitId: string, body: {
        items: string;
        totalCost: number;
    }): Promise<{
        id: string;
        createdAt: Date;
        visitId: string;
        items: string;
        totalCost: number;
    }>;
    getAccountLedger(visitId: string): Promise<{
        visit: {
            patient: {
                id: string;
                medicalRecordNo: string;
                fullName: string;
                insuranceType: string;
            };
            bills: ({
                payments: {
                    id: string;
                    billId: string;
                    requestId: string;
                    amount: number;
                    paymentMethod: string;
                    paidAt: Date;
                }[];
            } & {
                id: string;
                createdAt: Date;
                visitId: string;
                status: string;
                version: number;
                totalAmount: number;
                notes: string | null;
            })[];
            adjustments: {
                id: string;
                createdAt: Date;
                visitId: string;
                status: string;
                amount: number;
                type: string;
                direction: string;
                reason: string;
                proofUrl: string | null;
            }[];
            journals: {
                id: string;
                createdAt: Date;
                visitId: string;
                description: string;
                debit: number;
                credit: number;
            }[];
        } & {
            id: string;
            patientId: string;
            polyclinicName: string;
            status: string;
            visitedAt: Date;
        };
        summary: {
            totalDebit: number;
            totalCredit: number;
            balance: number;
        };
    }>;
    payBill(billId: string, body: {
        requestId: string;
        amount: number;
        paymentMethod?: string;
    }): Promise<{
        id: string;
        billId: string;
        requestId: string;
        amount: number;
        paymentMethod: string;
        paidAt: Date;
    }>;
    cancelAndReplace(billId: string, body: {
        newAmount: number;
        reason: string;
    }): Promise<{
        id: string;
        createdAt: Date;
        visitId: string;
        status: string;
        version: number;
        totalAmount: number;
        notes: string | null;
    }>;
    createAdjustment(visitId: string, body: {
        type: string;
        direction: 'INCREASE' | 'DECREASE';
        amount: number;
        reason: string;
        proofUrl?: string;
    }): Promise<{
        id: string;
        createdAt: Date;
        visitId: string;
        status: string;
        amount: number;
        type: string;
        direction: string;
        reason: string;
        proofUrl: string | null;
    }>;
}
