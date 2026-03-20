# 🚀 TravelQuest Deployment Guide

## Prerequisites
- Node.js 18+
- Python 3.8+
- Expo account (free at expo.dev)
- Railway/Render account (free tier available)

---

## 1️⃣ Deploy Backend (Node.js)

### Option A: Railway (Recommended)
```bash
# Install Railway CLI
npm install -g @railway/cli

# Navigate to backend
cd backend

# Login to Railway
railway login

# Initialize project
railway init

# Add PostgreSQL database
railway add --database postgres

# Set environment variables in Railway dashboard:
# - JWT_SECRET=your-secret-key
# - DATABASE_URL (auto-set by Railway)
# - NODE_ENV=production

# Deploy
railway up
```

### Option B: Render.com
1. Go to https://render.com
2. New → Web Service
3. Connect GitHub repo
4. Root Directory: `backend`
5. Build Command: `npm install`
6. Start Command: `npm start`
7. Add environment variables

---

## 2️⃣ Deploy ML Service (Python Flask)

### Railway
```bash
cd verification

# Create requirements.txt if needed (already exists)
railway init
railway up
```

### Environment Variables for ML Service:
- `PORT=5001`
- `FLASK_ENV=production`

---

## 3️⃣ Update Mobile App Configuration

After deploying backend, update `mobile/.env`:
```env
EXPO_PUBLIC_API_URL=https://your-backend.railway.app
```

Also update `mobile/src/lib/api.js` if needed.

---

## 4️⃣ Build Mobile App

### Setup EAS Build (one-time)
```bash
cd mobile

# Install EAS CLI
npm install -g eas-cli

# Login to Expo
eas login

# Configure EAS
eas build:configure
```

### Build Android APK (for testing)
```bash
# Creates installable APK
eas build -p android --profile preview
```

### Build Android AAB (for Play Store)
```bash
eas build -p android --profile production
```

### Build iOS (requires Apple Developer account)
```bash
eas build -p ios --profile production
```

---

## 5️⃣ Quick Local Testing

Share with testers on same network:
```bash
# Terminal 1: Backend
cd backend && npm start

# Terminal 2: ML Service
cd verification && PORT=5001 python3 app.py

# Terminal 3: Expo
cd mobile && npx expo start
```

Testers scan QR code with Expo Go app.

---

## 📱 Distribution Options

### For Testing
1. **Expo Go**: Share QR code (requires same network or Expo account)
2. **APK file**: Build with `eas build -p android --profile preview`, share APK link
3. **TestFlight (iOS)**: Build and upload to App Store Connect

### For Production
1. **Google Play Store**: Build AAB, upload to Play Console
2. **Apple App Store**: Build IPA, upload via Transporter

---

## 🔧 Environment Variables Reference

### Backend (.env)
```env
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://user:pass@host:5432/db
JWT_SECRET=your-super-secret-key
```

### ML Service (.env)
```env
PORT=5001
FLASK_ENV=production
```

### Mobile (.env)
```env
EXPO_PUBLIC_API_URL=https://your-backend-url.com
EXPO_PUBLIC_MAPPLS_API_KEY=your-mappls-key
```

---

## 🆘 Troubleshooting

### Backend won't connect
- Check DATABASE_URL is correct
- Ensure PostgreSQL is running
- Check CORS settings for your domain

### ML Service errors
- Ensure all Python packages installed
- Check TensorFlow/OpenCV compatibility

### Mobile app can't reach API
- Update EXPO_PUBLIC_API_URL to deployed URL
- Rebuild app after changing .env
- Check backend CORS allows mobile origin

---

## 📞 Support

- Expo Docs: https://docs.expo.dev
- Railway Docs: https://docs.railway.app
- EAS Build: https://docs.expo.dev/build/introduction/
