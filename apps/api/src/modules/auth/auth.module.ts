import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { CsrfGuard } from '../../common/guards/csrf.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthCookieService } from './auth-cookie.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService, AuthCookieService, JwtAuthGuard, CsrfGuard],
  exports: [AuthService, JwtAuthGuard, CsrfGuard, JwtModule],
})
export class AuthModule {}
