import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateSipagoUserDto {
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

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  email: string;

  @ApiProperty()
  @IsString()
  @IsOptional()
  genero?: string;

  @ApiProperty()
  @IsNumber()
  @IsNotEmpty()
  idOficina: number;

  @ApiProperty()
  @IsNumber()
  @IsNotEmpty()
  idNivel: number;

  @ApiProperty()
  @IsNumber()
  @IsNotEmpty()
  idDepartamento: number;

  @ApiProperty()
  @IsNumber()
  @IsNotEmpty()
  roleId: number;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  iniciales?: string;
}
