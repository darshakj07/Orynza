const Joi = require("joi");

const editProfileSchema = Joi.object({
    name: Joi.string()
        .min(2)
        .required()
        .messages({
            "string.empty": "Name is required",
            "string.min": "Name must be at least 2 characters"
        }),

    phone: Joi.string()
        .pattern(/^[0-9]{10}$/)
        .required()
        .messages({
            "string.empty": "Phone number is required",
            "string.pattern.base": "Phone number must be 10 digits"
        }),

    currentPassword: Joi.string()
        .min(6)
        .allow('', null)
        .messages({
            "string.min": "Current password must be at least 6 characters"
        }),

    newPassword: Joi.string()
        .min(6)
        .allow('', null)
        .messages({
            "string.min": "New password must be at least 6 characters"
        }),

    confirmPassword: Joi.string()
        .valid(Joi.ref('newPassword'))
        .allow('', null)
        .messages({
            "any.only": "Passwords do not match"
        })
});

module.exports = editProfileSchema;
