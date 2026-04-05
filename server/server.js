require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const { Server } = require('socket.io');

// Routes
const uploadRoutes = require('./routes/uploadRoutes');
const chatRoutes = require('./routes/chatRoutes');

// Error Handler
const errorHandler = require('./middlewares/errorHandler');

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 4000;

// ------------------- CORS Setup -------------------
// Function to allow requests only from your frontend
const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (like Postman) or from your frontend
    if (!origin || origin === process.env.FRONTEND_ORIGIN_DEV) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true, // Allow cookies/auth
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

// Apply CORS middleware
app.use(cors(corsOptions));

// ------------------- Middlewares -------------------
app.use(cookieParser());
app.use(express.json());
app.use(bodyParser.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// ------------------- Socket.IO -------------------
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_ORIGIN_DEV, // frontend origin
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// ------------------- API Routes -------------------
app.use("/api/upload", uploadRoutes);
app.use("/api/chat", chatRoutes);

// ------------------- Root route -------------------
app.get('/', (req, res) => {
  res.send('DocMind AI Backend Running ✅');
});

// ------------------- Error handler (last) -------------------
app.use(errorHandler);

// ------------------- Start server -------------------
server.listen(PORT, 'localhost', () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});

module.exports = app;