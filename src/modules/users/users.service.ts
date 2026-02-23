import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
  OnModuleInit,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from './entities/user.entity';
import { Role } from './entities/role.entity';
import { CreateUserDto, UpdateUserDto } from './dto/create-user.dto';

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Role)
    private readonly roleRepository: Repository<Role>,
  ) {}

  async onModuleInit() {
    await this.seedRolesAndAdmin();
  }

  private async seedRolesAndAdmin() {
    let adminRole = await this.roleRepository.findOne({ where: { name: 'ADMIN' } });
    if (!adminRole) {
      adminRole = this.roleRepository.create({ name: 'ADMIN', description: 'Administrador del sistema' });
      adminRole = await this.roleRepository.save(adminRole);
      this.logger.log('Role ADMIN created');
    }

    let operadorRole = await this.roleRepository.findOne({ where: { name: 'OPERADOR' } });
    if (!operadorRole) {
      operadorRole = this.roleRepository.create({ name: 'OPERADOR', description: 'Operador del sistema' });
      await this.roleRepository.save(operadorRole);
      this.logger.log('Role OPERADOR created');
    }

    const adminExists = await this.userRepository.findOne({ where: { username: 'admin' } });
    if (!adminExists) {
      const passwordHash = await bcrypt.hash('admin123', 10);
      const admin = this.userRepository.create({
        username: 'admin',
        email: 'admin@sigus.gob.bo',
        passwordHash,
        fullName: 'Administrador SIGUS',
        roleId: adminRole.id,
      });
      await this.userRepository.save(admin);
      this.logger.log('Admin user created (admin/admin123)');
    }
  }

  async findAll(): Promise<User[]> {
    return this.userRepository.find({ relations: ['role'] });
  }

  async findOne(id: string): Promise<User> {
    const user = await this.userRepository.findOne({ where: { id }, relations: ['role'] });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user;
  }

  async create(createUserDto: CreateUserDto): Promise<User> {
    const existing = await this.userRepository.findOne({
      where: [
        { username: createUserDto.username },
        { email: createUserDto.email },
      ],
    });
    if (existing) throw new ConflictException('El username o email ya existe');

    const passwordHash = await bcrypt.hash(createUserDto.password, 10);
    const user = this.userRepository.create({
      ...createUserDto,
      passwordHash,
      mustChangePassword: true,
    });
    return this.userRepository.save(user);
  }

  async update(id: string, updateUserDto: UpdateUserDto): Promise<User> {
    const user = await this.findOne(id);
    Object.assign(user, updateUserDto);
    return this.userRepository.save(user);
  }

  async toggleActive(id: string): Promise<User> {
    const user = await this.findOne(id);
    user.isActive = !user.isActive;
    this.logger.log(`User ${user.username} ${user.isActive ? 'activated' : 'deactivated'}`);
    return this.userRepository.save(user);
  }

  async remove(id: string): Promise<void> {
    const user = await this.findOne(id);
    user.isActive = false;
    await this.userRepository.save(user);
  }

  async permanentRemove(id: string): Promise<void> {
    const user = await this.findOne(id);
    if (user.isActive) {
      throw new BadRequestException('Solo se pueden eliminar usuarios inactivos. Desactive el usuario primero.');
    }
    await this.userRepository.remove(user);
    this.logger.log(`User ${user.username} permanently deleted`);
  }

  async getRoles(): Promise<Role[]> {
    return this.roleRepository.find();
  }
}
