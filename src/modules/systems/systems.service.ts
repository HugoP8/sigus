import {
  Injectable,
  NotFoundException,
  OnModuleInit,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { System, TipoMotor } from './entities/system.entity';
import { CreateSystemDto } from './dto/create-system.dto';
import { UpdateSystemDto } from './dto/update-system.dto';
import { encrypt, decrypt } from '../../common/utils/encryption.util';

// Credenciales compartidas para todos los sistemas externos
const EXTERNAL_DB_USER = 'GestorUsuarios';
const EXTERNAL_DB_PASSWORD = 'A3V2026App*#';

@Injectable()
export class SystemsService implements OnModuleInit {
  private readonly logger = new Logger(SystemsService.name);
  private readonly aesKey: string;

  constructor(
    @InjectRepository(System)
    private readonly systemRepository: Repository<System>,
    private readonly configService: ConfigService,
  ) {
    this.aesKey = this.configService.get<string>('AES_SECRET_KEY') || '';
  }

  async onModuleInit() {
    await this.seedSystems();
  }

  private async seedSystems() {
    await this.seedSystem({
      nombre: 'SIPAGO',
      descripcion: 'Sistema de Pagos - Gestion de pagos institucionales',
      tipoMotor: TipoMotor.MYSQL,
      host: '192.168.10.52',
      puerto: 3306,
      baseDatos: 'sipago',
      usuario: EXTERNAL_DB_USER,
      passwordEncrypted: encrypt(EXTERNAL_DB_PASSWORD, this.aesKey),
      estado: true,
      adaptadorAsociado: 'sipago',
      icono: 'pi pi-money-bill',
      color: '#4CAF50',
    });

    await this.seedSystem({
      nombre: 'SIMCO',
      descripcion: 'Sistema de Contrataciones - Gestion de contrataciones y adquisiciones',
      tipoMotor: TipoMotor.MYSQL,
      host: '192.168.10.53',
      puerto: 3306,
      baseDatos: 'simco',
      usuario: EXTERNAL_DB_USER,
      passwordEncrypted: encrypt(EXTERNAL_DB_PASSWORD, this.aesKey),
      estado: true,
      adaptadorAsociado: 'simco',
      icono: 'pi pi-file-edit',
      color: '#2196F3',
    });

    await this.seedSystem({
      nombre: 'SIGEPRO',
      descripcion: 'Sistema de Gestion de Proyectos',
      tipoMotor: TipoMotor.MYSQL,
      host: '192.168.10.53',
      puerto: 3306,
      baseDatos: 'sigepro',
      usuario: EXTERNAL_DB_USER,
      passwordEncrypted: encrypt(EXTERNAL_DB_PASSWORD, this.aesKey),
      estado: true,
      adaptadorAsociado: 'sigepro',
      icono: 'pi pi-briefcase',
      color: '#FF9800',
    });

    await this.seedSystem({
      nombre: 'CUADRO',
      descripcion: 'Cuadro de Mando Integral - CMI',
      tipoMotor: TipoMotor.MYSQL,
      host: '192.168.10.52',
      puerto: 3306,
      baseDatos: 'cuadro',
      usuario: EXTERNAL_DB_USER,
      passwordEncrypted: encrypt(EXTERNAL_DB_PASSWORD, this.aesKey),
      estado: true,
      adaptadorAsociado: 'cuadro',
      icono: 'pi pi-chart-bar',
      color: '#9C27B0',
    });

    await this.seedSystem({
      nombre: 'SIGEBO',
      descripcion: 'Sistema de Gestion de Bienes - Control de bienes institucionales',
      tipoMotor: TipoMotor.MYSQL,
      host: '192.168.10.53',
      puerto: 3306,
      baseDatos: 'sigebo',
      usuario: EXTERNAL_DB_USER,
      passwordEncrypted: encrypt(EXTERNAL_DB_PASSWORD, this.aesKey),
      estado: true,
      adaptadorAsociado: 'sigebo',
      icono: 'pi pi-box',
      color: '#E91E63',
    });
  }

  private async seedSystem(data: Partial<System> & { host: string; puerto: number; baseDatos: string; usuario: string; passwordEncrypted: string }) {
    const exists = await this.systemRepository.findOne({
      where: { adaptadorAsociado: data.adaptadorAsociado },
    });

    if (!exists) {
      const system = this.systemRepository.create(data);
      await this.systemRepository.save(system);
      this.logger.log(`${data.nombre} system seeded`);
    } else {
      exists.host = data.host;
      exists.puerto = data.puerto;
      exists.baseDatos = data.baseDatos;
      exists.usuario = data.usuario;
      exists.passwordEncrypted = data.passwordEncrypted;
      await this.systemRepository.save(exists);
      this.logger.log(`${data.nombre} system credentials updated`);
    }
  }

  async findAll(): Promise<System[]> {
    return this.systemRepository.find();
  }

  async findActive(): Promise<System[]> {
    return this.systemRepository.find({ where: { estado: true } });
  }

  async findOne(id: string): Promise<System> {
    const system = await this.systemRepository.findOne({ where: { id } });
    if (!system) throw new NotFoundException('System not found');
    return system;
  }

  async create(dto: CreateSystemDto): Promise<System> {
    const system = this.systemRepository.create({
      ...dto,
      passwordEncrypted: encrypt(dto.password, this.aesKey),
    });
    return this.systemRepository.save(system);
  }

  async update(id: string, dto: UpdateSystemDto): Promise<System> {
    const system = await this.findOne(id);
    if (dto.password) {
      system.passwordEncrypted = encrypt(dto.password, this.aesKey);
    }
    const { password, ...rest } = dto;
    Object.assign(system, rest);
    return this.systemRepository.save(system);
  }

  async remove(id: string): Promise<void> {
    const system = await this.findOne(id);
    system.estado = false;
    await this.systemRepository.save(system);
  }

  getDecryptedPassword(system: System): string {
    return decrypt(system.passwordEncrypted, this.aesKey);
  }
}
