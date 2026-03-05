const router = require('express').Router();
const auth = require('../middleware/authMiddleware');
const Sale = require('../models/Sale');
const Product = require('../models/Product');
const Ledger = require('../models/Ledger');

const mapSale = (s) => ({
  id: s._id, customerId: s.customerId, customerName: s.customerName,
  items: s.items, subtotal: s.subtotal, discount: s.discount,
  total: s.total, paymentMethod: s.paymentMethod, amountPaid: s.amountPaid,
  balance: s.balance, soldBy: s.soldBy, date: s.date,
  shopId: s.shopId, createdAt: s.createdAt,
});

router.get('/', auth, async (req, res) => {
  try {
    const sales = await Sale.find({ shopId: req.user.id });
    res.json({ sales: sales.map(mapSale) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', auth, async (req, res) => {
  try {
    const { items, ...saleData } = req.body;

    // ✅ Step 1 — Check stock
    for (const item of items) {
      const product = await Product.findById(item.productId);
      if (!product) return res.status(404).json({ error: `Product "${item.productName}" not found` });
      if (product.stock < item.quantity) {
        return res.status(400).json({ error: `Insufficient stock for "${product.name}". Available: ${product.stock}, Requested: ${item.quantity}` });
      }
    }

    // ✅ Step 2 — Create sale
    const sale = await Sale.create({
      ...saleData, items, shopId: req.user.id,
      date: saleData.date || new Date().toISOString().split('T')[0],
    });

    // ✅ Step 3 — Reduce stock
    const updatedProducts = [];
    for (const item of items) {
      const updatedProduct = await Product.findByIdAndUpdate(
        item.productId, { $inc: { stock: -item.quantity } }, { new: true }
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

    // ✅ Step 4 — Create ledger entry
    const paidAmount = saleData.amountPaid || 0;
    const balanceDue = saleData.total - paidAmount;

    await Ledger.create({
      date: sale.date,
      type: saleData.paymentMethod === 'cash' ? 'cash_sale' : 'credit_sale',
      description: `${saleData.paymentMethod === 'cash' ? 'Cash' : 'Credit'} Sale - ${saleData.customerName}`,
      debit: 0,
      credit: saleData.total,
      balance: saleData.total,
      customerName: saleData.customerName,
      shopId: req.user.id,
    });

    // If partial payment on credit sale, record the payment too
    if (saleData.paymentMethod === 'credit' && paidAmount > 0) {
      await Ledger.create({
        date: sale.date,
        type: 'payment_received',
        description: `Partial Payment - ${saleData.customerName}`,
        debit: paidAmount,
        credit: 0,
        balance: balanceDue,
        customerName: saleData.customerName,
        shopId: req.user.id,
      });
    }

    res.json({ sale: mapSale(sale), updatedProducts });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;