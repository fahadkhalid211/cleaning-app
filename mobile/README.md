# Hoodie Staff (Android app)

Cleaners sign in with the same email and password as the website, see their jobs, and add the
before/after photos and video that a job needs before it can be finished.

## How it works

- **Sign in:** `POST /api/auth/mobile-login` (cleaner accounts only). The token is kept in the phone's secure storage.
- **Jobs:** the same `/api/cleaner/jobs` the website uses.
- **Photos and video:** the "Photos and video" card only exists while a job is *In progress*. It is hidden
  before the job starts and after it is finished. The only way to add a file is the in-app camera: there is no
  gallery or file picker, and the app is built without any access to the phone's photos (storage and media
  permissions are blocked in `app.json`).
- **Stamp:** photos have the cleaner's name and email, the booking ID and address, and the date and time drawn onto
  the picture. For every photo and video the server also saves the name, email, address and times against the booking
  (taken from the account and booking, not from the phone).
- **Finishing:** the server will not let a job be finished until it has at least one *before* and one *after*
  photo or video, whether the cleaner uses the app or the website.
- **Website:** the cleaner portal (`/cleaner`) has the same area, using the browser's live camera. Same rules: only while a job is in progress, no file picker, stamped photos, and the job can't be finished without before and after files. Browsers record WebM or MP4 video; the server accepts both.
- **History:** admins see everything under Admin → Cleaning bookings → Manage → "Before and after evidence".
  Files are never deleted by the app or the website.

## Build the APK (no Android Studio needed)

Builds run on Expo's servers (EAS). You need a free account at https://expo.dev.

```powershell
cd mobile
npm install
npx eas-cli login
npx eas-cli build --platform android --profile preview
```

The first build asks to create the project and a signing key; say yes. When it finishes you get a link and QR code
to download the `.apk` and install it on a phone (allow "install unknown apps" for the browser you use).

Use `--profile production` for a Play Store `.aab`.

## Try it without building

Install **Expo Go** from the Play Store, then:

```powershell
cd mobile
npm install
npx expo start
```

and scan the QR code. To point it at a local website instead of https://hoodie.services, set
`EXPO_PUBLIC_API_URL` (it must be reachable from the phone) before `npx expo start`.

## Server settings

Evidence files are stored outside the website folder, in `~/hoodie-data/evidence` on the server (next to the
database), so redeploys never remove them. Set `EVIDENCE_DIR` to change the place. Back this folder up together
with `hoodie.db`.
