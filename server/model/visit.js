const mongoose = require('mongoose');

const visitSchema = new mongoose.Schema({
    ip: String,
    path: String,
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: false
    },
    userAgent: String
}, {
    timestamps: true
});

module.exports = mongoose.model('Visit', visitSchema);
