const express = require('express');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const { MongoClient, ObjectId } = require('mongodb');
const { verifySession, checkRole } = require('../middleware/authMiddleware');
require('dotenv').config();

const url = 'mongodb://127.0.0.1:27017/ukseds';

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
  const client = new MongoClient(url);

  try {
    await client.connect();
    const database = client.db("ukseds");
    const collection = database.collection("users");

    const { email, password } = req.body;

    // Find the user by email
    const user = await collection.findOne({ email });

    if (!user) {
      console.log("User not found");
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Compare the provided password with the stored hashed password
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      console.log("Password mismatch");
      return res.status(401).json({ message: 'Invalid email or password' });
    } else {
      // Store user ID and email in the session
      req.session.user = { id: user._id, email: user.email }; // Include user ID

      console.log("Login successful");
      return res.status(200).json({ message: 'Login successful' });
    }
  } catch (error) {
    console.error("Error while logging in user:", error);
    return res.status(500).json({ message: 'Server error' });
  } finally {
    await client.close();
  }
});

router.get('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) {
      return res.status(500).json({ message: 'Failed to log out' });
    }
    res.redirect('/'); // Redirect to home page
  });
});


// router.get('/admin', verifySession, checkRole(['admin']), (req, res) => {
//   res.json({ message: 'Welcome, Admin! This route is protected.' });
// });

router.get("/profile", async (req, res) => {
  const user_id = req.session && req.session.user && req.session.user.id;

  res.render("general", { title: "Profile", user_id: user_id });
});

router.get("/navigation", (req, res) => {
  res.render("navigation", { title: "Navigation" });
});

router.get("/users", (req, res) => {
  res.render("users", { title: "Users" });
});

router.get("/mail", (req, res) => {
  res.render("mail", { title: "Mail" });
});

router.get("/pages", (req, res) => {
  res.render("pages", { title: "Pages" });
});

router.get('/profile/:user_id', async (req, res) => {
  const client = new MongoClient(url);
  const { user_id } = req.params; // Extract user_id from URL

  try {
    await client.connect();
    const database = client.db("ukseds");
    const collection = database.collection("users");

    // Find the page by its user_id
    const page = await collection.findOne({ _id: new ObjectId(user_id) });

    if (!page) {
      return res.status(404).json({ error: 'Page not found' });
    }

    // Render the template with the page data
    res.render("profile", {
      title: "User Profile",
      user_id: user_id,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'An error occurred while fetching the page' });
  }
});

router.get('/page/edit/:slug', async (req, res) => {
  const client = new MongoClient(url);
  const { slug } = req.params; // Extract slug from URL

  try {
    await client.connect();
    const database = client.db("ukseds");
    const collection = database.collection("pages");

    // Find the page by its slug
    const page = await collection.findOne({ slug });

    if (!page) {
      return res.status(404).json({ error: 'Page not found' });
    }

    // Render the template with the page data
    res.render("statsPage", {
      title: "Edit Page",
      slug: slug,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'An error occurred while fetching the page' });
  }
});

router.get('/page/new', (req, res) => {
  res.render('statsPage', {
    title: "Create New Page",
    slug: "new",
  });
});

router.get('/mail/new', (req, res) => {
  res.render('statsMail', {
    title: "Create New Page",
    slug: "new",
  });
});

module.exports = router;