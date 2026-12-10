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
Object.defineProperty(exports, "__esModule", { value: true });
exports.IntegrationGateService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("./prisma.service");
let IntegrationGateService = class IntegrationGateService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async evaluate(integrationId, featureKey, policy, entityId) {
        const feature = await this.prisma.featureToggle.findUnique({
            where: { key: featureKey },
        });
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
                throw new common_1.ConflictException({
                    statusCode: 409,
                    error: 'FeatureUnavailableException',
                    message: `Modul '${featureKey}' sedang dinonaktifkan sementara. Operasi '${integrationId}' dibatalkan secara aman.`,
                });
            }
            return { allowed: false, skipped: true };
        }
        return { allowed: true, skipped: false };
    }
};
exports.IntegrationGateService = IntegrationGateService;
exports.IntegrationGateService = IntegrationGateService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], IntegrationGateService);
//# sourceMappingURL=integration-gate.service.js.map