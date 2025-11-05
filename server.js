// ===============================
// 📦 Import Dependencies
// ===============================
const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');

// ===============================
// 🧩 Load Environment Variables
// ===============================
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();

// ===============================
// ⚙️ Middleware Configuration
// ===============================
app.use(express.json());

// Allow CORS - Support multiple origins
const allowedOrigins = process.env.CLIENT_ORIGIN 
  ? process.env.CLIENT_ORIGIN.split(',').map(o => o.trim())
  : ['http://localhost:5173'];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true); // allow mobile apps or Postman
    if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS policy: Origin ${origin} not allowed`));
  },
  credentials: true
}));

// Logging (only in development)
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// ===============================
// 🩺 Health Check Route
// ===============================
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: '✅ API is running successfully!' });
});

// ===============================
// 🖼 Serve Uploaded Files
// ===============================
const uploadsPath = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsPath)) fs.mkdirSync(uploadsPath, { recursive: true });
app.use('/uploads', express.static(uploadsPath));

// ===============================
// 🧩 API Routes
// ===============================
try {
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/workouts', require('./routes/workout'));
  app.use('/api/diets', require('./routes/diet'));
  app.use('/api/progress', require('./routes/progress'));
} catch (routeErr) {
  console.error('❌ Route loading error:', routeErr.message);
}

// ===============================
// 🌐 Serve Frontend (Production)
// ===============================
const frontendPath = path.join(__dirname, '../frontend/dist');
if (process.env.NODE_ENV === 'production' && fs.existsSync(frontendPath)) {
  app.use(express.static(frontendPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(frontendPath, 'index.html'));
  });
} else {
  console.log('⚠️ Frontend build not found — skipping static serve.');
}

// ===============================
// ⚠️ Global Error Handler
// ===============================
app.use((err, req, res, next) => {
  console.error('❌ Global Error Handler:', err.stack || err);
  const status = err.status || 500;
  res.status(status).json({
    success: false,
    message: err.message || 'Server encountered an unexpected error.',
  });
});

// ===============================
// 🧭 Default Route
// ===============================
app.use('/', (req, res) => {
  res.send('✅ Health & Fitness Backend is running');
});

// ===============================
// 🚀 Start Server & Connect to MongoDB
// ===============================
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  console.error('🚨 MONGO_URI is missing! Check your .env file.');
  process.exit(1);
}

mongoose
  .connect(MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => {
    console.log('✅ MongoDB connected successfully');
    app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('❌ MongoDB connection error:', err.message);
    process.exit(1);
  });

// ===============================
// 🧹 Graceful Shutdown
// ===============================
process.on('SIGINT', async () => {
  console.log('\n🛑 Gracefully shutting down...');
  await mongoose.connection.close();
  process.exit(0);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('🚨 Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('🚨 Uncaught Exception:', err);
  process.exit(1);
});
