const express = require("express");
const path = require("path");
const baseRoutes = require('./src/routes/base');
const dashboardRoutes = require('./src/routes/dashboard');
const adminRoutes = require('./src/routes/api');
const db = require('./src/lib/db');
require('dotenv').config();

const app = express();

// Helps secure Express apps by setting various HTTP headers.
// const helmet = require('helmet')
// app.use(helmet());

// Rate-limiting middleware for Express to prevent brute-force attacks.
// const rateLimit = require('express-rate-limit');
// const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
// app.use(limiter);

// Routes
app.use('/', baseRoutes);
app.use('/dashboard', dashboardRoutes);
app.use('/api', adminRoutes); // Add protected routes here

// Set EJS as templating engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "src", "views"));

// Serve static files from public directory
app.use(express.static(path.join(__dirname, "public")));



// Mailer
const nodemailer = require('nodemailer');
const bodyParser = require('body-parser');
const fs = require('fs').promises;

app.use(bodyParser.json());

// Nodemailer setup
const transporter = nodemailer.createTransport({
  service: 'gmail', // or another email service
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

app.post('/subscribe', async (req, res) => {
  const { email } = req.body;

  try {
    if (db.getSubscriberByEmail(email)) {
      return res.status(400).json({ message: 'This email is already subscribed.' });
    }
    db.createSubscriber(email);

    const templatePath = path.join(__dirname, 'src/components/mail/templates/', 'subscription.html');
    const template = await fs.readFile(templatePath, 'utf8');

    // Send a confirmation email
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'Subscription Confirmation',
      html: template,
    };

    await transporter.sendMail(mailOptions);

    res.status(201).json({ message: 'Subscription successful! Confirmation email sent.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'An error occurred. Please try again later.' });
  }
});







app.use((req, res, next) => {
  res.status(404).render("layout", { title: "Page not found", page: "error404" });
});

const PORT = process.env.PORT || 5002;
db.initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });