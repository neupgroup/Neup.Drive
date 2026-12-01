# Neup.Estate Expo app

Standalone Expo Router app initialized inside `@expoapp`. It follows the Neup.Estate reference styling: forest green and lime branding, warm neutral backgrounds, rounded listing cards, neighborhood search, and simple account entry screens.

## Start

```sh
cd @expoapp
npm install
npx expo start
```

Use `npm run ios`, `npm run android`, or `npm run web` to target a platform.

## Structure

- `app/` — Expo Router routes for discovery, sign in, and sign up
- `components/` — reusable brand, buttons, form fields, navigation, search, and property cards
- `constants/theme.ts` — shared colors, type sizes, spacing, and corner radii
- `types/` — shared domain types
- `lib/` — local sample property data

The authentication screens include input validation and integration points; credentials are not sent anywhere until a provider is connected. The home screen uses sample listings until the property API is configured.
