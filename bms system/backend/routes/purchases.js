const router = require('express').Router();
const auth = require('../middleware/authMiddleware');
const Purchase = require('../models/Purchase');
const Product = require('../models/Product');
const Ledger = require('../models/Ledger');

const mapPurchase = (p) => ({
  id: p._id, supplierId: p.supplierId, supplierName: p.supplierName,
  items: p.items, subtotal: p.subtotal, discount: p.discount,
  total: p.total, paymentMethod: p.paymentMethod, amountPaid: p.amountPaid,
  balance: p.balance, date: p.date, shopId: p.shopId, createdAt: p.createdAt,
});

router.get('/', auth, async (req, res) => {
  try {
    const purchases = await Purchase.find({ shopId: req.user.id });
    res.json({ purchases: purchases.map(mapPurchase) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', auth, async (req, res) => {
  try {
    const { items, ...purchaseData } = req.body;

    // ✅ Step 1 — Create purchase
    const purchase = await Purchase.create({
      ...purchaseData, items, shopId: req.user.id,
      date: purchaseData.date || new Date().toISOString().split('T')[0],
    });

    // ✅ Step 2 — Increase stock
    const updatedProducts = [];
    for (const item of items) {
      const updatedProduct = await Product.findByIdAndUpdate(
        item.productId, { $inc: { stock: item.quantity } }, { new: true }
      );
      if (updatedProduct) {
        updatedProducts.push({
          id: updatedProduct._id,
          name: updatedProduct.name,
          stock: updatedProduct.stock,
          minStock: updatedProduct.minStock,
        });
      }
    }

    // ✅ Step 3 — Create ledger entry
    await Ledger.create({
      date: purchase.date,
      type: 'purchase',
      description: `Purchase - ${purchaseData.supplierName}`,
      debit: purchaseData.total,
      credit: 0,
      balance: -purchaseData.total,
      supplierName: purchaseData.supplierName,
      shopId: req.user.id,
    });

    res.json({ purchase: mapPurchase(purchase), updatedProducts });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;