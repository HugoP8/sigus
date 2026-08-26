import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { DeactivationAction } from '../entities/user-deactivation.entity';

export class SistemaAfectadoDto {
  @ApiProperty({ description: 'ID del sistema (systems.id)' })
  @IsUUID()
  systemId: string;

  @ApiProperty({ description: 'Nombre del sistema, ej. SIPAGO', example: 'SIPAGO' })
  @IsString()
  @IsNotEmpty()
  sistema: string;

  @ApiProperty({ description: 'ID del usuario en la BD del sistema externo' })
  @IsInt()
  externalUserId: number;
}

export class ExecuteDeactivationDto {
  @ApiProperty({ example: '12345678' })
  @IsString()
  @IsNotEmpty()
  cedulaIdentidad: string;

  @ApiProperty({ example: 'Baja realizada mediante solicitud 123, solicitada por RRHH via correo.' })
  @IsString()
  @MinLength(10, { message: 'El motivo debe tener al menos 10 caracteres' })
  motivo: string;

  @ApiProperty({ enum: DeactivationAction })
  @IsEnum(DeactivationAction)
  accion: DeactivationAction;

  @ApiProperty({ type: [SistemaAfectadoDto] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Debe seleccionar al menos un sistema' })
  @ValidateNested({ each: true })
  @Type(() => SistemaAfectadoDto)
  sistemas: SistemaAfectadoDto[];
}
