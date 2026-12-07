import { readApiError } from '../lib/apiError';
import { useEffect, useMemo, useState, type ChangeEvent, type SyntheticEvent } from 'react';
import {
  AlertTriangle,
  Box,
  Check,
  ExternalLink,
  Calendar,
  FolderTree,
  ImagePlus,
  KeyRound,
  LayoutDashboard,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  ShoppingCart,
  Star,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatINR } from '../lib/catalog';
import { computeTotalStock } from '../lib/inventory';
import type { AddressSnapshot, OrderStatus } from '../lib/orders';
import {
  getDiscountPercent,
  type CouponRecord,
  type ProductBadge,
} from '../lib/pricing';
import AdminCouponsTab from './AdminCouponsTab';
import AdminDropsTab from './AdminDropsTab';
import AdminReviewsTab, { type AdminReview } from './AdminReviewsTab';
import AsyncSelect, { type AsyncSelectOption } from './ui/AsyncSelect';
import { DataTable, type ColumnDef } from './ui/DataTable';
import { StatusSelect, type StatusOption } from './ui/StatusSelect';

export interface AdminOrderItem {
  productSlug?: string;
  productName: string;
  size: string;
  designCode: string;
  colorHex: string;
  quantity: number;
  pricePaise?: number;
}

export interface AdminOrder {
  id: string;
  customer_email: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  status: OrderStatus;
  subtotal_paise?: number | null;
  discount_paise?: number | null;
  shipping_paise?: number | null;
  gst_paise?: number | null;
  coupon_code?: string | null;
  amount_paise: number;
  shipping_address?: AddressSnapshot | null;
  delivery_method?: string | null;
  delivery_instructions?: string | null;
  payment_method?: string | null;
  invoice_number?: string | null;
  tracking_number?: string | null;
  courier_name?: string | null;
  tracking_url?: string | null;
  estimated_delivery_at?: string | null;
  cancel_reason?: string | null;
  return_status?: string | null;
  return_reason?: string | null;
  return_resolution?: string | null;
  refund_id?: string | null;
  refund_amount_paise?: number | null;
  refunded_at?: string | null;
  admin_notes?: string | null;
  items: AdminOrderItem[];
  created_at: string;
}

export interface AdminCategory {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  sort_order: number;
}

export interface AdminProduct {
  id: string;
  slug: string;
  sku?: string | null;
  short_code: string;
  name: string;
  subtitle: string | null;
  category: string;
  price_paise: number;
  compare_at_price_paise?: number | null;
  badge?: ProductBadge | null;
  model_url: string | null;
  fallback_image?: string | null;
  sizes?: string[] | null;
  size_stock?: Record<string, number> | null;
  stock_quantity?: number | null;
  presets?: { name: string; hex: string }[] | null;
  featured?: boolean | null;
  in_stock: boolean;
}

export interface AdminInquiry {
  id: string;
  name: string;
  email: string;
  subject: string;
  product_slug: string | null;
  design_code: string | null;
  message: string;
  status: 'new' | 'replied' | 'closed';
  created_at: string;
}

export interface SecretPreview {
  key: string;
  configured: boolean;
  preview: string;
}

export interface AdminInitialData {
  orders: AdminOrder[];
  ordersTotal: number;
  products: AdminProduct[];
  productsTotal: number;
  categories: AdminCategory[];
  categoriesTotal?: number;
  inquiries: AdminInquiry[];
  inquiriesTotal: number;
  coupons?: CouponRecord[];
  couponsTotal?: number;
  reviews?: AdminReview[];
  reviewsTotal?: number;
  secrets: SecretPreview[];
  schemaWarning?: string | null;
}

export type AdminTabId =
  | 'overview'
  | 'orders'
  | 'products'
  | 'categories'
  | 'coupons'
  | 'drops'
  | 'reviews'
  | 'inquiries'
  | 'settings';

interface AdminDashboardClientProps {
  initialData: AdminInitialData;
  adminEmail: string;
  initialTab?: AdminTabId;
  routeMode?: boolean;
}

const ORDER_STATUS_CHOICES: StatusOption<OrderStatus>[] = [
  { value: 'created', label: 'created', badgeClass: 'bg-neutral-100 text-neutral-700 border-neutral-200', dotClass: 'bg-neutral-500' },
  { value: 'paid', label: 'paid', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200', dotClass: 'bg-emerald-600' },
  { value: 'processing', label: 'processing', badgeClass: 'bg-emerald-50 text-emerald-900 border-emerald-200', dotClass: 'bg-emerald-600' },
  { value: 'packed', label: 'packed', badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200', dotClass: 'bg-indigo-600' },
  { value: 'shipped', label: 'shipped', badgeClass: 'bg-sky-50 text-sky-800 border-sky-200', dotClass: 'bg-sky-600' },
  { value: 'out_for_delivery', label: 'out for delivery', badgeClass: 'bg-sky-100 text-sky-900 border-sky-300', dotClass: 'bg-sky-700' },
  { value: 'delivered', label: 'delivered', badgeClass: 'bg-neutral-900 text-white border-neutral-900', dotClass: 'bg-white' },
  { value: 'cancelled', label: 'cancelled', badgeClass: 'bg-red-50 text-[var(--color-primary)] border-red-200', dotClass: 'bg-[var(--color-primary)]' },
  { value: 'returned', label: 'returned', badgeClass: 'bg-amber-50 text-amber-900 border-amber-200', dotClass: 'bg-amber-600' },
  { value: 'refunded', label: 'refunded', badgeClass: 'bg-neutral-200 text-neutral-800 border-neutral-300', dotClass: 'bg-neutral-600' },
];

const RETURN_STATUS_CHOICES: StatusOption<string>[] = [
  { value: '', label: 'No Return', badgeClass: 'bg-neutral-100 text-neutral-700 border-neutral-200', dotClass: 'bg-neutral-400' },
  { value: 'requested', label: 'Requested', badgeClass: 'bg-amber-50 text-amber-900 border-amber-200', dotClass: 'bg-amber-500' },
  { value: 'approved', label: 'Approved', badgeClass: 'bg-sky-50 text-sky-800 border-sky-200', dotClass: 'bg-sky-600' },
  { value: 'completed', label: 'Completed', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200', dotClass: 'bg-emerald-600' },
  { value: 'rejected', label: 'Rejected', badgeClass: 'bg-red-50 text-[var(--color-primary)] border-red-200', dotClass: 'bg-[var(--color-primary)]' },
];

const INQUIRY_STATUS_CHOICES: StatusOption<AdminInquiry['status']>[] = [
  { value: 'new', label: 'new', badgeClass: 'bg-red-50 text-[var(--color-primary)] border-red-200', dotClass: 'bg-[var(--color-primary)]' },
  { value: 'replied', label: 'replied', badgeClass: 'bg-sky-50 text-sky-800 border-sky-200', dotClass: 'bg-sky-600' },
  { value: 'closed', label: 'closed', badgeClass: 'bg-neutral-100 text-neutral-700 border-neutral-200', dotClass: 'bg-neutral-500' },
];

const ORDER_STATUS_OPTS: AsyncSelectOption[] = [
  { _id: 'all', id: 'all', name: 'All Statuses', label: 'All Statuses' },
  { _id: 'created', id: 'created', name: 'Created', label: 'Created' },
  { _id: 'paid', id: 'paid', name: 'Paid', label: 'Paid' },
  { _id: 'processing', id: 'processing', name: 'Processing', label: 'Processing' },
  { _id: 'packed', id: 'packed', name: 'Packed', label: 'Packed' },
  { _id: 'shipped', id: 'shipped', name: 'Shipped', label: 'Shipped' },
  { _id: 'out_for_delivery', id: 'out_for_delivery', name: 'Out for Delivery', label: 'Out for Delivery' },
  { _id: 'delivered', id: 'delivered', name: 'Delivered', label: 'Delivered' },
  { _id: 'cancelled', id: 'cancelled', name: 'Cancelled', label: 'Cancelled' },
  { _id: 'returned', id: 'returned', name: 'Returned', label: 'Returned' },
  { _id: 'refunded', id: 'refunded', name: 'Refunded', label: 'Refunded' },
];

const INQUIRY_STATUS_OPTS: AsyncSelectOption[] = [
  { _id: 'all', id: 'all', name: 'All Statuses', label: 'All Statuses' },
  { _id: 'new', id: 'new', name: 'New', label: 'New' },
  { _id: 'replied', id: 'replied', name: 'Replied', label: 'Replied' },
  { _id: 'closed', id: 'closed', name: 'Closed', label: 'Closed' },
];

const PRODUCT_BADGE_CHOICES: StatusOption<'' | ProductBadge>[] = [
  { value: '', label: 'No Badge', badgeClass: 'bg-neutral-100 text-neutral-700 border-neutral-200', dotClass: 'bg-neutral-400' },
  { value: 'New', label: 'New', badgeClass: 'bg-sky-50 text-sky-800 border-sky-200', dotClass: 'bg-sky-600' },
  { value: 'Trending', label: 'Trending', badgeClass: 'bg-amber-50 text-amber-900 border-amber-200', dotClass: 'bg-amber-500' },
  { value: 'Sale', label: 'Sale', badgeClass: 'bg-red-50 text-[var(--color-primary)] border-red-200', dotClass: 'bg-[var(--color-primary)]' },
  { value: 'Exclusive', label: 'Exclusive', badgeClass: 'bg-neutral-900 text-white border-neutral-900', dotClass: 'bg-white' },
];

const DEFAULT_SIZES = ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'];

export default function AdminDashboardClient({
  initialData,
  adminEmail,
  initialTab = 'overview',
  routeMode = false,
}: AdminDashboardClientProps) {
  const [orders, setOrders] = useState<AdminOrder[]>(initialData.orders);
  const [ordersTotal, setOrdersTotal] = useState(initialData.ordersTotal);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersLimit, setOrdersLimit] = useState(10);
  const [ordersLoading, setOrdersLoading] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const rs = params.get('returnStatus');
    if (rs === 'requested' || rs === 'any') {
      setReturnFilter(rs);
      void fetchOrdersPage(1, 10, 'all', '', rs);
    }
  }, []);
  const [orderFilter, setOrderFilter] = useState<'all' | AdminOrder['status']>('all');
  const [returnFilter, setReturnFilter] = useState<'all' | 'requested' | 'any'>('all');
  const [orderSearch, setOrderSearch] = useState('');

  const [products, setProducts] = useState<AdminProduct[]>(initialData.products);
  const [productsTotal, setProductsTotal] = useState(initialData.productsTotal);
  const [productsPage, setProductsPage] = useState(1);
  const [productsLimit, setProductsLimit] = useState(10);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productCatFilter, setProductCatFilter] = useState('All');
  const [productSearch, setProductSearch] = useState('');

  const [categories, setCategories] = useState<AdminCategory[]>(initialData.categories);
  const [categoriesTotal, setCategoriesTotal] = useState(
    initialData.categoriesTotal ?? initialData.categories.length,
  );
  const [categoriesPage, setCategoriesPage] = useState(1);
  const [categoriesLimit, setCategoriesLimit] = useState(10);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [catSearch, setCatSearch] = useState('');

  const [inquiries, setInquiries] = useState<AdminInquiry[]>(initialData.inquiries);
  const [inquiriesTotal, setInquiriesTotal] = useState(initialData.inquiriesTotal);
  const [inquiriesPage, setInquiriesPage] = useState(1);
  const [inquiriesLimit, setInquiriesLimit] = useState(10);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState<'all' | AdminInquiry['status']>('all');
  const [inquirySearch, setInquirySearch] = useState('');

  const [couponsTotal, setCouponsTotal] = useState(
    initialData.couponsTotal ?? initialData.coupons?.length ?? 0,
  );
  const [reviewsTotal, setReviewsTotal] = useState(
    initialData.reviewsTotal ?? initialData.reviews?.length ?? 0,
  );
  const [secrets, setSecrets] = useState<SecretPreview[]>(initialData.secrets);
  const [tab, setTab] = useState<
    'overview' | 'orders' | 'products' | 'categories' | 'coupons' | 'drops' | 'reviews' | 'inquiries' | 'settings'
  >(initialTab);
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [courierInput, setCourierInput] = useState('');
  const [trackingInput, setTrackingInput] = useState('');
  const [trackingUrlInput, setTrackingUrlInput] = useState('');
  const [etaInput, setEtaInput] = useState('');
  const [returnStatusInput, setReturnStatusInput] = useState('');
  const [adminNotesInput, setAdminNotesInput] = useState('');
  const [savingLogistics, setSavingLogistics] = useState(false);

  function openOrderDetail(o: AdminOrder) {
    setSelectedOrder(o);
    setCourierInput(o.courier_name ?? '');
    setTrackingInput(o.tracking_number ?? '');
    setTrackingUrlInput(o.tracking_url ?? '');
    setEtaInput(o.estimated_delivery_at ? o.estimated_delivery_at.slice(0, 10) : '');
    setReturnStatusInput(o.return_status ?? '');
    setAdminNotesInput(o.admin_notes ?? '');
  }

  const [refundBusy, setRefundBusy] = useState(false);

  async function handleReturnAction(nextReturnStatus: 'approved' | 'rejected') {
    if (!selectedOrder) return;
    setRefundBusy(true);
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedOrder.id,
          return_status: nextReturnStatus,
          note:
            nextReturnStatus === 'approved'
              ? 'Return pickup approved by Admin'
              : 'Return declined by Admin',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not update return');
      if (json.order) {
        setOrders((list) => list.map((o) => (o.id === selectedOrder.id ? json.order : o)));
        setSelectedOrder(json.order);
        setReturnStatusInput(json.order.return_status ?? '');
      }
      notify(nextReturnStatus === 'approved' ? 'Return pickup approved' : 'Return declined');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Return update failed', 'err');
    } finally {
      setRefundBusy(false);
    }
  }

  async function handleIssueRefund(forceManual = false) {
    if (!selectedOrder) return;
    setRefundBusy(true);
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedOrder.id,
          action: 'issue_refund',
          force_manual_refund: forceManual,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Refund failed');
      if (json.order) {
        setOrders((list) => list.map((o) => (o.id === selectedOrder.id ? json.order : o)));
        setSelectedOrder(json.order);
        setReturnStatusInput(json.order.return_status ?? '');
      }
      notify(
        json.order?.refund_id
          ? `Refund processed (${json.order.refund_id}) & stock restored`
          : 'Order marked refunded & stock restored',
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not issue refund', 'err');
    } finally {
      setRefundBusy(false);
    }
  }

  async function handleSaveOrderLogistics(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedOrder) return;
    setSavingLogistics(true);
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedOrder.id,
          courier_name: courierInput.trim() || null,
          tracking_number: trackingInput.trim() || null,
          tracking_url: trackingUrlInput.trim() || null,
          estimated_delivery_at: etaInput || null,
          return_status: returnStatusInput || null,
          admin_notes: adminNotesInput.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Save failed');
      if (json.order) {
        setOrders((list) => list.map((o) => (o.id === selectedOrder.id ? json.order : o)));
        setSelectedOrder(json.order);
      }
      notify('Saved tracking & logistics');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save logistics', 'err');
    } finally {
      setSavingLogistics(false);
    }
  }
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'product' | 'category';
    id: string;
    label: string;
  } | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  // Add/Edit Product Drawer state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [sku, setSku] = useState('');
  const [shortCode, setShortCode] = useState('KX02');
  const [category, setCategory] = useState('Training');
  const [priceInr, setPriceInr] = useState('8999');
  const [compareAtPriceInr, setCompareAtPriceInr] = useState('');
  const [productBadge, setProductBadge] = useState<'' | ProductBadge>('');
  const [modelUrl, setModelUrl] = useState('/models/kix-trainer.glb');
  const [imageUrl, setImageUrl] = useState('/images/kix-trainer.jpg');
  const [subtitle, setSubtitle] = useState('');
  const [featured, setFeatured] = useState(true);
  const [sizeStock, setSizeStock] = useState<Record<string, number>>({
    'UK 6': 5,
    'UK 7': 8,
    'UK 8': 10,
    'UK 9': 8,
    'UK 10': 6,
    'UK 11': 4,
  });
  const [presets, setPresets] = useState<{ name: string; hex: string }[]>([
    { name: 'Original', hex: '#FFFFFF' },
    { name: 'Crimson', hex: '#8B1D1D' },
    { name: 'Charcoal', hex: '#303030' },
  ]);
  const [newPresetName, setNewPresetName] = useState('');
  const [newPresetHex, setNewPresetHex] = useState('#8B1D1D');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingModel, setUploadingModel] = useState(false);

  // Category form state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catOrder, setCatOrder] = useState('1');

  // Inline edits
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editingPriceInr, setEditingPriceInr] = useState('');
  const [editingSecretKey, setEditingSecretKey] = useState<string | null>(null);
  const [secretInput, setSecretInput] = useState('');

  function notify(text: string, tone: 'ok' | 'err' = 'ok') {
    setToast({ text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 2400);
  }

  const metrics = useMemo(() => {
    const paid = orders.filter((o) =>
      ['paid', 'processing', 'packed', 'shipped', 'out_for_delivery', 'delivered'].includes(
        o.status,
      ),
    );
    const revenuePaise = paid.reduce((sum, o) => sum + (Number(o.amount_paise) || 0), 0);
    const totalUnits = products.reduce(
      (sum, p) => sum + (p.stock_quantity ?? computeTotalStock(p.size_stock) ?? 0),
      0,
    );
    const lowStockProducts = products.filter(
      (p) => (p.stock_quantity ?? computeTotalStock(p.size_stock) ?? 0) <= 5,
    );
    const statusCounts: Record<string, number> = {
      created: 0,
      paid: 0,
      processing: 0,
      packed: 0,
      shipped: 0,
      out_for_delivery: 0,
      delivered: 0,
      cancelled: 0,
      returned: 0,
    };
    for (const o of orders) statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;

    return {
      revenuePaise,
      paidCount: paid.length,
      totalUnits,
      lowStockProducts,
      statusCounts,
    };
  }, [orders, products]);

  async function loadCategoriesOptions({
    page,
    limit,
    search,
  }: {
    page: number;
    limit: number;
    search?: string;
  }) {
    const qs = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      search: search ?? '',
    });
    const res = await fetch(`/api/admin/categories?${qs.toString()}`);
    return res.json();
  }

  async function fetchOrdersPage(
    nextPage: number,
    nextLimit = ordersLimit,
    nextStatus = orderFilter,
    nextQ = orderSearch,
    nextReturn = returnFilter,
  ) {
    setOrdersLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(nextPage),
        limit: String(nextLimit),
        status: nextStatus,
        returnStatus: nextReturn,
        q: nextQ.trim(),
      });
      const res = await fetch(`/api/admin/orders?${qs.toString()}`);
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json.items)) {
        setOrders(json.items);
        setOrdersTotal(json.total ?? json.items.length);
        setOrdersPage(json.page ?? nextPage);
      }
    } finally {
      setOrdersLoading(false);
    }
  }

  async function fetchProductsPage(
    nextPage: number,
    nextLimit = productsLimit,
    nextCat = productCatFilter,
    nextQ = productSearch,
  ) {
    setProductsLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(nextPage),
        limit: String(nextLimit),
        category: nextCat,
        q: nextQ.trim(),
      });
      const res = await fetch(`/api/admin/products?${qs.toString()}`);
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json.items)) {
        setProducts(json.items);
        setProductsTotal(json.total ?? json.items.length);
        setProductsPage(json.page ?? nextPage);
      }
    } finally {
      setProductsLoading(false);
    }
  }

  async function fetchCategoriesPage(
    nextPage: number,
    nextLimit = categoriesLimit,
    nextQ = catSearch,
  ) {
    setCategoriesLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(nextPage),
        limit: String(nextLimit),
        search: nextQ.trim(),
      });
      const res = await fetch(`/api/admin/categories?${qs.toString()}`);
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json.items)) {
        setCategories(json.items);
        setCategoriesTotal(json.total ?? json.items.length);
        setCategoriesPage(json.page ?? nextPage);
      }
    } finally {
      setCategoriesLoading(false);
    }
  }

  async function fetchInquiriesPage(
    nextPage: number,
    nextLimit = inquiriesLimit,
    nextStatus = inquiryStatusFilter,
    nextQ = inquirySearch,
  ) {
    setInquiriesLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(nextPage),
        limit: String(nextLimit),
        status: nextStatus,
        q: nextQ.trim(),
      });
      const res = await fetch(`/api/admin/inquiries?${qs.toString()}`);
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json.items)) {
        setInquiries(json.items);
        setInquiriesTotal(json.total ?? json.items.length);
        setInquiriesPage(json.page ?? nextPage);
      }
    } finally {
      setInquiriesLoading(false);
    }
  }

  function openAddProductModal() {
    setEditingProductId(null);
    setName('');
    setSlug('');
    setSku('');
    setShortCode('KX02');
    setCategory(categories[0]?.name || 'Training');
    setPriceInr('8999');
    setCompareAtPriceInr('');
    setProductBadge('');
    setModelUrl('/models/kix-trainer.glb');
    setImageUrl('/images/kix-trainer.jpg');
    setSubtitle('');
    setFeatured(true);
    setSizeStock({ 'UK 6': 5, 'UK 7': 8, 'UK 8': 10, 'UK 9': 8, 'UK 10': 6, 'UK 11': 4 });
    setPresets([
      { name: 'Original', hex: '#FFFFFF' },
      { name: 'Crimson', hex: '#8B1D1D' },
      { name: 'Charcoal', hex: '#303030' },
    ]);
    setProductModalOpen(true);
  }

  function openEditProductModal(p: AdminProduct) {
    setEditingProductId(p.id);
    setName(p.name);
    setSlug(p.slug);
    setSku(p.sku || `VECTR-${p.short_code}`);
    setShortCode(p.short_code);
    setCategory(p.category);
    setPriceInr(String(Math.round(p.price_paise / 100)));
    setCompareAtPriceInr(
      p.compare_at_price_paise && p.compare_at_price_paise > p.price_paise
        ? String(Math.round(p.compare_at_price_paise / 100))
        : '',
    );
    setProductBadge(p.badge ?? '');
    setModelUrl(p.model_url || '/models/kix-trainer.glb');
    setImageUrl(p.fallback_image || '/images/kix-trainer.jpg');
    setSubtitle(p.subtitle || '');
    setFeatured(Boolean(p.featured));
    setSizeStock(
      p.size_stock && Object.keys(p.size_stock).length > 0
        ? p.size_stock
        : { 'UK 6': 5, 'UK 7': 8, 'UK 8': 10, 'UK 9': 8, 'UK 10': 6, 'UK 11': 4 },
    );
    setPresets(
      Array.isArray(p.presets) && p.presets.length > 0
        ? p.presets
        : [{ name: 'Original', hex: '#FFFFFF' }],
    );
    setProductModalOpen(true);
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>, kind: 'image' | 'model') {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      notify('File must be under 5 MB', 'err');
      return;
    }

    if (kind === 'image') setUploadingImage(true);
    else setUploadingModel(true);

    try {
      const form = new FormData();
      form.append('file', file);
      form.append('kind', kind);
      const res = await fetch('/api/admin/upload', { method: 'POST', body: form });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Upload failed');

      if (kind === 'image') {
        setImageUrl(json.url);
        notify('Image uploaded to Supabase Storage');
      } else {
        setModelUrl(json.url);
        notify(`3D model uploaded (${(json.sizeBytes / 1024).toFixed(0)} KB)`);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed', 'err');
    } finally {
      if (kind === 'image') setUploadingImage(false);
      else setUploadingModel(false);
      e.target.value = '';
    }
  }

  function handleSaveProduct(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    const totalStock = computeTotalStock(sizeStock);
    const paise = Math.round(Number(priceInr) * 100);
    const comparePaiseRaw =
      compareAtPriceInr.trim() && Number(compareAtPriceInr) > Number(priceInr)
        ? Math.round(Number(compareAtPriceInr) * 100)
        : null;
    const badgeVal = productBadge || null;
    if (!name.trim() || !Number.isFinite(paise) || paise <= 0) return;

    const cleanSlug =
      slug.trim() ||
      name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');

    if (editingProductId) {
      const prev = products;
      const updated: AdminProduct = {
        id: editingProductId,
        slug: cleanSlug,
        sku: sku.trim().toUpperCase() || `VECTR-${shortCode}`,
        short_code: shortCode.trim().toUpperCase(),
        name: name.trim().toUpperCase(),
        subtitle: subtitle.trim(),
        category,
        price_paise: paise,
        compare_at_price_paise: comparePaiseRaw,
        badge: badgeVal,
        model_url: modelUrl.trim(),
        fallback_image: imageUrl.trim(),
        sizes: Object.keys(sizeStock),
        size_stock: sizeStock,
        stock_quantity: totalStock,
        presets,
        featured,
        in_stock: totalStock > 0,
      };
      setProducts((list) => list.map((p) => (p.id === editingProductId ? updated : p)));
      setProductModalOpen(false);
      notify(`Updated ${updated.name}`);

      fetch('/api/admin/products', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      })
        .then(async (res) => {
          const json = await res.json();
          if (!res.ok) throw new Error(json.error || 'Update failed');
          if (json.product) {
            setProducts((list) => list.map((p) => (p.id === editingProductId ? json.product : p)));
          }
        })
        .catch((err) => {
          setProducts(prev);
          notify(err instanceof Error ? err.message : 'Could not update product', 'err');
        });
      return;
    }

    const tempId = `temp-${Date.now()}`;
    const optimistic: AdminProduct = {
      id: tempId,
      slug: cleanSlug,
      sku: sku.trim().toUpperCase() || `VECTR-${shortCode}`,
      short_code: shortCode.trim().toUpperCase() || 'KX01',
      name: name.trim().toUpperCase(),
      subtitle: subtitle.trim(),
      category,
      price_paise: paise,
      compare_at_price_paise: comparePaiseRaw,
      badge: badgeVal,
      model_url: modelUrl.trim() || '/models/kix-trainer.glb',
      fallback_image: imageUrl.trim() || '/images/kix-trainer.jpg',
      sizes: Object.keys(sizeStock),
      size_stock: sizeStock,
      stock_quantity: totalStock,
      presets,
      featured,
      in_stock: totalStock > 0,
    };

    const prev = products;
    setProducts((list) => [optimistic, ...list]);
    setProductsTotal((t) => t + 1);
    setProductModalOpen(false);
    notify(`Added ${optimistic.name}`);

    fetch('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: optimistic.name,
        slug: optimistic.slug,
        sku: optimistic.sku,
        shortCode: optimistic.short_code,
        category: optimistic.category,
        priceInr: Number(priceInr),
        compareAtPriceInr: compareAtPriceInr.trim() ? Number(compareAtPriceInr) : null,
        badge: badgeVal,
        modelUrl: optimistic.model_url,
        fallbackImage: optimistic.fallback_image,
        sizes: optimistic.sizes,
        sizeStock,
        presets,
        featured,
        subtitle: optimistic.subtitle,
      }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Create failed');
        if (json.product) {
          setProducts((list) => list.map((p) => (p.id === tempId ? json.product : p)));
        }
      })
      .catch((err) => {
        setProducts(prev);
        setProductsTotal(prev.length);
        notify(err instanceof Error ? err.message : 'Could not create sneaker', 'err');
      });
  }

  function handleOrderStatus(id: string, nextStatus: AdminOrder['status']) {
    const prev = orders;
    setOrders((list) => list.map((o) => (o.id === id ? { ...o, status: nextStatus } : o)));
    if (selectedOrder?.id === id) setSelectedOrder({ ...selectedOrder, status: nextStatus });
    notify(`Order marked ${nextStatus}`);

    fetch('/api/admin/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: nextStatus }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(await readApiError(res, 'Failed'));
      })
      .catch(() => {
        setOrders(prev);
        notify('Could not update order status', 'err');
      });
  }

  function handleInquiryStatus(id: string, nextStatus: AdminInquiry['status']) {
    const prev = inquiries;
    setInquiries((list) => list.map((i) => (i.id === id ? { ...i, status: nextStatus } : i)));
    notify(`Inquiry marked ${nextStatus}`);

    fetch('/api/admin/inquiries', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: nextStatus }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(await readApiError(res, 'Failed'));
      })
      .catch(() => {
        setInquiries(prev);
        notify('Could not update inquiry status', 'err');
      });
  }

  function handleToggleStock(product: AdminProduct) {
    const prev = products;
    const nextStock = !product.in_stock;
    setProducts((list) =>
      list.map((p) => (p.id === product.id ? { ...p, in_stock: nextStock } : p)),
    );
    notify(`${product.name}: ${nextStock ? 'In Stock' : 'Out of Stock'}`);

    fetch('/api/admin/products', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: product.id, in_stock: nextStock }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(await readApiError(res, 'Failed'));
      })
      .catch(() => {
        setProducts(prev);
        notify('Could not update stock', 'err');
      });
  }

  function handleSavePrice(product: AdminProduct) {
    const parsed = Number(editingPriceInr);
    setEditingPriceId(null);
    if (!Number.isFinite(parsed) || parsed <= 0) return;

    const nextPaise = Math.round(parsed * 100);
    if (nextPaise === product.price_paise) return;

    const prev = products;
    setProducts((list) =>
      list.map((p) => (p.id === product.id ? { ...p, price_paise: nextPaise } : p)),
    );
    notify(`Updated ${product.name} price`);

    fetch('/api/admin/products', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: product.id, price_paise: nextPaise }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(await readApiError(res, 'Failed'));
      })
      .catch(() => {
        setProducts(prev);
        notify('Could not update price', 'err');
      });
  }

  function handleDeleteProduct(product: AdminProduct) {
    const prev = products;
    setProducts((list) => list.filter((p) => p.id !== product.id));
    setProductsTotal((t) => Math.max(0, t - 1));
    notify(`Removed ${product.name}`);

    fetch('/api/admin/products', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: product.id }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(await readApiError(res, 'Failed'));
      })
      .catch(() => {
        setProducts(prev);
        setProductsTotal(prev.length);
        notify('Could not delete sneaker', 'err');
      });
  }

  function handleSeedProducts() {
    notify('Starter sneakers synced');
    fetch('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'seed' }),
    })
      .then(() => fetchProductsPage(1, productsLimit, productCatFilter, productSearch))
      .catch(() => notify('Seed failed', 'err'));
  }

  function handleSeedCategories() {
    notify('Default categories synced');
    fetch('/api/admin/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'seed' }),
    })
      .then(() => fetchCategoriesPage(1, categoriesLimit, catSearch))
      .catch(() => notify('Could not seed categories', 'err'));
  }

  function handleCreateCategory(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanName = catName.trim();
    if (!cleanName) return;
    const cleanSlug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const tempId = `cat-${Date.now()}`;
    const optimistic: AdminCategory = {
      id: tempId,
      slug: cleanSlug,
      name: cleanName,
      description: catDesc.trim(),
      sort_order: Number(catOrder) || 0,
    };

    const prev = categories;
    setCategories((list) => [...list, optimistic]);
    setCategoriesTotal((t) => t + 1);
    setCatName('');
    setCatDesc('');
    notify(`Added category ${cleanName}`);

    fetch('/api/admin/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: optimistic.name,
        slug: optimistic.slug,
        description: optimistic.description,
        sort_order: optimistic.sort_order,
      }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed');
        if (json.category) {
          setCategories((list) => list.map((c) => (c.id === tempId ? json.category : c)));
        }
      })
      .catch((err) => {
        setCategories(prev);
        setCategoriesTotal(prev.length);
        notify(err instanceof Error ? err.message : 'Could not add category', 'err');
      });
  }

  function handleDeleteCategory(cat: AdminCategory) {
    const prev = categories;
    setCategories((list) => list.filter((c) => c.id !== cat.id));
    setCategoriesTotal((t) => Math.max(0, t - 1));
    notify(`Removed ${cat.name}`);

    fetch('/api/admin/categories', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: cat.id }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(await readApiError(res, 'Failed'));
      })
      .catch(() => {
        setCategories(prev);
        setCategoriesTotal(prev.length);
        notify('Could not delete category', 'err');
      });
  }

  function handleSaveSecret(key: string) {
    const val = secretInput.trim();
    if (!val) return;
    const preview =
      key === 'ADMIN_EMAILS'
        ? val
        : val.length > 8
          ? `${val.slice(0, 6)}••••${val.slice(-2)}`
          : '••••••';

    const prev = secrets;
    setSecrets((list) =>
      list.map((s) => (s.key === key ? { ...s, configured: true, preview } : s)),
    );
    setEditingSecretKey(null);
    setSecretInput('');
    notify(`Saved ${key}`);

    fetch('/api/admin/secrets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, value: val }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed');
        if (Array.isArray(json.secrets)) setSecrets(json.secrets);
      })
      .catch((err) => {
        setSecrets(prev);
        notify(err instanceof Error ? err.message : 'Could not save secret', 'err');
      });
  }

  const orderColumns: ColumnDef<AdminOrder>[] = [
    {
      id: 'order',
      header: 'Order / Razorpay',
      render: (order) => (
        <div>
          <p className="font-mono font-semibold text-[var(--color-ink-strong)]">
            {order.razorpay_order_id}
          </p>
          <div className="mt-0.5 flex flex-wrap gap-1 text-[10px]">
            {order.payment_method === 'cod' && (
              <span className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-900">
                COD
              </span>
            )}
            {order.delivery_method === 'express' && (
              <span className="rounded bg-sky-100 px-1.5 py-0.5 font-semibold text-sky-900">
                Express
              </span>
            )}
            {order.return_status && (
              <span className="rounded bg-red-50 px-1.5 py-0.5 font-semibold uppercase text-[var(--color-primary)]">
                Return: {order.return_status}
              </span>
            )}
            {order.return_reason && (
              <span className="max-w-[200px] truncate text-[10px] text-[var(--color-primary)]" title={order.return_reason}>
                “{order.return_reason}”
              </span>
            )}
          </div>
          {order.razorpay_payment_id && (
            <p className="font-mono text-[11px] text-[var(--color-muted)]">
              {order.razorpay_payment_id}
            </p>
          )}
        </div>
      ),
    },
    {
      id: 'customer',
      header: 'Customer',
      render: (order) => <span>{order.customer_email || 'Guest'}</span>,
    },
    {
      id: 'items',
      header: 'Items & Design Code',
      render: (order) => (
        <div className="space-y-1">
          {(order.items ?? []).map((item, idx) => (
            <div key={idx} className="flex flex-wrap items-center gap-1.5">
              <span
                className="inline-block h-3 w-3 rounded-full border border-black/15"
                style={{ backgroundColor: item.colorHex }}
              />
              <span className="font-semibold text-[var(--color-ink-strong)]">
                {item.productName} ({item.size}) × {item.quantity}
              </span>
              <span className="rounded bg-[var(--color-surface)] px-1.5 py-0.5 font-mono text-[11px]">
                {item.designCode}
              </span>
            </div>
          ))}
        </div>
      ),
    },
    {
      id: 'amount',
      header: 'Total',
      render: (order) => (
        <span className="font-bold text-[var(--color-ink-strong)]">
          {formatINR(order.amount_paise)}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Fulfillment',
      render: (order) => (
        <div onClick={(e) => e.stopPropagation()}>
          <StatusSelect
            value={order.status}
            options={ORDER_STATUS_CHOICES}
            ariaLabel="Order fulfillment status"
            onChange={(next) => handleOrderStatus(order.id, next)}
          />
        </div>
      ),
    },
  ];

  const productColumns: ColumnDef<AdminProduct>[] = [
    {
      id: 'sneaker',
      header: 'Sneaker',
      render: (p) => (
        <div className="flex items-center gap-3">
          <img
            src={p.fallback_image || '/images/kix-trainer.jpg'}
            alt={p.name}
            className="h-11 w-11 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] object-cover"
          />
          <div>
            <div className="flex items-center gap-1.5">
              <p className="font-display text-base font-bold text-[var(--color-ink-strong)]">
                {p.name}
              </p>
              {p.badge && (
                <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--color-primary)]">
                  {p.badge}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--color-muted)]">/{p.slug}</p>
          </div>
        </div>
      ),
    },
    {
      id: 'sku',
      header: 'SKU / Code',
      render: (p) => (
        <div className="font-mono">
          <p className="font-semibold text-[var(--color-ink-strong)]">
            {p.sku || `VECTR-${p.short_code}`}
          </p>
          <p className="text-[11px] text-[var(--color-muted)]">{p.short_code}</p>
        </div>
      ),
    },
    { id: 'category', header: 'Category', accessorKey: 'category' },
    {
      id: 'price',
      header: 'Price',
      render: (p) =>
        editingPriceId === p.id ? (
          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <input
              type="number"
              autoFocus
              value={editingPriceInr}
              onChange={(e) => setEditingPriceInr(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSavePrice(p);
                if (e.key === 'Escape') setEditingPriceId(null);
              }}
              className="w-24 rounded border border-[var(--color-ink-strong)] px-2 py-1 text-xs font-semibold"
            />
            <button
              type="button"
              onClick={() => handleSavePrice(p)}
              className="rounded bg-[var(--color-ink-strong)] px-2 py-1 text-[11px] font-semibold text-white"
            >
              Save
            </button>
          </div>
        ) : (
          <div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setEditingPriceId(p.id);
                setEditingPriceInr(String(Math.round(p.price_paise / 100)));
              }}
              className="font-bold text-[var(--color-ink-strong)] underline decoration-dashed underline-offset-4 hover:text-[var(--color-primary)]"
            >
              {formatINR(p.price_paise)}
            </button>
            {p.compare_at_price_paise && p.compare_at_price_paise > p.price_paise && (
              <div className="mt-0.5 flex items-center gap-1 text-[10px]">
                <span className="text-[var(--color-muted)] line-through">
                  {formatINR(p.compare_at_price_paise)}
                </span>
                <span className="font-bold text-[var(--color-primary)]">
                  -{getDiscountPercent(p.price_paise, p.compare_at_price_paise)}%
                </span>
              </div>
            )}
          </div>
        ),
    },
    {
      id: 'stock',
      header: 'Stock Qty',
      render: (p) => {
        const totalQty = p.stock_quantity ?? computeTotalStock(p.size_stock);
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openEditProductModal(p);
            }}
            className={`rounded-full px-2.5 py-0.5 font-semibold ${totalQty <= 5
              ? 'bg-amber-100 text-amber-900'
              : 'bg-[var(--color-surface)] text-[var(--color-ink-strong)]'
              }`}
          >
            {totalQty} units
          </button>
        );
      },
    },
    {
      id: 'status',
      header: 'Status',
      render: (p) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleToggleStock(p);
          }}
          className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${p.in_stock
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            : 'border-red-200 bg-red-50 text-[var(--color-primary)] hover:bg-red-100'
            }`}
        >
          {p.in_stock ? 'In Stock' : 'Out of Stock'}
        </button>
      ),
    },
    {
      id: 'actions',
      header: <span className="block text-right">Actions</span>,
      className: 'text-right',
      render: (p) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => openEditProductModal(p)}
            aria-label={`Edit ${p.name}`}
            className="rounded p-1.5 text-[var(--color-ink)] hover:bg-[var(--color-surface)]"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete({ kind: 'product', id: p.id, label: p.name })}
            aria-label={`Delete ${p.name}`}
            className="rounded p-1.5 text-[var(--color-muted)] hover:bg-red-50 hover:text-[var(--color-primary)]"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  const categoryColumns: ColumnDef<AdminCategory>[] = [
    {
      id: 'name',
      header: 'Category',
      render: (c) => (
        <div>
          <p className="font-display text-base font-bold text-[var(--color-ink-strong)]">
            {c.name}
          </p>
          <p className="font-mono text-[11px] text-[var(--color-muted)]">/{c.slug}</p>
        </div>
      ),
    },
    {
      id: 'description',
      header: 'Description',
      render: (c) => <span className="text-[var(--color-muted)]">{c.description || '—'}</span>,
    },
    {
      id: 'sort',
      header: 'Sort Order',
      accessorKey: 'sort_order',
    },
    {
      id: 'actions',
      header: <span className="block text-right">Actions</span>,
      className: 'text-right',
      render: (c) => (
        <button
          type="button"
          onClick={() => setConfirmDelete({ kind: 'category', id: c.id, label: c.name })}
          aria-label={`Delete ${c.name}`}
          className="rounded p-1.5 text-[var(--color-muted)] hover:bg-red-50 hover:text-[var(--color-primary)]"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      ),
    },
  ];

  const inquiryColumns: ColumnDef<AdminInquiry>[] = [
    {
      id: 'sender',
      header: 'Customer',
      render: (inq) => (
        <div>
          <p className="font-semibold text-[var(--color-ink-strong)]">{inq.name}</p>
          <p className="text-[11px] text-[var(--color-muted)]">{inq.email}</p>
        </div>
      ),
    },
    {
      id: 'subject',
      header: 'Subject',
      render: (inq) => (
        <div>
          <p className="font-medium text-[var(--color-ink-strong)]">{inq.subject}</p>
          {inq.design_code && (
            <span className="mt-0.5 inline-block rounded bg-[var(--color-surface)] px-1.5 py-0.5 font-mono text-[10px]">
              {inq.design_code}
            </span>
          )}
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      render: (inq) => (
        <div onClick={(e) => e.stopPropagation()}>
          <StatusSelect
            value={inq.status}
            options={INQUIRY_STATUS_CHOICES}
            ariaLabel="Inquiry status"
            onChange={(next) => handleInquiryStatus(inq.id, next)}
          />
        </div>
      ),
    },
  ];

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'orders', label: `Orders (${ordersTotal})`, icon: ShoppingCart },
    { id: 'products', label: `Products (${productsTotal})`, icon: Package },
    { id: 'categories', label: `Categories (${categoriesTotal})`, icon: FolderTree },
    { id: 'coupons', label: `Coupons (${couponsTotal})`, icon: Tag },
    { id: 'drops', label: 'Drops & Alerts', icon: Calendar },
    { id: 'reviews', label: `Reviews (${reviewsTotal})`, icon: Star },
    { id: 'inquiries', label: `Inquiries (${inquiriesTotal})`, icon: MessageSquare },
    { id: 'settings', label: 'Credentials', icon: KeyRound },
  ] as const;

  const modalTotalStock = computeTotalStock(sizeStock);

  return (
    <div className="min-h-screen text-[var(--color-ink)]">
      {toast && (
        <div
          className={`fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold shadow-lg ${toast.tone === 'ok'
            ? 'bg-[var(--color-ink-strong)] text-white'
            : 'bg-[var(--color-primary)] text-white'
            }`}
        >
          <Check className="h-3.5 w-3.5" />
          {toast.text}
        </div>
      )}

      {!routeMode && (
        /* Top Admin Bar */
        <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-white">
          <div className="flex h-14 items-center justify-between px-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <a href="/" className="flex items-center gap-2">
                <img src="/images/logo.png" alt="VECTR logo" className="h-7 w-7 object-contain" />
                <span className="font-display text-xl font-black text-[var(--color-ink-strong)]">
                  VECTR<span className="text-[var(--color-primary)]">.</span>
                </span>
              </a>
              <span className="rounded bg-[var(--color-surface)] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--color-muted)]">
                Admin Console
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden text-xs text-[var(--color-muted)] sm:inline">{adminEmail}</span>
              <a
                href="/"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink-strong)] hover:border-[var(--color-ink-strong)]"
              >
                Storefront
                <ExternalLink className="h-3 w-3" />
              </a>
              <form method="POST" action="/api/auth/signout">
                <button
                  type="submit"
                  className="rounded-full bg-[var(--color-ink-strong)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                >
                  Sign Out
                </button>
              </form>
            </div>
          </div>
        </header>

      )}
      <div className={routeMode ? "" : "flex flex-col lg:flex-row"}>
        {!routeMode && (
          /* Grounded Full-Height Sidebar */
          <aside className="border-b border-[var(--color-border)] bg-white p-3 lg:min-h-[calc(100vh-3.5rem)] lg:w-60 lg:shrink-0 lg:border-r lg:border-b-0 lg:p-4">
            <nav className="flex gap-1.5 overflow-x-auto lg:flex-col">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-left text-xs font-semibold transition ${active
                      ? 'bg-[var(--color-ink-strong)] text-white'
                      : 'text-[var(--color-ink)] hover:bg-[var(--color-surface)]'
                      }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </aside>

        )}
        <div className={routeMode ? "space-y-6" : "min-w-0 flex-1 space-y-6 p-4 sm:p-6 lg:p-8"}>
          {initialData.schemaWarning && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{initialData.schemaWarning}</p>
            </div>
          )}

          {/* Overview Tab */}
          {tab === 'overview' && (
            <>
              {orders.some((o) => o.return_status === 'requested') && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-4">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="h-5 w-5 shrink-0 text-[var(--color-primary)]" />
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-primary)]">
                        {orders.filter((o) => o.return_status === 'requested').length} Pending Return Request(s)
                      </p>
                      <p className="text-xs text-[var(--color-ink)]">
                        Customers have requested product returns that need inspection or approval.
                      </p>
                    </div>
                  </div>
                  <a
                    href="/admin/orders?returnStatus=requested"
                    className="btn-primary px-4 py-2 text-xs"
                  >
                    Review Returns →
                  </a>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-[var(--color-border)] bg-white p-5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                    Paid Revenue
                  </p>
                  <p className="font-display mt-2 text-3xl font-black text-[var(--color-ink-strong)]">
                    {formatINR(metrics.revenuePaise)}
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-muted)]">
                    {metrics.paidCount} paid orders
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--color-border)] bg-white p-5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                    Total Inventory
                  </p>
                  <p className="font-display mt-2 text-3xl font-black text-[var(--color-ink-strong)]">
                    {metrics.totalUnits} pairs
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-muted)]">
                    Across {productsTotal} SKUs
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--color-border)] bg-white p-5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                    Low Stock Alerts
                  </p>
                  <p className="font-display mt-2 text-3xl font-black text-[var(--color-primary)]">
                    {metrics.lowStockProducts.length}
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-muted)]">SKUs with ≤ 5 pairs</p>
                </div>

                <div className="rounded-xl border border-[var(--color-border)] bg-white p-5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                    Customer Inquiries
                  </p>
                  <p className="font-display mt-2 text-3xl font-black text-[var(--color-ink-strong)]">
                    {inquiriesTotal}
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-muted)]">
                    {inquiries.filter((i) => i.status === 'new').length} awaiting reply
                  </p>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                <div className="rounded-xl border border-[var(--color-border)] bg-white p-5 lg:col-span-6">
                  <h2 className="font-display text-xl font-black text-[var(--color-ink-strong)]">
                    Fulfillment Pipeline
                  </h2>
                  <div className="mt-4 space-y-3">
                    {(['created', 'paid', 'processing', 'packed', 'shipped', 'delivered', 'cancelled'] as const).map((status) => {
                      const count = metrics.statusCounts[status];
                      const pct = orders.length ? Math.round((count / orders.length) * 100) : 0;
                      return (
                        <div key={status} className="space-y-1 text-xs">
                          <div className="flex justify-between font-semibold capitalize">
                            <span>{status}</span>
                            <span>{count}</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-[var(--color-surface)]">
                            <div
                              className="h-full rounded-full bg-[var(--color-ink-strong)] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--color-border)] bg-white p-5 lg:col-span-6">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-black text-[var(--color-ink-strong)]">
                      Low Stock Restock Queue
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('products')}
                      className="link-underline text-xs font-semibold text-[var(--color-ink-strong)]"
                    >
                      Manage Stock
                    </button>
                  </div>
                  {metrics.lowStockProducts.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[var(--color-muted)]">
                      All sneakers are well stocked.
                    </p>
                  ) : (
                    <ul className="mt-4 divide-y divide-[var(--color-border)] text-xs">
                      {metrics.lowStockProducts.slice(0, 6).map((p) => (
                        <li key={p.id} className="flex items-center justify-between py-2.5">
                          <span className="font-semibold text-[var(--color-ink-strong)]">
                            {p.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => openEditProductModal(p)}
                            className="rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-900 hover:bg-amber-200"
                          >
                            {p.stock_quantity ?? 0} left · Restock
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Orders DataTable */}
          {tab === 'orders' && (
            <DataTable
              columns={orderColumns}
              data={orders}
              keyExtractor={(o) => o.id}
              isLoading={ordersLoading}
              totalItems={ordersTotal}
              page={ordersPage}
              limit={ordersLimit}
              placeholderText="Search Razorpay order ID or customer email..."
              searchQuery={orderSearch}
              onSearchChange={(q) => {
                setOrderSearch(q);
                fetchOrdersPage(1, ordersLimit, orderFilter, q);
              }}
              onPageChange={(p) => fetchOrdersPage(p, ordersLimit, orderFilter, orderSearch)}
              onLimitChange={(lim) => {
                setOrdersLimit(lim);
                fetchOrdersPage(1, lim, orderFilter, orderSearch);
              }}
              onRefetch={() => fetchOrdersPage(ordersPage, ordersLimit, orderFilter, orderSearch)}
              onRowClick={(row) => openOrderDetail(row)}
              hasActiveFilters={orderFilter !== 'all' || returnFilter !== 'all'}
              onClearFilters={() => {
                setOrderFilter('all');
                setReturnFilter('all');
                fetchOrdersPage(1, ordersLimit, 'all', orderSearch, 'all');
              }}
              filters={
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = returnFilter === 'requested' ? 'all' : 'requested';
                      setReturnFilter(next);
                      fetchOrdersPage(1, ordersLimit, orderFilter, orderSearch, next);
                    }}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                      returnFilter === 'requested'
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
                        : 'border-[var(--color-border)] bg-white text-[var(--color-ink-strong)] hover:border-[var(--color-primary)]'
                    }`}
                  >
                    Return Requests
                  </button>
                  <div className="w-44">
                  <AsyncSelect
                    searchable={false}
                    value={
                      ORDER_STATUS_OPTS.find((s) => s.id === orderFilter) ?? ORDER_STATUS_OPTS[0]
                    }
                    loadOptions={async () => ({
                      data: ORDER_STATUS_OPTS,
                      meta: {
                        pagination: {
                          page: 1,
                          limit: 10,
                          total: ORDER_STATUS_OPTS.length,
                          totalPages: 1,
                        },
                      },
                    })}
                    onChange={(opt) => {
                      if (opt && !Array.isArray(opt) && opt.id) {
                        const next = opt.id as typeof orderFilter;
                        setOrderFilter(next);
                        fetchOrdersPage(1, ordersLimit, next, orderSearch, returnFilter);
                      }
                    }}
                  />
                  </div>
                </div>
              }
            />
          )}

          {/* Products DataTable */}
          {tab === 'products' && (
            <DataTable
              columns={productColumns}
              data={products}
              keyExtractor={(p) => p.id}
              isLoading={productsLoading}
              totalItems={productsTotal}
              page={productsPage}
              limit={productsLimit}
              placeholderText="Search SKU, sneaker name, or slug..."
              searchQuery={productSearch}
              onSearchChange={(q) => {
                setProductSearch(q);
                fetchProductsPage(1, productsLimit, productCatFilter, q);
              }}
              onPageChange={(p) => fetchProductsPage(p, productsLimit, productCatFilter, productSearch)}
              onLimitChange={(lim) => {
                setProductsLimit(lim);
                fetchProductsPage(1, lim, productCatFilter, productSearch);
              }}
              onRefetch={() =>
                fetchProductsPage(productsPage, productsLimit, productCatFilter, productSearch)
              }
              expandable
              renderSubComponent={(p) => (
                <div className="flex flex-wrap items-center gap-3 bg-[var(--color-surface)] px-6 py-4 text-xs">
                  <span className="font-bold uppercase tracking-wider text-[var(--color-muted)]">
                    Size Inventory:
                  </span>
                  {Object.entries(p.size_stock ?? {}).map(([sz, qty]) => (
                    <span
                      key={sz}
                      className="rounded border border-[var(--color-border)] bg-white px-2.5 py-1 font-mono"
                    >
                      {sz}: <strong className="text-[var(--color-ink-strong)]">{qty}</strong>
                    </span>
                  ))}
                </div>
              )}
              hasActiveFilters={productCatFilter !== 'All'}
              onClearFilters={() => {
                setProductCatFilter('All');
                fetchProductsPage(1, productsLimit, 'All', productSearch);
              }}
              filters={
                <div className="w-52">
                  <AsyncSelect
                    placeholder="All Categories"
                    clearable
                    pageSize={15}
                    value={
                      productCatFilter !== 'All'
                        ? { _id: productCatFilter, id: productCatFilter, name: productCatFilter }
                        : null
                    }
                    loadOptions={loadCategoriesOptions}
                    onChange={(opt) => {
                      const next =
                        !opt || Array.isArray(opt)
                          ? 'All'
                          : String(opt.name ?? opt.label ?? 'All');
                      setProductCatFilter(next);
                      fetchProductsPage(1, productsLimit, next, productSearch);
                    }}
                  />
                </div>
              }
              headerActions={
                <>
                  <button
                    type="button"
                    onClick={handleSeedProducts}
                    className="btn-outline px-3 py-1.5 text-xs"
                  >
                    Sync Starter
                  </button>
                  <button
                    type="button"
                    onClick={openAddProductModal}
                    className="btn-primary px-4 py-1.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Sneaker
                  </button>
                </>
              }
            />
          )}

          {/* Categories Tab */}
          {tab === 'categories' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <DataTable
                  columns={categoryColumns}
                  data={categories}
                  keyExtractor={(c) => c.id}
                  isLoading={categoriesLoading}
                  totalItems={categoriesTotal}
                  page={categoriesPage}
                  limit={categoriesLimit}
                  placeholderText="Search categories..."
                  searchQuery={catSearch}
                  onSearchChange={(q) => {
                    setCatSearch(q);
                    fetchCategoriesPage(1, categoriesLimit, q);
                  }}
                  onPageChange={(p) => fetchCategoriesPage(p, categoriesLimit, catSearch)}
                  onLimitChange={(lim) => {
                    setCategoriesLimit(lim);
                    fetchCategoriesPage(1, lim, catSearch);
                  }}
                  onRefetch={() => fetchCategoriesPage(categoriesPage, categoriesLimit, catSearch)}
                  headerActions={
                    <button
                      type="button"
                      onClick={handleSeedCategories}
                      className="btn-outline px-3 py-1.5 text-xs"
                    >
                      Seed Defaults
                    </button>
                  }
                />
              </div>

              <form
                onSubmit={handleCreateCategory}
                className="space-y-4 self-start rounded-xl border border-[var(--color-border)] bg-white p-6 lg:col-span-4"
              >
                <h3 className="font-display text-xl font-black text-[var(--color-ink-strong)]">
                  Add Category
                </h3>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Category Name</label>
                  <input
                    required
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="Basketball"
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Description</label>
                  <input
                    value={catDesc}
                    onChange={(e) => setCatDesc(e.target.value)}
                    placeholder="High-top court silhouettes"
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Sort Order</label>
                  <input
                    type="number"
                    value={catOrder}
                    onChange={(e) => setCatOrder(e.target.value)}
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2 text-xs"
                  />
                </div>
                <button type="submit" className="btn-primary w-full py-2.5 text-xs">
                  <Plus className="h-3.5 w-3.5" />
                  Create Category
                </button>
              </form>
            </div>
          )}

          {/* Coupons DataTable */}
          {tab === 'coupons' && (
            <AdminCouponsTab
              initialCoupons={initialData.coupons ?? []}
              initialTotal={initialData.couponsTotal ?? 0}
              loadCategoriesOptions={loadCategoriesOptions}
              onNotify={notify}
              onTotalChange={setCouponsTotal}
            />
          )}

          {/* Drops & Marketing Tab */}
          {tab === 'drops' && <AdminDropsTab onNotify={notify} />}

          {/* Reviews DataTable */}
          {tab === 'reviews' && (
            <AdminReviewsTab
              initialReviews={initialData.reviews ?? []}
              initialTotal={initialData.reviewsTotal ?? 0}
              onNotify={notify}
              onTotalChange={setReviewsTotal}
            />
          )}

          {/* Inquiries DataTable */}
          {tab === 'inquiries' && (
            <DataTable
              columns={inquiryColumns}
              data={inquiries}
              keyExtractor={(i) => i.id}
              isLoading={inquiriesLoading}
              totalItems={inquiriesTotal}
              page={inquiriesPage}
              limit={inquiriesLimit}
              placeholderText="Search customer name, email, subject, or Design Code..."
              searchQuery={inquirySearch}
              onSearchChange={(q) => {
                setInquirySearch(q);
                fetchInquiriesPage(1, inquiriesLimit, inquiryStatusFilter, q);
              }}
              onPageChange={(p) =>
                fetchInquiriesPage(p, inquiriesLimit, inquiryStatusFilter, inquirySearch)
              }
              onLimitChange={(lim) => {
                setInquiriesLimit(lim);
                fetchInquiriesPage(1, lim, inquiryStatusFilter, inquirySearch);
              }}
              onRefetch={() =>
                fetchInquiriesPage(inquiriesPage, inquiriesLimit, inquiryStatusFilter, inquirySearch)
              }
              expandable
              renderSubComponent={(inq) => (
                <div className="space-y-2 bg-[var(--color-surface)] px-6 py-4 text-xs">
                  <p className="font-bold uppercase tracking-wider text-[var(--color-muted)]">
                    Customer Message
                  </p>
                  <p className="whitespace-pre-wrap text-[var(--color-ink-strong)]">
                    {inq.message}
                  </p>
                  {inq.product_slug && (
                    <a
                      href={`/products/${inq.product_slug}${inq.design_code ? `?code=${encodeURIComponent(inq.design_code)}` : ''}`}
                      target="_blank"
                      rel="noreferrer"
                      className="link-underline inline-block font-semibold text-[var(--color-primary)]"
                    >
                      Open 3D Build ({inq.product_slug})
                    </a>
                  )}
                </div>
              )}
              hasActiveFilters={inquiryStatusFilter !== 'all'}
              onClearFilters={() => {
                setInquiryStatusFilter('all');
                fetchInquiriesPage(1, inquiriesLimit, 'all', inquirySearch);
              }}
              filters={
                <div className="w-44">
                  <AsyncSelect
                    searchable={false}
                    value={
                      INQUIRY_STATUS_OPTS.find((s) => s.id === inquiryStatusFilter) ??
                      INQUIRY_STATUS_OPTS[0]
                    }
                    loadOptions={async () => ({
                      data: INQUIRY_STATUS_OPTS,
                      meta: {
                        pagination: {
                          page: 1,
                          limit: 10,
                          total: INQUIRY_STATUS_OPTS.length,
                          totalPages: 1,
                        },
                      },
                    })}
                    onChange={(opt) => {
                      if (opt && !Array.isArray(opt) && opt.id) {
                        const next = opt.id as typeof inquiryStatusFilter;
                        setInquiryStatusFilter(next);
                        fetchInquiriesPage(1, inquiriesLimit, next, inquirySearch);
                      }
                    }}
                  />
                </div>
              }
            />
          )}

          {/* Credentials Tab */}
          {tab === 'settings' && (
            <div className="rounded-xl border border-[var(--color-border)] bg-white">
              <div className="border-b border-[var(--color-border)] p-5">
                <h2 className="font-display text-xl font-black text-[var(--color-ink-strong)]">
                  Database Credentials (app_secrets)
                </h2>
                <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                  Stored in Supabase Postgres with RLS denying all browser access. Saved keys update immediately.
                </p>
              </div>

              <div className="divide-y divide-[var(--color-border)]">
                {secrets.map((s) => (
                  <div
                    key={s.key}
                    className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-mono text-xs font-bold text-[var(--color-ink-strong)]">
                        {s.key}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-[var(--color-muted)]">
                        {s.preview}
                      </p>
                    </div>

                    {editingSecretKey === s.key ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type={s.key === 'ADMIN_EMAILS' ? 'text' : 'password'}
                          autoFocus
                          value={secretInput}
                          onChange={(e) => setSecretInput(e.target.value)}
                          placeholder={`Enter ${s.key}`}
                          className="w-64 rounded-md border border-[var(--color-ink-strong)] px-3 py-1.5 font-mono text-xs outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveSecret(s.key)}
                          className="btn-primary px-3.5 py-1.5 text-xs"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSecretKey(null);
                            setSecretInput('');
                          }}
                          className="btn-outline px-3 py-1.5 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSecretKey(s.key);
                          setSecretInput('');
                        }}
                        className="btn-outline px-3.5 py-1.5 text-xs"
                      >
                        {s.configured ? 'Update' : 'Set Value'}
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)] p-5 text-xs">
                <p className="font-bold text-[var(--color-ink-strong)]">
                  Google OAuth Sign-In (Supabase Auth)
                </p>
                <p className="mt-1 text-[var(--color-muted)]">
                  Google Client ID &amp; Secret are managed directly in Supabase Dashboard → Authentication → Providers → Google, with redirect URL <span className="font-mono text-[var(--color-ink-strong)]">/api/auth/callback</span>.
                </p>
              </div>
            </div>
          )}
        </div>


        {/* Order Detail Slide-Over Drawer */}
        {selectedOrder && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
            <div className="fixed inset-0" onClick={() => setSelectedOrder(null)} aria-hidden="true" />
            <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-primary)]">
                    Order Details
                  </p>
                  <p className="font-mono text-sm font-bold text-[var(--color-ink-strong)]">
                    {selectedOrder.razorpay_order_id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  aria-label="Close order drawer"
                  className="rounded-full p-1 hover:bg-[var(--color-surface)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto py-5 text-xs">
                <div className="grid grid-cols-2 gap-3 rounded-lg bg-[var(--color-surface)] p-3.5">
                  <div>
                    <span className="text-[var(--color-muted)]">Customer</span>
                    <p className="font-semibold text-[var(--color-ink-strong)]">
                      {selectedOrder.customer_email || 'Guest'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[var(--color-muted)]">Total</span>
                    <p className="font-bold text-[var(--color-ink-strong)]">
                      {formatINR(selectedOrder.amount_paise)}
                    </p>
                  </div>
                  {selectedOrder.coupon_code && (
                    <div>
                      <span className="text-[var(--color-muted)]">Coupon Code</span>
                      <p className="font-mono font-bold text-emerald-700">
                        {selectedOrder.coupon_code} (-{formatINR(selectedOrder.discount_paise ?? 0)})
                      </p>
                    </div>
                  )}
                  {typeof selectedOrder.shipping_paise === 'number' && (
                    <div>
                      <span className="text-[var(--color-muted)]">Shipping</span>
                      <p className="font-semibold text-[var(--color-ink-strong)]">
                        {selectedOrder.shipping_paise === 0 ? 'FREE' : formatINR(selectedOrder.shipping_paise)}
                      </p>
                    </div>
                  )}
                  {selectedOrder.razorpay_payment_id && (
                    <div className="col-span-2">
                      <span className="text-[var(--color-muted)]">Razorpay Payment ID</span>
                      <p className="font-mono font-semibold text-[var(--color-ink-strong)]">
                        {selectedOrder.razorpay_payment_id}
                      </p>
                    </div>
                  )}
                </div>

                {selectedOrder.shipping_address && (
                  <div className="rounded-lg border border-[var(--color-border)] p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold uppercase tracking-wider text-[var(--color-muted)]">
                        Shipping ({selectedOrder.delivery_method === 'express' ? 'Express' : 'Standard'})
                      </span>
                      <a
                        href={`/orders/${selectedOrder.id}/invoice`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-[var(--color-primary)] underline"
                      >
                        GST Invoice ↗
                      </a>
                    </div>
                    <p className="mt-1 font-bold text-[var(--color-ink-strong)]">
                      {selectedOrder.shipping_address.fullName}
                    </p>
                    <p>
                      {selectedOrder.shipping_address.line1}
                      {selectedOrder.shipping_address.line2 ? `, ${selectedOrder.shipping_address.line2}` : ''}
                    </p>
                    <p>
                      {selectedOrder.shipping_address.city}, {selectedOrder.shipping_address.state} — {selectedOrder.shipping_address.pincode}
                    </p>
                    <p className="font-mono text-[11px] text-[var(--color-muted)]">
                      +91 {selectedOrder.shipping_address.phone}
                    </p>
                    {selectedOrder.delivery_instructions && (
                      <p className="mt-1 italic text-[var(--color-muted)]">
                        Note: &quot;{selectedOrder.delivery_instructions}&quot;
                      </p>
                    )}
                  </div>
                )}

                {(selectedOrder.cancel_reason ||
                  selectedOrder.return_reason ||
                  selectedOrder.return_status ||
                  selectedOrder.refund_id ||
                  ['paid', 'delivered', 'returned'].includes(selectedOrder.status)) && (
                  <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold uppercase tracking-wider text-[var(--color-ink-strong)]">
                        Return &amp; Refund Workflow
                      </span>
                      {selectedOrder.return_resolution && (
                        <span className="rounded bg-white px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[var(--color-ink-strong)]">
                          Resolution: {selectedOrder.return_resolution}
                        </span>
                      )}
                    </div>

                    {selectedOrder.cancel_reason && (
                      <p><span className="font-bold">Cancel Reason:</span> {selectedOrder.cancel_reason}</p>
                    )}
                    {selectedOrder.return_reason && (
                      <p>
                        <span className="font-bold">Return Reason ({selectedOrder.return_status}):</span>{' '}
                        {selectedOrder.return_reason}
                      </p>
                    )}

                    {selectedOrder.refund_id ? (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
                        <p className="font-bold">
                          Refund Issued: {selectedOrder.refund_id} (
                          {formatINR(selectedOrder.refund_amount_paise ?? selectedOrder.amount_paise)})
                        </p>
                        {selectedOrder.refunded_at && (
                          <p className="text-[11px] opacity-80">
                            Processed {new Date(selectedOrder.refunded_at).toLocaleString('en-IN')}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {selectedOrder.return_status === 'requested' && (
                          <>
                            <button
                              type="button"
                              disabled={refundBusy}
                              onClick={() => void handleReturnAction('approved')}
                              className="rounded-lg bg-[var(--color-ink-strong)] px-3 py-1.5 font-semibold text-white hover:opacity-90 disabled:opacity-50"
                            >
                              Approve Pickup
                            </button>
                            <button
                              type="button"
                              disabled={refundBusy}
                              onClick={() => void handleReturnAction('rejected')}
                              className="rounded-lg border border-red-200 bg-white px-3 py-1.5 font-semibold text-[var(--color-primary)] hover:bg-red-50 disabled:opacity-50"
                            >
                              Decline Return
                            </button>
                          </>
                        )}

                        {selectedOrder.status !== 'refunded' &&
                          selectedOrder.status !== 'created' && (
                            <>
                              <button
                                type="button"
                                disabled={refundBusy}
                                onClick={() => void handleIssueRefund(false)}
                                className="rounded-lg bg-[var(--color-primary)] px-3 py-1.5 font-semibold text-white hover:opacity-90 disabled:opacity-50"
                              >
                                {refundBusy
                                  ? 'Processing...'
                                  : `Issue ${selectedOrder.razorpay_payment_id && selectedOrder.payment_method !== 'cod' ? 'Razorpay ' : ''}Refund (${formatINR(selectedOrder.amount_paise)})`}
                              </button>
                              {selectedOrder.razorpay_payment_id && (
                                <button
                                  type="button"
                                  disabled={refundBusy}
                                  onClick={() => void handleIssueRefund(true)}
                                  className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 font-semibold text-[var(--color-ink)] hover:border-[var(--color-ink-strong)] disabled:opacity-50"
                                >
                                  Record Manual Refund
                                </button>
                              )}
                            </>
                          )}
                      </div>
                    )}
                  </div>
                )}

                <form onSubmit={handleSaveOrderLogistics} className="space-y-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5">
                  <p className="font-bold uppercase tracking-wider text-[var(--color-ink-strong)]">
                    Fulfillment &amp; Courier Tracking
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block font-semibold">Courier Name</label>
                      <input
                        value={courierInput}
                        onChange={(e) => setCourierInput(e.target.value)}
                        placeholder="Delhivery / BlueDart"
                        className="w-full rounded border border-[var(--color-border)] bg-white px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">AWB / Tracking #</label>
                      <input
                        value={trackingInput}
                        onChange={(e) => setTrackingInput(e.target.value)}
                        placeholder="DLV123456789"
                        className="w-full rounded border border-[var(--color-border)] bg-white px-2.5 py-1.5 font-mono"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="mb-1 block font-semibold">Tracking URL</label>
                      <input
                        value={trackingUrlInput}
                        onChange={(e) => setTrackingUrlInput(e.target.value)}
                        placeholder="https://..."
                        className="w-full rounded border border-[var(--color-border)] bg-white px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Est. Delivery</label>
                      <input
                        type="date"
                        value={etaInput}
                        onChange={(e) => setEtaInput(e.target.value)}
                        className="w-full rounded border border-[var(--color-border)] bg-white px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Return Status</label>
                      <StatusSelect
                        value={returnStatusInput}
                        options={RETURN_STATUS_CHOICES}
                        ariaLabel="Return status"
                        onChange={setReturnStatusInput}
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="mb-1 block font-semibold">Internal Admin Notes</label>
                      <textarea
                        rows={2}
                        value={adminNotesInput}
                        onChange={(e) => setAdminNotesInput(e.target.value)}
                        placeholder="QC notes, dispatch info..."
                        className="w-full rounded border border-[var(--color-border)] bg-white px-2.5 py-1.5"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={savingLogistics}
                    className="btn-dark w-full py-2 text-[11px]"
                  >
                    {savingLogistics ? 'Saving...' : 'Save Tracking & Logistics'}
                  </button>
                </form>

                <div className="space-y-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--color-muted)]">
                    Custom Items
                  </p>
                  {(selectedOrder.items ?? []).map((item, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between rounded-lg border border-[var(--color-border)] p-3"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="h-6 w-6 rounded-full border border-black/15"
                          style={{ backgroundColor: item.colorHex }}
                        />
                        <div>
                          <p className="font-display text-base font-bold text-[var(--color-ink-strong)]">
                            {item.productName} × {item.quantity}
                          </p>
                          <p className="text-[var(--color-muted)]">
                            {item.size} · <span className="font-mono">{item.designCode}</span>
                          </p>
                        </div>
                      </div>
                      {item.productSlug && (
                        <a
                          href={`/products/${item.productSlug}?code=${encodeURIComponent(item.designCode)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-outline px-2.5 py-1 text-[11px]"
                        >
                          3D View
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* Full Add / Edit Sneaker Slide-Over Drawer */}
        {productModalOpen && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/45">
            <div className="fixed inset-0" onClick={() => setProductModalOpen(false)} aria-hidden="true" />
            <div className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] px-6 py-4">
                <h3 className="font-display text-2xl font-black text-[var(--color-ink-strong)]">
                  {editingProductId ? `Edit ${name}` : 'Add New Sneaker'}
                </h3>
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  aria-label="Close modal"
                  className="rounded-full p-1 hover:bg-[var(--color-surface)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSaveProduct} className="flex-1 space-y-6 overflow-y-auto p-6 text-xs">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold">Sneaker Name</label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="VECTR VELOCITY 02"
                      className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Slug</label>
                    <input
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      placeholder="vectr-velocity-02"
                      className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">SKU</label>
                    <input
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      placeholder="VCT-VL02"
                      className="w-full rounded-md border border-[var(--color-border)] px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Design Short Code</label>
                    <input
                      required
                      value={shortCode}
                      onChange={(e) => setShortCode(e.target.value)}
                      className="w-full rounded-md border border-[var(--color-border)] px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Category (Async Search)</label>
                    <AsyncSelect
                      creatable
                      pageSize={15}
                      value={category ? { _id: category, id: category, name: category } : null}
                      loadOptions={loadCategoriesOptions}
                      onChange={(opt) => {
                        if (opt && !Array.isArray(opt)) {
                          setCategory(String(opt.name ?? opt.label ?? 'Training'));
                        }
                      }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Selling Price (INR ₹)</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={priceInr}
                      onChange={(e) => setPriceInr(e.target.value)}
                      className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">
                      Original MRP (₹ optional)
                      {Number(compareAtPriceInr) > Number(priceInr) && (
                        <span className="ml-1.5 text-[10px] font-bold text-[var(--color-primary)]">
                          {Math.round(((Number(compareAtPriceInr) - Number(priceInr)) / Number(compareAtPriceInr)) * 100)}% OFF
                        </span>
                      )}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={compareAtPriceInr}
                      onChange={(e) => setCompareAtPriceInr(e.target.value)}
                      placeholder="Optional strikethrough MRP"
                      className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Merchandising Badge</label>
                    <StatusSelect
                      value={productBadge}
                      options={PRODUCT_BADGE_CHOICES}
                      ariaLabel="Product badge"
                      onChange={setProductBadge}
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                      <input
                        type="checkbox"
                        checked={featured}
                        onChange={(e) => setFeatured(e.target.checked)}
                      />
                      Featured on Home
                    </label>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold">Subtitle</label>
                    <input
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      placeholder="Engineered knit sneaker with sculpted midsole"
                      className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                    />
                  </div>
                </div>

                {/* Media Uploaders */}
                <div className="grid gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[var(--color-ink-strong)]">
                      <ImagePlus className="h-3.5 w-3.5" />
                      Product Image
                    </label>
                    {imageUrl && (
                      <img
                        src={imageUrl}
                        alt="Preview"
                        className="h-28 w-full rounded-md border border-[var(--color-border)] bg-white object-cover"
                      />
                    )}
                    <input
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://... or /images/..."
                      className="w-full rounded-md border border-[var(--color-border)] bg-white px-2.5 py-1.5 font-mono text-[11px]"
                    />
                    <label className="btn-outline w-full cursor-pointer py-1.5 text-[11px]">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingImage ? 'Uploading Image...' : 'Upload Image (≤ 5 MB)'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        onChange={(e) => handleFileUpload(e, 'image')}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="space-y-2">
                    <label className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[var(--color-ink-strong)]">
                      <Box className="h-3.5 w-3.5" />
                      3D Model (.glb / .gltf)
                    </label>
                    <div className="flex h-28 items-center justify-center rounded-md border border-dashed border-[var(--color-border)] bg-white p-3 text-center">
                      <p className="break-all font-mono text-[11px] text-[var(--color-muted)]">
                        {modelUrl || 'No .glb assigned'}
                      </p>
                    </div>
                    <input
                      required
                      value={modelUrl}
                      onChange={(e) => setModelUrl(e.target.value)}
                      placeholder="https://... or /models/..."
                      className="w-full rounded-md border border-[var(--color-border)] bg-white px-2.5 py-1.5 font-mono text-[11px]"
                    />
                    <label className="btn-outline w-full cursor-pointer py-1.5 text-[11px]">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingModel ? 'Uploading GLB...' : 'Upload .GLB (≤ 5 MB)'}
                      <input
                        type="file"
                        accept=".glb,.gltf,model/gltf-binary"
                        onChange={(e) => handleFileUpload(e, 'model')}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {/* Per-Size Inventory Matrix */}
                <div className="space-y-3 rounded-xl border border-[var(--color-border)] p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-wider text-[var(--color-ink-strong)]">
                      Inventory by UK Size
                    </span>
                    <span className="rounded-full bg-[var(--color-surface)] px-2.5 py-0.5 font-bold text-[var(--color-ink-strong)]">
                      Total: {modalTotalStock} pairs
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                    {DEFAULT_SIZES.map((sz) => (
                      <div key={sz}>
                        <label className="mb-1 block text-[11px] font-semibold text-[var(--color-muted)]">
                          {sz}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={sizeStock[sz] ?? 0}
                          onChange={(e) =>
                            setSizeStock((prev) => ({
                              ...prev,
                              [sz]: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                            }))
                          }
                          className="w-full rounded border border-[var(--color-border)] px-2 py-1.5 text-center font-semibold"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Colorway Presets */}
                <div className="space-y-3 rounded-xl border border-[var(--color-border)] p-4">
                  <span className="block font-bold uppercase tracking-wider text-[var(--color-ink-strong)]">
                    3D Colorway Presets
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {presets.map((pr, idx) => (
                      <span
                        key={`${pr.name}-${idx}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1"
                      >
                        <span
                          className="h-3 w-3 rounded-full border border-black/15"
                          style={{ backgroundColor: pr.hex }}
                        />
                        <span>{pr.name}</span>
                        <button
                          type="button"
                          onClick={() => setPresets((list) => list.filter((_, i) => i !== idx))}
                          className="text-[var(--color-muted)] hover:text-[var(--color-primary)]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      value={newPresetName}
                      onChange={(e) => setNewPresetName(e.target.value)}
                      placeholder="Preset name (e.g. Crimson)"
                      className="rounded border border-[var(--color-border)] px-2.5 py-1.5"
                    />
                    <input
                      type="color"
                      value={newPresetHex}
                      onChange={(e) => setNewPresetHex(e.target.value)}
                      className="h-8 w-8 cursor-pointer rounded border border-[var(--color-border)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newPresetName.trim()) return;
                        setPresets((list) => [
                          ...list,
                          { name: newPresetName.trim(), hex: newPresetHex.toUpperCase() },
                        ]);
                        setNewPresetName('');
                      }}
                      className="btn-outline px-3 py-1.5 text-[11px]"
                    >
                      Add Preset
                    </button>
                  </div>
                </div>

                <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
                  <button
                    type="button"
                    onClick={() => setProductModalOpen(false)}
                    className="btn-outline px-4 py-2 text-xs"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary px-6 py-2 text-xs">
                    {editingProductId ? 'Save Changes' : 'Create Sneaker'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {confirmDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
            <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-2xl">
              <h3 className="font-display text-2xl font-black text-[var(--color-ink-strong)]">
                Delete {confirmDelete.kind}?
              </h3>
              <p className="mt-2 text-xs text-[var(--color-muted)]">
                Are you sure you want to remove{' '}
                <span className="font-semibold text-[var(--color-ink-strong)]">
                  {confirmDelete.label}
                </span>
                ? This action cannot be undone.
              </p>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(null)}
                  className="btn-outline px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = confirmDelete;
                    setConfirmDelete(null);
                    if (target.kind === 'product') {
                      const prod = products.find((p) => p.id === target.id);
                      if (prod) handleDeleteProduct(prod);
                    } else {
                      const cat = categories.find((c) => c.id === target.id);
                      if (cat) handleDeleteCategory(cat);
                    }
                  }}
                  className="btn-primary px-4 py-2 text-xs"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
