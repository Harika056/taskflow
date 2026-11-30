# TaskFlow Mobile

A React Native (Expo) app for TaskFlow. It talks to the same Spring Boot + JWT backend as the web board in
`../frontend`, so web, mobile and API form one system.

- **Stack:** React Native 0.88, Expo SDK 58, Expo Router, TypeScript, React Query, Axios, expo-secure-store
- **Runs on:** Android, iOS and web from one codebase

**Try it live**

- **Android app:** [download the APK](https://expo.dev/accounts/harika56/projects/taskflow-mobile/builds/3e3f604c-2d84-45be-b9f3-1f67427f4a8c) (open the link on an Android phone)
- **Live API:** [Swagger docs](https://taskflow-api-9wqf.onrender.com/swagger-ui.html), hosted on Render with a Neon PostgreSQL database. It sleeps when idle, so the first request can take about a minute.
- ## Try it live

- **Android app (APK):** [Install TaskFlow](https://expo.dev/accounts/harika56/projects/taskflow-mobile/builds/3e3f604c-2d84-45be-b9f3-1f67427f4a8c)
- **Live API docs:** [taskflow-api-9wqf.onrender.com/swagger-ui.html](https://taskflow-api-9wqf.onrender.com/swagger-ui.html)
- Hosted on Render (backend) and Neon (PostgreSQL). The free server sleeps when idle, so the first login can take about a minute.

**Demo video:** [watch the app running on a real phone](https://youtube.com/shorts/m5GpGIp5LJA)

| Home | Task detail | Manager view | New task | Dark mode |
|---|---|---|---|---|
| ![Home](docs/screenshots/home.png) | ![Task detail](docs/screenshots/task-detail.png) | ![Manager task list](docs/screenshots/manager-tasks.png) | ![New task form](docs/screenshots/new-task.png) | ![Dark mode](docs/screenshots/dark-mode.png) |

## Features

- **JWT sign-in and sign-up.** Tokens are kept in the device keychain/keystore (expo-secure-store), not plain storage.
- **Silent token refresh.** Access tokens last 15 minutes. When one expires, the app refreshes it once, shares that
  refresh across every waiting request, and retries them. If the refresh fails, the user goes back to sign-in.
- **Role-based UI** that follows the backend rules:
  - **Member:** sees only tasks assigned to them and can move only those.
  - **Manager / Admin:** sees every task and can create, edit, reassign and delete.
- **Home dashboard:** task counts by status, an overdue count, and an "Up next" list sorted overdue-first, then by
  priority, then by due date.
- **Task list:** debounced search, status filter chips, pull-to-refresh, and infinite scroll (20 per page).
- **Optimistic status changes:** the task moves at once across the list and detail screens, and rolls back if the
  API rejects it.
- **Offline cache:** the last-loaded tasks and stats are saved to the device, so the app opens with data offline.
- **Create / edit form** with validation, quick due-date chips, an assignee picker and a project picker.
- Light and dark mode, safe-area aware, with accessibility labels on interactive elements.

## Project structure

```
mobile/
├── src/app/               # Screens (Expo Router: every file is a route)
│   ├── _layout.tsx        # Providers, offline cache, protected routes
│   ├── login.tsx, register.tsx
│   ├── (tabs)/            # Home, Tasks, Profile tabs
│   └── task/[id].tsx, task/form.tsx
├── src/api/               # Axios client + token refresh, React Query hooks, DTO types
├── src/auth/              # AuthContext (session restore, login, logout)
├── src/components/        # Theme, UI kit, TaskCard
└── src/lib/               # Config, secure token store, task rules (+ unit tests)
```

## Run it (A to Z)

### 1. Install the tools (one time)

- **Node.js 20 or newer:** https://nodejs.org
- **Expo Go** on your phone (Play Store / App Store), **or** an Android emulator (Android Studio) or iOS simulator (Xcode, Mac only)
- **Docker Desktop**, to run the backend with one command

### 2. Start the backend

From the repository root:

```bash
docker compose up --build
```

The API runs at http://localhost:8080. Admin login: `admin@taskflow.dev` / `Admin@12345`.

### 3. Start the app

```bash
cd mobile
npm install
npx expo start
```

- **Real phone:** scan the QR code with Expo Go (Android) or the Camera app (iOS). Phone and computer must be on
  the **same Wi-Fi**. The app finds the backend on your computer's IP automatically.
- **Android emulator:** press `a`.
- **iOS simulator:** press `i`.
- **Browser:** press `w`. For web only, allow its origin on the backend first:
  `CORS_ORIGINS=http://localhost:8081 docker compose up` (native apps don't need this).

If the phone can't reach the backend, check your firewall allows port 8080. You can also set the URL yourself:
`EXPO_PUBLIC_API_URL=http://192.168.1.20:8080 npx expo start`.

### 4. Try both roles

1. Sign in as the admin and create a task.
2. Sign up a second account. It starts as a Member.
3. Promote accounts to Manager from the web app's **Users** page if you want a manager login.
4. Sign in as the member on your phone: you see only your tasks and can move only those.

### 5. Point it at a deployed backend

Deploy the backend (see the root README's Render steps), then:

```bash
EXPO_PUBLIC_API_URL=https://your-backend.onrender.com npx expo start
```

### 6. Build an installable Android APK (optional, free)

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview
```

To get an APK instead of an AAB, set `"preview": { "android": { "buildType": "apk" } }` in `eas.json`, and set
`EXPO_PUBLIC_API_URL` under that profile's `env`. EAS gives you a download link to share.

## Tests and checks

```bash
npm test            # Jest unit tests: role rules, overdue logic, date validation, sorting, optimistic update
npm run typecheck   # TypeScript strict mode
```

## Design decisions

- **Same rules on both sides.** The backend enforces permissions; the app mirrors them only to hide controls a user
  can't use. It never relies on the UI for security.
- **Secure token storage.** Unlike the web app (localStorage), mobile uses the OS keychain/keystore.
- **Full payload on edit.** `PUT /api/tasks/{id}` replaces every field, so the edit form always sends the whole task.

## Known limitations

- Due dates are typed as `YYYY-MM-DD` (with quick chips) rather than using a native date picker.
- Offline mode is read-only: changes made offline are not queued for later.
- No push notifications yet.
