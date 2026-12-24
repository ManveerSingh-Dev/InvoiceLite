import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

describe('HealthController', () => {
  let controller: HealthController;
  let prismaService: { checkConnection: jest.Mock };

  beforeEach(async () => {
    prismaService = {
      checkConnection: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        HealthService,
        {
          provide: PrismaService,
          useValue: prismaService,
        },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  it('returns status ok when database is connected', async () => {
    prismaService.checkConnection.mockResolvedValue('connected');

    const result = await controller.getHealth();

    expect(result.status).toBe('ok');
    expect(result.database).toBe('connected');
    expect(result.timestamp).toEqual(expect.any(String));
  });

  it('returns status degraded when database is disconnected', async () => {
    prismaService.checkConnection.mockResolvedValue('disconnected');

    const result = await controller.getHealth();

    expect(result.status).toBe('degraded');
    expect(result.database).toBe('disconnected');
  });
});
