const express = require('express');
const router = express.Router();
const cartController = require('../../controller/cartController');
const { isLoggedIn } = require('../../middleware/auth');

router.get('/', isLoggedIn, cartController.getCart);
router.get('/count', cartController.getCartCount);
router.post('/add', isLoggedIn, cartController.addToCart);
router.post('/sync', isLoggedIn, cartController.syncCart);
router.post('/update', isLoggedIn, cartController.updateCartItem);
router.delete('/', isLoggedIn, cartController.clearCart);
router.post('/remove/:productId', isLoggedIn, cartController.removeFromCart);
router.delete('/:productId', isLoggedIn, cartController.removeFromCart);
router.get('/checkout', isLoggedIn, cartController.checkoutShowController);
router.post('/checkout', isLoggedIn, cartController.processCartOrder);

module.exports = router;
