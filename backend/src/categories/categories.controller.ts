import { Controller, Get } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from './entities/category.entity';

@Controller('categories')
export class CategoriesController {
  constructor(
    @InjectRepository(Category)
    private readonly categoriesRepository: Repository<Category>,
  ) {}

  @Get()
  async list() {
    const categories = await this.categoriesRepository.find({
      where: { isActive: true },
      order: { name: 'ASC' },
    });
    return categories.map((category) => ({
      id: category.id,
      name: category.name,
      description: category.description,
    }));
  }
}
