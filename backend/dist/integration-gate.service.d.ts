import { PrismaService } from './prisma.service';
export declare class IntegrationGateService {
    private prisma;
    constructor(prisma: PrismaService);
    evaluate(integrationId: string, featureKey: string, policy: 'BLOCK' | 'SKIP', entityId: string): Promise<{
        allowed: boolean;
        skipped: boolean;
    }>;
}
