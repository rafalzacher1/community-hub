const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../lib/db');

const router = express.Router();

// Middleware to parse incoming request bodies
router.use(express.json());
router.use(express.urlencoded({ extended: true }));

router.get("/", (req, res) => {
  res.render("layout", { title: "Home", page: "index" });
});

router.get("/about", (req, res) => {
  res.render("layout", { title: "About", page: "about" });
});

router.get("/login", (req, res) => {
  res.render("layout", { title: "Login", page: "login" });
});

router.get("/register", (req, res) => {
  res.render("layout", { title: "Registration", page: "register" });
});

router.get("/reset-password", (req, res) => {
  res.render("layout", { title: "Password Reset", page: "passwordReset" });
});

router.post('/register', async (req, res) => {
  try {
    const {
      membership, firstName, lastName, password, about, photo, email,
      studentEmail, country, city, dob, spaceWord, website, facebook,
      twitterX, instagram, linkedin, comments,
    } = req.body;

    const hashedPassword = await bcrypt.hash(password, 10);
    const existingUser = db.getUserByEmail(email);
    if (existingUser) {
      return res.status(400).json({ message: 'A user with this email already exists' });
    }

    db.createUser({
      membership, firstName, lastName, password: hashedPassword, about, photo,
      email, studentEmail, country, city, dob, spaceWord, website, facebook,
      twitterX, instagram, linkedin, comments,
    });
    res.status(201).json({ message: 'User registered successfully' });
  } catch (error) {
    console.error("Error while adding user:", error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get("/forum", (req, res) => {
  res.render("layout", { title: "Forum", page: "forum" });
});

router.get("/events", (req, res) => {
  res.render("layout", { title: "Events", page: "events" });
});

router.get("/team", (req, res) => {
  res.render("layout", { title: "Team", page: "team" });
});

router.get("/hub", (req, res) => {
  res.render("layout", { title: "Hub", page: "hub" });
});

router.get("/content", (req, res) => {
  res.render("layout", { title: "Base", page: "base", pageData: { page: "Example" } });
});

router.get("/hub/competition", (req, res) => {
  res.render("layout", { title: "Competition", page: "competition" });
});

router.get("/membership", (req, res) => {
  res.render("layout", { title: "Membership", page: "register" });
});

router.get('/:slug', (req, res) => {
  const { slug } = req.params;
  const page = db.getPageBySlug(slug);
  if (!page) return res.status(404).json({ error: 'Page not found' });
  res.json({ title: page.title, content: page.content });
});

router.get('/api/pages/:slug', (req, res) => {
  const { slug } = req.params;
  const page = db.getPageBySlug(slug);
  if (!page) return res.status(404).json({ error: 'Page not found' });
  res.json(page);
});

// POST route to create a new page
router.post('/api/pages', (req, res) => {
  const { slug, title, content } = req.body;
  if (!title || !slug || !content) {
    return res.status(400).json({ error: 'Slug, title, and content are required' });
  }
  try {
    if (db.getPageBySlug(slug)) {
      return res.status(400).json({ error: 'Page slug already exists. Choose a different one.' });
    }
    const result = db.createPage({ title, slug, content, status: 'active' });
    res.status(201).json({ message: 'Page created successfully', pageId: result.lastInsertRowid });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'An error occurred while creating the page' });
  }
});

module.exports = router;
