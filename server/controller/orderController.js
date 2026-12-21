const Order = require('../model/order');
const Product = require('../model/product');

async function updateOrderStatus(req, res) {
    try {
        const { orderId } = req.params;
        const { status, paymentStatus } = req.body;
        const userId = req.session.user._id;

        const order = await Order.findById(orderId);
        if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

        // Check if user is the seller of this order or an admin
        if (order.seller.toString() !== userId.toString() && req.session.user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Unauthorized to update this order' });
        }

        // If status is changing to Cancelled and it wasn't already Cancelled
        if (status === 'Cancelled' && order.status !== 'Cancelled') {
            const product = await Product.findById(order.product);
            if (product) {
                product.stock += order.quantity;
                await product.save();
            }
        }

        if (status) {
            order.status = status;
            // Auto-update payment status if delivered
            if (status === 'Delivered') {
                order.paymentStatus = 'Completed';
            }
            // Auto-update payment status if cancelled
            if (status === 'Cancelled') {
                order.paymentStatus = 'Pending';
            }
        }

        if (paymentStatus) {
            order.paymentStatus = paymentStatus;
        }

        await order.save();

        res.json({ success: true, message: 'Order updated successfully' });
    } catch (err) {
        console.log(err);
        res.status(500).json({ success: false, message: 'Internal Server Error' });
    }
}

module.exports = { updateOrderStatus };
