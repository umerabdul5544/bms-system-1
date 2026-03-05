const router = require('express').Router();
const auth = require('../middleware/authMiddleware');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

router.get('/', auth, async (req, res) => {
  try {
    const users = await User.find({ shopId: req.user.id }).select('-password');
    res.json({ users });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', auth, async (req, res) => {
  try {
    const { password, ...rest } = req.body;
    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ ...rest, password: hashed, shopId: req.user.id });
    res.json({ user });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', auth, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, req.body, { new: true }).select('-password');
    res.json({ user });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;