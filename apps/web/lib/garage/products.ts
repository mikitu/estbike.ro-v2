import { serviceParts } from "../service/config";
import { catalogueRepository, garageDemoProductSlugs } from "../shop/repository";

export const garageParts = () => catalogueRepository.all().filter(item => serviceParts.includes(item.categoryId));
export const garageOffers = () => catalogueRepository.all().filter(item => item.discountPercentage > 0 && item.stockQuantity > 0);
export const garageCurated = () => garageDemoProductSlugs.flatMap(slug => {
  const item = catalogueRepository.getBySlug(slug);
  return item ? [item] : [];
});
