import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { TipoMotor } from '../entities/system.entity';

export class CreateSystemDto {
  @ApiProperty({ example: 'SIPAGO' })
  @IsString()
  @IsNotEmpty()
  nombre: string;

  @ApiProperty({ example: 'Sistema de Pagos', required: false })
  @IsString()
  @IsOptional()
  descripcion?: string;

  @ApiProperty({ enum: TipoMotor, example: TipoMotor.MYSQL })
  @IsEnum(TipoMotor)
  tipoMotor: TipoMotor;

  @ApiProperty({ example: 'localhost' })
  @IsString()
  @IsNotEmpty()
  host: string;

  @ApiProperty({ example: 3306 })
  @IsNumber()
  puerto: number;

  @ApiProperty({ example: 'sipago_db' })
  @IsString()
  @IsNotEmpty()
  baseDatos: string;

  @ApiProperty({ example: 'sipago_user' })
  @IsString()
  @IsNotEmpty()
  usuario: string;

  @ApiProperty({ example: 'sipago_password' })
  @IsString()
  @IsNotEmpty()
  password: string;

  @ApiProperty({ example: 'sipago' })
  @IsString()
  @IsNotEmpty()
  adaptadorAsociado: string;

  @ApiProperty({ example: 'pi pi-money-bill', required: false })
  @IsString()
  @IsOptional()
  icono?: string;

  @ApiProperty({ example: '#4CAF50', required: false })
  @IsString()
  @IsOptional()
  color?: string;
}
