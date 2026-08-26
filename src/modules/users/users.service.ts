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
import { DeactivationAction, UserDeactivation } from '../deactivations/entities/user-deactivation.entity';

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Role)
    private readonly roleRepository: Repository<Role>,
    @InjectRepository(UserDeactivation)
    private readonly deactivationRepository: Repository<UserDeactivation>,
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
    await this.findOne(id); // valida existencia

    const { roleId, ...rest } = updateUserDto;

    // roleId tiene conflicto TypeORM (doble mapeo @ManyToOne + @Column al mismo FK)
    // → raw SQL garantiza que el UPDATE llegue a la BD sin importar el cache de relaciones
    if (roleId) {
      await this.userRepository.query(
        `UPDATE users_sigus SET role_id = $1 WHERE id = $2`,
        [roleId, id],
      );
    }

    // Resto de campos (username, email, fullName, isActive) sin conflicto
    if (Object.keys(rest).length > 0) {
      await this.userRepository.update(id, rest);
    }

    return this.findOne(id); // recarga con relaciones frescas
  }

  async toggleActive(id: string, motivo: string, actorId: string): Promise<User> {
    const user = await this.findOne(id);
    const willBeActive = !user.isActive;

    // Nota: no hace falta chequear "ultimo admin activo" por separado. Este
    // endpoint ya exige @Roles('ADMIN') sobre un actor activo (RolesGuard +
    // JwtStrategy revalidan is_active en cada request). Por lo tanto, para
    // llegar a 0 admins activos el actor tendria que desactivarse a si mismo
    // siendo el ultimo — y eso ya lo bloquea la validacion de abajo.
    if (!willBeActive && id === actorId) {
      throw new BadRequestException('No puede desactivarse a si mismo');
    }

    user.isActive = willBeActive;
    await this.userRepository.save(user);

    await this.deactivationRepository.save(
      this.deactivationRepository.create({
        sistema: 'SIGUS',
        usuarioLocalId: id,
        accion: willBeActive ? DeactivationAction.REACTIVACION : DeactivationAction.BAJA,
        motivo,
        realizadoPorId: actorId,
        exito: true,
      }),
    );

    this.logger.log(`User ${user.username} ${willBeActive ? 'activated' : 'deactivated'} by ${actorId}`);
    return user;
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

  async resetPassword(id: string): Promise<{ tempPassword: string }> {
    const user = await this.findOne(id);
    const tempPassword = this.generateTempPassword();
    user.passwordHash = await bcrypt.hash(tempPassword, 10);
    user.mustChangePassword = true;
    await this.userRepository.save(user);
    this.logger.log(`Password reset for SIGUS user: ${user.username}`);
    return { tempPassword };
  }

  private generateTempPassword(): string {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghjkmnpqrstuvwxyz';
    const digits = '23456789';
    const symbols = '#$%&*@!';
    const all = upper + lower + digits + symbols;
    let pwd = upper[Math.floor(Math.random() * upper.length)]
      + lower[Math.floor(Math.random() * lower.length)]
      + digits[Math.floor(Math.random() * digits.length)]
      + symbols[Math.floor(Math.random() * symbols.length)];
    for (let i = 4; i < 12; i++) pwd += all[Math.floor(Math.random() * all.length)];
    return pwd.split('').sort(() => Math.random() - 0.5).join('');
  }

  async getRoles(): Promise<Role[]> {
    return this.roleRepository.find();
  }
}
