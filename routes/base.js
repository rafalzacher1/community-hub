const express = require('express');
const bcrypt = require('bcryptjs');
const { MongoClient, ObjectId } = require('mongodb');

const router = express.Router();

const url = 'mongodb://127.0.0.1:27017/ukseds';

// Middleware to parse incoming request bodies
router.use(express.json());
router.use(express.urlencoded({ extended: true }));

router.get("/", (req, res) => {
  res.render("index", { title: "Home" });
});

router.get("/about", (req, res) => {
  res.render("about", { title: "about" });
});

router.get("/login", (req, res) => {
  res.render("login", { title: "Login" });
});

router.get("/register", async (req, res) => {
  res.render("register", { title: "Registration" });
});

router.get("/reset-password", async (req, res) => {
  res.render("passwordReset", { title: "Password Reset" });
});

router.post('/register', async (req, res) => {
  const client = new MongoClient(url);

  try {
    await client.connect();
    const database = client.db("ukseds");
    const collection = database.collection("users");

    const { 
      membership,
      firstName,
      lastName,
      password,
      about,
      photo,
      email,
      studentEmail,
      country,
      city,
      dob,
      spaceWord,
      website,
      facebook,
      twitterX,
      instagram,
      linkedin,
      comments,
    } = req.body;

    // Hash the password using bcryptjs
    const hashedPassword = await bcrypt.hash(password, 10); // 10 is the salt rounds

    const newUser = {
      membership,
      firstName,
      lastName,
      password: hashedPassword,
      about,
      photo,
      email,
      studentEmail,
      country,
      city,
      dob,
      spaceWord,
      website,
      facebook,
      twitterX,
      instagram,
      linkedin,
      comments,
    };

    // Check if the user already exists (assuming a unique field, like 'email' or 'username')
    const existingUser = await collection.findOne(
      {
        email: newUser.email
      });

    if (existingUser) {
      // If user exists, return the appropriate message
      console.log("User exists");
      res.status(400).json({ message: 'A user with this email already exists' });

    } else {
      // If user does not exist, insert the new user
      await collection.insertOne(newUser);
      console.log("User has been created");
      res.status(201).json({ message: 'User registered successfully' });
    }
  } catch (error) {
    console.error("Error while adding user:", error);
    res.status(500).json({ message: 'Server error' });
  } finally {
    // Close the connection
    await client.close();
  }
});

router.get("/forum", (req, res) => {
  res.render("forum", { title: "Forum" });
});

router.get("/events", (req, res) => {
  res.render("events", { title: "Events" });
});

router.get("/team", (req, res) => {
  res.render("team", { title: "Team" });
});

router.get("/hub", (req, res) => {
  res.render("templates/hub", { title: "Hub" });
});

router.get("/content", (req, res) => {
  res.render("templates/base", { title: "Base", page: "Example" });
});

router.get("/hub/competition", (req, res) => {
  res.render("competition", { title: "Competition" });
});

router.get('/:slug', async (req, res) => {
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

    // Render or send page content (you can render a template here if you're using server-side rendering)
    res.json({ title: page.title, content: page.content });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'An error occurred while fetching the page' });
  }
});

router.get('/api/pages/:slug', async (req, res) => {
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

    // Return the page data as JSON
    res.json(page);

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'An error occurred while fetching the page' });
  } finally {
    await client.close();
  }
});

// router.put('/api/pages/:slug', async (req, res) => {
//   console.log('Request Body:', req.body);
//   const client = new MongoClient(url);
//   const { slug } = req.params;
//   console.log("PUT SLUG: " + slug);
//   const { title, slug: newSlug } = req.body;

//   // Validate input
//   if (!title || !newSlug) {
//     return res.status(400).json({ error: 'Title and slug are required' });
//   }

//   try {
//     await client.connect();
//     const database = client.db("ukseds");
//     const collection = database.collection("pages");

//     // Check if the new slug already exists
//     const existingPage = await collection.findOne({ slug: newSlug });
//     if (existingPage && existingPage.slug !== slug) {
//       return res.status(400).json({ error: 'Slug already exists' });
//     }

//     // Update the page in the database
//     const result = await collection.updateOne(
//       { slug }, // Find the page by original slug
//       { $set: { title: title, slug: newSlug } } // Update both title and slug
//     );

//     if (result.modifiedCount === 0) {
//       return res.status(404).json({ error: 'Page not found or no changes made' });
//     }

//     res.status(200).json({ message: 'Page updated successfully' });
//   } catch (error) {
//     console.error('Error updating page:', error.message);
//     res.status(500).json({ error: 'An error occurred while updating the page' });
//   } finally {
//     await client.close(); // Close the client connection
//   }
// });

// POST route to create a new page
router.post('/api/pages', async (req, res) => {
  const client = new MongoClient(url);

  const { slug, title, content } = req.body;

  // Validate input
  if (!title || !slug || !content) {
    return res.status(400).json({ error: 'Slug, title, and content are required' });
  }

  try {
    await client.connect();
    const database = client.db("ukseds");
    const collection = database.collection("pages");

    // Check if the slug is already in use
    const existingPage = await collection.findOne({ slug });
    if (existingPage) {
      return res.status(400).json({ error: 'Page slug already exists. Choose a different one.' });
    }

    // Insert new page with content into the collection
    const result = await collection.insertOne({
      title,
      slug,
      content, // Save the content in the database
      status: "active",
      createdAt: new Date(),
    });

    res.status(201).json({
      message: 'Page created successfully',
      pageId: result.insertedId, // Return the inserted page's ID
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'An error occurred while creating the page' });
  } finally {
    await client.close(); // Ensure connection is closed
  }
});

// router.get('/api/navigation', async (req, res) => {
//   const client = new MongoClient(url);

//   try {
//     await client.connect();
//     const database = client.db("ukseds");
//     const collection = database.collection("navigation");

//     const document = await collection.findOne({}); // Adjust if you have multiple documents or need a specific one
//     res.json(document);
//   } catch (error) {
//     console.error('Error retrieving data:', error);
//     res.status(500).send('Internal Server Error');
//   } finally {
//     await client.close();
//   }
// });

module.exports = router;