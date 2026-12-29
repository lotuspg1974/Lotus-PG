# Lotus PG by Pradeep Chaudhary

React (Vite) + Tailwind CSS website and admin dashboard on GitHub Pages, with Firebase Authentication and Cloud Firestore. Records sync live across devices.

## Setup (once)

Do the steps in this order.

### 1. Create the Firebase project
1. Go to <https://console.firebase.google.com>, sign in with a Google account, click **Create a project**, and name it (for example `lotus-pg`). Google Analytics is not needed. Stay on the free **Spark** plan.
2. **Build -> Authentication -> Get started -> Sign-in method -> Email/Password**: enable it and save.
3. **Build -> Firestore Database -> Create database**: choose **Standard edition**, location **asia-south1 (Mumbai)**, and **production mode**.

### 2. Create the only admin user
1. **Authentication -> Users -> Add user**: email `lotuspg1974@gmail.com`, with a new strong password (10+ characters). This password is separate from the Gmail password.
2. **Authentication -> Settings -> User actions**: untick **Enable create (sign-up)** and save. This stops strangers creating accounts.

### 3. Paste the security rules
**Firestore Database -> Rules**: replace everything with the block below and click **Publish**.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isAdmin() {
      return request.auth != null && request.auth.token.email == 'lotuspg1974@gmail.com';
    }
    // Public website: read only
    match /rooms/{id}       { allow read: if true; allow write: if isAdmin(); }
    match /gallery/{id}     { allow read: if true; allow write: if isAdmin(); }
    match /pgSettings/{id}  { allow read: if true; allow write: if isAdmin(); }
    // Private records: admin only
    match /tenants/{id}          { allow read, write: if isAdmin(); }
    match /rentLedger/{id}       { allow read, write: if isAdmin(); }
    match /electricityBills/{id} { allow read, write: if isAdmin(); }
  }
}
```

### 4. Get the web app keys
**Project settings (gear icon) -> General -> Your apps -> Web (`</>`)**. Register the app (no Firebase Hosting). You will see a `firebaseConfig` block.

### 5. Add the keys to GitHub
Repository **Settings -> Secrets and variables -> Actions -> New repository secret**. Add six secrets. Paste each value **without quotes or commas**.

| Secret name | firebaseConfig field |
|---|---|
| `VITE_FIREBASE_API_KEY` | apiKey |
| `VITE_FIREBASE_AUTH_DOMAIN` | authDomain |
| `VITE_FIREBASE_PROJECT_ID` | projectId |
| `VITE_FIREBASE_STORAGE_BUCKET` | storageBucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | messagingSenderId |
| `VITE_FIREBASE_APP_ID` | appId |

A Firebase web API key is visible in any website that uses it. Your data is protected by the login and the rules above.

### 6. Deploy
**Settings -> Pages -> Source: GitHub Actions**. Push to `main`, or **Actions -> Deploy to GitHub Pages -> Run workflow**. Secrets only take effect after a new run.

### 7. First login
Open the site, click **Admin Login**, sign in, then click **Initialize Default Rooms & Gallery**. Set your real rents (Rooms) and deposits (Settings).

## Good to know
- **Moving old records:** on the device with the old version, use **Settings -> Export Data Backup** before upgrading, then **Import Backup** after logging in. Import replaces all online records.
- **Backups** contain phone and ID numbers. Keep them private and never upload them to GitHub.
- **Forgot password:** in Firebase Console -> Authentication -> Users, delete the admin user and add it again with the same email and a new password. Records are not affected.
- **Shared computers:** the login is remembered, so click **Log out**.
- **Android app:** put `lotus-pg-app.apk` in `public/downloads/`, or set another APK URL in Settings. No app is included.

## Local development
Needs Node.js 22. Copy `.env.example` to `.env`, fill in the six values, then:

```bash
npm install
npm run dev
```
