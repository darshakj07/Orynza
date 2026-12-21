import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters')
});

export const buyerRegisterSchema = z
  .object({
    name: z.string().min(2, 'Full name must be at least 2 characters'),
    email: z.string().email('Please enter a valid email address'),
    phone: z.string().regex(/^[0-9]{10}$/, 'Phone number must be exactly 10 digits'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string()
  })
  .refine(d => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword']
  });

export const sellerRegisterSchema = z.object({
  name: z.string().min(2, 'Owner full name is required'),
  email: z.string().email('Valid business email is required'),
  phone: z.string().regex(/^[0-9]{10}$/, 'Phone number must be 10 digits'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  businessName: z.string().min(2, 'Jewellery house / business name is required'),
  tagline: z.string().optional(),
  description: z.string().optional(),
  addressLine1: z.string().min(5, 'Business street address is required'),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  pincode: z.string().regex(/^[0-9]{6}$/, 'Pincode must be 6 digits'),
  gstNumber: z.string().optional(),
  panNumber: z.string().optional(),
  hallmarkLicenseNo: z.string().optional(),
  yearsInBusiness: z.coerce.number().min(0).max(200).default(1),
  accountHolderName: z.string().min(2, 'Bank account holder name is required'),
  bankName: z.string().min(2, 'Bank name is required'),
  accountNumber: z.string().min(8, 'Valid bank account number is required'),
  ifscCode: z.string().min(6, 'Valid IFSC code is required')
});

export const productFormSchema = z.object({
  name: z.string().min(3, 'Jewellery title must be at least 3 characters'),
  category: z.string().min(1, 'Please select a jewellery category'),
  price: z.coerce.number().positive('Price must be greater than ₹0'),
  compareAtPrice: z.coerce.number().min(0).optional(),
  stock: z.coerce.number().int().min(0, 'Stock cannot be negative'),
  sku: z.string().optional(),
  metalType: z.enum(['Gold', 'Diamond', 'Silver', 'Platinum', 'Rose Gold', 'White Gold', 'Mixed']),
  purity: z.enum(['24K', '22K', '18K', '14K', '925 Sterling', '950 Platinum', 'N/A']),
  metalWeightGrams: z.coerce.number().min(0).optional(),
  description: z.string().min(10, 'Provide at least 10 characters describing craftsmanship'),
  shippingDays: z.coerce.number().int().min(1).max(30).default(5),
  returnPolicyDays: z.coerce.number().int().min(0).max(60).default(15),
  diamondWeightCarat: z.coerce.number().min(0).optional(),
  diamondClarity: z.string().optional(),
  diamondColor: z.string().optional(),
  diamondCut: z.string().optional(),
  gemstoneType: z.string().optional(),
  gemstoneWeightCarat: z.coerce.number().min(0).optional(),
  ringSize: z.string().optional(),
  chainLength: z.string().optional(),
  bangleSize: z.string().optional(),
  hallmarkNumber: z.string().optional(),
  certificateAuthority: z.enum(['BIS Hallmarked', 'GIA', 'IGI', 'SGL', 'HRD', 'None']).default('BIS Hallmarked'),
  certificateNumber: z.string().optional(),
  makingCharges: z.coerce.number().min(0).optional(),
  occasion: z.string().optional()
});

export const checkoutSchema = z.object({
  flatNo: z.string().min(1, 'House / Flat number is required'),
  street: z.string().min(2, 'Street / Building name is required'),
  area: z.string().min(2, 'Area / Landmark is required'),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  pincode: z.string().regex(/^[0-9]{6}$/, 'Pincode must be 6 digits'),
  phone: z.string().regex(/^[0-9]{10}$/, 'Mobile number must be 10 digits'),
  paymentMethod: z.enum(['COD', 'Razorpay']).default('COD')
});
