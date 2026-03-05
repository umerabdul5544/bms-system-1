const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const authMiddleware = require('../middleware/authMiddleware');

// Register — ALL new signups start as 'pending' except super_admin
router.post('/register', async (req, res) => {
  try {
    const { email, password, name, shopName, ownerName, phone, address, role } = req.body;
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ error: 'Email already exists' });

    const hashed = await bcrypt.hash(password, 10);

    // ONLY super_admin is active immediately
    // ALL other signups (including admin) start as pending
    const status = role === 'super_admin' ? 'active' : 'pending';

    const user = await User.create({ 
      email, password: hashed, name, shopName, ownerName, phone, address, role, status 
    });

    res.json({ success: true, status: user.status, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: 'Invalid credentials' });

    // Block inactive users
    if (user.status === 'inactive') {
      return res.status(403).json({ 
        error: 'Account inactive', 
        isInactive: true 
      });
    }

    // Block pending users
    if (user.status === 'pending') {
      return res.status(403).json({ 
        error: 'Account pending approval', 
        isPending: true 
      });
    }

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      shop: {
        id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
        shopName: user.shopName,
        ownerName: user.ownerName || user.name,
        status: user.status,
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get Session
router.get('/session', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ shop: user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;