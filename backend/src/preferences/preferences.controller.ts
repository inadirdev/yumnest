import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { UserRole } from '../users/entities/user.entity';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { PreferencesService } from './preferences.service';

@Controller('users/preferences')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.CUSTOMER)
export class PreferencesController {
  constructor(private readonly preferencesService: PreferencesService) {}

  @Get()
  getMine(@Req() request: { user: AuthenticatedUser }) {
    return this.preferencesService.getMine(request.user.id);
  }

  @Patch()
  updateMine(
    @Req() request: { user: AuthenticatedUser },
    @Body() input: UpdatePreferencesDto,
  ) {
    return this.preferencesService.updateMine(request.user.id, input);
  }
}
