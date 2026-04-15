# 🚀 LifeScore: Advanced Habit Tracking Dashboard
 
> **Gamify your personal growth.** LifeScore calculates a daily performance score and uses flexible streak logic to help you maintain momentum — without punishing a single bad day.
 
---
 
## ✨ Features
 
- **Dynamic Life Score** — Real-time calculation of your daily performance percentage across all habits.
- **Dual Tracking Modes** — Supports both Boolean (Yes/No) and Scale (1–10) habits.
- **Intelligent Streaks** — Streaks stay alive as long as your daily average stays above a **70% threshold**. Resilience over perfection.
- **Glassmorphism UI** — Dark-themed interface with blur effects and smooth CSS animations.
- **Automated Onboarding** — New users are automatically set up with essential starter habits.
- **Data Visualization** — Integrated charts and progress rings to track your history over time.
---
 
## 🛠️ Tech Stack
 
| Layer | Technology |
|---|---|
| Frontend | Vanilla JavaScript (ES6+), CSS3, HTML5 |
| Backend | Node.js, Express.js |
| Database | MongoDB (via Mongoose) |
| Auth | JWT (JSON Web Tokens) + BcryptJS |
 
---
 
## 📂 Project Structure
 
```
lifescore/
├── controllers/        # API logic — Auth, Habits, Daily Logs
├── models/             # Mongoose schemas — User, Habit, DailyLog
├── routes/             # Express API endpoints
├── config/             # Database connection setup
├── public/
│   ├── css/            # Glassmorphism design system
│   └── js/             # Frontend logic — Dashboard, Auth, Stats
└── server.js           # App entry point
```
 
---
 
## 🚀 Getting Started
 
### Prerequisites
 
- [Node.js](https://nodejs.org/) installed on your machine
- A MongoDB connection string — [Atlas](https://www.mongodb.com/atlas) or local
### 1. Clone & Install
 
```bash
git clone <your-repo-url>
cd lifescore
npm install
```
 
### 2. Environment Setup
 
Create a `.env` file in the root directory:
 
```env
PORT=5000
MONGODB_URI=your_mongodb_uri_here
JWT_SECRET=your_random_secret_string
```
 
### 3. Run the App
 
```bash
# Development (with nodemon)
npm run dev
 
# Production
npm start
```
 
App will be running at **`http://localhost:5000`**
 
---
 
## 📊 Score & Streak Logic
 
### The Life Score
 
Each day, your habits are converted into percentages and averaged into a single **Life Score**:
 
- **Boolean habits** → `Yes = 100%`, `No = 0%`
- **Scale habits** → Normalized linearly (e.g., `7/10 → 70%`)
- **Daily Life Score** = Average of all habit percentages for that day
### The Streak
 
We believe in **resilience, not perfection.**
 
> Your streak stays active as long as your daily Life Score is **≥ 70%**. One off day doesn't erase your momentum — your overall pattern does.
 
---
 
## 📝 License
 
Distributed under the **MIT License**. See [`LICENSE`](./LICENSE) for details.
