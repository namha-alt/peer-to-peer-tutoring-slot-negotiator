const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');

// Route Imports
const { authRoutes } = require('./routes/auth.routes');
const { slotRoutes } = require('./routes/slots.routes');
const { bookingRoutes } = require('./routes/bookings.routes');
const { userRoutes } = require('./routes/users.routes');
const { getHealth } = require('./controllers/systemController');

const app = express();

// Middlewares
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Serve Frontend Static Files (React FE build if present, otherwise CE1 vanilla)
const feDistPath = path.join(__dirname, '..', 'FE', 'dist');
const ce1Path = path.join(__dirname, '..', 'CE1');
const staticDir = fs.existsSync(feDistPath) ? feDistPath : ce1Path;
app.use(express.static(staticDir, { extensions: ['html'] }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/slots', slotRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/users', userRoutes);
app.get('/api/system/health', getHealth);

// Frontend fallback for client-side navigation
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(staticDir, 'index.html'));
});

// Centralized Error Handler
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 5000;
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
});

module.exports = app;