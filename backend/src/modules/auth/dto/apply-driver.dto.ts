import { IsIn, IsNotEmpty, IsString, Matches } from 'class-validator';

export class ApplyDriverDto {
  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{10}$/, { message: 'El celular debe tener 10 digitos' })
  phone!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{6,12}$/, { message: 'La cedula debe ser numerica' })
  cedula!: string;

  @IsString()
  @IsNotEmpty()
  licencia!: string;

  @IsString()
  @IsNotEmpty()
  placa!: string;

  @IsString()
  @IsNotEmpty()
  @IsIn(['MOTO', 'CARRO'])
  vehicleType!: 'MOTO' | 'CARRO';

  @IsString()
  @IsNotEmpty()
  vehicleDescription!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^\d+$/, { message: 'Los asientos deben ser un numero entero' })
  seatCount!: string;

  @IsString()
  @IsNotEmpty()
  hasWhatsapp!: string;
}
