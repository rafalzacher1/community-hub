const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');

const router = express.Router();

const url = 'mongodb://127.0.0.1:27017/ukseds';

// // Route accessible only by admins
// router.get('/admin', verifySession, checkRole(['admin']), (req, res) => {
//   res.json({ message: 'Welcome, Admin! This route is protected.' });
// });

// // Route accessible by both admin and moderator
// router.get('/moderator', verifySession, checkRole(['admin', 'moderator']), (req, res) => {
//   res.json({ message: 'Welcome, Moderator! This route is protected.' });
// });

router.get('/navigation', async (req, res) => {
  const client = new MongoClient(url);

  try {
    await client.connect();
    const database = client.db("ukseds");
    const collection = database.collection("navigation");

    const document = await collection.findOne({}); // Adjust if you have multiple documents or need a specific one
    res.json(document);
  } catch (error) {
    console.error('Error retrieving data:', error);
    res.status(500).send('Internal Server Error');
  } finally {
    await client.close();
  }
});

router.post('/navigation/upload', async (req, res) => {
  const client = new MongoClient(url);

  try {
    await client.connect();
    const database = client.db("ukseds");
    const collection = database.collection("navigation");

    const selectedLinks = req.body; // This will come from the frontend (as JSON)

    // Insert the selected links into the MongoDB 'navigation' collection
    const result = await collection.insertOne({ selectedLinks, createdAt: new Date() });

    res.status(200).json({ message: 'Data uploaded successfully', result });
  } catch (error) {
    console.error('Error uploading data to MongoDB:', error);
    res.status(500).json({ message: 'Error uploading data to MongoDB', error });
  }
});

router.get('/users', async (req, res) => {
  const client = new MongoClient(url);

  try {
    await client.connect();
    const database = client.db("ukseds");
    const collection = database.collection("users");

    const users = await collection.find({}).toArray();
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  } finally {
    await client.close();
  }
});

router.get('/pages', async (req, res) => {
  const client = new MongoClient(url);

  try {
    await client.connect();
    const database = client.db("ukseds");
    const collection = database.collection("pages");

    const pages = await collection.find({}).toArray();
    res.json(pages);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  } finally {
    await client.close();
  }
});

router.get('/mail', async (req, res) => {
  const client = new MongoClient(url);

  try {
    await client.connect();
    const database = client.db("ukseds");
    const collection = database.collection("mail");

    const pages = await collection.find({}).toArray();
    res.json(pages);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  } finally {
    await client.close();
  }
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

    // Return the page data as JSON
    res.json(page);

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'An error occurred while fetching the page' });
  } finally {
    await client.close();
  }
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

    // Return the page data as JSON
    res.json(page);

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'An error occurred while fetching the page' });
  } finally {
    await client.close();
  }
});

router.put('/pages/:slug', async (req, res) => {
  console.log('Request Body:', req.body);
  const client = new MongoClient(url);
  const { slug } = req.params;
  console.log("PUT SLUG: " + slug);
  const { title, slug: newSlug } = req.body;

  // Validate input
  if (!title || !newSlug) {
    return res.status(400).json({ error: 'Title and slug are required' });
  }

  try {
    await client.connect();
    const database = client.db("ukseds");
    const collection = database.collection("pages");

    // Check if the new slug already exists
    const existingPage = await collection.findOne({ slug: newSlug });
    if (existingPage && existingPage.slug !== slug) {
      return res.status(400).json({ error: 'Slug already exists' });
    }

    // Update the page in the database
    const result = await collection.updateOne(
      { slug }, // Find the page by original slug
      { $set: { title: title, slug: newSlug } } // Update both title and slug
    );

    if (result.modifiedCount === 0) {
      return res.status(404).json({ error: 'Page not found or no changes made' });
    }

    res.status(200).json({ message: 'Page updated successfully' });
  } catch (error) {
    console.error('Error updating page:', error.message);
    res.status(500).json({ error: 'An error occurred while updating the page' });
  } finally {
    await client.close(); // Close the client connection
  }
});

module.exports = router;