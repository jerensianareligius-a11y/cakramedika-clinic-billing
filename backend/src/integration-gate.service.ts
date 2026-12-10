import { Injectable, ConflictException } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Injectable()
export class IntegrationGateService {
  constructor(private prisma: PrismaService) {}

  async evaluate(
    integrationId: string,
    featureKey: string,
    policy: 'BLOCK' | 'SKIP',
    entityId: string,
  ) {
    const feature = await this.prisma.featureToggle.findUnique({
      where: { key: featureKey },
    });

    // BR-01: Fail-closed jika modul tidak ditemukan atau disabled
    if (!feature || !feature.enabled) {
      const outcome = policy === 'BLOCK' ? 'BLOCKED' : 'SKIPPED';

      await this.prisma.integrationOutcome.create({
        data: {
          integrationId,
          featureKey,
          policy,
          outcome,
          entityId,
        },
      });

      if (policy === 'BLOCK') {
        throw new ConflictException({
          statusCode: 409,
          error: 'FeatureUnavailableException',
          message: `Modul '${featureKey}' sedang dinonaktifkan sementara. Operasi '${integrationId}' dibatalkan secara aman.`,
        });
      }

      return { allowed: false, skipped: true };
    }

    return { allowed: true, skipped: false };
  }
}
