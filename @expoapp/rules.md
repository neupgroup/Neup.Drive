# Expo app guidelines

- Keep platform application code inside `@expoapp` and shared app assets in its `assets` directory.
- Use Expo Router routes from `app/` and reusable UI from `components/`.
- Keep colors, spacing, radii, and type scale in `constants/theme.ts`.
- Add a short function comment before each component or helper function.
- Prefer native React Native components and Expo-compatible packages.
- Keep authentication and API integration behind clearly named services; never store credentials in source files.
- Do not edit `../@neup` as part of app work unless explicitly requested.
