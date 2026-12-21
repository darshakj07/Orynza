export type UserRole = 'buyer' | 'seller' | 'subadmin' | 'admin' | 'superadmin';

export interface Address {
  _id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault?: boolean;
}

export interface SellerSummary {
  _id: string;
  businessName: string;
  slug: string;
  tagline?: string;
  description?: string;
  verificationStatus: 'Pending' | 'Approved' | 'Rejected' | 'Suspended';
  verificationNotes?: string;
  commissionRate?: number;
  hallmarkLicenseNo?: string;
  yearsInBusiness?: number;
  jewellerySpecialties?: string[];
  isFeaturedHouse?: boolean;
  productCount?: number;
  businessAddress?: {
    line1: string;
    city: string;
    state: string;
    pincode: string;
  };
  gstNumber?: string;
  panNumber?: string;
  bankDetails?: {
    accountHolderName: string;
    bankName: string;
    accountNumberMasked: string;
    ifscCode: string;
  };
}

export interface AuthUser {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  permissions: string[];
  wishlist: string[];
  addresses: Address[];
  sellerProfile?: SellerSummary | null;
  createdAt?: string;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  displayOrder?: number;
  productCount?: number;
}

export interface JewellerySpecs {
  diamondWeightCarat?: number;
  diamondClarity?: string;
  diamondColor?: string;
  diamondCut?: string;
  gemstoneType?: string;
  gemstoneWeightCarat?: number;
  ringSize?: string;
  chainLength?: string;
  bangleSize?: string;
  hallmarkNumber?: string;
  certificateAuthority?: 'BIS Hallmarked' | 'GIA' | 'IGI' | 'SGL' | 'HRD' | 'None';
  certificateNumber?: string;
  makingCharges?: number;
  occasion?: string;
}

export interface ProductReview {
  _id?: string;
  userId?: { _id: string; name: string } | string;
  rating: number;
  review?: string;
  createdAt: string;
}

export interface Product {
  _id: string;
  name: string;
  slug: string;
  sku?: string;
  price: number;
  compareAtPrice?: number;
  description?: string;
  images: string[];
  stock: number;
  createdBy?: { _id: string; name: string; email?: string } | string;
  seller?: SellerSummary | null;
  category?: Category | null;
  metalType: 'Gold' | 'Diamond' | 'Silver' | 'Platinum' | 'Rose Gold' | 'White Gold' | 'Mixed';
  purity: '24K' | '22K' | '18K' | '14K' | '925 Sterling' | '950 Platinum' | 'N/A';
  metalWeightGrams?: number;
  specifications?: JewellerySpecs;
  approvalStatus: 'Pending' | 'Approved' | 'Rejected' | 'Suspended';
  moderationNote?: string;
  isFeatured?: boolean;
  isBestseller?: boolean;
  salesCount?: number;
  viewsCount?: number;
  shippingDays?: number;
  returnPolicyDays?: number;
  ratings?: ProductReview[];
  avgRating?: number;
  ratingCount?: number;
  isOwner?: boolean;
  createdAt?: string;
}

export interface CartItem {
  productId: Product;
  quantity: number;
}

export interface Order {
  _id: string;
  orderNumber: string;
  buyer?: { _id: string; name: string; email: string; phone?: string };
  seller?: { _id: string; name: string; email?: string };
  sellerProfile?: { _id: string; businessName: string; slug?: string };
  product?: { _id: string; name?: string; images?: string[] } | string;
  productDetails: {
    name: string;
    price: number;
    images: string[];
    metalType?: string;
    purity?: string;
    sku?: string;
  };
  quantity: number;
  totalPrice: number;
  commissionRate: number;
  commissionAmount: number;
  sellerNetAmount: number;
  status: 'Pending' | 'Confirmed' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';
  shippingAddress: string;
  phone: string;
  paymentMethod: 'Razorpay' | 'COD' | 'BankTransfer';
  paymentStatus: 'Pending' | 'Completed' | 'Failed' | 'Refunded';
  shipping?: {
    carrier?: string;
    trackingNumber?: string;
    estimatedDelivery?: string;
    shippedAt?: string;
    deliveredAt?: string;
  };
  refund?: {
    status: 'None' | 'Requested' | 'Approved' | 'Rejected' | 'Processed';
    reason?: string;
    amount?: number;
    adminNote?: string;
  };
  createdAt: string;
}

export interface SupportTicket {
  _id: string;
  ticketNumber?: string;
  user?: string | null;
  name: string;
  email: string;
  category?: 'Order & Delivery' | 'Jewellery & Purity' | 'Returns & Refunds' | 'Payment & Billing' | 'Seller Inquiry' | 'General';
  priority?: 'Low' | 'Normal' | 'High' | 'Urgent';
  orderNumber?: string;
  subject: string;
  message: string;
  status: 'Open' | 'In Progress' | 'Resolved' | 'Closed';
  adminReply?: string;
  resolvedByName?: string;
  resolvedAt?: string | null;
  createdAt: string;
}

export interface NewsletterSubscriber {
  _id: string;
  email: string;
  createdAt: string;
}

export interface NewsletterCampaign {
  _id: string;
  subject: string;
  body: string;
  recipientCount: number;
  deliveredCount: number;
  failedCount: number;
  deliveryMode: 'smtp' | 'in-app' | 'mixed';
  sentByName: string;
  createdAt: string;
}

export interface PlatformSettings {
  brandName: string;
  announcementText: string;
  defaultCommissionRate: number;
  freeShippingThreshold: number;
  supportEmail?: string;
  campaigns?: Array<{
    _id?: string;
    title: string;
    subtitle?: string;
    code?: string;
    discountPercent?: number;
    isActive?: boolean;
  }>;
}
