const express = require('express');
const db = require('../lib/db');

const router = express.Router();

router.get('/navigation', (req, res) => {
  try {
    const document = db.getNavigation();
    res.json(document);
  } catch (error) {
    console.error('Error retrieving data:', error);
    res.status(500).send('Internal Server Error');
  }
});

router.post('/navigation/upload', (req, res) => {
  try {
    const selectedLinks = req.body;
    db.insertNavigation(selectedLinks);
    res.status(200).json({ message: 'Data uploaded successfully' });
  } catch (error) {
    console.error('Error uploading navigation:', error);
    res.status(500).json({ error: 'Error uploading data', error });
  }
});

router.get('/users', (req, res) => {
  try {
    const users = db.getUsers();
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/pages', (req, res) => {
  try {
    const pages = db.getPages();
    res.json(pages);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/mail', (req, res) => {
  try {
    const mail = db.getMail();
    res.json(mail);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/profile/:user_id', (req, res) => {
  const { user_id } = req.params;
  const user = db.getUserById(user_id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

router.put('/pages/:slug', (req, res) => {
  const { slug } = req.params;
  const { title, slug: newSlug } = req.body;
  if (!title || !newSlug) {
    return res.status(400).json({ error: 'Title and slug are required' });
  }
  try {
    const existingPage = db.getPageBySlug(newSlug);
    if (existingPage && existingPage.slug !== slug) {
      return res.status(400).json({ error: 'Slug already exists' });
    }
    const updated = db.updatePageBySlug(slug, { title, slug: newSlug });
    if (!updated) return res.status(404).json({ error: 'Page not found or no changes made' });
    res.status(200).json({ message: 'Page updated successfully' });
  } catch (error) {
    console.error('Error updating page:', error.message);
    res.status(500).json({ error: 'An error occurred while updating the page' });
  }
});

module.exports = router;
