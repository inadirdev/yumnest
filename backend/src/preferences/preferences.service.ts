import {
  BadRequestException,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RecommendationsService } from '../recommendations/recommendations.service';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { UserPreference } from './entities/user-preference.entity';

@Injectable()
export class PreferencesService {
  constructor(
    @InjectRepository(UserPreference)
    private readonly preferencesRepository: Repository<UserPreference>,
    @Optional()
    @Inject(RecommendationsService)
    private readonly recommendations?: RecommendationsService,
  ) {}

  async getMine(userId: string) {
    const preference = await this.preferencesRepository.findOne({
      where: { user: { id: userId } },
    });
    return toPublicPreference(preference);
  }

  async updateMine(userId: string, input: UpdatePreferencesDto) {
    if (!Object.values(input).some((value) => value !== undefined)) {
      throw new BadRequestException('At least one preference must be provided');
    }
    const minPrice = input.minPrice === undefined ? undefined : input.minPrice;
    const maxPrice = input.maxPrice === undefined ? undefined : input.maxPrice;
    if (
      minPrice &&
      maxPrice &&
      Number(minPrice) > Number(maxPrice)
    ) {
      throw new BadRequestException(
        'Minimum price cannot be higher than maximum price.',
      );
    }

    let preference = await this.preferencesRepository.findOne({
      where: { user: { id: userId } },
    });
    if (!preference) {
      preference = this.preferencesRepository.create({
        user: { id: userId },
        preferredCuisines: [],
        dietaryRestrictions: [],
        minPrice: null,
        maxPrice: null,
      });
    }
    if (input.preferredCuisines) {
      preference.preferredCuisines = uniqueLabels(input.preferredCuisines);
    }
    if (input.dietaryRestrictions) {
      preference.dietaryRestrictions = uniqueLabels(input.dietaryRestrictions);
    }
    if (minPrice !== undefined) preference.minPrice = minPrice || null;
    if (maxPrice !== undefined) preference.maxPrice = maxPrice || null;
    const saved = toPublicPreference(
      await this.preferencesRepository.save(preference),
    );
    this.recommendations?.invalidate(userId);
    return saved;
  }
}

function uniqueLabels(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function toPublicPreference(preference: UserPreference | null) {
  return {
    preferredCuisines: preference?.preferredCuisines ?? [],
    dietaryRestrictions: preference?.dietaryRestrictions ?? [],
    minPrice: preference?.minPrice ?? null,
    maxPrice: preference?.maxPrice ?? null,
  };
}
