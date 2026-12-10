# Yumnest Image Asset Guide

This is the acquisition checklist for the frontend's planned local image assets. Download only assets that are licensed for this project (or commission original artwork), and save each file at the exact path listed below. Do not copy Unsplash or other remote URLs into production UI; source, review, and store approved image files locally.

The manifest in [`src/assets/asset-manifest.ts`](./src/assets/asset-manifest.ts) is the structured source of truth. It includes the purpose, screen, search phrase, recommended aspect ratio, and status for every entry. All listed Yumnest assets are currently **MISSING**. The existing Vite/React starter graphics are not Yumnest assets and are intentionally not counted.

## Download and preparation checklist

- Prefer WebP for photography; retain SVG for the four commissioned brand marks.
- Use the recommended aspect ratio and crop with the subject in the safe center area.
- Download the largest practical source, then optimize for web without visible quality loss.
- Do not download images with embedded text, watermarks, logos, visible stock-photo marks, or unclear usage rights.
- Keep original source/license details with the project asset handoff.
- The QR code itself is generated per restaurant/table at runtime; `qr-table-setting.webp` is only contextual photography.
- Menu image names are an initial local catalogue/photo library. Restaurant-provided menu images may later be stored separately through the actual backend upload flow.

## Brand

| Exact filename | Exact relative path | Purpose / screen | Search or commission brief | Ratio | Status |
|---|---|---|---|---:|---|
| `yumnest-logo.svg` | `src/assets/brand/yumnest-logo.svg` | Primary forest-green wordmark; navbar, footer, email/document headers | Commission custom Yumnest restaurant wordmark, forest green, transparent vector SVG | 4:1 | MISSING |
| `yumnest-logo-dark.svg` | `src/assets/brand/yumnest-logo-dark.svg` | Cream wordmark for dark panels and footer | Commission a cream Yumnest wordmark matching the primary logo, transparent SVG | 4:1 | MISSING |
| `yumnest-icon.svg` | `src/assets/brand/yumnest-icon.svg` | Square brand mark; browser tab, compact mobile nav, app icon | Commission a square Yumnest mark derived from the wordmark, forest green and cream, SVG | 1:1 | MISSING |
| `yumnest-icon-dark.svg` | `src/assets/brand/yumnest-icon-dark.svg` | Light mark on dark backgrounds and app icon variant | Commission a cream/light square Yumnest mark matching the approved icon, SVG | 1:1 | MISSING |

## Hero

| Exact filename | Exact relative path | Purpose / screen | Search phrase | Ratio | Status |
|---|---|---|---|---:|---|
| `home-hero-table.webp` | `src/assets/images/hero/home-hero-table.webp` | Shared meal hero photography; home page | premium restaurant food photography, beautifully styled shared dinner table with colorful seasonal dishes, natural window light, no text, no logos | 4:5 | MISSING |

## Restaurant photography

| Exact filename | Exact relative path | Purpose / screen | Search phrase | Ratio | Status |
|---|---|---|---|---:|---|
| `restaurant-olive-room.webp` | `src/assets/images/restaurants/restaurant-olive-room.webp` | Preview restaurant cover; home and restaurant listing | Pakistani modern restaurant interior, warm olive and timber details, inviting dining room, professional editorial photography, no text | 3:2 | MISSING |
| `restaurant-ember-grain.webp` | `src/assets/images/restaurants/restaurant-ember-grain.webp` | Preview grill restaurant cover; home and restaurant listing | contemporary BBQ grill restaurant interior, ember-toned lighting, elegant wood tables, editorial photography, no text | 3:2 | MISSING |
| `restaurant-sunday-table.webp` | `src/assets/images/restaurants/restaurant-sunday-table.webp` | Preview neighborhood restaurant cover; home and restaurant listing | bright relaxed neighborhood restaurant, natural daylight, greenery, contemporary Pakistani city cafe, editorial photography, no text | 3:2 | MISSING |

## Cuisine and category photography

| Exact filename | Exact relative path | Purpose / screen | Search phrase | Ratio | Status |
|---|---|---|---|---:|---|
| `category-italian.webp` | `src/assets/images/categories/category-italian.webp` | Italian cuisine category; home and cuisine filters | Italian cuisine, fresh pasta with tomato and basil on ceramic, overhead editorial food photography, no text | 4:3 | MISSING |
| `category-japanese.webp` | `src/assets/images/categories/category-japanese.webp` | Japanese cuisine category; home and cuisine filters | Japanese cuisine, sushi rolls and sashimi on dark ceramic, editorial food photography, no text | 4:3 | MISSING |
| `category-middle-eastern.webp` | `src/assets/images/categories/category-middle-eastern.webp` | Middle Eastern category; home and cuisine filters | Middle Eastern mezze, hummus flatbread olives and grilled kebab, warm editorial photography, no text | 4:3 | MISSING |
| `category-plant-based.webp` | `src/assets/images/categories/category-plant-based.webp` | Plant-based category; home and cuisine filters | plant-based roasted vegetables and grains bowl, natural light editorial photography, no text | 4:3 | MISSING |
| `category-pakistani.webp` | `src/assets/images/categories/category-pakistani.webp` | Pakistani cuisine category; home, discovery and menu filters | Pakistani biryani and naan with chutneys on a shared table, authentic editorial food photography, no text | 4:3 | MISSING |
| `category-chinese.webp` | `src/assets/images/categories/category-chinese.webp` | Chinese cuisine category; home, discovery and menu filters | Chinese wok-fried noodles and dumplings on a dining table, appetizing editorial photography, no text | 4:3 | MISSING |
| `category-fast-food.webp` | `src/assets/images/categories/category-fast-food.webp` | Fast-food category; home, discovery and menu filters | gourmet smash burger and golden fries, premium editorial food photography, no text | 4:3 | MISSING |
| `category-bbq.webp` | `src/assets/images/categories/category-bbq.webp` | BBQ category; home, discovery and menu filters | Pakistani BBQ platter, charcoal-grilled kebabs and chicken tikka, editorial food photography, no text | 4:3 | MISSING |
| `category-pizza.webp` | `src/assets/images/categories/category-pizza.webp` | Pizza category; home, discovery and menu filters | wood-fired pizza with bubbling cheese and fresh basil, editorial food photography, no text | 4:3 | MISSING |
| `category-desserts.webp` | `src/assets/images/categories/category-desserts.webp` | Desserts category; home, discovery and menu filters | Pakistani sweets and cake, soft natural light, editorial dessert photography, no text | 4:3 | MISSING |
| `category-beverages.webp` | `src/assets/images/categories/category-beverages.webp` | Beverages category; home, discovery and menu filters | iced lemonade, chai and colorful fresh drinks on a bright table, editorial beverage photography, no text | 4:3 | MISSING |

## Dish and menu photography

| Exact filename | Exact relative path | Purpose / screen | Search phrase | Ratio | Status |
|---|---|---|---|---:|---|
| `citrus-garden-bowl.webp` | `src/assets/images/dishes/citrus-garden-bowl.webp` | Preview dish; home popular dishes | citrus garden bowl with leafy greens, avocado and seasonal vegetables, premium close-up photography, no text | 4:3 | MISSING |
| `sunday-margherita.webp` | `src/assets/images/dishes/sunday-margherita.webp` | Preview dish; home popular dishes | Neapolitan margherita pizza with basil and blistered crust, premium close-up photography, no text | 4:3 | MISSING |
| `sesame-crunch-bowl.webp` | `src/assets/images/dishes/sesame-crunch-bowl.webp` | Preview dish; home popular dishes | sesame crunch bowl with vegetables, grains and sesame dressing, premium close-up photography, no text | 4:3 | MISSING |
| `house-garden-burger.webp` | `src/assets/images/dishes/house-garden-burger.webp` | Preview dish; home popular dishes | gourmet garden burger with lettuce, tomato and toasted bun, premium close-up photography, no text | 4:3 | MISSING |
| `chicken-biryani.webp` | `src/assets/images/dishes/chicken-biryani.webp` | Pakistani menu item; menu and dish detail | Pakistani chicken biryani, basmati rice, saffron and herbs in traditional serving dish, editorial photography, no text | 4:3 | MISSING |
| `chicken-karahi.webp` | `src/assets/images/dishes/chicken-karahi.webp` | Pakistani menu item; menu and dish detail | chicken karahi with tomatoes, green chilies and ginger in traditional wok, editorial photography, no text | 4:3 | MISSING |
| `beef-nihari.webp` | `src/assets/images/dishes/beef-nihari.webp` | Pakistani menu item; menu and dish detail | slow-cooked beef nihari with ginger, coriander and naan, warm editorial photography, no text | 4:3 | MISSING |
| `seekh-kebab-platter.webp` | `src/assets/images/dishes/seekh-kebab-platter.webp` | Pakistani menu item; menu and dish detail | seekh kebab platter with naan, grilled onions and chutney, charcoal-grilled editorial photography, no text | 4:3 | MISSING |
| `chicken-haleem.webp` | `src/assets/images/dishes/chicken-haleem.webp` | Pakistani menu item; menu and dish detail | chicken haleem with fried onions, ginger, lemon and coriander, traditional bowl, editorial photography, no text | 4:3 | MISSING |
| `chapli-kebab.webp` | `src/assets/images/dishes/chapli-kebab.webp` | Pakistani menu item; menu and dish detail | Peshawari chapli kebab with tomato, herbs and naan, authentic plating, editorial photography, no text | 4:3 | MISSING |
| `dal-makhani.webp` | `src/assets/images/dishes/dal-makhani.webp` | Pakistani menu item; menu and dish detail | creamy dal makhani in traditional bowl with naan, natural color, editorial photography, no text | 4:3 | MISSING |
| `chicken-chow-mein.webp` | `src/assets/images/dishes/chicken-chow-mein.webp` | Chinese menu item; menu and dish detail | chicken chow mein with wok-tossed noodles and vegetables, appetizing close-up photography, no text | 4:3 | MISSING |
| `egg-fried-rice.webp` | `src/assets/images/dishes/egg-fried-rice.webp` | Chinese menu item; menu and dish detail | egg fried rice with scallions and vegetables in ceramic bowl, editorial photography, no text | 4:3 | MISSING |
| `chicken-dumplings.webp` | `src/assets/images/dishes/chicken-dumplings.webp` | Chinese menu item; menu and dish detail | steamed chicken dumplings with dipping sauce in bamboo steamer, premium food photography, no text | 4:3 | MISSING |
| `chicken-manchurian.webp` | `src/assets/images/dishes/chicken-manchurian.webp` | Chinese menu item; menu and dish detail | chicken Manchurian in glossy tomato chili sauce with rice, appetizing editorial photography, no text | 4:3 | MISSING |
| `hot-and-sour-soup.webp` | `src/assets/images/dishes/hot-and-sour-soup.webp` | Chinese menu item; menu and dish detail | hot and sour soup with visible vegetables and tofu in ceramic bowl, editorial photography, no text | 4:3 | MISSING |
| `double-smash-burger.webp` | `src/assets/images/dishes/double-smash-burger.webp` | Fast-food menu item; menu and dish detail | double smash burger with melted cheese, crisp lettuce and toasted bun, premium food photography, no text | 4:3 | MISSING |
| `crispy-fried-chicken.webp` | `src/assets/images/dishes/crispy-fried-chicken.webp` | Fast-food menu item; menu and dish detail | golden crispy fried chicken pieces with crunchy coating, appetizing close-up photography, no text | 4:3 | MISSING |
| `loaded-fries.webp` | `src/assets/images/dishes/loaded-fries.webp` | Fast-food menu item; menu and dish detail | loaded fries topped with cheese, herbs and sauce in serving tray, premium food photography, no text | 4:3 | MISSING |
| `grilled-chicken-wrap.webp` | `src/assets/images/dishes/grilled-chicken-wrap.webp` | Fast-food menu item; menu and dish detail | grilled chicken wrap sliced to show fresh filling and sauce, premium menu photography, no text | 4:3 | MISSING |
| `bbq-mixed-grill.webp` | `src/assets/images/dishes/bbq-mixed-grill.webp` | BBQ menu item; menu and dish detail | Pakistani mixed BBQ platter with kebab, tikka and grilled vegetables, charcoal-grilled photography, no text | 4:3 | MISSING |
| `chicken-tikka.webp` | `src/assets/images/dishes/chicken-tikka.webp` | BBQ menu item; menu and dish detail | Pakistani chicken tikka chargrilled with spices and lemon, authentic editorial photography, no text | 4:3 | MISSING |
| `malai-boti.webp` | `src/assets/images/dishes/malai-boti.webp` | BBQ menu item; menu and dish detail | Pakistani malai boti grilled chicken with herbs and naan, close-up editorial photography, no text | 4:3 | MISSING |
| `bbq-wings.webp` | `src/assets/images/dishes/bbq-wings.webp` | BBQ menu item; menu and dish detail | smoky BBQ chicken wings with charred edges and herbs, premium food photography, no text | 4:3 | MISSING |
| `margherita-pizza.webp` | `src/assets/images/dishes/margherita-pizza.webp` | Pizza menu item; menu and dish detail | wood-fired margherita with tomato, mozzarella and basil, bubbling cheese, editorial photography, no text | 4:3 | MISSING |
| `pepperoni-pizza.webp` | `src/assets/images/dishes/pepperoni-pizza.webp` | Pizza menu item; menu and dish detail | pepperoni pizza with melted mozzarella and crisp crust, overhead editorial photography, no text | 4:3 | MISSING |
| `chicken-tikka-pizza.webp` | `src/assets/images/dishes/chicken-tikka-pizza.webp` | Pizza menu item; menu and dish detail | chicken tikka pizza with spiced chicken, peppers and melted cheese, premium photography, no text | 4:3 | MISSING |
| `veggie-pizza.webp` | `src/assets/images/dishes/veggie-pizza.webp` | Pizza menu item; menu and dish detail | vegetable pizza with roasted peppers, olives, mushrooms and basil, colorful editorial photography, no text | 4:3 | MISSING |
| `gulab-jamun.webp` | `src/assets/images/dishes/gulab-jamun.webp` | Pakistani dessert; menu and dish detail | gulab jamun in light sugar syrup with pistachio, elegant dessert photography, no text | 4:3 | MISSING |
| `kheer.webp` | `src/assets/images/dishes/kheer.webp` | Pakistani dessert; menu and dish detail | rice kheer in clay bowl with almonds and pistachio, editorial dessert photography, no text | 4:3 | MISSING |
| `rasmalai.webp` | `src/assets/images/dishes/rasmalai.webp` | Pakistani dessert; menu and dish detail | rasmalai in saffron milk with pistachio garnish, elegant dessert photography, no text | 4:3 | MISSING |
| `chocolate-brownie.webp` | `src/assets/images/dishes/chocolate-brownie.webp` | Dessert; menu and dish detail | warm chocolate brownie with crisp top and rich center, premium close-up photography, no text | 4:3 | MISSING |
| `cheesecake.webp` | `src/assets/images/dishes/cheesecake.webp` | Dessert; menu and dish detail | cheesecake slice with fresh berries on ceramic plate, soft editorial dessert photography, no text | 4:3 | MISSING |
| `karak-chai.webp` | `src/assets/images/dishes/karak-chai.webp` | Pakistani beverage; menu and dish detail | karak chai in small glass with tea leaves and spices, warm natural light, editorial photography, no text | 4:3 | MISSING |
| `mango-lassi.webp` | `src/assets/images/dishes/mango-lassi.webp` | Pakistani beverage; menu and dish detail | mango lassi in chilled glass with ripe mango and subtle cardamom, editorial photography, no text | 4:3 | MISSING |
| `fresh-lemonade.webp` | `src/assets/images/dishes/fresh-lemonade.webp` | Beverage; menu and dish detail | fresh lemonade with lemon slices and mint in clear glass, bright editorial photography, no text | 4:3 | MISSING |
| `mint-lime-soda.webp` | `src/assets/images/dishes/mint-lime-soda.webp` | Beverage; menu and dish detail | sparkling mint lime soda with bubbles, lime and mint in chilled glass, editorial photography, no text | 4:3 | MISSING |
| `mango-shake.webp` | `src/assets/images/dishes/mango-shake.webp` | Pakistani beverage; menu and dish detail | thick mango shake in tall chilled glass with fresh mango, editorial photography, no text | 4:3 | MISSING |

## Promotional and service photography

| Exact filename | Exact relative path | Purpose / screen | Search phrase | Ratio | Status |
|---|---|---|---|---:|---|
| `home-seasonal-offer.webp` | `src/assets/images/banners/home-seasonal-offer.webp` | Seasonal campaign; home promotional banner and offers | seasonal restaurant shared meal with fresh produce, premium editorial photography, no text or logos | 16:9 | MISSING |
| `first-order-offer.webp` | `src/assets/images/banners/first-order-offer.webp` | Welcome campaign; offers and customer welcome promotion | welcoming restaurant takeout spread, bright premium food photography, no text or discount graphics | 16:9 | MISSING |
| `restaurant-offer-campaign.webp` | `src/assets/images/banners/restaurant-offer-campaign.webp` | Restaurant-specific campaign; offer listing/detail | elegant plated special with warm natural light and uncluttered negative space, no text or logos | 16:9 | MISSING |
| `delivery-rider.webp` | `src/assets/images/banners/delivery-rider.webp` | Delivery editorial image; delivery info and onboarding | food delivery rider with insulated bag outside city restaurant, respectful candid photography, no visible brand or text | 3:2 | MISSING |
| `reservation-dining-room.webp` | `src/assets/images/banners/reservation-dining-room.webp` | Reservation discovery image; restaurant details | Pakistani restaurant dining room set for dinner, warm ambient light, contemporary elegant table setting, no text | 3:2 | MISSING |
| `qr-table-setting.webp` | `src/assets/images/banners/qr-table-setting.webp` | QR ordering guidance; QR ordering introduction/help | restaurant table setting with smartphone beside menu and plated food, blank/non-readable screen, no logos or text | 3:2 | MISSING |

## Current inventory status

- Planned manifest entries: **63**
- Provided Yumnest brand/food photography: **0**
- Missing assets: **63**
- Existing `src/assets/hero.png`, `src/assets/react.svg` and `src/assets/vite.svg` are Vite/React starter graphics, not usable Yumnest brand or food photography.
- The current homepage and preview catalog still contain remote Unsplash image URLs. They are documented as an existing migration gap; this inventory-only task does not replace those working visuals with broken local paths or create substitute image files.
