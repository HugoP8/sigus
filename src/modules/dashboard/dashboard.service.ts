import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserSystemLog, UserSystemLogStatus } from '../audit/entities/user-system-log.entity';
import { System } from '../systems/entities/system.entity';
import { User } from '../users/entities/user.entity';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(UserSystemLog)
    private readonly logRepository: Repository<UserSystemLog>,
    @InjectRepository(System)
    private readonly systemRepository: Repository<System>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async getStats() {
    const totalCreated = await this.logRepository.count({
      where: { status: UserSystemLogStatus.SUCCESS },
    });

    const totalFailed = await this.logRepository.count({
      where: { status: UserSystemLogStatus.FAILED },
    });

    const totalSystems = await this.systemRepository.count();
    const activeSystems = await this.systemRepository.count({ where: { estado: true } });
    const totalUsers = await this.userRepository.count();

    return {
      totalCreated,
      totalFailed,
      totalSystems,
      activeSystems,
      totalUsers,
    };
  }

  async getCreatedBySystem() {
    const result = await this.logRepository
      .createQueryBuilder('log')
      .select('system.nombre', 'system')
      .addSelect('COUNT(*)', 'count')
      .innerJoin('log.system', 'system')
      .where('log.status = :status', { status: UserSystemLogStatus.SUCCESS })
      .groupBy('system.nombre')
      .getRawMany();

    return result;
  }

  async getCreatedByDay(days = 30) {
    const result = await this.logRepository
      .createQueryBuilder('log')
      .select("TO_CHAR(log.created_at, 'YYYY-MM-DD')", 'date')
      .addSelect('COUNT(*)', 'count')
      .where('log.status = :status', { status: UserSystemLogStatus.SUCCESS })
      .andWhere('log.created_at >= NOW() - :days * INTERVAL \'1 day\'', { days })
      .groupBy("TO_CHAR(log.created_at, 'YYYY-MM-DD')")
      .orderBy("TO_CHAR(log.created_at, 'YYYY-MM-DD')", 'ASC')
      .getRawMany();

    return result;
  }

  async getRecentActivity(limit = 10) {
    return this.logRepository.find({
      relations: ['system', 'createdBy'],
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }
}
