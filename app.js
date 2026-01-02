const express = require("express");
const baseRoutes = require('./routes/base');
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/api');
const path = require("path");
const { MongoClient, ObjectId } = require('mongodb');
require('dotenv').config();

// router.get('/admin', verifySession, checkRole(['admin']), (req, res) => {


const app = express();

// Connection URL (update this with your actual MongoDB URI)
const url = 'mongodb://127.0.0.1:27017/ukseds';
const client = new MongoClient(url);

// Helps secure Express apps by setting various HTTP headers.
// const helmet = require('helmet')
// app.use(helmet());

// Rate-limiting middleware for Express to prevent brute-force attacks.
// const rateLimit = require('express-rate-limit');
// const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
// app.use(limiter);

// Routes
app.use('/', baseRoutes);
app.use('/auth', authRoutes);
app.use('/api', adminRoutes); // Add protected routes here

// Set EJS as templating engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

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
  const client = new MongoClient(url);
  const { email } = req.body;

  try {
    await client.connect();
    const database = client.db("ukseds");
    const collection = database.collection("subscribers");

    // Check if email already exists
    let subscriber = await collection.findOne({ email });
    if (subscriber) {
      return res.status(400).json({ message: 'This email is already subscribed.' });
    }

    // Save new subscriber to the database
    await collection.insertOne({
      email,
      createdAt: new Date(),
    });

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
  res.status(404).render("error404", { title: "Page not found" })
});

const PORT = process.env.PORT || 5002;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});