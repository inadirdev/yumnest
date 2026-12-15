export const restaurantImages = [
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=960&q=85',
  'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=960&q=85',
  'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=960&q=85',
];

const cuisinePhoto = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=960&q=80`;

export const cuisineImages: Record<string, string> = {
  BBQ: cuisinePhoto('1599487488170-d11ec9c172f0'),
  Burgers: cuisinePhoto('1586190848861-99aa4a171e90'),
  Chinese: cuisinePhoto('1585032226651-759b368d7246'),
  'Desserts and Beverages': cuisinePhoto('1571877227200-a0d98ea607e9'),
  'Fast Food': cuisinePhoto('1594212699903-ec8a3eca50f5'),
  Italian: cuisinePhoto('1621996346565-e3dbc646d9a9'),
  Pakistani: cuisinePhoto('1563379091339-03b21ab4a4f8'),
  Pizza: cuisinePhoto('1574071318508-1cdbab80d002'),
};

export function imageForCuisine(cuisine: string): string {
  return cuisineImages[cuisine] ?? restaurantImages[0];
}

export const dishImages = [
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=85',
  'https://images.unsplash.com/photo-1579751626657-72bc17010498?auto=format&fit=crop&w=900&q=85',
  'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=85',
  'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=85',
];
