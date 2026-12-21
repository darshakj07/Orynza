const Joi = require('joi');

const productSchema = Joi.object({
  name: Joi.string()
    .min(2)
    .max(160)
    .pattern(/[a-zA-Z]/)
    .required()
    .messages({
      'string.empty': 'Jewellery name is required.',
      'string.min': 'Name must be at least 2 characters.',
      'string.pattern.base': 'Product name must contain letters.'
    }),

  price: Joi.number().positive().required().messages({
    'number.base': 'Price must be a valid number.',
    'number.positive': 'Price must be greater than zero.'
  }),

  compareAtPrice: Joi.number().min(0).optional().allow('', null),

  description: Joi.string().allow('', null),

  images: Joi.array().items(Joi.string()).max(6).optional(),

  stock: Joi.number().integer().min(0).required().messages({
    'number.min': 'Stock cannot be negative.'
  }),

  category: Joi.string().required().messages({
    'string.empty': 'Please select a jewellery category.'
  }),

  metalType: Joi.string()
    .valid('Gold', 'Diamond', 'Silver', 'Platinum', 'Rose Gold', 'White Gold', 'Mixed')
    .default('Gold'),

  purity: Joi.string()
    .valid('24K', '22K', '18K', '14K', '925 Sterling', '950 Platinum', 'N/A')
    .default('22K'),

  metalWeightGrams: Joi.number().min(0).optional().allow('', null),
  sku: Joi.string().max(60).optional().allow('', null),
  shippingDays: Joi.number().integer().min(1).max(30).optional().allow('', null),
  returnPolicyDays: Joi.number().integer().min(0).max(60).optional().allow('', null),
  specifications: Joi.alternatives().try(Joi.object(), Joi.string()).optional()
}).unknown(true);

module.exports = productSchema;
