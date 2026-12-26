import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useLang } from '../contexts/LangContext';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useDebounce } from '../hooks/useDebounce';
import { evaluateExpenseCompliance, CATEGORY_CAPS } from '../services/policyService';
import PolicyComplianceBanner from '../components/PolicyComplianceBanner';
import { 
  db, 
  storage, 
  collection, 
  addDoc, 
  getDocs, 
  query, 
  where, 
  orderBy,
  limit,
  ref, 
  uploadBytes, 
  getDownloadURL, 
  serverTimestamp 
} from '../services/firebase';
import SkeletonLoader from '../components/SkeletonLoader';
import TimePicker12 from '../components/TimePicker12';
import { 
  Camera, Utensils, IndianRupee, Calendar, CheckCircle, 
  Loader2, Scan, ImagePlus, Bike, Building, Briefcase, Search, X, Paperclip,
  Clock, Globe
} from 'lucide-react';
import Tesseract from 'tesseract.js';
import { compressImage, compressImageToBase64, openReceipt } from '../services/imageService';

const CATEGORIES = [
  { id: 'food',    label: 'Food',    icon: <Utensils size={20} /> },
  { id: 'commute', label: 'Commute', icon: <Bike size={20} /> },
  { id: 'lodging', label: 'Hotel',   icon: <Building size={20} /> },
  { id: 'misc',    label: 'Other',   icon: <Briefcase size={20} /> },
];

const CAT_ICONS = { food: Utensils, commute: Bike, lodging: Building, misc: Briefcase };

const Expenses = () => {
  const { userData, currentUser } = useAuth();
  const { toast } = useToast();
  const { t } = useLang();

  // Draft autosave to localStorage
  const [draft, setDraft, clearDraft] = useLocalStorage('expense_draft', {
    amount: '',
    date: new Date().toISOString().split('T')[0],
    category: 'food',
    description: '',
    customerName: '',
    purpose: '',
    advanceAmount: '',
    extraPeople: '',
    foodType: 'internal',
    loginTime: '09:00 AM',
    logoutTime: '06:00 PM',
  });

  const [amount,        setAmount]        = useState(draft.amount);
  const [date,          setDate]          = useState(draft.date || new Date().toISOString().split('T')[0]);
  const [category,      setCategory]      = useState(draft.category || 'food');
  const [description,   setDescription]   = useState(draft.description);
  const [customerName,  setCustomerName]  = useState(draft.customerName || '');
  const [purpose,       setPurpose]       = useState(draft.purpose || '');
  const [advanceAmount, setAdvanceAmount] = useState(draft.advanceAmount || '');
  const [extraPeople,   setExtraPeople]   = useState(draft.extraPeople || '');
  const [foodType,      setFoodType]      = useState(draft.foodType || 'internal');
  const [loginTime,     setLoginTime]     = useState(draft.loginTime || '09:00 AM');
  const [logoutTime,    setLogoutTime]    = useState(draft.logoutTime || '06:00 PM');
  const [image,         setImage]         = useState(null);
  const [preview,       setPreview]       = useState(null);
  const [loading,       setLoading]       = useState(false);
  const [ocrLoading,    setOcrLoading]    = useState(false);
  const [latestTrip,    setLatestTrip]    = useState(null); // for auto-fill

  // History & filter
  const [allExpenses, setAllExpenses] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [filterCat,  setFilterCat]   = useState('all');
  const [searchRaw,  setSearchRaw]   = useState('');
  const search = useDebounce(searchRaw, 300);

  // Persist draft on form change
  useEffect(() => {
    setDraft({ 
      amount, 
      date, 
      category, 
      description, 
      customerName, 
      purpose, 
      advanceAmount, 
      extraPeople, 
      foodType, 
      loginTime, 
      logoutTime 
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amount, date, category, description, customerName, purpose, advanceAmount, extraPeople, foodType, loginTime, logoutTime]);

  // Real-time Instant Policy Compliance Evaluation
  const compliance = useMemo(() => {
    return evaluateExpenseCompliance({
      userData: userData || {},
      expense: {
        amount,
        type: category,
        date,
        description,
        customerName,
        purpose,
      },
      existingExpenses: allExpenses.filter(e => e.status === 'pending' || !e.status),
      hasReceipt: Boolean(image || preview)
    });
  }, [userData, amount, category, date, description, customerName, purpose, allExpenses, image, preview]);

  // Auto-fetch latest context (active or historical) to pre-populate form fields
  useEffect(() => {
    if (!currentUser) return;
    const syncTripContext = async () => {
      try {
        // 1. Try active session context first (live sync from Trip page)
        const activeTrip = localStorage.getItem('active_trip_details');
        if (activeTrip) {
          const trip = JSON.parse(activeTrip);
          setLatestTrip(trip);
          if (!draft.customerName && trip.customerName) setCustomerName(trip.customerName);
          if (!draft.purpose && trip.purpose) setPurpose(trip.purpose);
          if (!draft.advanceAmount && trip.advanceAmount) setAdvanceAmount(trip.advanceAmount);
          return; // Context found, stop here
        }

        // 2. Fallback to latest historical completed trip
        const q = query(
          collection(db, 'trips'),
          where('userId', '==', currentUser.uid),
          where('status', '==', 'completed'),
          orderBy('createdAt', 'desc'),
          limit(1)
        );
        const snap = await getDocs(q);
        if (!snap.empty) {
          const trip = { id: snap.docs[0].id, ...snap.docs[0].data() };
          setLatestTrip(trip);
          if (!draft.customerName && trip.customerName) setCustomerName(trip.customerName);
          if (!draft.purpose && trip.purpose) setPurpose(trip.purpose);
          if (!draft.advanceAmount && trip.advanceAmount) setAdvanceAmount(trip.advanceAmount);
        }
      } catch (err) {
        console.warn('Could not sync trip context:', err.message);
      }
    };
    syncTripContext();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  const fetchExpenses = useCallback(async () => {
    if (!currentUser) return;
    setHistoryLoading(true);
    try {
      const q = query(
        collection(db, 'expenses'),
        where('userId', '==', currentUser.uid),
        orderBy('createdAt', 'desc')
      );
      const snap = await getDocs(q);
      setAllExpenses(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
      console.error('Fetch expenses error:', err);
    } finally {
      setHistoryLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchExpenses();
  }, [userData, fetchExpenses]);

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImage(file);
    setPreview(URL.createObjectURL(file));
    performOCR(file);
  };

  const performOCR = async (file) => {
    setOcrLoading(true);
    try {
      const result = await Tesseract.recognize(file, 'eng');
      const text = result.data.text.toLowerCase();
      const amounts = text.match(/\b\d+\.\d{2}\b/g);
      if (amounts?.length > 0) {
        const nums = amounts.map(Number).filter(n => !isNaN(n) && n > 0);
        if (nums.length > 0) {
          const max = Math.max(...nums);
          setAmount(max.toString());
          toast.info(`Receipt scanned — ₹${max.toFixed(2)} detected`);
        }
      }
    } catch (err) {
      console.error('OCR Error:', err);
    } finally {
      setOcrLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!navigator.onLine) {
      toast.error('You are currently offline. Please check your connection.');
      return;
    }

    // Policy Compliance Enforcement
    if (!compliance.isAllowed) {
      toast.error(compliance.primaryMessage, { title: compliance.badgeText || 'Policy Action Required' });
      if (compliance.actionRequired === 'attach_receipt' && !preview) {
        document.getElementById('receipt-upload')?.click();
      }
      return;
    }

    // Validation for Food Internal timings
    if (category === 'food' && foodType === 'internal') {
      if (!loginTime || !loginTime.trim()) {
        toast.error('Login Time is mandatory for internal food expenses.', { title: 'Required Field' });
        return;
      }
      if (!logoutTime || !logoutTime.trim()) {
        toast.error('Logout Time is mandatory for internal food expenses.', { title: 'Required Field' });
        return;
      }
    }

    setLoading(true);
    try {
      let downloadURL = null;
      if (image) {
        try {
          const compressed = await compressImage(image);
          const storageRef = ref(storage, `receipts/${currentUser.uid}/${Date.now()}_${compressed.name || image.name}`);
          await uploadBytes(storageRef, compressed);
          downloadURL = await getDownloadURL(storageRef);
        } catch (storageErr) {
          console.warn('Firebase storage upload failed, using secure database fallback:', storageErr);
          if (
            storageErr.code === 'storage/quota-exceeded' || 
            storageErr.code === 'storage/unauthorized' || 
            storageErr.message?.includes('quota') ||
            storageErr.message?.includes('exceeded')
          ) {
            // Storage quota reached or denied: fallback to high-efficiency compressed base64 in database
            downloadURL = await compressImageToBase64(image, { maxWidth: 800, maxHeight: 800, quality: 0.60 });
            toast.info('Receipt attached directly to database record (Cloud Storage quota reached).', { title: 'Storage Fallback' });
          } else {
            throw storageErr;
          }
        }
      }

      await addDoc(collection(db, 'expenses'), {
        userId:        currentUser.uid,
        amount:        parseFloat(amount),
        date,
        type:          category,
        description,
        customerName:  customerName.trim(),
        purpose:       purpose.trim(),
        advanceAmount: parseFloat(advanceAmount || 0),
        extraPeople:   category === 'food' ? extraPeople.trim() : '',
        foodType:      category === 'food' ? foodType : null,
        loginTime:     category === 'food' && foodType === 'internal' ? loginTime.trim() : null,
        logoutTime:    category === 'food' && foodType === 'internal' ? logoutTime.trim() : null,
        receiptUrl:    downloadURL,   // null when no image uploaded
        status:        'pending',
        isPolicyFlagged: !compliance.isCompliant,
        policyNotes:   compliance.flags || [],
        createdAt:     serverTimestamp(),
      });

      // Reset form and clear draft
      setAmount('');
      setDescription('');
      setCustomerName('');
      setPurpose('');
      setAdvanceAmount('');
      setExtraPeople('');
      setFoodType('internal');
      setLoginTime('09:00 AM');
      setLogoutTime('06:00 PM');
      setDate(new Date().toISOString().split('T')[0]);
      setCategory('food');
      setImage(null);
      setPreview(null);
      clearDraft();
      fetchExpenses();

      if (compliance.status === 'warning') {
        toast.warning('Expense submitted and queued with admin review flag.', { title: 'Logged with Notice' });
      } else {
        toast.success('Expense logged successfully!', { title: 'Saved' });
      }
    } catch (err) {
      console.error('Upload error:', err);
      if (err.code === 'storage/quota-exceeded') {
        toast.error('Firebase Storage quota exceeded. Please upgrade your Firebase plan or delete older receipts.', { title: 'Storage Limit Reached' });
      } else if (err.code === 'storage/unauthorized') {
        toast.error('Storage permission denied. Please log in again.');
      } else {
        toast.error(`Failed to save expense: ${err.message || 'Unknown error'}`);
      }
    } finally {
      setLoading(false);
    }
  };

  // Filtered expense history
  const filtered = allExpenses.filter(exp => {
    const catMatch = filterCat === 'all' || exp.type === filterCat;
    const q = search.toLowerCase();
    const searchMatch = !q || (exp.description || '').toLowerCase().includes(q) || String(exp.amount).includes(q);
    return catMatch && searchMatch;
  });

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)' }}>
      <div style={{ maxWidth: '600px', margin: '0 auto', padding: '1.5rem', paddingBottom: '6rem', color: 'var(--text-main)' }}>

        <header className="animate-slide-up delay-100" style={{ marginBottom: '1rem' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: '800', marginBottom: '0.25rem' }}>{t('expense_title')}</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Record vouchers and receipts with instant policy verification</p>
        </header>

        {/* Category Picker */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginTop: '2rem' }} className="animate-slide-up delay-150 grid-2-mobile">
          {CATEGORIES.map(cat => (
            <div
              key={cat.id}
              onClick={() => setCategory(cat.id)}
              className={category === cat.id ? "neo-inset" : "neo-raised"}
              style={{
                color: category === cat.id ? 'var(--primary)' : 'var(--text-muted)',
                padding: '1rem 0.5rem',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.6rem',
                cursor: 'pointer',
                transition: 'var(--transition)',
              }}
            >
              <div style={{ transform: category === cat.id ? 'scale(1.1)' : 'scale(1)', transition: 'transform 0.2s' }}>
                {cat.icon}
              </div>
              <span style={{ fontSize: '0.75rem', fontWeight: '800', letterSpacing: '0.02em' }}>{cat.label}</span>
            </div>
          ))}
        </div>

        {/* Entry Form */}
        <section className="neo-raised animate-slide-up delay-200" style={{ marginTop: '2rem', padding: '1.75rem' }}>
          <h2 style={{ fontSize: '1.2rem', fontWeight: '800', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'var(--surface)', boxShadow: 'var(--shadow-raised)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
              <IndianRupee size={20} />
            </div>
            Expense Details
            {draft.amount && !amount && (
              <span className="neo-inset" style={{ marginLeft: 'auto', fontSize: '0.65rem', padding: '2px 8px', color: 'var(--primary)', fontWeight: '700' }}>Draft restored</span>
            )}
          </h2>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ position: 'relative' }}>
              <IndianRupee size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="number"
                step="any"
                placeholder={t('amount')}
                className="input-field"
                style={{ paddingLeft: '2.75rem' }}
                value={amount}
                onChange={e => setAmount(e.target.value)}
                required
              />
              {ocrLoading && (
                <div style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--primary)', fontSize: '0.75rem' }}>
                  <Loader2 size={14} className="animate-spin" /> Scanning...
                </div>
              )}
              {!ocrLoading && amount && image && (
                <div style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--success)' }}>
                  <Scan size={16} />
                </div>
              )}
            </div>

            {/* Instant Policy Compliance Live Banner */}
            {amount > 0 && (
              <PolicyComplianceBanner 
                compliance={compliance}
                onAttachReceipt={() => document.getElementById('receipt-upload')?.click()}
                hasReceipt={Boolean(image || preview)}
              />
            )}

            <div style={{ position: 'relative' }}>
              <Calendar size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="date"
                className="input-field"
                style={{ paddingLeft: '2.75rem' }}
                value={date}
                onChange={e => setDate(e.target.value)}
                required
              />
            </div>

            <textarea
              placeholder={t('expense_desc')}
              className="input-field"
              style={{ minHeight: '80px', paddingTop: '0.75rem' }}
              value={description}
              onChange={e => setDescription(e.target.value)}
              required
            />

            {/* Trip auto-fill banner */}
            {latestTrip?.customerName && (
              <div style={{ padding: '0.6rem 0.85rem', borderRadius: '8px', fontSize: '0.78rem', background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.2)', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '600' }}>
                <span>🔗</span>
                <span>Auto-filled from latest trip: <strong>{latestTrip.customerName}</strong>. You can edit below.</span>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }} className="stack-mobile">
              <input
                type="text"
                placeholder="Customer (Optional)"
                className="input-field"
                value={customerName}
                onChange={e => setCustomerName(e.target.value)}
              />
              <input
                type="text"
                placeholder="Purpose (Optional)"
                className="input-field"
                value={purpose}
                onChange={e => setPurpose(e.target.value)}
              />
              <input
                type="number"
                step="any"
                placeholder="Advance Amount (Optional)"
                className="input-field"
                value={advanceAmount}
                onChange={e => setAdvanceAmount(e.target.value)}
              />
            </div>

            {category === 'food' && (
              <>
                {/* Internal / External Selection */}
                <div style={{ 
                  display: 'flex', 
                  flexDirection: 'column', 
                  gap: '0.65rem', 
                  background: 'var(--surface)', 
                  padding: '1rem', 
                  borderRadius: '14px', 
                  border: '1px solid var(--border-soft)' 
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--text-main)', letterSpacing: '0.02em', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <span>Internal / External</span>
                      <span style={{ color: 'var(--error)' }}>*</span>
                    </label>
                    <span style={{ fontSize: '0.7rem', color: foodType === 'internal' ? 'var(--primary)' : 'var(--text-muted)', fontWeight: '600' }}>
                      {foodType === 'internal' ? 'Login/Logout Times Required' : 'Timings Not Required'}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    <button
                      type="button"
                      onClick={() => setFoodType('internal')}
                      className={foodType === 'internal' ? "neo-inset" : "neo-raised"}
                      style={{
                        padding: '0.75rem 1rem',
                        borderRadius: '12px',
                        border: 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.5rem',
                        fontWeight: '800',
                        fontSize: '0.85rem',
                        color: foodType === 'internal' ? 'var(--primary)' : 'var(--text-muted)',
                        transition: 'var(--transition)'
                      }}
                    >
                      <Building size={16} />
                      Internal
                    </button>
                    <button
                      type="button"
                      onClick={() => setFoodType('external')}
                      className={foodType === 'external' ? "neo-inset" : "neo-raised"}
                      style={{
                        padding: '0.75rem 1rem',
                        borderRadius: '12px',
                        border: 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.5rem',
                        fontWeight: '800',
                        fontSize: '0.85rem',
                        color: foodType === 'external' ? 'var(--primary)' : 'var(--text-muted)',
                        transition: 'var(--transition)'
                      }}
                    >
                      <Globe size={16} />
                      External
                    </button>
                  </div>

                  {/* If Internal: Login Time & Logout Time are Mandatory (12-hour cycle with AM / PM) */}
                  {foodType === 'internal' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginTop: '0.35rem' }} className="stack-mobile">
                      <TimePicker12
                        label="Login Time"
                        value={loginTime}
                        onChange={setLoginTime}
                        required={foodType === 'internal'}
                        defaultHour="09"
                        defaultMinute="00"
                        defaultPeriod="AM"
                      />
                      <TimePicker12
                        label="Logout Time"
                        value={logoutTime}
                        onChange={setLogoutTime}
                        required={foodType === 'internal'}
                        defaultHour="06"
                        defaultMinute="00"
                        defaultPeriod="PM"
                      />
                    </div>
                  )}
                </div>

                <input
                  type="text"
                  placeholder="Extra People / Attendees (Optional)"
                  className="input-field"
                  value={extraPeople}
                  onChange={e => setExtraPeople(e.target.value)}
                />
              </>
            )}

            {!preview ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }} className="stack-mobile">
                <UploadBox 
                  id="receipt-upload" 
                  label={compliance?.actionRequired === 'attach_receipt' ? "Upload Receipt (Required)" : "Upload (Optional)"} 
                  icon={<ImagePlus size={26} color={compliance?.actionRequired === 'attach_receipt' ? "var(--error)" : "var(--primary)"} />} 
                  isRequired={compliance?.actionRequired === 'attach_receipt'}
                  onChange={handleImageChange} 
                />
                <UploadBox 
                  id="receipt-camera" 
                  label={compliance?.actionRequired === 'attach_receipt' ? "Camera (Required)" : "Camera (Optional)"} 
                  icon={<Camera size={26} color={compliance?.actionRequired === 'attach_receipt' ? "var(--error)" : "var(--primary)"} />} 
                  isRequired={compliance?.actionRequired === 'attach_receipt'}
                  onChange={handleImageChange} 
                  capture="environment" 
                />
              </div>
            ) : (
              <div className="neo-inset" style={{ padding: '4px', borderRadius: 'var(--radius-md)' }}>
                <div
                  style={{ borderRadius: 'calc(var(--radius-md) - 4px)', height: '140px', background: `url(${preview}) center/cover no-repeat`, position: 'relative', cursor: 'pointer', overflow: 'hidden' }}
                  onClick={() => { setImage(null); setPreview(null); }}
                >
                  <div style={{ position: 'absolute', inset: 0, background: 'rgba(99,102,241,0.2)', backdropFilter: 'blur(2px)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                    <CheckCircle size={32} color="white" style={{ marginBottom: '0.5rem', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.2))' }} />
                    <p style={{ color: '#fff', fontSize: '0.85rem', fontWeight: '700' }}>Tap to clear attachment</p>
                  </div>
                </div>
              </div>
            )}

            <button 
              type="submit" 
              className="btn-primary" 
              disabled={loading || (amount > 0 && !compliance.isAllowed)} 
              style={{ 
                marginTop: '1rem', 
                background: (amount > 0 && !compliance.isAllowed) ? 'var(--surface)' : 'var(--primary)', 
                color: (amount > 0 && !compliance.isAllowed) ? 'var(--text-muted)' : 'white', 
                border: 'none', 
                boxShadow: (amount > 0 && !compliance.isAllowed) ? 'none' : '0 10px 20px -5px rgba(99,102,241,0.4)',
                cursor: (amount > 0 && !compliance.isAllowed) ? 'not-allowed' : 'pointer'
              }}
            >
              {loading ? <><Loader2 className="animate-spin" size={18} /> {t('loading')}</> : (amount > 0 && !compliance.isAllowed) ? 'Policy Action Required to Submit' : t('submit')}
            </button>
          </form>
        </section>

        {/* History */}
        <section className="animate-slide-up delay-300" style={{ marginTop: '2.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ fontSize: '1.25rem' }}>{t('expense_title')}</h2>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{filtered.length} records</span>
          </div>

          {/* Search + filter bar */}
          <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: 1, minWidth: '160px' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                placeholder="Search expenses..."
                className="input-field"
                style={{ paddingLeft: '2.25rem', paddingRight: searchRaw ? '2.25rem' : '1rem', fontSize: '0.875rem', padding: '0.6rem 1rem 0.6rem 2.25rem' }}
                value={searchRaw}
                onChange={e => setSearchRaw(e.target.value)}
              />
              {searchRaw && (
                <button onClick={() => setSearchRaw('')} style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex' }}>
                  <X size={14} />
                </button>
              )}
            </div>
            <select
              className="input-field"
              style={{ width: 'auto', padding: '0.6rem 1rem', fontSize: '0.875rem' }}
              value={filterCat}
              onChange={e => setFilterCat(e.target.value)}
            >
              <option value="all">All Categories</option>
              {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {historyLoading ? (
              <SkeletonLoader type="list" count={4} />
            ) : filtered.length === 0 ? (
              <div className="neo-raised" style={{ textAlign: 'center', padding: '4rem 1rem' }}>
                <Utensils size={48} color="var(--text-muted)" style={{ marginBottom: '1.5rem', opacity: 0.2 }} />
                <p style={{ color: 'var(--text-muted)', fontWeight: '500' }}>{t('expense_no_items')}</p>
              </div>
            ) : (
              filtered.map((exp, index) => {
                const CatIcon = CAT_ICONS[exp.type] || Utensils;
                return (
                  <div key={exp.id} className="neo-raised animate-slide-in-right" style={{ animationDelay: `${(index + 3) * 60}ms`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div className="neo-inset" style={{ width: '42px', height: '42px', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <CatIcon size={18} />
                      </div>
                      <div>
                        <h3 style={{ fontSize: '1.05rem', fontWeight: '800' }}>₹{exp.amount}</h3>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: '500' }}>
                          {exp.description || 'No description'}
                          {(exp.customerName || exp.purpose) && ` · ${[exp.customerName, exp.purpose].filter(Boolean).join(' / ')}`}
                        </p>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '4px', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', opacity: 0.8 }}>{exp.date}</span>
                          {exp.isPolicyFlagged && (exp.status === 'pending' || !exp.status) && (
                            <span style={{ fontSize: '0.65rem', fontWeight: '800', background: 'rgba(245,158,11,0.15)', color: 'var(--warning)', padding: '1px 6px', borderRadius: '4px' }}>
                              ⚠️ Review Flagged
                            </span>
                          )}
                        </div>
                        {exp.type === 'food' && exp.foodType && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                            <span style={{ 
                              fontSize: '0.65rem', 
                              fontWeight: '800', 
                              background: exp.foodType === 'internal' ? 'rgba(99,102,241,0.12)' : 'rgba(16,185,129,0.12)', 
                              color: exp.foodType === 'internal' ? 'var(--primary)' : 'var(--success)', 
                              padding: '1px 6px', 
                              borderRadius: '4px',
                              textTransform: 'uppercase',
                              letterSpacing: '0.03em'
                            }}>
                              {exp.foodType}
                            </span>
                            {exp.foodType === 'internal' && exp.loginTime && exp.logoutTime && (
                              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '3px', fontWeight: '600' }}>
                                🕒 {exp.loginTime} – {exp.logoutTime}
                              </span>
                            )}
                          </div>
                        )}
                        {exp.extraPeople && (
                          <p style={{ fontSize: '0.75rem', color: 'var(--primary)', marginTop: '2.5px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '3px' }}>
                            👥 Extra People: {exp.extraPeople}
                          </p>
                        )}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <span className="neo-inset" style={{ fontSize: '0.65rem', padding: '2px 8px', color: 'var(--primary)', fontWeight: '700', textTransform: 'uppercase' }}>{exp.status || 'pending'}</span>
                      {exp.receiptUrl && (
                        <div className="neo-inset" style={{ padding: '3px', borderRadius: '10px' }}>
                          <div
                            style={{ width: '42px', height: '42px', borderRadius: '8px', background: `url(${exp.receiptUrl}) center/cover`, cursor: 'pointer', flexShrink: 0 }}
                            onClick={() => openReceipt(exp.receiptUrl)}
                            title="View Receipt"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

const UploadBox = ({ id, label, icon, onChange, capture, isRequired = false }) => (
  <div
    onClick={() => document.getElementById(id).click()}
    className="neo-inset"
    style={{ 
      height: '110px', 
      display: 'flex', 
      flexDirection: 'column', 
      alignItems: 'center', 
      justifyContent: 'center', 
      cursor: 'pointer', 
      transition: 'var(--transition)',
      border: isRequired ? '1.5px dashed var(--error)' : '1px solid transparent',
      background: isRequired ? 'rgba(239, 68, 68, 0.04)' : 'var(--surface)'
    }}
  >
    <input id={id} type="file" accept="image/*" capture={capture} onChange={onChange} style={{ display: 'none' }} />
    <div style={{ marginBottom: '0.6rem' }}>{icon}</div>
    <p style={{ color: isRequired ? 'var(--error)' : 'var(--text-muted)', fontSize: '0.82rem', fontWeight: '700' }}>{label}</p>
  </div>
);

export default Expenses;
