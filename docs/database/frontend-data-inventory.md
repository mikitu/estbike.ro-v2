# Frontend data inventory

The inspected source is the EST BIKE public application in `apps/web`. The extraction scanned 194 TS, TSX and CSS files, all 252 public files and asset provenance documents.

| Domain | Source files relative to apps/web | Existing data |
| --- | --- | --- |
| Showroom | lib/vehicles/data.ts, config.ts, currency.ts, detail-data.ts, manufacturers.ts, directory.ts, query.ts | Vehicle repository, catalogue aliases, commercial fixtures, manufacturer editorial and descriptive metadata |
| Product catalogue and checkout | lib/shop/repository.ts, catalogue-data.ts, catalogue-query.ts, types.ts, store.ts | Products, brands, categories, variants, compatibility rules, pricing, stock, reviews, Q&A, delivery and payment choices |
| Adventure and editorial | lib/adventure.ts, adventure-routes.ts, universe-landing.ts, repository-editorial.ts, editorial/*, marine-activities.ts | Five universes, four seasons, routes and destinations, articles and unreleased event fixtures |
| Home, contact and navigation | lib/home.ts, business.ts, about.ts, navigation-menus.ts, account-navigation.ts, search.ts; app/descopera/[slug]/page.tsx; components/hero.tsx | Curated content, static business and location records, lead slides and generated route entries |
| Service and Garage | lib/service/config.ts, lib/garage/data.ts, lib/garage/navigation.ts; components/service/landing.tsx, request-form.tsx | Service categories, fallback choice, workshop content and staff-only owned-vehicle, booking, reminder and document examples |
| Club and kits | lib/club/content.ts, data.ts, navigation.ts; lib/kit/config.ts, state.ts | Programme and rules, rewards, achievements, kit templates, defaults and configuration |
| Media and static presentation | apps/web/public, ASSETS.md; app and components modules and styles listed below | Original bytes and paths, stored provenance references, common UI copy and media fragments |

Application routing, styling, behavior, secrets and build configuration were inspected for data references. They remain application concerns. The importer does not read browser storage or environment-backed form credentials. Shopping carts, customer-entered records, saved kits, orders, loyalty redemptions and form submissions are runtime state rather than bootstrap fixtures. The named Garage demo profile and its explicit records have their own staff collections.

## Full source scan

Counts below are the static content and asset fragments found per file. Repository-generated rows are measured separately in the [parity report](data-parity-report.md). A zero means a source file was inspected and did not match the static fragment extraction rules.

| File in apps/web | Captured fragments |
| --- | ---: |
| `app/adventure-club/[section]/page.tsx` | 5 |
| `app/adventure-club/club.css` | 2 |
| `app/adventure-club/page.tsx` | 2 |
| `app/adventure-hub/adventure-365/[season]/page.tsx` | 19 |
| `app/adventure-hub/adventure-365/page.tsx` | 10 |
| `app/adventure-hub/articole/[slug]/page.tsx` | 22 |
| `app/adventure-hub/articole/page.tsx` | 14 |
| `app/adventure-hub/hub.css` | 1 |
| `app/adventure-hub/layout.tsx` | 0 |
| `app/adventure-hub/page.tsx` | 9 |
| `app/adventure-map/page.tsx` | 0 |
| `app/atv-ssv/page.tsx` | 0 |
| `app/build-your-kit/kit.css` | 1 |
| `app/build-your-kit/layout.tsx` | 0 |
| `app/build-your-kit/page.tsx` | 5 |
| `app/build-your-kit/salvate/page.tsx` | 1 |
| `app/cautare/page.tsx` | 2 |
| `app/checkout/page.tsx` | 1 |
| `app/comanda-confirmata/[orderId]/page.tsx` | 1 |
| `app/cont/comenzi/page.tsx` | 4 |
| `app/cont/layout.tsx` | 0 |
| `app/cont/page.tsx` | 4 |
| `app/cont/personal-area.css` | 0 |
| `app/cos/page.tsx` | 1 |
| `app/descopera/[slug]/page.tsx` | 54 |
| `app/despre-noi/about.css` | 1 |
| `app/despre-noi/page.tsx` | 0 |
| `app/echipamente/[category]/page.tsx` | 0 |
| `app/echipamente/page.tsx` | 2 |
| `app/evenimente/page.tsx` | 9 |
| `app/favorite/page.tsx` | 1 |
| `app/globals.css` | 6 |
| `app/layout.tsx` | 7 |
| `app/marine/page.tsx` | 0 |
| `app/moto/page.tsx` | 0 |
| `app/my-garage/[...segments]/page.tsx` | 0 |
| `app/my-garage/garage.css` | 2 |
| `app/my-garage/layout.tsx` | 2 |
| `app/my-garage/page.tsx` | 0 |
| `app/oferte/page.tsx` | 1 |
| `app/page.tsx` | 0 |
| `app/produse/[slug]/page.tsx` | 5 |
| `app/produse/[slug]/product.css` | 0 |
| `app/service/[section]/page.tsx` | 3 |
| `app/service/page.tsx` | 5 |
| `app/service/service.css` | 1 |
| `app/snow/page.tsx` | 0 |
| `app/vehicule/[brandSlug]/[modelSlug]/page.tsx` | 0 |
| `app/vehicule/compara/page.tsx` | 1 |
| `app/vehicule/favorite/page.tsx` | 1 |
| `app/vehicule/layout.tsx` | 0 |
| `app/vehicule/marca/[brandSlug]/page.tsx` | 0 |
| `app/vehicule/marci/directory.css` | 0 |
| `app/vehicule/marci/page.tsx` | 15 |
| `app/vehicule/page.tsx` | 4 |
| `app/vehicule/recomandare/page.tsx` | 6 |
| `app/velo/page.tsx` | 0 |
| `components/about.tsx` | 9 |
| `components/account/account-links.tsx` | 0 |
| `components/account/account-mega-menu.tsx` | 10 |
| `components/account/account-menu.css` | 0 |
| `components/account/account-orders.tsx` | 4 |
| `components/account/personal-area.tsx` | 8 |
| `components/adventure-365.tsx` | 5 |
| `components/adventure-picks.tsx` | 2 |
| `components/club/club-actions.tsx` | 4 |
| `components/club/club-landing.tsx` | 30 |
| `components/club/club-personal.tsx` | 59 |
| `components/community.tsx` | 7 |
| `components/editorial.tsx` | 5 |
| `components/equipment.tsx` | 2 |
| `components/experience-banner.tsx` | 0 |
| `components/footer.tsx` | 7 |
| `components/garage/activity.tsx` | 62 |
| `components/garage/dashboard.tsx` | 29 |
| `components/garage/shared.tsx` | 10 |
| `components/garage/vehicles.tsx` | 49 |
| `components/garage/workspace.tsx` | 23 |
| `components/header-shop.css` | 0 |
| `components/header.tsx` | 16 |
| `components/hero-carousel.tsx` | 1 |
| `components/hero.tsx` | 5 |
| `components/hub/article-controls.tsx` | 3 |
| `components/hub/discovery.tsx` | 39 |
| `components/kit/builder.tsx` | 44 |
| `components/kit/configuration.tsx` | 39 |
| `components/kit/dialogs.tsx` | 36 |
| `components/kit/presentation.tsx` | 26 |
| `components/kit/saved.tsx` | 10 |
| `components/modal-frame.tsx` | 1 |
| `components/navigation-mega-menu.css` | 0 |
| `components/navigation-mega-menu.tsx` | 0 |
| `components/newsletter-form.tsx` | 8 |
| `components/product-carousel.tsx` | 7 |
| `components/service/garage-store.ts` | 0 |
| `components/service/icons.tsx` | 0 |
| `components/service/landing.tsx` | 34 |
| `components/service/quick-booking.tsx` | 11 |
| `components/service/request-form.tsx` | 68 |
| `components/service/vehicle-fields.tsx` | 5 |
| `components/service/workshop-details.tsx` | 5 |
| `components/shop/basket-common.tsx` | 13 |
| `components/shop/basket-page.tsx` | 14 |
| `components/shop/catalogue-filters.tsx` | 27 |
| `components/shop/catalogue-page.tsx` | 46 |
| `components/shop/catalogue-product-card.tsx` | 3 |
| `components/shop/catalogue-toolbar.tsx` | 4 |
| `components/shop/catalogue.css` | 1 |
| `components/shop/checkout-page.tsx` | 42 |
| `components/shop/favorites-page.tsx` | 6 |
| `components/shop/order-confirmation-page.tsx` | 12 |
| `components/shop/product-detail.tsx` | 33 |
| `components/shop/product-gallery.css` | 0 |
| `components/shop/product-gallery.tsx` | 6 |
| `components/shop/product-recommendations.tsx` | 2 |
| `components/shop/shop-basket.css` | 0 |
| `components/shop/shop-provider.tsx` | 3 |
| `components/stores.tsx` | 8 |
| `components/universe-card.tsx` | 0 |
| `components/universe-landing.tsx` | 6 |
| `components/universe-routes.tsx` | 1 |
| `components/use-media-query.ts` | 0 |
| `components/vehicles/actions.tsx` | 54 |
| `components/vehicles/card.tsx` | 1 |
| `components/vehicles/detail-accessories.tsx` | 19 |
| `components/vehicles/detail-specs.tsx` | 1 |
| `components/vehicles/directory-controls.tsx` | 32 |
| `components/vehicles/filters.tsx` | 32 |
| `components/vehicles/manufacturer-card.css` | 0 |
| `components/vehicles/manufacturer-card.tsx` | 1 |
| `components/vehicles/manufacturer-library.tsx` | 31 |
| `components/vehicles/manufacturer-navigation.tsx` | 3 |
| `components/vehicles/manufacturer-page.tsx` | 22 |
| `components/vehicles/manufacturer-universe-selector.tsx` | 13 |
| `components/vehicles/manufacturer.css` | 0 |
| `components/vehicles/model.tsx` | 43 |
| `components/vehicles/pricing.tsx` | 3 |
| `components/vehicles/saved.tsx` | 17 |
| `components/vehicles/showroom-closing.tsx` | 5 |
| `components/vehicles/showroom.css` | 1 |
| `components/vehicles/showroom.tsx` | 30 |
| `components/vehicles/universe-manufacturers.css` | 0 |
| `components/vehicles/universe-manufacturers.tsx` | 1 |
| `components/vehicles/vehicle-detail.css` | 1 |
| `components/visuals.tsx` | 4 |
| `lib/about.ts` | 25 |
| `lib/account-navigation.ts` | 30 |
| `lib/adventure-routes.ts` | 60 |
| `lib/adventure.ts` | 27 |
| `lib/business.ts` | 4 |
| `lib/club/content.ts` | 47 |
| `lib/club/data.ts` | 27 |
| `lib/club/navigation.ts` | 0 |
| `lib/club/store.ts` | 0 |
| `lib/editorial/discovery.ts` | 12 |
| `lib/editorial/links.ts` | 0 |
| `lib/editorial/previews.ts` | 38 |
| `lib/editorial/query.ts` | 0 |
| `lib/editorial/stories.ts` | 35 |
| `lib/editorial/types.ts` | 5 |
| `lib/garage/data.ts` | 12 |
| `lib/garage/helpers.ts` | 9 |
| `lib/garage/navigation.ts` | 0 |
| `lib/garage/products.ts` | 0 |
| `lib/garage/recommendations.ts` | 0 |
| `lib/home.ts` | 110 |
| `lib/kit/config.ts` | 4 |
| `lib/kit/recommend.ts` | 1 |
| `lib/kit/state.ts` | 0 |
| `lib/kit/storage.ts` | 0 |
| `lib/marine-activities.ts` | 16 |
| `lib/navigation-menus.ts` | 71 |
| `lib/repository-editorial.ts` | 2 |
| `lib/search-match.ts` | 0 |
| `lib/search.ts` | 0 |
| `lib/service/config.ts` | 39 |
| `lib/service/requests.ts` | 0 |
| `lib/shop/catalogue-data.ts` | 74 |
| `lib/shop/catalogue-query.ts` | 0 |
| `lib/shop/compatibility.ts` | 5 |
| `lib/shop/repository.ts` | 62 |
| `lib/shop/store.ts` | 6 |
| `lib/shop/types.ts` | 0 |
| `lib/universe-landing.ts` | 181 |
| `lib/vehicles/analytics.ts` | 0 |
| `lib/vehicles/config.ts` | 0 |
| `lib/vehicles/currency.ts` | 0 |
| `lib/vehicles/data.ts` | 29 |
| `lib/vehicles/detail-data.ts` | 23 |
| `lib/vehicles/directory-results.ts` | 10 |
| `lib/vehicles/directory.ts` | 0 |
| `lib/vehicles/manufacturers.ts` | 22 |
| `lib/vehicles/query.ts` | 0 |
| `lib/vehicles/types.ts` | 0 |
