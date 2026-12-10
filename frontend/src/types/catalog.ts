export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface Restaurant {
  id: string;
  name: string;
  description: string | null;
  cuisine: string;
  address: string;
  city: string;
  phone: string | null;
  imageUrl: string | null;
  rating: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  restaurant: {
    id: string;
    name: string;
  };
  categoryId: string;
  category: {
    id: string;
    name: string;
    description: string | null;
    imageUrl: string | null;
  };
  name: string;
  description: string | null;
  price: string;
  imageUrl: string | null;
  preparationTime: number;
  isAvailable: boolean;
  dietaryTags: string[];
  customizationGroups: MenuCustomizationGroup[];
  createdAt: string;
  updatedAt: string;
}

export interface MenuCustomizationGroup {
  id: string;
  name: string;
  minSelections: number;
  maxSelections: number;
  options: MenuCustomizationOption[];
}

export interface MenuCustomizationOption {
  id: string;
  name: string;
  price: string;
  isAvailable: boolean;
}

export interface CustomizationSelection {
  groupId: string;
  optionIds: string[];
}

