import { IsNotEmpty, IsString, MaxLength, Matches, MinLength } from 'class-validator';

export class RegisterStudentDto {
  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{10}$/, { message: 'El celular debe tener 10 digitos' })
  phone!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  username!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}
