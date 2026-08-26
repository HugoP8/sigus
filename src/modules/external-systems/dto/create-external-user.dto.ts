import { IsNotEmpty, IsOptional, IsString, IsNumber } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateExternalUserBodyDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  ci: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  username: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  password: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  fullName: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  email?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  cargo?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  genero?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  expedido?: string;

  @ApiProperty({ required: false })
  @IsNumber()
  @IsOptional()
  idOficina?: number;

  @ApiProperty({ required: false })
  @IsNumber()
  @IsOptional()
  idNivel?: number;

  @ApiProperty({ required: false })
  @IsNumber()
  @IsOptional()
  idDepartamento?: number;

  @ApiProperty({ required: false })
  @IsNumber()
  @IsOptional()
  roleId?: number;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  direccion?: string;
}
