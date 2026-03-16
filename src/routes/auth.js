const express = require('express');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const db = require('../lib/db');
const { verifySession, checkRole } = require('../middleware/authMiddleware');
require('dotenv').config();

const router = express.Router();

// Middleware to parse incoming request bodies
router.use(express.json());
router.use(express.urlencoded({ extended: true }));

// JWT secret key
const jwtSecret = process.env.JWT_SECRET || 'your-secret-key';

router.use(session({
  secret: jwtSecret,
  resave: false,
  saveUninitialized: true,
  cookie: {
    secure: false, // Set true if using HTTPS
    maxAge: 3600000 // 1 hour in milliseconds
  }
}));

// Check session route
router.get('/check-session', (req, res) => {
  if (req.session && req.session.user) {
    // Session exists, return the user data
    res.status(200).json({ loggedIn: true, user: req.session.user });
  } else {
    // Session does not exist
    res.status(401).json({ loggedIn: false });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = db.getUserByEmail(email);
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    req.session.user = { id: String(user.id), email: user.email };
    return res.status(200).json({ message: 'Login successful' });
  } catch (error) {
    console.error("Error while logging in user:", error);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.get('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) {
      return res.status(500).json({ message: 'Failed to log out' });
    }
    res.redirect('/'); // Redirect to login page
  });
});

router.get("/profile", (req, res) => {
  const user_id = req.session && req.session.user && req.session.user.id;
  res.render("layout", { title: "Profile", page: "general", pageData: { user_id } });
});

router.get("/navigation", (req, res) => {
  res.render("layout", { title: "Navigation", page: "pages" });
});

router.get("/users", (req, res) => {
  res.render("layout", { title: "Users", page: "users" });
});

router.get("/mail", (req, res) => {
  res.render("layout", { title: "Mail", page: "mail" });
});

router.get("/pages", (req, res) => {
  res.render("layout", { title: "Pages", page: "pages" });
});

router.get('/profile/:user_id', (req, res) => {
  const { user_id } = req.params;
  const user = db.getUserById(user_id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.render("layout", { title: "User Profile", page: "profile", pageData: { user_id } });
});

router.get('/page/edit/:slug', (req, res) => {
  const { slug } = req.params;
  const page = db.getPageBySlug(slug);
  if (!page) return res.status(404).json({ error: 'Page not found' });
  res.render("layout", { title: "Edit Page", page: "statsPage", pageData: { slug } });
});

router.get('/page/new', (req, res) => {
  res.render("layout", { title: "Create New Page", page: "statsPage", pageData: { slug: "new" } });
});

router.get('/mail/new', (req, res) => {
  res.render("layout", { title: "Create New Mail", page: "statsMail", pageData: { slug: "new" } });
});

module.exports = router;
