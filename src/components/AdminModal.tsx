import { FormEvent, useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  MapPin,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  BranchInfo,
  CategoryId,
  CommentsMap,
  CustomerLocation,
  DeliveryZone,
  LikesMap,
  MenuCategory,
  MenuItem,
  OrderRecord,
  StoreSettings,
  Wilaya,
} from '../types/menu';
import { getBranchPhones, normalizeBranchPhones } from '../utils/analytics';
import { getBranchWilayaId } from '../utils/delivery';
import {
  DEFAULT_ADMIN_PASSWORD,
  getItemAvailabilitySummary,
  isItemAvailable,
  isItemAvailableInBranch,
} from '../utils/store';
import { changeAdminPasswordSecureRemote, verifyAdminPasswordRemote } from '../utils/supabaseSync';
import { sanitizeImageSrc, sanitizePrice } from '../utils/security';
import { AdminDeliveryTab } from './AdminDeliveryTab';
import { AdminHoursTab } from './AdminHoursTab';
import { AdminInfoTab } from './AdminInfoTab';
import { AdminRevenueTab } from './AdminRevenueTab';
import { BranchPhonesEditor } from './BranchPhonesEditor';
import { DeliveryMapPicker } from './DeliveryMapPicker';
import { ImageUploadField } from './ImageUploadField';

type AdminTab = 'items' | 'categories' | 'branches' | 'delivery' | 'hours' | 'info' | 'revenue';

interface AdminModalProps {
  open: boolean;
  menu: MenuItem[];
  categories: MenuCategory[];
  wilayas: Wilaya[];
  deliveryZones: DeliveryZone[];
  branches: BranchInfo[];
  orders: OrderRecord[];
  likes: LikesMap;
  comments: CommentsMap;
  storeSettings: StoreSettings;
  onClose: () => void;
  onAuthenticatedChange?: (auth: boolean, verifiedPassword?: string) => void;
  onAddItem: (item: Omit<MenuItem, 'id'>) => void;
  onUpdateItem: (id: number, patch: Partial<Omit<MenuItem, 'id'>>) => void;
  onDeleteItem: (id: number) => void;
  onAddCategory: (category: Omit<MenuCategory, 'id'>) => void;
  onUpdateCategory: (id: CategoryId, patch: Partial<Omit<MenuCategory, 'id'>>) => void;
  onDeleteCategory: (id: CategoryId) => void;
  onAddBranch: (branch: Omit<BranchInfo, 'id'>, options?: { copyWilayaZones?: boolean }) => void;
  onUpdateBranch: (id: string, patch: Partial<Omit<BranchInfo, 'id'>>) => void;
  onDeleteBranch: (id: string) => void;
  onAddWilaya: (name: string) => void;
  onUpdateWilaya: (id: string, patch: Partial<Omit<Wilaya, 'id'>>) => void;
  onDeleteWilaya: (id: string) => void;
  onAddZone: (zone: Omit<DeliveryZone, 'id'>) => void;
  onUpdateZone: (id: string, patch: Partial<Omit<DeliveryZone, 'id'>>) => void;
  onDeleteZone: (id: string) => void;
  onCloneWilayaZones: (targetBranchId: string, wilayaId: string, sourceBranchId?: string) => void;
  onUpdateStoreSettings: (next: StoreSettings) => void;
  onAdminPasswordChange: (newPassword: string) => void;
  onOpenItemComments: (item: MenuItem) => void;
  onToggleCommentOwnerHeart: (itemId: number, commentId: string) => void;
  onDeleteOrder: (orderId: string) => void | Promise<void>;
  onRefreshOrders?: () => void | Promise<void>;
  onClearOrders: () => void;
  remoteMenuCount?: number | null;
  expectedMenuCount?: number;
  onSyncMissingMenuItems?: () => Promise<void>;
  onResetDefaults?: () => void;
  onNotify: (msg: string) => void;
}

export function AdminModal({
  open,
  menu,
  categories,
  wilayas,
  deliveryZones,
  branches,
  orders,
  likes,
  comments,
  storeSettings,
  onClose,
  onAuthenticatedChange,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onAddBranch,
  onUpdateBranch,
  onDeleteBranch,
  onAddWilaya,
  onUpdateWilaya,
  onDeleteWilaya,
  onAddZone,
  onUpdateZone,
  onDeleteZone,
  onCloneWilayaZones,
  onUpdateStoreSettings,
  onAdminPasswordChange,
  onOpenItemComments,
  onToggleCommentOwnerHeart,
  onDeleteOrder,
  onRefreshOrders,
  onClearOrders,
  remoteMenuCount = null,
  expectedMenuCount = 0,
  onSyncMissingMenuItems,
  onNotify,
}: AdminModalProps) {
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginSuccess, setLoginSuccess] = useState<string | null>(null);
  const [checkingLogin, setCheckingLogin] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [changePasswordError, setChangePasswordError] = useState<string | null>(null);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState(0);
  const [authMode, setAuthMode] = useState<'rpc' | 'legacy' | null>(null);
  const [syncingMenu, setSyncingMenu] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('items');

  // --- Items tab state ---
  const [newAr, setNewAr] = useState('');
  const [newFr, setNewFr] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newCat, setNewCat] = useState<CategoryId>('offers');
  const [newImg, setNewImg] = useState('');
  const [newVolume, setNewVolume] = useState('');
  const [newIngredients, setNewIngredients] = useState('');
  const [newAvailable, setNewAvailable] = useState(true);
  const [newBranchAvailability, setNewBranchAvailability] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [filterCat, setFilterCat] = useState<CategoryId | 'all'>('all');
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [editItemDraft, setEditItemDraft] = useState<{
    ar: string;
    fr: string;
    price: string;
    img: string;
    ingredients: string;
    available: boolean;
    branchAvailability: Record<string, boolean>;
  }>({
    ar: '',
    fr: '',
    price: '',
    img: '',
    ingredients: '',
    available: true,
    branchAvailability: {},
  });

  // --- Categories tab state ---
  const [catAr, setCatAr] = useState('');
  const [catFr, setCatFr] = useState('');
  const [catImg, setCatImg] = useState('');
  const [editingCatId, setEditingCatId] = useState<CategoryId | null>(null);
  const [editCatDraft, setEditCatDraft] = useState({ ar: '', fr: '', image: '' });
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<CategoryId | null>(null);

  // --- Branches tab state ---
  const [branchWilayaId, setBranchWilayaId] = useState<string>('annaba');
  const [copyZonesForNewBranch, setCopyZonesForNewBranch] = useState(true);
  const [branchName, setBranchName] = useState('');
  const [branchPhones, setBranchPhones] = useState<string[]>(['']);
  const [branchAddress, setBranchAddress] = useState('');
  const [branchLoc, setBranchLoc] = useState<CustomerLocation | null>(null);
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [editBranchDraft, setEditBranchDraft] = useState<{
    wilayaId: string;
    name: string;
    phones: string[];
    address: string;
    location: CustomerLocation | null;
  }>({ wilayaId: 'annaba', name: '', phones: [''], address: '', location: null });
  const [confirmDeleteBranchId, setConfirmDeleteBranchId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    const now = Date.now();
    if (lockoutUntil > now) {
      const waitSec = Math.ceil((lockoutUntil - now) / 1000);
      setLoginError(`تم إيقاف المحاولات مؤقتاً — انتظر ${waitSec} ثانية`);
      return;
    }
    setLoginError(null);
    setLoginSuccess(null);
    setCheckingLogin(true);
    try {
      const result = await verifyAdminPasswordRemote(
        password,
        storeSettings.adminPassword || DEFAULT_ADMIN_PASSWORD
      );
      setAuthMode(result.mode);
      if (!result.ok) {
        const nextAttempts = failedAttempts + 1;
        setFailedAttempts(nextAttempts);
        if (nextAttempts >= 5) {
          setLockoutUntil(Date.now() + 30_000);
          setFailedAttempts(0);
          setLoginError('محاولات خاطئة متكررة — انتظر 30 ثانية قبل المحاولة مجدداً');
        } else {
          setLoginError('كلمة السر غير صحيحة');
        }
        onNotify('كلمة السر غير صحيحة');
        return;
      }
      setFailedAttempts(0);
      setLockoutUntil(0);
      setAuthenticated(true);
      onAuthenticatedChange?.(true, password);
      setPassword('');
      setLoginError(null);
      setShowChangePassword(false);
    } finally {
      setCheckingLogin(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setChangePasswordError(null);
    setLoginSuccess(null);
    const oldVal = oldPassword.trim();
    const newVal = newAdminPassword.trim();
    const confirmVal = confirmAdminPassword.trim();

    if (!oldVal || !newVal || !confirmVal) {
      setChangePasswordError('يرجى ملء جميع الخانات الثلاث');
      return;
    }
    if (newVal !== confirmVal) {
      setChangePasswordError('كلمة السر الجديدة وتأكيدها غير متطابقتين');
      return;
    }
    if (newVal.length < 6) {
      setChangePasswordError('كلمة السر الجديدة يجب أن تتكون من 6 أحرف على الأقل');
      return;
    }

    setSavingPassword(true);
    try {
      const result = await changeAdminPasswordSecureRemote(
        oldVal,
        newVal,
        storeSettings.adminPassword || DEFAULT_ADMIN_PASSWORD
      );
      setAuthMode(result.mode);
      if (!result.ok) {
        setChangePasswordError(result.error || 'تعذر حفظ كلمة السر في Supabase');
        return;
      }
      onAdminPasswordChange(newVal);
      setOldPassword('');
      setNewAdminPassword('');
      setConfirmAdminPassword('');
      setShowChangePassword(false);
      setLoginSuccess('تم تغيير كلمة السر وحفظها في Supabase بنجاح');
      onNotify('تم تغيير كلمة السر وحفظها في Supabase');
    } finally {
      setSavingPassword(false);
    }
  }

  function handleAddItem(e: FormEvent) {
    e.preventDefault();
    const price = sanitizePrice(newPrice, -1);
    if (!newAr.trim() || !(price > 0)) {
      onNotify('اكتب اسم الوجبة وسعراً صحيحاً');
      return;
    }
    let volumeMl: number | undefined;
    if (newCat === 'drinks') {
      const parsedVol = Number(newVolume);
      if (!(parsedVol > 0 && parsedVol <= 1000)) {
        onNotify('حجم المشروب يجب أن يكون 1 لتر (1000ml) فما تحت فقط');
        return;
      }
      volumeMl = parsedVol;
    }
    onAddItem({
      cat: newCat,
      ar: newAr.trim(),
      fr: newFr.trim() || newAr.trim(),
      price,
      img: sanitizeImageSrc(newImg),
      volumeMl,
      ingredients: newIngredients.trim() || undefined,
      available: newAvailable,
      branchAvailability:
        Object.keys(newBranchAvailability).length > 0 ? newBranchAvailability : undefined,
    });
    setNewAr('');
    setNewFr('');
    setNewPrice('');
    setNewImg('');
    setNewVolume('');
    setNewIngredients('');
    setNewAvailable(true);
    setNewBranchAvailability({});
  }

  function computeToggledBranchAvailability(
    currentAvailable: boolean,
    currentMap: Record<string, boolean>,
    branchId: string
  ): { available: boolean; branchAvailability: Record<string, boolean> } {
    const nextMap: Record<string, boolean> = {};
    for (const branch of branches) {
      nextMap[branch.id] = currentAvailable === false ? false : (currentMap[branch.id] ?? true);
    }
    nextMap[branchId] = !nextMap[branchId];
    const anyTrue = branches.some((b) => nextMap[b.id]);
    const allTrue = branches.every((b) => nextMap[b.id]);
    if (!anyTrue) return { available: false, branchAvailability: {} };
    if (allTrue) return { available: true, branchAvailability: {} };
    return { available: true, branchAvailability: nextMap };
  }

  function startEditItem(item: MenuItem) {
    if (editingItemId === item.id) {
      setEditingItemId(null);
      return;
    }
    setEditingItemId(item.id);
    setEditItemDraft({
      ar: item.ar,
      fr: item.fr,
      price: String(item.price),
      img: item.img,
      ingredients: item.ingredients ?? '',
      available: isItemAvailable(item),
      branchAvailability: item.branchAvailability ? { ...item.branchAvailability } : {},
    });
  }

  function saveEditItem(id: number) {
    const parsedPrice = sanitizePrice(editItemDraft.price, -1);
    if (!editItemDraft.ar.trim() || !(parsedPrice > 0)) {
      onNotify('يرجى إدخال اسم عربي وسعر صحيح');
      return;
    }
    onUpdateItem(id, {
      ar: editItemDraft.ar.trim(),
      fr: editItemDraft.fr.trim() || editItemDraft.ar.trim(),
      price: parsedPrice,
      img: sanitizeImageSrc(editItemDraft.img),
      ingredients: editItemDraft.ingredients.trim() || undefined,
      available: editItemDraft.available,
      branchAvailability:
        Object.keys(editItemDraft.branchAvailability).length > 0
          ? editItemDraft.branchAvailability
          : undefined,
    });
    setEditingItemId(null);
  }

  function handleAddCategorySubmit(e: FormEvent) {
    e.preventDefault();
    if (!catAr.trim()) {
      onNotify('أدخل اسم القسم بالعربية أولاً');
      return;
    }
    onAddCategory({
      ar: catAr.trim(),
      fr: (catFr.trim() || catAr.trim()).toUpperCase(),
      image: catImg.trim(),
      group: 'extras',
    });
    setCatAr('');
    setCatFr('');
    setCatImg('');
  }

  function startEditCat(cat: MenuCategory) {
    if (editingCatId === cat.id) {
      setEditingCatId(null);
      return;
    }
    setEditingCatId(cat.id);
    setEditCatDraft({ ar: cat.ar, fr: cat.fr, image: cat.image });
  }

  function saveEditCat(id: CategoryId) {
    if (!editCatDraft.ar.trim()) {
      onNotify('اسم القسم بالعربية مطلوب');
      return;
    }
    onUpdateCategory(id, {
      ar: editCatDraft.ar.trim(),
      fr: (editCatDraft.fr.trim() || editCatDraft.ar.trim()).toUpperCase(),
      image: editCatDraft.image.trim(),
    });
    setEditingCatId(null);
  }

  function handleAddBranchSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanedPhones = normalizeBranchPhones(branchPhones);
    if (!branchName.trim() || cleanedPhones.length === 0) {
      onNotify('أدخل اسم الفرع ورقم هاتف واحد على الأقل');
      return;
    }
    const targetWilayaId = branchWilayaId || wilayas[0]?.id || 'annaba';
    const targetWilayaName = wilayas.find((w) => w.id === targetWilayaId)?.name ?? 'عنابة';
    onAddBranch(
      {
        wilayaId: targetWilayaId,
        name: branchName.trim(),
        phone: cleanedPhones[0],
        phones: cleanedPhones,
        address: branchAddress.trim() || `${branchName.trim()}، ${targetWilayaName}`,
        location: branchLoc,
        googleMapsUrl: branchLoc
          ? `https://www.google.com/maps?q=${branchLoc.lat.toFixed(6)},${branchLoc.lng.toFixed(6)}`
          : undefined,
      },
      { copyWilayaZones: copyZonesForNewBranch }
    );
    setBranchName('');
    setBranchPhones(['']);
    setBranchAddress('');
    setBranchLoc(null);
  }

  function startEditBranch(branch: BranchInfo) {
    if (editingBranchId === branch.id) {
      setEditingBranchId(null);
      return;
    }
    setEditingBranchId(branch.id);
    const phones = getBranchPhones(branch);
    setEditBranchDraft({
      wilayaId: getBranchWilayaId(branch),
      name: branch.name,
      phones: phones.length > 0 ? phones : [''],
      address: branch.address,
      location: branch.location ?? null,
    });
  }

  function saveEditBranch(id: string) {
    const cleanedPhones = normalizeBranchPhones(editBranchDraft.phones);
    if (!editBranchDraft.name.trim() || cleanedPhones.length === 0) {
      onNotify('اسم الفرع ورقم هاتف واحد على الأقل مطلوبان');
      return;
    }
    const targetWilayaId = editBranchDraft.wilayaId || 'annaba';
    const targetWilayaName = wilayas.find((w) => w.id === targetWilayaId)?.name ?? 'عنابة';
    onUpdateBranch(id, {
      wilayaId: targetWilayaId,
      name: editBranchDraft.name.trim(),
      phone: cleanedPhones[0],
      phones: cleanedPhones,
      address: editBranchDraft.address.trim() || `${editBranchDraft.name.trim()}، ${targetWilayaName}`,
      location: editBranchDraft.location,
      googleMapsUrl: editBranchDraft.location
        ? `https://www.google.com/maps?q=${editBranchDraft.location.lat.toFixed(6)},${editBranchDraft.location.lng.toFixed(6)}`
        : undefined,
    });
    setEditingBranchId(null);
  }

  const displayedItems =
    filterCat === 'all' ? menu : menu.filter((item) => item.cat === filterCat);

  return (
    <div
      className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-modal-title"
      data-testid="admin-modal"
    >
      <div
        className="my-6 w-full max-w-3xl rounded-2xl border border-white/15 bg-[#141414] p-5 sm:p-6 text-white shadow-2xl space-y-5"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h2 id="admin-modal-title" className="text-xl font-black text-white">
            لوحة الإدارة
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق لوحة الإدارة"
            className="rounded-lg p-2 text-neutral-300 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {!authenticated ? (
          <div className="space-y-4">
            {!showChangePassword ? (
              <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
                <p className="text-sm text-neutral-400">
                  أدخل كلمة السر للوصول إلى تعديل الأسعار وإدارة الأقسام والوجبات والفروع.
                </p>
                <div>
                  <label htmlFor="admin-pass" className="block text-xs font-bold text-neutral-300 mb-1">
                    كلمة السر
                  </label>
                  <div className="relative">
                    <input
                      id="admin-pass"
                      data-testid="admin-login-pass-input"
                      type={showLoginPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setLoginError(null);
                      }}
                      placeholder="أدخل كلمة السر"
                      className="w-full rounded-lg border border-white/15 bg-[#1d1d1d] py-2.5 pr-3 pl-10 text-sm text-white focus:border-[#f7e300] focus:outline-none"
                    />
                    <button
                      type="button"
                      data-testid="toggle-login-password-btn"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      aria-label={showLoginPassword ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}
                      title={showLoginPassword ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-400 hover:text-[#f7e300] cursor-pointer"
                    >
                      {showLoginPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
                {loginError && (
                  <p role="alert" className="text-xs font-bold text-red-400">
                    {loginError}
                  </p>
                )}
                {loginSuccess && (
                  <p role="status" className="rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-3 py-2 text-xs font-bold text-emerald-300">
                    {loginSuccess}
                  </p>
                )}
                <div className="flex flex-col items-start gap-2.5">
                  <button
                    type="submit"
                    disabled={checkingLogin}
                    className="rounded-lg bg-[#f7e300] px-6 py-2.5 text-sm font-black text-[#0a0a0a] hover:bg-[#ffed29] disabled:opacity-60 cursor-pointer"
                  >
                    {checkingLogin ? 'جاري التحقق...' : 'دخول'}
                  </button>
                  <button
                    type="button"
                    data-testid="open-change-password-btn"
                    onClick={() => {
                      setShowChangePassword(true);
                      setLoginError(null);
                      setChangePasswordError(null);
                      setLoginSuccess(null);
                    }}
                    className="rounded-lg border border-white/20 bg-[#1a1a1a] px-4 py-2 text-xs font-bold text-[#f7e300] hover:border-[#f7e300] cursor-pointer"
                  >
                    تغيير كلمة السر
                  </button>
                </div>
              </form>
            ) : (
              <form
                onSubmit={(e) => void handleChangePassword(e)}
                data-testid="change-password-form"
                className="space-y-4 rounded-xl border border-[#f7e300]/30 bg-[#181818] p-4"
              >
                <div className="space-y-1">
                  <h3 className="text-sm font-black text-[#f7e300]">تغيير كلمة سر لوحة الإدارة</h3>
                  <p className="text-xs text-neutral-400">
                    يتم التحقق من كلمة السر القديمة وحفظ الجديدة مباشرة في Supabase.
                  </p>
                </div>

                <div>
                  <label htmlFor="admin-old-pass" className="block text-xs font-bold text-neutral-300 mb-1">
                    كلمة السر القديمة
                  </label>
                  <div className="relative">
                    <input
                      id="admin-old-pass"
                      data-testid="admin-old-pass-input"
                      type={showOldPassword ? 'text' : 'password'}
                      value={oldPassword}
                      onChange={(e) => {
                        setOldPassword(e.target.value);
                        setChangePasswordError(null);
                      }}
                      placeholder="أدخل كلمة السر القديمة"
                      className="w-full rounded-lg border border-white/15 bg-[#121212] py-2.5 pr-3 pl-10 text-sm text-white focus:border-[#f7e300] focus:outline-none"
                    />
                    <button
                      type="button"
                      data-testid="toggle-old-password-btn"
                      onClick={() => setShowOldPassword((prev) => !prev)}
                      aria-label={showOldPassword ? 'إخفاء كلمة السر القديمة' : 'إظهار كلمة السر القديمة'}
                      title={showOldPassword ? 'إخفاء كلمة السر القديمة' : 'إظهار كلمة السر القديمة'}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-400 hover:text-[#f7e300] cursor-pointer"
                    >
                      {showOldPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-new-pass" className="block text-xs font-bold text-neutral-300 mb-1">
                    كلمة السر الجديدة
                  </label>
                  <div className="relative">
                    <input
                      id="admin-new-pass"
                      data-testid="admin-new-pass-input"
                      type={showNewPassword ? 'text' : 'password'}
                      value={newAdminPassword}
                      onChange={(e) => {
                        setNewAdminPassword(e.target.value);
                        setChangePasswordError(null);
                      }}
                      placeholder="أدخل كلمة السر الجديدة"
                      className="w-full rounded-lg border border-white/15 bg-[#121212] py-2.5 pr-3 pl-10 text-sm text-white focus:border-[#f7e300] focus:outline-none"
                    />
                    <button
                      type="button"
                      data-testid="toggle-new-password-btn"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={showNewPassword ? 'إخفاء كلمة السر الجديدة' : 'إظهار كلمة السر الجديدة'}
                      title={showNewPassword ? 'إخفاء كلمة السر الجديدة' : 'إظهار كلمة السر الجديدة'}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-400 hover:text-[#f7e300] cursor-pointer"
                    >
                      {showNewPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-confirm-pass" className="block text-xs font-bold text-neutral-300 mb-1">
                    تأكيد كلمة السر الجديدة
                  </label>
                  <div className="relative">
                    <input
                      id="admin-confirm-pass"
                      data-testid="admin-confirm-pass-input"
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={confirmAdminPassword}
                      onChange={(e) => {
                        setConfirmAdminPassword(e.target.value);
                        setChangePasswordError(null);
                      }}
                      placeholder="أعد كتابة كلمة السر الجديدة"
                      className="w-full rounded-lg border border-white/15 bg-[#121212] py-2.5 pr-3 pl-10 text-sm text-white focus:border-[#f7e300] focus:outline-none"
                    />
                    <button
                      type="button"
                      data-testid="toggle-confirm-password-btn"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'إخفاء تأكيد كلمة السر' : 'إظهار تأكيد كلمة السر'}
                      title={showConfirmPassword ? 'إخفاء تأكيد كلمة السر' : 'إظهار تأكيد كلمة السر'}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-400 hover:text-[#f7e300] cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {changePasswordError && (
                  <p role="alert" data-testid="change-password-error" className="text-xs font-bold text-red-400">
                    {changePasswordError}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={savingPassword}
                    data-testid="save-new-password-btn"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#f7e300] px-5 py-2.5 text-sm font-black text-[#0a0a0a] hover:bg-[#ffed29] disabled:opacity-60 cursor-pointer"
                  >
                    <Save className="h-4 w-4" aria-hidden="true" />
                    <span>{savingPassword ? 'جاري الحفظ...' : 'حفظ كلمة السر الجديدة'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowChangePassword(false);
                      setChangePasswordError(null);
                    }}
                    className="rounded-lg border border-white/15 px-4 py-2.5 text-xs font-bold text-neutral-300 hover:text-white cursor-pointer"
                  >
                    رجوع
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {authMode === 'legacy' && (
              <div
                role="status"
                data-testid="admin-security-upgrade-notice"
                className="rounded-xl border border-amber-500/45 bg-amber-950/45 px-4 py-2.5 text-xs font-bold text-amber-200"
              >
                تنبيه أمني: لتفعيل تشفير كلمة السر والتحقق من الأسعار على خادم قاعدة البيانات ومنع أي تلاعب خارجي، نفّذ ملف <span dir="ltr" className="font-mono text-[#f7e300]">supabase/schema.sql</span> المحدّث داخل SQL Editor في Supabase مرة واحدة.
              </div>
            )}
            {onSyncMissingMenuItems &&
              remoteMenuCount !== null &&
              expectedMenuCount >= 20 &&
              remoteMenuCount < 5 && (
                <div
                  role="alert"
                  data-testid="admin-missing-menu-sync-banner"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/50 bg-red-950/50 px-4 py-3 text-xs text-red-100"
                >
                  <p className="font-bold leading-relaxed flex-1 min-w-[220px]">
                    تنبيه هام لتسجيل الطلبات: جدول <span dir="ltr" className="font-mono text-[#f7e300]">menu_items</span> في Supabase يحتوي على{' '}
                    <strong className="text-[#f7e300] tabular-nums">{remoteMenuCount}</strong> وجبة فقط من أصل{' '}
                    <strong className="text-[#f7e300] tabular-nums">{expectedMenuCount}</strong> — لذلك لا تُسجَّل طلبات باقي الوجبات عند الضغط على واتساب. اضغط لمزامنة الوجبات الناقصة دون مسح تعديلاتك:
                  </p>
                  <button
                    type="button"
                    disabled={syncingMenu}
                    data-testid="admin-sync-missing-menu-btn"
                    onClick={() => {
                      setSyncingMenu(true);
                      void onSyncMissingMenuItems().finally(() => setSyncingMenu(false));
                    }}
                    className="rounded-lg bg-[#f7e300] px-3.5 py-2 text-xs font-black text-[#0a0a0a] hover:bg-[#ffed29] disabled:opacity-60 cursor-pointer shrink-0"
                  >
                    {syncingMenu ? 'جاري المزامنة...' : 'مزامنة الوجبات الناقصة الآن'}
                  </button>
                </div>
              )}
            {/* Utility bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#1a1a1a] p-3.5">
              <p className="text-xs text-neutral-300">
                الأصناف: <strong className="text-[#f7e300] tabular-nums">{menu.length}</strong> ·{' '}
                الأقسام: <strong className="text-[#f7e300] tabular-nums">{categories.length}</strong> ·{' '}
                الفروع: <strong className="text-[#f7e300] tabular-nums">{branches.length}</strong>
              </p>
            </div>

            {/* Clean section switcher tabs */}
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-[#101010] p-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('items')}
                data-testid="admin-tab-items"
                className={`shrink-0 grow rounded-lg py-2 px-3 text-xs font-black transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'items'
                    ? 'bg-[#f7e300] text-[#0a0a0a]'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                الوجبات والأسعار
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('categories')}
                data-testid="admin-tab-categories"
                className={`shrink-0 grow rounded-lg py-2 px-3 text-xs font-black transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'categories'
                    ? 'bg-[#f7e300] text-[#0a0a0a]'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                الأقسام
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('branches')}
                data-testid="admin-tab-branches"
                className={`shrink-0 grow rounded-lg py-2 px-3 text-xs font-black transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'branches'
                    ? 'bg-[#f7e300] text-[#0a0a0a]'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                الفروع والموقع
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('delivery')}
                data-testid="admin-tab-delivery"
                className={`shrink-0 grow rounded-lg py-2 px-3 text-xs font-black transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'delivery'
                    ? 'bg-[#f7e300] text-[#0a0a0a]'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                إدارة التوصيل والولايات
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('hours')}
                data-testid="admin-tab-hours"
                className={`shrink-0 grow rounded-lg py-2 px-3 text-xs font-black transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'hours'
                    ? 'bg-[#f7e300] text-[#0a0a0a]'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                الأوقات والمحلات
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('info');
                  void onRefreshOrders?.();
                }}
                data-testid="admin-tab-info"
                className={`shrink-0 grow rounded-lg py-2 px-3 text-xs font-black transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'info'
                    ? 'bg-[#f7e300] text-[#0a0a0a]'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                معلومات
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('revenue');
                  void onRefreshOrders?.();
                }}
                data-testid="admin-tab-revenue"
                className={`shrink-0 grow rounded-lg py-2 px-3 text-xs font-black transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'revenue'
                    ? 'bg-[#f7e300] text-[#0a0a0a]'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                المداخيل
              </button>
            </div>

            {/* ==================== TAB 1: ITEMS ==================== */}
            {activeTab === 'items' && (
              <div className="space-y-6">
                <form onSubmit={handleAddItem} className="space-y-3 border-b border-white/10 pb-5">
                  <h3 className="text-sm font-black text-[#f7e300]">إضافة وجبة أو مشروب جديد</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={newAr}
                      onChange={(e) => setNewAr(e.target.value)}
                      placeholder="الاسم بالعربية"
                      aria-label="الاسم بالعربية"
                      className="rounded-lg border border-white/15 bg-[#1d1d1d] px-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={newFr}
                      onChange={(e) => setNewFr(e.target.value)}
                      placeholder="Nom en français"
                      aria-label="Nom en français"
                      className="rounded-lg border border-white/15 bg-[#1d1d1d] px-3 py-2 text-sm text-white text-right placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
                    />
                    <input
                      type="number"
                      min="1"
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      placeholder="السعر (دج)"
                      aria-label="السعر بالدينار"
                      className="rounded-lg border border-white/15 bg-[#1d1d1d] px-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
                    />
                    <select
                      value={newCat}
                      onChange={(e) => setNewCat(e.target.value)}
                      aria-label="قسم الوجبة"
                      className="rounded-lg border border-white/15 bg-[#1d1d1d] px-3 py-2 text-sm text-white focus:border-[#f7e300] focus:outline-none"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.ar} ({cat.fr})
                        </option>
                      ))}
                    </select>
                    {newCat === 'drinks' && (
                      <input
                        type="number"
                        min="100"
                        max="1000"
                        value={newVolume}
                        onChange={(e) => setNewVolume(e.target.value)}
                        placeholder="الحجم بالمليلتر (أقصى 1000)"
                        aria-label="الحجم بالمليلتر"
                        className="sm:col-span-2 rounded-lg border border-[#f7e300]/50 bg-[#1d1d1d] px-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
                      />
                    )}
                    <textarea
                      rows={2}
                      value={newIngredients}
                      onChange={(e) => setNewIngredients(e.target.value)}
                      placeholder="المكونات (مثال: خبز طري، دجاج مشوي، جبن شيدر، بطاطا، صوص خاصة)"
                      aria-label="مكونات الوجبة"
                      className="sm:col-span-2 rounded-lg border border-white/15 bg-[#1d1d1d] px-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
                    />
                    <div className="sm:col-span-2 rounded-xl border border-white/10 bg-[#181818] p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-neutral-300">حالة التوفر:</span>
                        <button
                          type="button"
                          onClick={() => {
                            setNewAvailable(true);
                            setNewBranchAvailability({});
                          }}
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-black cursor-pointer ${
                            getItemAvailabilitySummary(
                              { available: newAvailable, branchAvailability: newBranchAvailability },
                              branches
                            ).status === 'all'
                              ? 'bg-emerald-600 text-white'
                              : 'border border-white/15 bg-[#1d1d1d] text-neutral-300 hover:text-white'
                          }`}
                        >
                          متوفر في جميع الفروع
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setNewAvailable(false);
                            setNewBranchAvailability({});
                          }}
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-black cursor-pointer ${
                            getItemAvailabilitySummary(
                              { available: newAvailable, branchAvailability: newBranchAvailability },
                              branches
                            ).status === 'none'
                              ? 'bg-red-600 text-white'
                              : 'border border-white/15 bg-[#1d1d1d] text-neutral-300 hover:text-white'
                          }`}
                        >
                          غير متوفر في جميع الفروع
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/5">
                        <span className="text-[11px] font-bold text-neutral-400">حسب كل فرع:</span>
                        {branches.map((branch) => {
                          const ok = isItemAvailableInBranch(
                            { available: newAvailable, branchAvailability: newBranchAvailability },
                            branch.id
                          );
                          return (
                            <button
                              key={branch.id}
                              type="button"
                              aria-pressed={ok}
                              onClick={() => {
                                const next = computeToggledBranchAvailability(
                                  newAvailable,
                                  newBranchAvailability,
                                  branch.id
                                );
                                setNewAvailable(next.available);
                                setNewBranchAvailability(next.branchAvailability);
                              }}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-black transition-colors cursor-pointer ${
                                ok
                                  ? 'border-emerald-500/60 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-900/70'
                                  : 'border-red-500/60 bg-red-950/60 text-red-200 hover:bg-red-900/70'
                              }`}
                            >
                              <span>{branch.name}:</span>
                              <span>{ok ? 'متوفر' : 'غير متوفر'}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <ImageUploadField
                        value={newImg}
                        onChange={setNewImg}
                        onError={onNotify}
                        label="إضافة صورة للوجبة (اختياري)"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#f7e300] px-5 py-2.5 text-sm font-black text-[#0a0a0a] hover:bg-[#ffed29] cursor-pointer"
                  >
                    إضافة إلى القائمة
                  </button>
                </form>

                {/* Manage existing items: price, rename, image add/remove, delete */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-black text-white">تعديل الأسماء والأسعار والصور والحذف</h3>
                    <select
                      value={filterCat}
                      onChange={(e) => setFilterCat(e.target.value)}
                      aria-label="تصفية أصناف الإدارة حسب القسم"
                      className="rounded-lg border border-white/15 bg-[#1d1d1d] px-3 py-1.5 text-xs text-white focus:border-[#f7e300] focus:outline-none"
                    >
                      <option value="all">جميع الأقسام ({menu.length})</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.ar}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="max-h-96 overflow-y-auto divide-y divide-white/10 rounded-xl border border-white/10 bg-[#1a1a1a] px-3 sm:px-4">
                    {displayedItems.map((item) => {
                      const isEditing = editingItemId === item.id;
                      const availSummary = getItemAvailabilitySummary(item, branches);
                      const isAllAvailable = availSummary.status === 'all';
                      return (
                        <div key={item.id} className="py-2.5 space-y-2.5">
                          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                            {/* Mini thumbnail preview or ? */}
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/15 bg-[#101010]">
                              {sanitizeImageSrc(item.img) ? (
                                <img
                                  src={sanitizeImageSrc(item.img)}
                                  alt={item.ar}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <span className="font-latin text-base font-black text-[#f7e300]">?</span>
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-bold text-white truncate">{item.ar}</p>
                              <p dir="ltr" className="font-latin text-xs text-neutral-400 text-right truncate">
                                {item.fr}
                              </p>
                            </div>

                            {/* Quick 1-tap global availability toggle with per-branch summary badge */}
                            <button
                              type="button"
                              data-testid={`admin-toggle-available-${item.id}`}
                              aria-pressed={isAllAvailable}
                              title="اضغط للتبديل السريع بين متوفر في الكل وغير متوفر في الكل"
                              onClick={() =>
                                onUpdateItem(item.id, {
                                  available: availSummary.status === 'none',
                                  branchAvailability: undefined,
                                })
                              }
                              className={`rounded-full px-2.5 py-1 text-[11px] font-black whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                                availSummary.status === 'all'
                                  ? 'bg-emerald-600/90 text-white hover:bg-emerald-500'
                                  : availSummary.status === 'none'
                                    ? 'bg-red-600/90 text-white hover:bg-red-500'
                                    : 'bg-amber-500/90 text-[#0a0a0a] hover:bg-amber-400'
                              }`}
                            >
                              {availSummary.status === 'all'
                                ? 'متوفر (الكل)'
                                : availSummary.status === 'none'
                                  ? 'غير متوفر (الكل)'
                                  : `جزئي (${availSummary.availableCount}/${availSummary.totalCount})`}
                            </button>

                            <input
                              type="number"
                              min="1"
                              defaultValue={item.price}
                              key={`${item.id}-${item.price}`}
                              aria-label={`سعر ${item.ar}`}
                              onBlur={(e) => {
                                const val = Number(e.target.value);
                                if (val !== item.price) {
                                  if (val > 0) {
                                    onUpdateItem(item.id, { price: val });
                                  } else {
                                    e.target.value = String(item.price);
                                    onNotify('أدخل سعراً صحيحاً');
                                  }
                                }
                              }}
                              className="w-20 rounded-md border border-white/15 bg-[#0f0f0f] px-2 py-1.5 text-sm font-bold text-[#f7e300] tabular-nums focus:border-[#f7e300] focus:outline-none"
                            />

                            <button
                              type="button"
                              onClick={() => startEditItem(item)}
                              aria-label={`تعديل ${item.ar}`}
                              data-testid={`admin-edit-item-${item.id}`}
                              title="تعديل الاسم والمكونات والصورة والتوفر"
                              className={`inline-flex items-center justify-center rounded-md p-2 text-xs cursor-pointer ${
                                isEditing
                                  ? 'bg-[#f7e300] text-[#0a0a0a]'
                                  : 'bg-white/5 text-neutral-200 hover:bg-white/15 hover:text-[#f7e300]'
                              }`}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (confirmDeleteId === item.id) {
                                  onDeleteItem(item.id);
                                  setConfirmDeleteId(null);
                                } else {
                                  setConfirmDeleteId(item.id);
                                }
                              }}
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                                confirmDeleteId === item.id
                                  ? 'bg-red-600 text-white'
                                  : 'text-red-400 hover:bg-red-950/60'
                              }`}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              {confirmDeleteId === item.id ? 'تأكيد' : 'حذف'}
                            </button>
                          </div>

                          {isEditing && (
                            <div className="rounded-lg border border-[#f7e300]/35 bg-[#101010] p-3 space-y-2.5">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  value={editItemDraft.ar}
                                  onChange={(e) =>
                                    setEditItemDraft((d) => ({ ...d, ar: e.target.value }))
                                  }
                                  placeholder="الاسم بالعربية"
                                  className="rounded-md border border-white/15 bg-[#1b1b1b] px-2.5 py-1.5 text-xs text-white focus:border-[#f7e300] focus:outline-none"
                                />
                                <input
                                  type="text"
                                  dir="ltr"
                                  value={editItemDraft.fr}
                                  onChange={(e) =>
                                    setEditItemDraft((d) => ({ ...d, fr: e.target.value }))
                                  }
                                  placeholder="Nom en français"
                                  className="rounded-md border border-white/15 bg-[#1b1b1b] px-2.5 py-1.5 text-xs text-white text-right focus:border-[#f7e300] focus:outline-none"
                                />
                                <textarea
                                  rows={2}
                                  value={editItemDraft.ingredients}
                                  onChange={(e) =>
                                    setEditItemDraft((d) => ({ ...d, ingredients: e.target.value }))
                                  }
                                  data-testid={`admin-edit-ingredients-${item.id}`}
                                  placeholder="المكونات (مثال: خبز طري، دجاج، بطاطا، صوص جبن...)"
                                  aria-label="تعديل مكونات الوجبة"
                                  className="sm:col-span-2 rounded-md border border-white/15 bg-[#1b1b1b] px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
                                />
                                <div className="sm:col-span-2 rounded-lg border border-white/10 bg-[#171717] p-2.5 space-y-2">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[11px] font-bold text-neutral-300">حالة الوجبة:</span>
                                    <button
                                      type="button"
                                      data-testid={`admin-item-avail-all-${item.id}`}
                                      onClick={() =>
                                        setEditItemDraft((d) => ({
                                          ...d,
                                          available: true,
                                          branchAvailability: {},
                                        }))
                                      }
                                      className={`rounded-md px-2.5 py-1 text-[11px] font-black cursor-pointer ${
                                        getItemAvailabilitySummary(
                                          {
                                            available: editItemDraft.available,
                                            branchAvailability: editItemDraft.branchAvailability,
                                          },
                                          branches
                                        ).status === 'all'
                                          ? 'bg-emerald-600 text-white'
                                          : 'border border-white/15 bg-[#1b1b1b] text-neutral-300 hover:text-white'
                                      }`}
                                    >
                                      متوفر في جميع الفروع
                                    </button>
                                    <button
                                      type="button"
                                      data-testid={`admin-item-unavail-all-${item.id}`}
                                      onClick={() =>
                                        setEditItemDraft((d) => ({
                                          ...d,
                                          available: false,
                                          branchAvailability: {},
                                        }))
                                      }
                                      className={`rounded-md px-2.5 py-1 text-[11px] font-black cursor-pointer ${
                                        getItemAvailabilitySummary(
                                          {
                                            available: editItemDraft.available,
                                            branchAvailability: editItemDraft.branchAvailability,
                                          },
                                          branches
                                        ).status === 'none'
                                          ? 'bg-red-600 text-white'
                                          : 'border border-white/15 bg-[#1b1b1b] text-neutral-300 hover:text-white'
                                      }`}
                                    >
                                      غير متوفر في جميع الفروع
                                    </button>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/5">
                                    <span className="text-[11px] font-bold text-neutral-400">حسب كل فرع:</span>
                                    {branches.map((branch) => {
                                      const ok = isItemAvailableInBranch(
                                        {
                                          available: editItemDraft.available,
                                          branchAvailability: editItemDraft.branchAvailability,
                                        },
                                        branch.id
                                      );
                                      return (
                                        <button
                                          key={branch.id}
                                          type="button"
                                          data-testid={`admin-item-branch-avail-${item.id}-${branch.id}`}
                                          aria-pressed={ok}
                                          onClick={() =>
                                            setEditItemDraft((d) => {
                                              const next = computeToggledBranchAvailability(
                                                d.available,
                                                d.branchAvailability,
                                                branch.id
                                              );
                                              return {
                                                ...d,
                                                available: next.available,
                                                branchAvailability: next.branchAvailability,
                                              };
                                            })
                                          }
                                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-black transition-colors cursor-pointer ${
                                            ok
                                              ? 'border-emerald-500/60 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-900/70'
                                              : 'border-red-500/60 bg-red-950/60 text-red-200 hover:bg-red-900/70'
                                          }`}
                                        >
                                          <span>{branch.name}:</span>
                                          <span>{ok ? 'متوفر' : 'غير متوفر'}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                                <div className="sm:col-span-2">
                                  <ImageUploadField
                                    value={editItemDraft.img}
                                    onChange={(img) =>
                                      setEditItemDraft((d) => ({ ...d, img }))
                                    }
                                    onError={onNotify}
                                    label="إضافة صورة للوجبة"
                                    compact
                                  />
                                </div>
                              </div>
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingItemId(null)}
                                  className="rounded-md border border-white/15 px-3 py-1.5 text-xs font-bold text-neutral-300 hover:text-white cursor-pointer"
                                >
                                  إلغاء
                                </button>
                                <button
                                  type="button"
                                  data-testid={`admin-save-item-${item.id}`}
                                  onClick={() => saveEditItem(item.id)}
                                  className="inline-flex items-center gap-1 rounded-md bg-[#f7e300] px-3 py-1.5 text-xs font-black text-[#0a0a0a] hover:bg-[#ffed29] cursor-pointer"
                                >
                                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                                  حفظ التعديلات
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB 2: CATEGORIES ==================== */}
            {activeTab === 'categories' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleAddCategorySubmit}
                  className="space-y-3 border-b border-white/10 pb-5"
                  data-testid="add-category-form"
                >
                  <h3 className="text-sm font-black text-[#f7e300]">إضافة قسم جديد في القائمة</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={catAr}
                      onChange={(e) => setCatAr(e.target.value)}
                      placeholder="الاسم بالعربية (مثال: كريب مالح)"
                      aria-label="اسم القسم بالعربية"
                      className="rounded-lg border border-white/15 bg-[#1d1d1d] px-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={catFr}
                      onChange={(e) => setCatFr(e.target.value)}
                      placeholder="Nom en français (ex: CRÊPE SALÉE)"
                      aria-label="اسم القسم بالفرنسية"
                      className="rounded-lg border border-white/15 bg-[#1d1d1d] px-3 py-2 text-sm text-white text-right placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
                    />
                    <div className="sm:col-span-2">
                      <ImageUploadField
                        value={catImg}
                        onChange={setCatImg}
                        onError={onNotify}
                        label="إضافة صورة للقسم (اختياري)"
                        circular
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#f7e300] px-5 py-2.5 text-sm font-black text-[#0a0a0a] hover:bg-[#ffed29] cursor-pointer"
                  >
                    إضافة في القائمة
                  </button>
                </form>

                {/* Manage & rename existing categories */}
                <div className="space-y-2">
                  <h3 className="text-sm font-black text-white">تغيير أسماء الأقسام وصورها</h3>
                  <div className="max-h-80 overflow-y-auto divide-y divide-white/10 rounded-xl border border-white/10 bg-[#1a1a1a] px-3 sm:px-4">
                    {categories.map((cat) => {
                      const isEditing = editingCatId === cat.id;
                      const itemCount = menu.filter((m) => m.cat === cat.id).length;
                      return (
                        <div key={cat.id} className="py-2.5 space-y-2">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#f7e300]/60 bg-[#101010]">
                              {sanitizeImageSrc(cat.image) ? (
                                <img
                                  src={sanitizeImageSrc(cat.image)}
                                  alt={cat.ar}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <span className="font-latin text-base font-black text-[#f7e300]">?</span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-bold text-white truncate">{cat.ar}</p>
                              <p dir="ltr" className="font-latin text-xs text-neutral-400 text-right truncate">
                                {cat.fr} · {itemCount} صنف
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setNewCat(cat.id);
                                setFilterCat(cat.id);
                                setActiveTab('items');
                              }}
                              aria-label={`إضافة وجبة داخل قسم ${cat.ar}`}
                              className="inline-flex items-center gap-1 rounded-md border border-[#f7e300]/40 bg-[#f7e300]/10 px-2 py-1.5 text-xs font-bold text-[#f7e300] hover:bg-[#f7e300] hover:text-[#0a0a0a] cursor-pointer whitespace-nowrap"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              وجبة
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditCat(cat)}
                              aria-label={`تعديل قسم ${cat.ar}`}
                              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                                isEditing
                                  ? 'bg-[#f7e300] text-[#0a0a0a]'
                                  : 'bg-white/5 text-neutral-200 hover:bg-white/15 hover:text-[#f7e300]'
                              }`}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              تعديل
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (confirmDeleteCatId === cat.id) {
                                  onDeleteCategory(cat.id);
                                  if (newCat === cat.id) {
                                    const fallbackCat = categories.find((c) => c.id !== cat.id);
                                    setNewCat(fallbackCat?.id ?? 'offers');
                                  }
                                  if (filterCat === cat.id) setFilterCat('all');
                                  setConfirmDeleteCatId(null);
                                } else {
                                  setConfirmDeleteCatId(cat.id);
                                }
                              }}
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-bold cursor-pointer ${
                                confirmDeleteCatId === cat.id
                                  ? 'bg-red-600 text-white'
                                  : 'text-red-400 hover:bg-red-950/60'
                              }`}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              {confirmDeleteCatId === cat.id ? 'تأكيد' : 'حذف'}
                            </button>
                          </div>

                          {isEditing && (
                            <div className="rounded-lg border border-[#f7e300]/35 bg-[#101010] p-3 space-y-2">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  value={editCatDraft.ar}
                                  onChange={(e) =>
                                    setEditCatDraft((d) => ({ ...d, ar: e.target.value }))
                                  }
                                  placeholder="الاسم بالعربية"
                                  className="rounded-md border border-white/15 bg-[#1b1b1b] px-2.5 py-1.5 text-xs text-white focus:border-[#f7e300] focus:outline-none"
                                />
                                <input
                                  type="text"
                                  dir="ltr"
                                  value={editCatDraft.fr}
                                  onChange={(e) =>
                                    setEditCatDraft((d) => ({ ...d, fr: e.target.value }))
                                  }
                                  placeholder="Nom en français"
                                  className="rounded-md border border-white/15 bg-[#1b1b1b] px-2.5 py-1.5 text-xs text-white text-right focus:border-[#f7e300] focus:outline-none"
                                />
                                <div className="sm:col-span-2">
                                  <ImageUploadField
                                    value={editCatDraft.image}
                                    onChange={(image) =>
                                      setEditCatDraft((d) => ({ ...d, image }))
                                    }
                                    onError={onNotify}
                                    label="إضافة صورة للقسم"
                                    compact
                                    circular
                                  />
                                </div>
                              </div>
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingCatId(null)}
                                  className="rounded-md border border-white/15 px-3 py-1.5 text-xs font-bold text-neutral-300 cursor-pointer"
                                >
                                  إلغاء
                                </button>
                                <button
                                  type="button"
                                  onClick={() => saveEditCat(cat.id)}
                                  className="inline-flex items-center gap-1 rounded-md bg-[#f7e300] px-3 py-1.5 text-xs font-black text-[#0a0a0a] cursor-pointer"
                                >
                                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                                  حفظ
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB 3: BRANCHES ==================== */}
            {activeTab === 'branches' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleAddBranchSubmit}
                  className="space-y-3 border-b border-white/10 pb-5"
                  data-testid="add-branch-form"
                >
                  <h3 className="text-sm font-black text-[#f7e300]">إضافة فرع مطعم جديد</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      value={branchWilayaId}
                      onChange={(e) => setBranchWilayaId(e.target.value)}
                      aria-label="ولاية الفرع"
                      data-testid="add-branch-wilaya-select"
                      className="sm:col-span-2 rounded-lg border border-white/15 bg-[#1d1d1d] px-3 py-2 text-sm text-white focus:border-[#f7e300] focus:outline-none"
                    >
                      {wilayas.map((w) => (
                        <option key={w.id} value={w.id}>
                          الولاية: {w.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={branchName}
                      onChange={(e) => setBranchName(e.target.value)}
                      placeholder="اسم الفرع (مثال: البوني)"
                      aria-label="اسم الفرع"
                      className="rounded-lg border border-white/15 bg-[#1d1d1d] px-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={branchAddress}
                      onChange={(e) => setBranchAddress(e.target.value)}
                      placeholder="العنوان التفصيلي (اختياري)"
                      aria-label="عنوان الفرع"
                      className="rounded-lg border border-white/15 bg-[#1d1d1d] px-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
                    />
                    <div className="sm:col-span-2">
                      <BranchPhonesEditor
                        phones={branchPhones}
                        onChange={setBranchPhones}
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#181818] px-3 py-2 text-xs font-bold text-neutral-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={copyZonesForNewBranch}
                      onChange={(e) => setCopyZonesForNewBranch(e.target.checked)}
                      className="accent-[#f7e300] h-4 w-4"
                    />
                    <span>
                      نسخ مناطق التوصيل الموجودة لهذه الولاية تلقائياً للفرع الجديد (لتعديل أسعارها بسهولة لاحقاً)
                    </span>
                  </label>

                  <DeliveryMapPicker
                    value={branchLoc}
                    onChange={setBranchLoc}
                    wilayaName={wilayas.find((w) => w.id === branchWilayaId)?.name}
                    onPlaceAddress={(addr) =>
                      setBranchAddress((prev) => (prev.trim() ? prev : addr))
                    }
                    label="موقع الفرع على خرائط جوجل (ابحث في الجزائر أو قف داخل المحل)"
                    locateLabel="حفظ موقعي الحالي"
                    defaultExpanded
                    helperText="ابحث عن عنوان الفرع في الجزائر، أو انقر/اسحب الدبوس على خرائط جوجل لتثبيت النقطة بدقة."
                  />

                  <button
                    type="submit"
                    className="rounded-lg bg-[#f7e300] px-5 py-2.5 text-sm font-black text-[#0a0a0a] hover:bg-[#ffed29] cursor-pointer"
                  >
                    إضافة إلى الموقع
                  </button>
                </form>

                {/* Manage existing branches */}
                <div className="space-y-2">
                  <h3 className="text-sm font-black text-white">الفروع الحالية ومواقعها</h3>
                  <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#1a1a1a] px-3 sm:px-4">
                    {branches.map((branch) => {
                      const isEditing = editingBranchId === branch.id;
                      const wilayaLabel =
                        wilayas.find((w) => w.id === getBranchWilayaId(branch))?.name ?? 'عنابة';
                      return (
                        <div key={branch.id} className="py-3 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-3">
                            <MapPin
                              className={`h-5 w-5 shrink-0 ${
                                branch.location ? 'text-[#f7e300]' : 'text-neutral-500'
                              }`}
                              aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-bold text-white truncate">
                                  {branch.name}
                                </p>
                                <span className="rounded-md bg-[#f7e300]/15 px-2 py-0.5 text-[10px] font-black text-[#f7e300]">
                                  ولاية {wilayaLabel}
                                </span>
                              </div>
                              <p className="text-xs text-neutral-400 break-words">
                                {branch.address} ·{' '}
                                <span dir="ltr" className="font-latin text-[#f7e300] font-bold">
                                  {getBranchPhones(branch).join(' / ')}
                                </span>
                                {branch.location ? ' · الموقع محفوظ' : ' · بدون إحداثيات'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => startEditBranch(branch)}
                              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                                isEditing
                                  ? 'bg-[#f7e300] text-[#0a0a0a]'
                                  : 'bg-white/5 text-neutral-200 hover:bg-white/15 hover:text-[#f7e300]'
                              }`}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              تعديل / الموقع
                            </button>
                            {branches.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (confirmDeleteBranchId === branch.id) {
                                    onDeleteBranch(branch.id);
                                    setConfirmDeleteBranchId(null);
                                  } else {
                                    setConfirmDeleteBranchId(branch.id);
                                  }
                                }}
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-bold cursor-pointer ${
                                  confirmDeleteBranchId === branch.id
                                    ? 'bg-red-600 text-white'
                                    : 'text-red-400 hover:bg-red-950/60'
                                }`}
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                {confirmDeleteBranchId === branch.id ? 'تأكيد' : 'حذف'}
                              </button>
                            )}
                          </div>

                          {isEditing && (
                            <div className="rounded-lg border border-[#f7e300]/35 bg-[#101010] p-3 space-y-2.5">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <select
                                  value={editBranchDraft.wilayaId}
                                  onChange={(e) =>
                                    setEditBranchDraft((d) => ({ ...d, wilayaId: e.target.value }))
                                  }
                                  aria-label="ولاية الفرع"
                                  className="sm:col-span-2 rounded-md border border-white/15 bg-[#1b1b1b] px-2.5 py-1.5 text-xs text-white focus:border-[#f7e300] focus:outline-none"
                                >
                                  {wilayas.map((w) => (
                                    <option key={w.id} value={w.id}>
                                      الولاية: {w.name}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="text"
                                  value={editBranchDraft.name}
                                  onChange={(e) =>
                                    setEditBranchDraft((d) => ({ ...d, name: e.target.value }))
                                  }
                                  placeholder="اسم الفرع"
                                  className="rounded-md border border-white/15 bg-[#1b1b1b] px-2.5 py-1.5 text-xs text-white focus:border-[#f7e300] focus:outline-none"
                                />
                                <input
                                  type="text"
                                  value={editBranchDraft.address}
                                  onChange={(e) =>
                                    setEditBranchDraft((d) => ({ ...d, address: e.target.value }))
                                  }
                                  placeholder="العنوان"
                                  className="rounded-md border border-white/15 bg-[#1b1b1b] px-2.5 py-1.5 text-xs text-white focus:border-[#f7e300] focus:outline-none"
                                />
                                <div className="sm:col-span-2 pt-1">
                                  <BranchPhonesEditor
                                    phones={editBranchDraft.phones}
                                    onChange={(phones) =>
                                      setEditBranchDraft((d) => ({ ...d, phones }))
                                    }
                                    compact
                                  />
                                </div>
                              </div>
                              <DeliveryMapPicker
                                value={editBranchDraft.location}
                                onChange={(loc) =>
                                  setEditBranchDraft((d) => ({ ...d, location: loc }))
                                }
                                wilayaName={
                                  wilayas.find((w) => w.id === editBranchDraft.wilayaId)?.name
                                }
                                onPlaceAddress={(addr) =>
                                  setEditBranchDraft((d) => ({
                                    ...d,
                                    address: d.address.trim() ? d.address : addr,
                                  }))
                                }
                                label="تحديث موقع الفرع على خرائط جوجل"
                                locateLabel="تحديث بموقعي الآن"
                                defaultExpanded
                                helperText="ابحث عن عنوان الفرع في الجزائر أو انقر/اسحب الدبوس على خرائط جوجل لحفظ الموقع."
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingBranchId(null)}
                                  className="rounded-md border border-white/15 px-3 py-1.5 text-xs font-bold text-neutral-300 cursor-pointer"
                                >
                                  إلغاء
                                </button>
                                <button
                                  type="button"
                                  onClick={() => saveEditBranch(branch.id)}
                                  className="inline-flex items-center gap-1 rounded-md bg-[#f7e300] px-3 py-1.5 text-xs font-black text-[#0a0a0a] cursor-pointer"
                                >
                                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                                  حفظ الفرع
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB 4: DELIVERY & WILAYAS ==================== */}
            {activeTab === 'delivery' && (
              <AdminDeliveryTab
                wilayas={wilayas}
                branches={branches}
                deliveryZones={deliveryZones}
                onAddWilaya={onAddWilaya}
                onDeleteWilaya={onDeleteWilaya}
                onAddZone={onAddZone}
                onUpdateZone={onUpdateZone}
                onDeleteZone={onDeleteZone}
                onCloneWilayaZones={onCloneWilayaZones}
                onNotify={onNotify}
              />
            )}

            {/* ==================== TAB 5: HOURS & BRANCHES STATUS ==================== */}
            {activeTab === 'hours' && (
              <AdminHoursTab
                settings={storeSettings}
                wilayas={wilayas}
                branches={branches}
                onSaveSettings={onUpdateStoreSettings}
                onSaveWilaya={onUpdateWilaya}
              />
            )}

            {/* ==================== TAB 5: INFO ==================== */}
            {activeTab === 'info' && (
              <AdminInfoTab
                menu={menu}
                categories={categories}
                wilayas={wilayas}
                branches={branches}
                orders={orders}
                likes={likes}
                comments={comments}
                onOpenItemComments={onOpenItemComments}
                onToggleCommentOwnerHeart={onToggleCommentOwnerHeart}
                onDeleteOrder={onDeleteOrder}
                onRefreshOrders={onRefreshOrders}
                onClearOrders={onClearOrders}
              />
            )}

            {/* ==================== TAB 5: REVENUE ==================== */}
            {activeTab === 'revenue' && (
              <AdminRevenueTab
                wilayas={wilayas}
                branches={branches}
                orders={orders}
                onDeleteOrder={onDeleteOrder}
                onRefreshOrders={onRefreshOrders}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
