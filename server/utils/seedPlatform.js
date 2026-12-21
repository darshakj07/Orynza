const bcrypt = require('bcrypt');
const User = require('../model/user');
const Seller = require('../model/seller');
const Category = require('../model/category');
const Product = require('../model/product');
const PlatformSetting = require('../model/platformSetting');
const { slugify, encryptSensitive, maskAccountNumber } = require('./crypto');

const JEWELLERY_CATEGORIES = [
  { name: 'Gold Jewellery', description: '22K and 24K BIS hallmarked sovereign gold creations.', image: '/images/jewellery/gold-collection.jpg', displayOrder: 1 },
  { name: 'Diamond Jewellery', description: 'GIA and IGI certified natural solitaire and pave diamonds.', image: '/images/jewellery/diamond-collection.jpg', displayOrder: 2 },
  { name: 'Bridal Jewellery', description: 'Heirloom bridal sets crafted for grand wedding ceremonies.', image: '/images/jewellery/bridal-collection.jpg', displayOrder: 3 },
  { name: 'Rings', description: 'Solitaire engagement rings, cocktail rings, and bands.', image: '/images/jewellery/ring-solitaire.jpg', displayOrder: 4 },
  { name: 'Necklaces', description: 'Chokers, layered rani haars, and fine diamond collars.', image: '/images/jewellery/necklace-royal.jpg', displayOrder: 5 },
  { name: 'Earrings', description: 'Chandeliers, diamond studs, chandbalis, and jhumkas.', image: '/images/jewellery/earrings-drop.jpg', displayOrder: 6 },
  { name: 'Bangles', description: 'Hand-engraved gold kadas and diamond-studded bangles.', image: '/images/jewellery/bangles-gold.jpg', displayOrder: 7 },
  { name: 'Bracelets', description: 'Fluid tennis bracelets and contemporary cuff designs.', image: '/images/jewellery/bracelet-tennis.jpg', displayOrder: 8 },
  { name: 'Pendants', description: 'Delicate lockets and solitaire drop pendants.', image: '/images/jewellery/diamond-collection.jpg', displayOrder: 9 },
  { name: 'Mangalsutra', description: 'Contemporary and heritage diamond & gold mangalsutras.', image: '/images/jewellery/gold-collection.jpg', displayOrder: 10 },
  { name: 'Platinum Jewellery', description: '950 pure platinum rings, bands, and modern silhouettes.', image: '/images/jewellery/ring-solitaire.jpg', displayOrder: 11 },
  { name: 'Silver Jewellery', description: '925 sterling silver artisanal and temple-inspired pieces.', image: '/images/jewellery/earrings-drop.jpg', displayOrder: 12 },
  { name: 'Wedding Collections', description: 'Curated trousseau and ceremonial wedding ensembles.', image: '/images/jewellery/bridal-collection.jpg', displayOrder: 13 },
  { name: 'Gemstone Jewellery', description: 'Zambian emerald, Burmese ruby, and sapphire high jewellery.', image: '/images/jewellery/necklace-royal.jpg', displayOrder: 14 }
];

const JEWELLERY_CATEGORY_NAMES = new Set(JEWELLERY_CATEGORIES.map(c => c.name.toLowerCase()));

async function seedPlatform() {
  try {
    // 1. Ensure default Super Admin exists once
    const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@nexushub.com').trim().toLowerCase();
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || '123456789';

    let superAdmin = await User.findOne({ email: adminEmail });
    if (!superAdmin) {
      const hashedPassword = await bcrypt.hash(adminPassword, 10);
      superAdmin = await User.create({
        name: 'Orynza Super Admin',
        email: adminEmail,
        phone: '9999999999',
        password: hashedPassword,
        role: 'superadmin',
        permissions: []
      });
      console.log(`Super Admin seeded: ${adminEmail}`);
    } else if (superAdmin.role === 'admin') {
      superAdmin.role = 'superadmin';
      await superAdmin.save();
    }

    // 2. Seed default platform settings
    const existingSettings = await PlatformSetting.findOne({ key: 'global' });
    if (!existingSettings) {
      await PlatformSetting.create({
        key: 'global',
        brandName: 'Orynza',
        announcementText: 'Complimentary Insured Vault Delivery Across India · 100% BIS Hallmarked & GIA Certified',
        defaultCommissionRate: 8,
        freeShippingThreshold: 15000,
        supportEmail: 'concierge@orynza.com',
        campaigns: [
          {
            title: 'The Royal Bridal Season',
            subtitle: 'Bespoke concierge consultations & insured white-glove delivery',
            code: 'ROYALBRIDE',
            discountPercent: 5,
            isActive: true
          }
        ]
      });
    }

    // 3. Seed 14 luxury jewellery categories idempotently & deactivate non-jewellery legacy categories
    const allExistingCats = await Category.find({});
    for (const oldCat of allExistingCats) {
      if (!JEWELLERY_CATEGORY_NAMES.has(oldCat.name.toLowerCase()) && oldCat.isActive !== false) {
        oldCat.isActive = false;
        await oldCat.save();
      }
    }

    const catMap = {};
    for (const def of JEWELLERY_CATEGORIES) {
      let cat = await Category.findOne({ name: def.name });
      if (!cat) {
        cat = await Category.create({
          name: def.name,
          slug: slugify(def.name),
          description: def.description,
          image: def.image,
          displayOrder: def.displayOrder,
          isActive: true
        });
      } else {
        let dirty = false;
        if (!cat.slug) { cat.slug = slugify(def.name); dirty = true; }
        if (!cat.image) { cat.image = def.image; dirty = true; }
        if (cat.isActive === false) { cat.isActive = true; dirty = true; }
        if (cat.displayOrder !== def.displayOrder) { cat.displayOrder = def.displayOrder; dirty = true; }
        if (dirty) await cat.save();
      }
      catMap[def.name] = cat;
    }

    // 4. Seed verified Luxury Jewellery Houses & showcase collection ONLY if zero approved seller-owned jewellery items exist
    const sellerCount = await Seller.countDocuments();
    if (sellerCount === 0) {
      const sellerPass = await bcrypt.hash('Seller@123', 10);

      const houses = [
        {
          user: { name: 'Raghavendra Kothari', email: 'atelier@orynza.com', phone: '9829011223' },
          seller: {
            businessName: 'Aurelia Atelier Jaipur',
            slug: 'aurelia-atelier-jaipur',
            tagline: 'Heritage Jadau, 22K Sovereign Gold & Bridal High Jewellery',
            description: 'Founded in the gem capital of Jaipur, Aurelia Atelier brings three generations of master karigari to heirloom bridal necklaces, uncut polki, and BIS hallmarked 22K gold ornaments.',
            businessEmail: 'atelier@orynza.com',
            businessPhone: '9829011223',
            businessAddress: { line1: '18 Johari Bazaar Heritage Wing', city: 'Jaipur', state: 'Rajasthan', pincode: '302003' },
            gstNumber: '08AAACA4521K1Z5',
            panNumber: 'AAACA4521K',
            hallmarkLicenseNo: 'BIS-HM-RJ-90481',
            yearsInBusiness: 38,
            jewellerySpecialties: ['Gold Jewellery', 'Bridal Jewellery', 'Bangles', 'Mangalsutra', 'Wedding Collections'],
            commissionRate: 8,
            isFeaturedHouse: true
          }
        },
        {
          user: { name: 'Meera Zaveri', email: 'zaveri@orynza.com', phone: '9820144556' },
          seller: {
            businessName: 'Maison Zaveri Fine Diamonds',
            slug: 'maison-zaveri-diamonds',
            tagline: 'GIA Certified Natural Solitaires, 950 Platinum & Zambian Emeralds',
            description: 'Based in Mumbai Opera House diamond quarter, Maison Zaveri crafts contemporary solitaire rings, precision-set diamond tennis bracelets, and 950 platinum silhouettes.',
            businessEmail: 'zaveri@orynza.com',
            businessPhone: '9820144556',
            businessAddress: { line1: '402 Panchratna Diamond Plaza, Opera House', city: 'Mumbai', state: 'Maharashtra', pincode: '400004' },
            gstNumber: '27AABCM8812F1Z9',
            panNumber: 'AABCM8812F',
            hallmarkLicenseNo: 'BIS-HM-MH-77312',
            yearsInBusiness: 24,
            jewellerySpecialties: ['Diamond Jewellery', 'Rings', 'Platinum Jewellery', 'Bracelets', 'Gemstone Jewellery'],
            commissionRate: 8,
            isFeaturedHouse: true
          }
        }
      ];

      const createdHouses = [];
      for (const h of houses) {
        let u = await User.findOne({ email: h.user.email });
        if (!u) {
          u = await User.create({
            ...h.user,
            password: sellerPass,
            role: 'seller'
          });
        }
        const s = await Seller.create({
          ...h.seller,
          user: u._id,
          bankDetails: {
            accountHolderName: h.seller.businessName,
            bankName: 'HDFC Private Banking',
            accountNumberEncrypted: encryptSensitive('50200048912345'),
            accountNumberMasked: maskAccountNumber('50200048912345'),
            ifscCode: 'HDFC0000240'
          },
          verificationStatus: 'Approved',
          verifiedBy: superAdmin._id,
          verifiedAt: new Date()
        });
        u.sellerProfile = s._id;
        u.role = 'seller';
        await u.save();
        createdHouses.push({ user: u, seller: s });
      }

      const [aurelia, zaveri] = createdHouses;

      const sampleProducts = [
        {
          name: 'Maharani 22K Sovereign Gold Bridal Choker',
          price: 385000,
          compareAtPrice: 412000,
          stock: 3,
          category: catMap['Bridal Jewellery']._id,
          createdBy: aurelia.user._id,
          seller: aurelia.seller._id,
          metalType: 'Gold',
          purity: '22K',
          metalWeightGrams: 52.4,
          images: ['/images/jewellery/bridal-collection.jpg', '/images/jewellery/necklace-royal.jpg'],
          description: 'Hand-engraved 22K yellow gold bridal choker inspired by Rajputana royal vaults, finished with delicate filigree articulation and BIS HUID hallmark certification.',
          specifications: {
            gemstoneType: 'Natural Burmese Ruby',
            gemstoneWeightCarat: 4.2,
            chainLength: '16 inches adjustable',
            hallmarkNumber: 'HUID-RJ8492',
            certificateAuthority: 'BIS Hallmarked',
            certificateNumber: 'BIS-2026-99412',
            makingCharges: 28500,
            occasion: 'Bridal & Wedding'
          },
          approvalStatus: 'Approved',
          isFeatured: true,
          isBestseller: true,
          salesCount: 19
        },
        {
          name: 'Lumiere 1.50ct GIA Solitaire Diamond Ring',
          price: 495000,
          compareAtPrice: 525000,
          stock: 4,
          category: catMap['Rings']._id,
          createdBy: zaveri.user._id,
          seller: zaveri.seller._id,
          metalType: 'White Gold',
          purity: '18K',
          metalWeightGrams: 4.8,
          images: ['/images/jewellery/ring-solitaire.jpg', '/images/jewellery/diamond-collection.jpg'],
          description: 'An architectural cathedral-set 1.50 carat round brilliant natural diamond in 18K white gold with micro-pave gallery accents. Accompanied by full GIA dossier.',
          specifications: {
            diamondWeightCarat: 1.5,
            diamondClarity: 'VVS1',
            diamondColor: 'D (Colorless)',
            diamondCut: 'Ideal Triple Excellent',
            ringSize: '12 (Resizable 9–16)',
            hallmarkNumber: 'HUID-MH3319',
            certificateAuthority: 'GIA',
            certificateNumber: 'GIA-6492817304',
            makingCharges: 14500,
            occasion: 'Engagement & Proposal'
          },
          approvalStatus: 'Approved',
          isFeatured: true,
          isBestseller: true,
          salesCount: 34
        },
        {
          name: 'Aurelia Heritage 22K Gold Sculpted Bangles (Pair)',
          price: 198000,
          compareAtPrice: 210000,
          stock: 6,
          category: catMap['Bangles']._id,
          createdBy: aurelia.user._id,
          seller: aurelia.seller._id,
          metalType: 'Gold',
          purity: '22K',
          metalWeightGrams: 28.6,
          images: ['/images/jewellery/bangles-gold.jpg', '/images/jewellery/gold-collection.jpg'],
          description: 'A pair of hinged 22K sovereign gold kadas with satin-brushed temple motifs and mirror-burnished bevel edges for effortless day-to-evening elegance.',
          specifications: {
            bangleSize: '2-4 (2.25 in diameter)',
            hallmarkNumber: 'HUID-RJ5501',
            certificateAuthority: 'BIS Hallmarked',
            certificateNumber: 'BIS-2026-88120',
            makingCharges: 16200,
            occasion: 'Festive & Heirloom'
          },
          approvalStatus: 'Approved',
          isFeatured: true,
          isBestseller: true,
          salesCount: 27
        },
        {
          name: 'Riviera 4.20ct Natural Diamond Tennis Bracelet',
          price: 365000,
          compareAtPrice: 390000,
          stock: 5,
          category: catMap['Bracelets']._id,
          createdBy: zaveri.user._id,
          seller: zaveri.seller._id,
          metalType: 'Diamond',
          purity: '18K',
          metalWeightGrams: 11.2,
          images: ['/images/jewellery/bracelet-tennis.jpg', '/images/jewellery/diamond-collection.jpg'],
          description: 'Fifty-two matched round brilliant diamonds set in fluid four-prong 18K gold links with a concealed double-safety box clasp.',
          specifications: {
            diamondWeightCarat: 4.2,
            diamondClarity: 'VS1',
            diamondColor: 'E-F',
            diamondCut: 'Excellent',
            chainLength: '7 inches',
            hallmarkNumber: 'HUID-MH6120',
            certificateAuthority: 'IGI',
            certificateNumber: 'IGI-58910234',
            makingCharges: 19000,
            occasion: 'Evening & Anniversary'
          },
          approvalStatus: 'Approved',
          isFeatured: true,
          isBestseller: false,
          salesCount: 16
        },
        {
          name: 'Rajwada Emerald & Polki Diamond Royal Necklace',
          price: 620000,
          compareAtPrice: 660000,
          stock: 2,
          category: catMap['Necklaces']._id,
          createdBy: aurelia.user._id,
          seller: aurelia.seller._id,
          metalType: 'Gold',
          purity: '22K',
          metalWeightGrams: 64.0,
          images: ['/images/jewellery/necklace-royal.jpg', '/images/jewellery/bridal-collection.jpg'],
          description: 'Dramatic statement collar featuring hand-cut Zambian emerald drops suspended from syndicate polki diamonds set in 22K gold kundan.',
          specifications: {
            diamondWeightCarat: 6.8,
            diamondClarity: 'Uncut Syndicate Polki',
            gemstoneType: 'Zambian Emerald',
            gemstoneWeightCarat: 12.5,
            chainLength: '17 inches',
            hallmarkNumber: 'HUID-RJ9923',
            certificateAuthority: 'SGL',
            certificateNumber: 'SGL-772190',
            makingCharges: 42000,
            occasion: 'Wedding & Gala'
          },
          approvalStatus: 'Approved',
          isFeatured: true,
          isBestseller: true,
          salesCount: 11
        },
        {
          name: 'Celeste Champagne Gold & Diamond Drop Earrings',
          price: 128000,
          compareAtPrice: 139000,
          stock: 8,
          category: catMap['Earrings']._id,
          createdBy: zaveri.user._id,
          seller: zaveri.seller._id,
          metalType: 'Rose Gold',
          purity: '18K',
          metalWeightGrams: 7.4,
          images: ['/images/jewellery/earrings-drop.jpg', '/images/jewellery/diamond-collection.jpg'],
          description: 'Gracefully articulated pear-drop chandelier earrings crafted in 18K rose gold with cascading natural diamonds designed to catch every candlelight reflection.',
          specifications: {
            diamondWeightCarat: 1.35,
            diamondClarity: 'VVS2',
            diamondColor: 'F',
            diamondCut: 'Very Good',
            hallmarkNumber: 'HUID-MH4412',
            certificateAuthority: 'IGI',
            certificateNumber: 'IGI-9023481',
            makingCharges: 9500,
            occasion: 'Cocktail & Reception'
          },
          approvalStatus: 'Approved',
          isFeatured: true,
          isBestseller: false,
          salesCount: 22
        },
        {
          name: 'Sovereign 22K Fine Gold Heirloom Mangalsutra',
          price: 146000,
          compareAtPrice: 155000,
          stock: 7,
          category: catMap['Mangalsutra']._id,
          createdBy: aurelia.user._id,
          seller: aurelia.seller._id,
          metalType: 'Gold',
          purity: '22K',
          metalWeightGrams: 18.2,
          images: ['/images/jewellery/gold-collection.jpg', '/images/jewellery/bridal-collection.jpg'],
          description: 'Refined dual-strand black onyx bead chain anchored by a sculpted 22K gold and solitaire diamond floral centerpiece.',
          specifications: {
            diamondWeightCarat: 0.45,
            diamondClarity: 'VVS1',
            diamondColor: 'E',
            chainLength: '18 inches',
            hallmarkNumber: 'HUID-RJ3018',
            certificateAuthority: 'BIS Hallmarked',
            certificateNumber: 'BIS-2026-55210',
            makingCharges: 11200,
            occasion: 'Daily Luxury & Bridal'
          },
          approvalStatus: 'Approved',
          isFeatured: false,
          isBestseller: true,
          salesCount: 29
        },
        {
          name: 'Eternite 950 Platinum Pavé Diamond Band',
          price: 115000,
          compareAtPrice: 124000,
          stock: 9,
          category: catMap['Platinum Jewellery']._id,
          createdBy: zaveri.user._id,
          seller: zaveri.seller._id,
          metalType: 'Platinum',
          purity: '950 Platinum',
          metalWeightGrams: 6.9,
          images: ['/images/jewellery/ring-solitaire.jpg', '/images/jewellery/bracelet-tennis.jpg'],
          description: 'Precision-milled 950 pure platinum wedding band inset with twenty channel-set F-VVS diamonds for lifelong durability and understated luster.',
          specifications: {
            diamondWeightCarat: 0.6,
            diamondClarity: 'VVS1',
            diamondColor: 'F',
            ringSize: '14 (Available 8–20)',
            hallmarkNumber: 'PT950-MH118',
            certificateAuthority: 'GIA',
            certificateNumber: 'GIA-5510293',
            makingCharges: 8500,
            occasion: 'Wedding & Anniversary'
          },
          approvalStatus: 'Approved',
          isFeatured: false,
          isBestseller: false,
          salesCount: 15
        }
      ];

      for (const item of sampleProducts) {
        await Product.create({
          ...item,
          slug: `${slugify(item.name)}-${Math.floor(100 + Math.random() * 900)}`,
          sku: `ORZ-${Math.floor(10000 + Math.random() * 90000)}`,
          moderatedBy: superAdmin._id,
          moderatedAt: new Date()
        });
      }
      console.log('Orynza showcase houses and luxury jewellery collection seeded.');
    }
  } catch (err) {
    if (err && err.code === 11000) return;
    console.error('Platform seed error:', err.message);
  }
}

module.exports = seedPlatform;
