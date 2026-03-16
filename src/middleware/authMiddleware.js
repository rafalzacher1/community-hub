const db = require('../lib/db');

const verifySession = (req, res, next) => {
  if (req.session.user) {
    next();
  } else {
    res.redirect('/login');
  }
};

const checkRole = (roles) => {
  return (req, res, next) => {
    const userId = req.session.user ? req.session.user.id : null;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated.' });
    }
    const user = db.getUserById(userId);
    if (!user || !roles.includes(user.membership)) {
      return res.status(403).json({ message: 'Access Denied. Insufficient permissions.' });
    }
    next();
  };
};

module.exports = { verifySession, checkRole };
