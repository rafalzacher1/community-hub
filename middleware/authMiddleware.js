const { MongoClient, ObjectId } = require('mongodb');
require('dotenv').config();

const url = 'mongodb://127.0.0.1:27017/ukseds';

// Middleware to verify session
const verifySession = (req, res, next) => {
  if (req.session.user) {
    next(); // User is authenticated
  } else {
    res.redirect('/login'); // Redirect to login page
  }
};

// Middleware to check user role
const checkRole = (roles) => {
  return async (req, res, next) => {
    const userId = req.session.user ? req.session.user.id : null; // Access the ID from session
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated.' });
    }

    const client = new MongoClient(url);

    try {
      await client.connect();
      const database = client.db("ukseds");
      const collection = database.collection("users");

      // Find user by ID
      const user = await collection.findOne({ _id: new ObjectId(userId) });

      // Logging user and roles
      console.log("User retrieved:", user);
      console.log("Required roles:", roles);

      // Check against the correct field
      if (!user || !roles.includes(user.membership)) { // Changed user.role to user.membership
        return res.status(403).json({ message: 'Access Denied. Insufficient permissions.' });
      }
      next();
    } catch (error) {
      console.error("Error finding user:", error);
      return res.status(500).json({ message: 'Server error while checking role.' });
    } finally {
      await client.close();
    }
  };
};

module.exports = { verifySession, checkRole };
