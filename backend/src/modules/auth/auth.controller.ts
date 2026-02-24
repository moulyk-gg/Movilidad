import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { randomUUID } from 'crypto';
import { AuthService } from './auth.service';
import { RegisterStudentDto } from './dto/register-student.dto';
import { ApplyDriverDto } from './dto/apply-driver.dto';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register-student')
  registerStudent(@Body() dto: RegisterStudentDto) {
    return this.authService.registerStudent(dto);
  }

  @Post('apply-driver')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'cedulaFile', maxCount: 1 },
        { name: 'licenciaFile', maxCount: 1 },
        { name: 'driverPhoto', maxCount: 1 },
        { name: 'vehiclePhoto', maxCount: 1 }
      ],
      {
        storage: diskStorage({
          destination: './uploads',
          filename: (_req, file, cb) => {
            const extension = extname(file.originalname) || '';
            cb(null, `${randomUUID()}${extension.toLowerCase()}`);
          }
        })
      }
    )
  )
  applyDriver(
    @Body() dto: ApplyDriverDto,
    @UploadedFiles()
    files: {
      cedulaFile?: Array<{ filename: string }>;
      licenciaFile?: Array<{ filename: string }>;
      driverPhoto?: Array<{ filename: string }>;
      vehiclePhoto?: Array<{ filename: string }>;
    }
  ) {
    return this.authService.applyDriver(dto, files);
  }

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() req: { user: { sub: number } }) {
    return this.authService.me(req.user.sub);
  }
}
