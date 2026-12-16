import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { UserRole } from '../users/entities/user.entity';
import {
  AdminPaymentsQueryDto,
  CreatePaymentDto,
  RetryPaymentDto,
} from './dto/create-payment.dto';
import { PaymentsService } from './payments.service';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('availability')
  availability() {
    return this.paymentsService.availability();
  }

  @Get('admin/stats')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  adminStats() {
    return this.paymentsService.adminStats();
  }

  @Get('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  adminList(@Query() query: AdminPaymentsQueryDto) {
    return this.paymentsService.adminList(query);
  }

  @Post('admin/:id/reconcile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  adminReconcile(@Param('id', ParseUUIDPipe) paymentId: string) {
    return this.paymentsService.adminReconcile(paymentId);
  }

  @Post('checkout')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CUSTOMER)
  checkout(
    @Req() request: { user: AuthenticatedUser },
    @Body() input: CreatePaymentDto,
  ) {
    return this.paymentsService.checkout(request.user.id, input);
  }

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  webhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers('x-sfpy-signature') signature?: string,
  ) {
    if (!request.rawBody) {
      return this.paymentsService.handleWebhook(Buffer.alloc(0), signature);
    }
    return this.paymentsService.handleWebhook(request.rawBody, signature);
  }

  @Get(':id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CUSTOMER)
  status(
    @Req() request: { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) paymentId: string,
  ) {
    return this.paymentsService.status(request.user.id, paymentId);
  }

  @Post(':id/retry')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CUSTOMER)
  retry(
    @Req() request: { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) paymentId: string,
    @Body() input: RetryPaymentDto,
  ) {
    return this.paymentsService.retry(request.user.id, paymentId, input);
  }
}