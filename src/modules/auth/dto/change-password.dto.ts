import { IsNotEmpty, IsString, MinLength, Matches } from 'class-validator';

export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty({ message: 'La contrasena actual es requerida' })
  currentPassword: string;

  @IsString()
  @IsNotEmpty({ message: 'La nueva contrasena es requerida' })
  @MinLength(8, { message: 'La contrasena debe tener al menos 8 caracteres' })
  @Matches(/[A-Z]/, { message: 'La contrasena debe tener al menos 1 mayuscula' })
  @Matches(/[a-z]/, { message: 'La contrasena debe tener al menos 1 minuscula' })
  @Matches(/[^a-zA-Z0-9]/, { message: 'La contrasena debe tener al menos 1 caracter especial' })
  newPassword: string;
}
