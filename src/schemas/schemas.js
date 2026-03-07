const Joi = require('joi');

// Basic validation schema for creating orders
const createOrderSchema = Joi.object({
  userId: Joi.string().required(),
  totalAmount: Joi.number().min(0).required(),
  status: Joi.string().valid('PENDING', 'PROCESSING', 'COMPLETED').optional(),
  items: Joi.array()
    .items(
      Joi.object({
        assessmentId: Joi.string().required(),
        title: Joi.string().required(),
        price: Joi.number().min(0).required(),
        category: Joi.string().optional(),
        metadata: Joi.object().optional()
      })
    )
    .min(1)
    .required(),
  metadata: Joi.object().optional()
});

function validateCreateOrder(payload) {
  return createOrderSchema.validate(payload, { abortEarly: false, allowUnknown: true });
}

module.exports = {
  validateCreateOrder
};
