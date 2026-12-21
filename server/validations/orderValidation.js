const Joi = require("joi");

const orderSchema = Joi.object({
    quantity: Joi.number()
        .integer()
        .min(1)
        .required()
        .messages({
            "number.base": "Quantity must be a number",
            "number.min": "Quantity must be at least 1",
            "any.required": "Quantity is required"
        }),

    address: Joi.string()
        .min(10)
        .required()
        .messages({
            "string.empty": "Shipping address is required",
            "string.min": "Please provide a complete address (min 10 characters)"
        }),

    phone: Joi.string()
        .pattern(/^[0-9]{10}$/)
        .required()
        .messages({
            "string.empty": "Mobile number is required",
            "string.pattern.base": "Mobile number must be exactly 10 digits"
        })
});

module.exports = orderSchema;
