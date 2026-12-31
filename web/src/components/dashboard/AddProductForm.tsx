'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Upload, ShieldCheck, Sparkles, Link as LinkIcon } from 'lucide-react';
import {
  apiFetch,
  JEWELLERY_METALS,
  JEWELLERY_PURITIES,
  CERTIFICATE_AUTHORITIES
} from '@/lib/api';
import { productFormSchema } from '@/lib/schemas';
import { useAuth } from '@/components/providers/AppProviders';
import type { z } from 'zod';
import type { Category } from '@/types';

type ProductFormValues = z.infer<typeof productFormSchema>;

export function AddProductForm({
  redirectTo = '/admin/products',
  portalLabel = 'Catalogue Management'
}: {
  redirectTo?: string;
  portalLabel?: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { notify } = useAuth();
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [imageUrls, setImageUrls] = useState('');
  const [approvalStatus, setApprovalStatus] = useState<'Approved' | 'Pending'>('Approved');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isBestseller, setIsBestseller] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const { data: catData } = useQuery({
    queryKey: ['jewellery-categories'],
    queryFn: () => apiFetch<{ success: boolean; categories: Category[] }>('/products/categories')
  });

  const categories = catData?.categories || [];

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      metalType: 'Gold',
      purity: '22K',
      certificateAuthority: 'BIS Hallmarked',
      shippingDays: 5,
      returnPolicyDays: 15,
      stock: 1
    }
  });

  const selectedCatId = watch('category');
  const selectedMetal = watch('metalType');
  const activeCatName = (categories.find(c => c._id === selectedCatId)?.name || '').toLowerCase();

  const showDiamondFields =
    selectedMetal === 'Diamond' ||
    activeCatName.includes('diamond') ||
    activeCatName.includes('ring') ||
    activeCatName.includes('bridal');
  const showGemstoneFields =
    activeCatName.includes('gemstone') ||
    activeCatName.includes('bridal') ||
    activeCatName.includes('necklace');
  const showRingSize = activeCatName.includes('ring');
  const showBangleSize = activeCatName.includes('bangle') || activeCatName.includes('bracelet');
  const showChainLength =
    activeCatName.includes('necklace') ||
    activeCatName.includes('pendant') ||
    activeCatName.includes('mangalsutra') ||
    activeCatName.includes('bridal');

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []).slice(0, 6);
    setFiles(picked);
    setPreviews(picked.map(f => URL.createObjectURL(f)));
  };

  const onSubmit = async (values: ProductFormValues) => {
    setSubmitError('');
    const fd = new FormData();
    fd.append('name', values.name);
    fd.append('category', values.category);
    fd.append('price', String(values.price));
    if (values.compareAtPrice) fd.append('compareAtPrice', String(values.compareAtPrice));
    fd.append('stock', String(values.stock));
    if (values.sku) fd.append('sku', values.sku);
    fd.append('metalType', values.metalType);
    fd.append('purity', values.purity);
    if (values.metalWeightGrams) fd.append('metalWeightGrams', String(values.metalWeightGrams));
    fd.append('description', values.description);
    fd.append('shippingDays', String(values.shippingDays));
    fd.append('returnPolicyDays', String(values.returnPolicyDays));
    fd.append('approvalStatus', approvalStatus);
    fd.append('isFeatured', String(isFeatured));
    fd.append('isBestseller', String(isBestseller));
    if (imageUrls.trim()) fd.append('imageUrls', imageUrls.trim());

    const specifications = {
      diamondWeightCarat: values.diamondWeightCarat || 0,
      diamondClarity: values.diamondClarity || '',
      diamondColor: values.diamondColor || '',
      diamondCut: values.diamondCut || '',
      gemstoneType: values.gemstoneType || '',
      gemstoneWeightCarat: values.gemstoneWeightCarat || 0,
      ringSize: values.ringSize || '',
      chainLength: values.chainLength || '',
      bangleSize: values.bangleSize || '',
      hallmarkNumber: values.hallmarkNumber || '',
      certificateAuthority: values.certificateAuthority,
      certificateNumber: values.certificateNumber || '',
      makingCharges: values.makingCharges || 0,
      occasion: values.occasion || ''
    };
    fd.append('specifications', JSON.stringify(specifications));
    files.forEach(f => fd.append('images', f));

    try {
      const res = await apiFetch<{ success: boolean; message: string }>('/admin/products', {
        method: 'POST',
        body: fd
      });
      if (res.success) {
        queryClient.invalidateQueries({ queryKey: ['admin-products'] });
        queryClient.invalidateQueries({ queryKey: ['home-marketplace'] });
        queryClient.invalidateQueries({ queryKey: ['catalogue'] });
        notify(res.message, 'success');
        router.push(redirectTo);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not create jewellery product';
      setSubmitError(msg);
      notify(msg, 'error');
    }
  };

  const inputCls = 'w-full px-3.5 py-2.5 oz-input border text-sm sm:text-xs';

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">
          {portalLabel}
        </p>
        <h2 className="font-serif text-3xl oz-text">Add New Jewellery Piece</h2>
        <p className="text-xs oz-muted mt-1">
          Publish certified jewellery directly to the Orynza storefront or save it as Pending review.
        </p>
      </div>

      {submitError && (
        <div className="mb-5 p-4 border border-rose-500/40 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300">
          {submitError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="oz-card border oz-border p-5 sm:p-8 space-y-7">
        {/* Basic Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-[11px] oz-muted mb-1 font-medium">Jewellery Title *</label>
            <input {...register('name')} placeholder="e.g. Royal 22K Kundan Bridal Necklace" className={inputCls} />
            {errors.name && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.name.message}</p>}
          </div>

          <div>
            <label className="block text-[11px] oz-muted mb-1 font-medium">Jewellery Category *</label>
            <select {...register('category')} className={inputCls}>
              <option value="">Select category...</option>
              {categories.map(c => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
            {errors.category && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.category.message}</p>}
          </div>

          <div>
            <label className="block text-[11px] oz-muted mb-1 font-medium">Vault SKU (optional)</label>
            <input {...register('sku')} placeholder="ORZ-2026-001" className={inputCls} />
          </div>

          <div>
            <label className="block text-[11px] oz-muted mb-1 font-medium">Selling Price (₹ INR) *</label>
            <input type="number" step="any" {...register('price')} className={inputCls} />
            {errors.price && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.price.message}</p>}
          </div>

          <div>
            <label className="block text-[11px] oz-muted mb-1 font-medium">Compare-At Price (₹, optional)</label>
            <input type="number" step="any" {...register('compareAtPrice')} className={inputCls} />
          </div>

          <div>
            <label className="block text-[11px] oz-muted mb-1 font-medium">Vault Quantity (Stock) *</label>
            <input type="number" {...register('stock')} className={inputCls} />
          </div>

          <div>
            <label className="block text-[11px] oz-muted mb-1 font-medium">Making Charges (₹)</label>
            <input type="number" {...register('makingCharges')} className={inputCls} />
          </div>
        </div>

        {/* Metal & Certification */}
        <div className="pt-5 border-t oz-border">
          <h3 className="text-xs uppercase tracking-[0.22em] text-[#C6A15B] font-sans font-semibold mb-4 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" /> Precious Metal &amp; Certification
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] oz-muted mb-1 font-medium">Metal Type *</label>
              <select {...register('metalType')} className={inputCls}>
                {JEWELLERY_METALS.map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] oz-muted mb-1 font-medium">Purity *</label>
              <select {...register('purity')} className={inputCls}>
                {JEWELLERY_PURITIES.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] oz-muted mb-1 font-medium">Metal Weight (grams)</label>
              <input type="number" step="0.01" {...register('metalWeightGrams')} placeholder="e.g. 18.5" className={inputCls} />
            </div>
            <div>
              <label className="block text-[11px] oz-muted mb-1 font-medium">Certification Authority</label>
              <select {...register('certificateAuthority')} className={inputCls}>
                {CERTIFICATE_AUTHORITIES.map(a => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] oz-muted mb-1 font-medium">BIS HUID / Hallmark No.</label>
              <input {...register('hallmarkNumber')} placeholder="HUID-..." className={inputCls} />
            </div>
            <div>
              <label className="block text-[11px] oz-muted mb-1 font-medium">Certificate Number</label>
              <input {...register('certificateNumber')} placeholder="GIA / IGI / BIS #" className={inputCls} />
            </div>
          </div>
        </div>

        {/* Category-Specific Luxury Fields */}
        {(showDiamondFields || showGemstoneFields || showRingSize || showBangleSize || showChainLength) && (
          <div className="pt-5 border-t oz-border">
            <h3 className="text-xs uppercase tracking-[0.22em] text-[#C6A15B] font-sans font-semibold mb-4">
              Category-Specific Jewellery Specifications
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {showDiamondFields && (
                <>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">Diamond Carat</label>
                    <input type="number" step="0.01" {...register('diamondWeightCarat')} placeholder="e.g. 1.25" className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">Clarity</label>
                    <input {...register('diamondClarity')} placeholder="VVS1 / VS1" className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">Color Grade</label>
                    <input {...register('diamondColor')} placeholder="D / E-F" className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">Cut Grade</label>
                    <input {...register('diamondCut')} placeholder="Ideal / Excellent" className={inputCls} />
                  </div>
                </>
              )}
              {showGemstoneFields && (
                <>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">Gemstone Type</label>
                    <input {...register('gemstoneType')} placeholder="Zambian Emerald / Ruby" className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">Gemstone Carat</label>
                    <input type="number" step="0.01" {...register('gemstoneWeightCarat')} className={inputCls} />
                  </div>
                </>
              )}
              {showRingSize && (
                <div>
                  <label className="block text-[11px] oz-muted mb-1 font-medium">Ring Size</label>
                  <input {...register('ringSize')} placeholder="e.g. 12 (Resizable)" className={inputCls} />
                </div>
              )}
              {showBangleSize && (
                <div>
                  <label className="block text-[11px] oz-muted mb-1 font-medium">Bangle / Wrist Size</label>
                  <input {...register('bangleSize')} placeholder="e.g. 2-4 / 7 in" className={inputCls} />
                </div>
              )}
              {showChainLength && (
                <div>
                  <label className="block text-[11px] oz-muted mb-1 font-medium">Necklace / Chain Length</label>
                  <input {...register('chainLength')} placeholder="e.g. 16-18 inches" className={inputCls} />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Publishing & Merchandising Options */}
        <div className="pt-5 border-t oz-border">
          <h3 className="text-xs uppercase tracking-[0.22em] text-[#C6A15B] font-sans font-semibold mb-4 flex items-center gap-2">
            <Sparkles className="w-4 h-4" /> Publishing &amp; Merchandising
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
            <div>
              <label className="block text-[11px] oz-muted mb-1 font-medium">Listing Status</label>
              <select
                value={approvalStatus}
                onChange={e => setApprovalStatus(e.target.value as 'Approved' | 'Pending')}
                className={inputCls}
              >
                <option value="Approved">Approved (Publish Immediately)</option>
                <option value="Pending">Pending (Hold for Review)</option>
              </select>
            </div>
            <label className="flex items-center gap-2.5 text-xs oz-text cursor-pointer sm:pt-5">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={e => setIsFeatured(e.target.checked)}
                className="accent-[#C6A15B]"
              />
              Mark as Featured Piece
            </label>
            <label className="flex items-center gap-2.5 text-xs oz-text cursor-pointer sm:pt-5">
              <input
                type="checkbox"
                checked={isBestseller}
                onChange={e => setIsBestseller(e.target.checked)}
                className="accent-[#C6A15B]"
              />
              Highlight as Bestseller
            </label>
          </div>
        </div>

        {/* Description & Images */}
        <div className="pt-5 border-t oz-border space-y-4">
          <div>
            <label className="block text-[11px] oz-muted mb-1 font-medium">Editorial Description *</label>
            <textarea
              rows={4}
              {...register('description')}
              placeholder="Describe karigari craftsmanship, stone setting, finish, and styling..."
              className={inputCls}
            />
            {errors.description && (
              <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.description.message}</p>
            )}
          </div>

          <div>
            <label className="block text-[11px] oz-muted mb-1.5 font-medium">
              Upload Jewellery Photographs (up to 6 — JPG, PNG, WEBP)
            </label>
            <label className="flex items-center gap-3 px-4 py-4 oz-input border border-dashed border-[#C6A15B]/60 cursor-pointer text-xs oz-muted">
              <Upload className="w-4 h-4 text-[#C6A15B] shrink-0" />
              <span>
                {files.length > 0 ? `${files.length} image(s) ready to upload` : 'Click to select jewellery studio photographs'}
              </span>
              <input type="file" multiple accept="image/*" className="hidden" onChange={handleFiles} />
            </label>
            {previews.length > 0 && (
              <div className="flex flex-wrap gap-3 mt-3">
                {previews.map((src, idx) => (
                  <img key={idx} src={src} alt="" className="w-20 h-20 object-cover border border-[#C6A15B]/45" />
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] oz-muted mb-1 font-medium flex items-center gap-1.5">
              <LinkIcon className="w-3.5 h-3.5 text-[#C6A15B]" /> Or Paste Image URLs (optional, comma-separated)
            </label>
            <input
              type="text"
              value={imageUrls}
              onChange={e => setImageUrls(e.target.value)}
              placeholder="https://res.cloudinary.com/.../ring.jpg, /images/jewellery/ring-solitaire.jpg"
              className={inputCls}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full sm:w-auto px-8 py-4 bg-[#111111] dark:bg-[#C6A15B] hover:bg-[#C6A15B] dark:hover:bg-[#D4AF76] text-[#FAF7F0] dark:text-[#111111] hover:text-[#111111] text-xs font-semibold uppercase tracking-[0.22em] transition-colors disabled:opacity-50"
        >
          {isSubmitting
            ? 'Publishing Jewellery...'
            : approvalStatus === 'Approved'
            ? 'Publish Jewellery Piece'
            : 'Save as Pending Review'}
        </button>
      </form>
    </div>
  );
}
