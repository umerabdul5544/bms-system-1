const router = require('express').Router();
const auth = require('../middleware/authMiddleware');
const Product = require('../models/Product');

const mapProduct = (p) => ({
  id: p._id,
  name: p.name,
  category: p.category,
  unit: p.unit,
  price: p.price,
  costPrice: p.costPrice || 0, // ✅ include costPrice
  stock: p.stock,
  minStock: p.minStock,
  shopId: p.shopId,
  createdAt: p.createdAt,
});

router.get('/', auth, async (req, res) => {
  try {
    const products = await Product.find({ shopId: req.user.id });
    res.json({ products: products.map(mapProduct) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', auth, async (req, res) => {
  try {
    const product = await Product.create({ ...req.body, shopId: req.user.id });
    res.json({ product: mapProduct(product) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', auth, async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id, req.body, { new: true }
    );
    res.json({ product: mapProduct(product) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;