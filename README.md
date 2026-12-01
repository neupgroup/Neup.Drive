# Neup.Drive mobile

Standalone Expo Router app for the Neup.Drive storage product. The interface uses the reference app's visual language while the screens and content follow Neup.Drive's Next.js product.

## Start

```sh
cd @expoapp
npm install
npx expo start
```

Set `EXPO_PUBLIC_API_URL` to the Neup.Drive Next.js origin when it is not served from the same origin. Protected endpoints require a Neup account session supported by the backend.

## Mobile areas

- Home with recent files and a storage usage summary
- Drive file and folder browsing, search, previews, and upload entry point
- Shared items, WebDisk, Trash, quota, and analytics destinations
- Restore and move-to-trash actions through existing Drive endpoints

## Structure

- `app/` — Expo Router screens
- `components/` — mobile navigation, file rows, and shared Drive shell
- `constants/theme.ts` — shared visual tokens
- `lib/api.ts` — typed client access to current Next.js bridge endpoints
- `types/file.ts` — Drive file metadata types
