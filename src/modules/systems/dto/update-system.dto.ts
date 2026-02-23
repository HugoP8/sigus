import { IsEnum, IsNumber, IsOptional, IsString, IsBoolean } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { TipoMotor } from '../entities/system.entity';

export class UpdateSystemDto {
  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  nombre?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  descripcion?: string;

  @ApiProperty({ required: false })
  @IsEnum(TipoMotor)
  @IsOptional()
  tipoMotor?: TipoMotor;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  host?: string;

  @ApiProperty({ required: false })
  @IsNumber()
  @IsOptional()
  puerto?: number;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  baseDatos?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  usuario?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  password?: string;

  @ApiProperty({ required: false })
  @IsBoolean()
  @IsOptional()
  estado?: boolean;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  adaptadorAsociado?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  icono?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  color?: string;
}
