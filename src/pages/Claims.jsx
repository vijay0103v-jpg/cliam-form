import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useLang } from '../contexts/LangContext';
import { 
  db, 
  collection, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  deleteDoc,
  runTransaction,
  storage, 
  ref, 
  uploadBytes, 
  getDownloadURL,
  updateDoc,
  doc,
  addDoc,
  serverTimestamp,
  getDoc,
  writeBatch,
} from '../services/firebase';
import { generateClaimPDF } from '../services/pdfService';
import { compressImage, compressImageToBase64, openReceipt } from '../services/imageService';
import SkeletonLoader from '../components/SkeletonLoader';
import { 
  FileCheck, 
  History, 
  CheckCircle2, 
  XCircle, 
  MapPin, 
  Utensils, 
  TrendingUp,
  AlertCircle,
  Download,
  MessageSquare,
  Info,
  Eye,
  Loader2,
  CalendarClock,
  Trash2,
  Paperclip,
  Building,
  Navigation
} from 'lucide-react';

const Claims = () => {
  const { userData, currentUser } = useAuth();
  const { toast } = useToast();
  const { t } = useLang();
  const [trips, setTrips] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [claims, setClaims] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchLoading, setFetchLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [approvalReason, setApprovalReason] = useState('');
  const [approvalAttachment, setApprovalAttachment] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const fetchClaims = useCallback(async () => {
    if (!currentUser?.uid) return;
    setFetchLoading(true);
    try {
      const q = query(
        collection(db, 'claims'),
        where('userId', '==', currentUser.uid),
        orderBy('createdAt', 'desc')
      );
      const snapshot = await getDocs(q);
      setClaims(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
      console.error('Fetch claims error:', err);
    } finally {
      setFetchLoading(false);
    }
  }, [currentUser?.uid]);

  const fetchData = useCallback(async () => {
    if (!currentUser?.uid) return;
    setLoading(true);
    try {
      const [tripsSnap, expSnap, reqSnap] = await Promise.all([
        getDocs(query(
          collection(db, 'trips'),
          where('userId', '==', currentUser.uid),
          where('status', '==', 'completed')
        )),
        getDocs(query(
          collection(db, 'expenses'),
          where('userId', '==', currentUser.uid),
          where('status', '==', 'pending')
        )),
        getDocs(query(
          collection(db, 'approvalRequests'),
          where('userId', '==', currentUser.uid),
          where('isUsed', '==', false)
        )),
      ]);
      setTrips(tripsSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      setExpenses(expSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      setRequests(reqSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      await fetchClaims();
    } catch (err) {
      console.error('Fetch data error:', err);
      toast.error('Failed to load your claim data.');
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.uid, fetchClaims]);

  useEffect(() => {
    if (currentUser?.uid) fetchData();
  }, [currentUser?.uid, fetchData]);

  // ── Totals & Date Range ──────────────────────────────────────────────────────────────────
  const mileageTotal     = trips.reduce((s, t) => s + (t.amount || 0), 0);
  const otherTravelTotal = trips.reduce((s, t) => s + (t.type === 'outstation' ? 0 : (t.otherExpenses || 0)), 0);
  const foodTotal        = expenses.reduce((s, e) => (!e.type || e.type === 'food') ? s + (e.amount || 0) : s, 0);
  const manualVoucher    = expenses.reduce((s, e) => (e.type && e.type !== 'food') ? s + (e.amount || 0) : s, 0);
  const advances = [];
  trips.forEach(t => {
    const amt = Number(t.advanceAmount) || 0;
    if (amt > 0) advances.push({ amt, customer: t.customerName || '', purpose: t.purpose || '' });
  });
  expenses.forEach(e => {
    const amt = Number(e.advanceAmount) || 0;
    if (amt > 0) advances.push({ amt, customer: e.customerName || '', purpose: e.purpose || '' });
  });
  const uniqueAdvances = Array.from(new Set(advances.map(a => JSON.stringify(a)))).map(s => JSON.parse(s));
  const advanceTotal = uniqueAdvances.reduce((s, a) => s + a.amt, 0);
  const grossTotal       = mileageTotal + otherTravelTotal + foodTotal + manualVoucher;
  const netBalance       = advanceTotal - grossTotal;

  const allDates = [
    ...trips.map(t => new Date(t.tripDate)),
    ...expenses.map(e => new Date(e.date))
  ].filter(d => !isNaN(d.valueOf())).sort((a,b) => a - b);
  
  let daysDifference = 0;
  let minDateStr = '';
  let maxDateStr = '';
  
  if (allDates.length > 0) {
    const minDate = allDates[0];
    const maxDate = allDates[allDates.length - 1];
    minDateStr = minDate.toISOString().split('T')[0];
    maxDateStr = maxDate.toISOString().split('T')[0];
    const diffTime = Math.abs(maxDate - minDate);
    daysDifference = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
  }

  const hasValidException = requests.some(r => 
    r.status === 'approved' && 
    r.startDate <= minDateStr && 
    r.endDate >= maxDateStr
  );

  const limitExceeded = daysDifference > 7 && !hasValidException;
  const hasPendingRequest = requests.some(r => r.status === 'pending');

  const handleRequestApproval = async () => {
    if (!approvalReason.trim() || approvalReason.trim().length < 10) {
      toast.error('Please provide a detailed reason (minimum 10 characters).');
      return;
    }
    setSubmitting(true);
    try {
      let attachmentUrl = null;

      // 1. Upload to Firebase Storage if attachment exists (with compression & database fallback)
      if (approvalAttachment) {
        try {
          const compressed = await compressImage(approvalAttachment);
          const timestamp = Date.now();
          const fileName = `exception_${currentUser.uid}_${timestamp}`;
          const storagePath = `exceptions/${currentUser.uid}/${fileName}`;
          const storageRef = ref(storage, storagePath);
          
          const uploadResult = await uploadBytes(storageRef, compressed);
          attachmentUrl = await getDownloadURL(uploadResult.ref);
        } catch (storageErr) {
          console.warn('Exception attachment storage failed, using fallback:', storageErr);
          if (
            storageErr.code === 'storage/quota-exceeded' || 
            storageErr.code === 'storage/unauthorized' ||
            storageErr.message?.includes('quota') ||
            storageErr.message?.includes('exceeded')
          ) {
            attachmentUrl = await compressImageToBase64(approvalAttachment, { maxWidth: 800, maxHeight: 800, quality: 0.60 });
          } else {
            throw storageErr;
          }
        }
      }

      // 2. Save to Firestore
      await addDoc(collection(db, 'approvalRequests'), {
        userId: currentUser.uid,
        userName: userData.name,
        startDate: minDateStr,
        endDate: maxDateStr,
        totalDays: daysDifference,
        reason: approvalReason,
        attachment: attachmentUrl, // Now storing the download URL
        status: 'pending',
        isUsed: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      
      toast.success('Approval request sent successfully.');
      setShowApprovalModal(false);
      setApprovalReason('');
      setApprovalAttachment(null);
      fetchData();
    } catch (err) {
      console.error('Send approval request error:', err);
      if (err.code === 'storage/quota-exceeded') {
        toast.error('Firebase Storage quota exceeded. Please upgrade your Firebase plan or delete older files.', { title: 'Storage Limit Reached' });
      } else if (err.code === 'storage/unauthorized') {
        toast.error('Storage permission denied. Please log in again.');
      } else {
        toast.error(`Failed to send approval request: ${err.message || 'Unknown error'}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelRequest = async (requestId) => {
    try {
      await deleteDoc(doc(db, 'approvalRequests', requestId));
      setRequests(prev => prev.filter(req => req.id !== requestId));
      toast.success('Request cancelled successfully.');
    } catch (err) {
      console.error(err);
      toast.error('Failed to cancel request.');
    }
  };

  const handleDeleteItem = async (type, id) => {
    if (!window.confirm(`Are you sure you want to delete this ${type}? This action cannot be undone.`)) return;
    try {
      await deleteDoc(doc(db, type === 'trip' ? 'trips' : 'expenses', id));
      if (type === 'trip') {
        setTrips(prev => prev.filter(t => t.id !== id));
      } else {
        setExpenses(prev => prev.filter(e => e.id !== id));
      }
      toast.success(`${type === 'trip' ? 'Trip' : 'Expense'} deleted successfully.`);
    } catch (err) {
      console.error(err);
      toast.error(`Failed to delete ${type}.`);
    }
  };

  const handleCancelClaim = async (claim) => {
    if (!window.confirm("Are you sure you want to cancel this claim? Your trips and expenses will be returned to your pending list.")) return;
    
    try {
      const batch = writeBatch(db);
      
      // Delete the claim
      batch.delete(doc(db, 'claims', claim.id));
      
      // Update trips to 'completed'
      (claim.tripIds || []).forEach(id => {
        batch.update(doc(db, 'trips', id), { status: 'completed', claimId: null });
      });
      
      // Update expenses to 'pending'
      (claim.expenseIds || []).forEach(id => {
        batch.update(doc(db, 'expenses', id), { status: 'pending', claimId: null });
      });
      
      // If it used an exception, mark it unused
      if (claim.exceptionId) {
        batch.update(doc(db, 'approvalRequests', claim.exceptionId), { isUsed: false });
      }
      
      await batch.commit();
      
      toast.success('Claim cancelled successfully.');
      fetchData(); // Refresh data
    } catch (err) {
      console.error("Cancel claim error", err);
      toast.error('Failed to cancel claim.');
    }
  };

  const handleAttachmentChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    // Validate file size (2MB limit)
    if (file.size > 2 * 1024 * 1024) {
      toast.error('File size must be under 2MB.');
      e.target.value = null; // Reset input
      return;
    }

    // Store the raw File object for later upload
    setApprovalAttachment(file);
  };

  // ── Submit claim (atomic batch write) ──────────────────────────────────────
  const confirmSubmitClaim = async () => {
    setShowConfirmModal(false);

    if (!currentUser) {
      toast.error('You must be logged in to submit a claim.');
      return;
    }

    if (trips.length === 0 && expenses.length === 0) {
      toast.warning('You have no pending trips or expenses to submit.');
      return;
    }

    if (daysDifference > 7 && !hasValidException) {
      toast.error('Claim period exceeds 7 days. Please request an exception approval first.', { title: 'Exception Required' });
      return;
    }

    setSubmitting(true);
    try {
      const isSuspicious = trips.some(t => Boolean(t.isSuspicious));
      const validTripIds = trips.map(t => t.id).filter(Boolean);
      const validExpenseIds = expenses.map(e => e.id).filter(Boolean);
      const empName = userData?.name || currentUser?.displayName || 'Employee';
      const empId = userData?.employeeId || '';

      // Atomic batch: create claim + mark all selected trips/expenses as claimed
      const batch = writeBatch(db);

      let usedExceptionId = null;
      if (daysDifference > 7 && hasValidException) {
        const exception = requests.find(r => r.status === 'approved' && r.startDate <= minDateStr && r.endDate >= maxDateStr);
        if (exception) {
          usedExceptionId = exception.id;
          batch.update(doc(db, 'approvalRequests', exception.id), { 
            isUsed: true,
            updatedAt: serverTimestamp()
          });
        }
      }

      // Create new claim (supports submitting N number of claims)
      const claimRef = doc(collection(db, 'claims'));
      batch.set(claimRef, {
        userId:             currentUser.uid,
        userName:           empName,
        employeeId:         empId,
        tripIds:            validTripIds,
        expenseIds:         validExpenseIds,
        tripTotal:          Number(mileageTotal + otherTravelTotal) || 0,
        expenseTotal:       Number(foodTotal + manualVoucher) || 0,
        foodTotal:          Number(foodTotal) || 0,
        manualVoucherTotal: Number(manualVoucher) || 0,
        advanceTotal:       Number(advanceTotal) || 0,
        grandTotal:         Number(grossTotal) || 0,
        isSuspicious:       Boolean(isSuspicious),
        exceptionId:        usedExceptionId || null,
        status:             'pending',
        createdAt:          serverTimestamp(),
      });



      validTripIds.forEach(id => {
        batch.update(doc(db, 'trips', id), { status: 'claimed', claimId: claimRef.id });
      });
      validExpenseIds.forEach(id => {
        batch.update(doc(db, 'expenses', id), { status: 'claimed', claimId: claimRef.id });
      });

      await batch.commit();

      toast.success('Claim submitted successfully and sent to admin for review.', { title: 'Claim Submitted' });
      fetchData();
    } catch (err) {
      console.error('Submission error:', err);
      toast.error(`Failed to submit claim: ${err.message || 'Unknown error'}`, { title: 'Submission Failed' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownload = async (claim) => {
    try {
      const [tripsSnap, expSnap] = await Promise.all([
        Promise.all((claim.tripIds || []).map(id => getDoc(doc(db, 'trips', id)))),
        Promise.all((claim.expenseIds || []).map(id => getDoc(doc(db, 'expenses', id)))),
      ]);
      const tripsData = tripsSnap.filter(s => s.exists()).map(s => ({ id: s.id, ...s.data() }));
      const expData   = expSnap.filter(s => s.exists()).map(s => ({ id: s.id, ...s.data() }));
      await generateClaimPDF(claim, userData, tripsData, expData);
    } catch (err) {
      console.error('PDF Error:', err);
      toast.error('Failed to generate PDF.');
    }
  };

  const handlePreviewPDF = async () => {
    setPreviewLoading(true);
    try {
      const dummyClaim = {
        id: 'DRAFT',
        userId: currentUser.uid,
        userName: userData.name,
        employeeId: userData.employeeId,
        advanceTotal,
        grandTotal: grossTotal,
        createdAt: { toDate: () => new Date() },
        status: 'pending'
      };
      const blobUrl = await generateClaimPDF(dummyClaim, userData, trips, expenses, true);
      setPreviewUrl(blobUrl);
    } catch (err) {
      console.error('Preview PDF Error:', err);
      toast.error('Failed to generate preview.');
    } finally {
      setPreviewLoading(false);
    }
  };

  // ── Loading state ────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={{ minHeight: '100vh', position: 'relative' }}>
        <div className="bg-overlay" />
        <div style={{ maxWidth: '600px', margin: '0 auto', padding: '1.5rem', paddingBottom: '6rem', position: 'relative', zIndex: 1 }}>
          <div style={{ height: '60px', marginBottom: '2rem' }} className="skeleton-line" />
          <SkeletonLoader type="card" />
          <br />
          <SkeletonLoader type="list" count={3} />
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)' }}>
      <div style={{ maxWidth: '600px', margin: '0 auto', padding: '1.5rem', paddingBottom: '6rem', color: 'var(--text-main)' }}>

        <header className="animate-slide-up delay-100" style={{ marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: '800', marginBottom: '0.25rem' }}>{t('claims_title')}</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Manage and track your official submissions</p>
        </header>

        {/* ── Pending Submission Draft ── */}
        {(trips.length > 0 || expenses.length > 0) && (
          <section className="neo-raised animate-slide-up delay-200" style={{ marginBottom: '2.5rem', padding: '1.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: '1.5rem' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'var(--surface)', boxShadow: 'var(--shadow-raised)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
                <TrendingUp size={22} />
              </div>
              <h2 style={{ fontSize: '1.3rem', fontWeight: '800' }}>Pending Submission</h2>
              <span className="neo-inset" style={{ marginLeft: 'auto', padding: '4px 12px', fontSize: '0.75rem', color: 'var(--primary)', fontWeight: '700' }}>
                {trips.length} trips · {expenses.length} expenses
              </span>
            </div>

            {/* Line items */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '1.5rem' }}>
              <LineItem icon={<MapPin size={14} />} label="Mileage Reimbursement" value={mileageTotal} />
              {otherTravelTotal > 0 && <LineItem icon={<MapPin size={14} />} label="Tolls & Trip Extras" value={otherTravelTotal} />}
              <LineItem icon={<Utensils size={14} />} label="Food & Subsistence" value={foodTotal} />
              {manualVoucher > 0 && <LineItem icon={<History size={14} />} label="Other Vouchers" value={manualVoucher} />}
              {advanceTotal > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#fbbf24', fontSize: '0.9rem' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><AlertCircle size={14} /> Advance (Deducted)</span>
                  <span>- ₹{advanceTotal.toFixed(2)}</span>
                </div>
              )}
              <div style={{ height: '2px', background: 'var(--bg-dark)', boxShadow: 'var(--shadow-inset)', margin: '0.5rem 0', borderRadius: '1px' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: '800', fontSize: '1.25rem', marginTop: '0.5rem' }}>
                <span>
                  {netBalance > 0 ? 'Remaining Advance' : netBalance < 0 ? 'Reimbursement Due' : 'Balance Settled'}
                </span>
                <span style={{ color: netBalance > 0 ? 'var(--success)' : netBalance < 0 ? 'var(--error)' : 'var(--text-muted)' }}>
                  {netBalance < 0 ? '- ' : ''}₹{Math.abs(netBalance).toFixed(2)}
                </span>
              </div>
            </div>

            {/* Trip breakdown */}
            {trips.length > 0 && (
              <CollapsibleList label="Trip Breakdown" items={trips} renderItem={(trip) => (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                    <div style={{ fontSize: '1rem', opacity: 0.8, color: 'var(--primary)', display: 'flex', alignItems: 'center' }}>
                      {trip.type === 'outstation' ? <Building size={16} /> : <Navigation size={16} />}
                    </div>
                    <div>
                      <p style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--primary)', marginBottom: '0.1rem' }}>
                        {trip.customerName || 'N/A'}
                      </p>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {trip.type === 'outstation'
                          ? `Outstation (${trip.transportMode ? (trip.transportMode.charAt(0).toUpperCase() + trip.transportMode.slice(1)) : 'Other'}) · ${trip.startDate} to ${trip.endDate}`
                          : `${trip.distance?.toFixed(1) || 0} km · ${trip.tripDate || 'N/A'}`}
                      </p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ fontWeight: '700', fontSize: '0.9rem' }}>
                      ₹{trip.type === 'outstation' 
                        ? (trip.amount || 0).toFixed(2) 
                        : ((trip.amount || 0) + (trip.otherExpenses || 0)).toFixed(2)}
                    </span>
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleDeleteItem('trip', trip.id); }}
                      style={{ background: 'transparent', border: 'none', color: 'var(--error)', padding: '4px', cursor: 'pointer', opacity: 0.6 }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              )} />
            )}

            {/* Expense breakdown */}
            {expenses.length > 0 && (
              <CollapsibleList label="Vouchers & Expenses" items={expenses} renderItem={(exp) => (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <p style={{ fontSize: '0.85rem', fontWeight: '600' }}>
                      {exp.description || 'No Description'}
                      {(exp.customerName || exp.purpose) && ` (${[exp.customerName, exp.purpose].filter(Boolean).join(' / ')})`}
                    </p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                      {exp.type || 'food'} · {exp.date}
                      {exp.foodType && ` · ${exp.foodType.toUpperCase()}`}
                      {exp.foodType === 'internal' && exp.loginTime && exp.logoutTime && ` (${exp.loginTime} - ${exp.logoutTime})`}
                      {exp.extraPeople && ` · 👥 ${exp.extraPeople}`}
                    </p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ fontWeight: '700', fontSize: '0.9rem' }}>₹{(exp.amount || 0).toFixed(2)}</span>
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleDeleteItem('expense', exp.id); }}
                      style={{ background: 'transparent', border: 'none', color: 'var(--error)', padding: '4px', cursor: 'pointer', opacity: 0.6 }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              )} />
            )}

            {limitExceeded && (
              <div className="neo-raised" style={{ padding: '1.25rem', marginBottom: '1.5rem', background: hasPendingRequest ? 'rgba(251, 191, 36, 0.05)' : 'rgba(239, 68, 68, 0.05)', border: hasPendingRequest ? '1px solid var(--warning)' : '1px solid var(--error)' }}>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
                  {hasPendingRequest ? <CalendarClock color="var(--warning)" size={24} style={{ flexShrink: 0, marginTop: '2px' }} /> : <AlertCircle color="var(--error)" size={24} style={{ flexShrink: 0, marginTop: '2px' }} />}
                  <div>
                    <h3 style={{ color: hasPendingRequest ? 'var(--warning)' : 'var(--error)', fontWeight: '800', marginBottom: '0.4rem', fontSize: '1.05rem' }}>
                      {hasPendingRequest ? 'Exception Request Pending' : 'Claim Period Exceeded'}
                    </h3>
                    <p style={{ color: 'var(--text-main)', fontSize: '0.9rem', marginBottom: '1rem', lineHeight: '1.5' }}>
                      {hasPendingRequest 
                        ? `Your request to submit a ${daysDifference}-day claim is currently being reviewed by an admin. You will be able to submit once it is approved.`
                        : `You can only submit claims for up to 7 days at a time. The current selection spans ${daysDifference} days (${minDateStr} to ${maxDateStr}). For extended periods, please request admin approval.`
                      }
                    </p>
                    {!hasPendingRequest && (
                      <button 
                        className="btn-primary" 
                        style={{ padding: '0.6rem 1.25rem', fontSize: '0.85rem' }}
                        onClick={() => setShowApprovalModal(true)}
                      >
                        Request Approval
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Existing Active Requests */}
            {requests.length > 0 && (
              <div className="neo-inset" style={{ padding: '1.25rem', borderRadius: '16px', marginBottom: '1.5rem' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: '800', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <CalendarClock size={18} color="var(--primary)" /> Exception Requests
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {requests.map(req => (
                    <div key={req.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem', paddingBottom: '0.75rem', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <div>
                        <p style={{ fontWeight: '700', marginBottom: '0.2rem' }}>{req.startDate} to {req.endDate}</p>
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginBottom: '0.4rem' }}>{req.reason}</p>
                        {req.adminRemarks && (
                          <div style={{ background: 'rgba(255,255,255,0.05)', padding: '0.5rem', borderRadius: '6px', fontSize: '0.7rem', color: 'var(--text-main)', display: 'flex', gap: '0.4rem', alignItems: 'flex-start' }}>
                            <MessageSquare size={12} style={{ color: 'var(--primary)', marginTop: '1px', flexShrink: 0 }} />
                            <span><strong style={{ opacity: 0.8 }}>Admin Remarks:</strong> {req.adminRemarks}</span>
                          </div>
                        )}
                        {req.attachment && (
                          <a href={req.attachment} onClick={(e) => { e.preventDefault(); openReceipt(req.attachment); }} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.7rem', color: 'var(--primary)', marginTop: '0.5rem', textDecoration: 'none', cursor: 'pointer' }}>
                            <Paperclip size={12}/> View Attachment
                          </a>
                        )}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem' }}>
                        <span style={{ 
                          padding: '4px 10px', borderRadius: '8px', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', flexShrink: 0,
                          background: req.status === 'approved' ? 'rgba(34, 197, 94, 0.15)' : req.status === 'rejected' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(251, 191, 36, 0.15)',
                          color: req.status === 'approved' ? 'var(--success)' : req.status === 'rejected' ? 'var(--error)' : 'var(--warning)'
                        }}>
                          {req.status}
                        </span>
                        {(req.status === 'pending' || req.status === 'rejected') && (
                          <button 
                            onClick={() => handleCancelRequest(req.id)}
                            style={{ background: 'transparent', border: 'none', color: 'var(--error)', fontSize: '0.7rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', opacity: 0.8, marginTop: '0.4rem' }}
                          >
                            <Trash2 size={12} /> {req.status === 'pending' ? 'Cancel' : 'Delete'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
              <button
                onClick={handlePreviewPDF}
                disabled={previewLoading || submitting}
                className="btn-primary"
                style={{ flex: 1, padding: '1rem', color: 'var(--text-muted)' }}
              >
                {previewLoading ? <Loader2 size={18} className="animate-spin" /> : <Eye size={18} />} Preview
              </button>
              <button
                onClick={() => { if (grossTotal === 0) { toast.warning('Nothing to claim.'); return; } setShowConfirmModal(true); }}
                disabled={submitting || previewLoading}
                className="btn-primary"
                style={{ flex: 1.5, padding: '1rem', background: 'var(--primary)', color: 'white', border: 'none', boxShadow: '0 10px 20px -5px rgba(99,102,241,0.4)' }}
              >
                {submitting ? t('loading') : <><FileCheck size={18} /> {t('claims_new')}</>}
              </button>
            </div>
          </section>
        )}

        {/* ── Past Claims History ── */}
        <section className="animate-slide-up delay-300">
          <h2 style={{ fontSize: '1.25rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <History size={20} color="var(--primary)" /> {t('claims_history')}
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {fetchLoading ? (
              <SkeletonLoader type="list" count={3} />
            ) : claims.length === 0 ? (
              <div className="neo-raised" style={{ textAlign: 'center', padding: '4rem 1rem' }}>
                <History size={48} color="var(--text-muted)" style={{ marginBottom: '1.5rem', opacity: 0.2 }} />
                <p style={{ color: 'var(--text-muted)', fontWeight: '500' }}>{t('claims_no_items')}</p>
              </div>
            ) : (
              claims.map((claim, index) => (
                <div key={claim.id} className="neo-raised animate-slide-in-right" style={{ animationDelay: `${(index + 4) * 100}ms`, padding: '1.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: '800', fontSize: '1.15rem' }}>₹{(claim.grandTotal || 0).toFixed(2)}</span>
                        <span className="neo-inset" style={{ 
                          fontSize: '0.7rem', 
                          padding: '3px 10px', 
                          color: claim.status === 'paid' ? 'var(--success)' : claim.status === 'approved' ? '#6366f1' : claim.status === 'rejected' ? 'var(--error)' : '#f59e0b', 
                          fontWeight: '700', 
                          textTransform: 'uppercase', 
                          letterSpacing: '0.05em' 
                        }}>
                          {claim.status === 'approved' ? t('status_approved') : claim.status === 'paid' ? t('status_paid') : claim.status === 'pending' ? t('status_pending') : claim.status === 'rejected' ? t('status_rejected') : claim.status}
                        </span>
                        {claim.isSuspicious && (
                          <span className="neo-inset" style={{ fontSize: '0.65rem', color: 'var(--warning)', padding: '3px 10px', fontWeight: '800' }}>
                            ⚠ Flagged
                          </span>
                        )}
                      </div>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: '500' }}>
                        {t('claims_submitted')}: {claim.createdAt?.toDate ? claim.createdAt.toDate().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Processing...'}
                      </p>
                      {claim.status === 'paid' && claim.paidAt && (
                        <p style={{ fontSize: '0.8rem', color: 'var(--success)', fontWeight: '700', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <CheckCircle2 size={12} /> {t('claims_reimbursed')}: {claim.paidAt.toDate ? claim.paidAt.toDate().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : new Date(claim.paidAt.seconds * 1000).toLocaleDateString('en-IN')}
                        </p>
                      )}
                      {/* Admin comment */}
                      {claim.comment && (
                        <div className="neo-inset" style={{ marginTop: '1rem', padding: '0.8rem 1rem', borderRadius: '12px' }}>
                          <p style={{ fontSize: '0.8rem', display: 'flex', gap: '0.5rem', alignItems: 'flex-start', color: claim.status === 'rejected' ? 'var(--error)' : 'var(--text-main)', lineHeight: '1.4' }}>
                            <MessageSquare size={14} style={{ flexShrink: 0, marginTop: '2px', color: 'var(--primary)' }} />
                            <span>{claim.comment}</span>
                          </p>
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => handleDownload(claim)}
                      className="btn-primary"
                      style={{ padding: '0.75rem', borderRadius: '12px', flexShrink: 0, marginLeft: '1rem' }}
                      title="Download PDF"
                    >
                      <Download size={18} />
                    </button>
                    {claim.status === 'pending' && (
                      <button
                        onClick={() => handleCancelClaim(claim)}
                        className="neo-raised"
                        style={{ padding: '0.75rem', borderRadius: '12px', flexShrink: 0, marginLeft: '0.5rem', background: 'var(--surface)', color: 'var(--error)', border: 'none', cursor: 'pointer' }}
                        title="Cancel Claim"
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* ── Approval Request Modal ── */}
        {showApprovalModal && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(232, 234, 240, 0.8)', backdropFilter: 'blur(12px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
            <div className="neo-raised animate-zoom-in" style={{ width: '100%', maxWidth: '400px', padding: '2rem' }}>
              <h3 style={{ fontSize: '1.3rem', fontWeight: '800', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <CalendarClock color="var(--primary)" /> Request Extension
              </h3>
              
              <div style={{ marginBottom: '1.2rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>Employee Name</label>
                <div className="neo-inset" style={{ padding: '0.8rem', borderRadius: '12px', fontSize: '0.9rem', color: 'var(--text-main)', opacity: 0.8 }}>
                  {userData.name}
                </div>
              </div>

              <div style={{ marginBottom: '1.2rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>Date Range ({daysDifference} days)</label>
                <div className="neo-inset" style={{ padding: '0.8rem', borderRadius: '12px', fontSize: '0.9rem', color: 'var(--text-main)', opacity: 0.8 }}>
                  {minDateStr} to {maxDateStr}
                </div>
              </div>

              <div style={{ marginBottom: '1.2rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '0.4rem' }}>Reason for Extension <span style={{color: 'var(--error)'}}>*</span></label>
                <textarea
                  className="neo-inset"
                  style={{ width: '100%', padding: '1rem', borderRadius: '16px', border: 'none', background: 'transparent', color: 'var(--text-main)', fontSize: '0.95rem', minHeight: '100px', resize: 'vertical' }}
                  placeholder="Explain why this claim spans more than 7 days (min 10 characters)..."
                  value={approvalReason}
                  onChange={(e) => setApprovalReason(e.target.value)}
                />
              </div>

              <div style={{ marginBottom: '2rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '0.4rem' }}>Attachment (Optional)</label>
                <div className="neo-inset" style={{ padding: '0.5rem', borderRadius: '12px' }}>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={handleAttachmentChange}
                    style={{ fontSize: '0.85rem', color: 'var(--text-muted)', width: '100%' }}
                  />
                </div>
                {approvalAttachment && <p style={{ fontSize: '0.7rem', color: 'var(--success)', marginTop: '0.5rem', marginLeft: '0.5rem' }}>✓ File ready</p>}
              </div>

              <div style={{ display: 'flex', gap: '1rem' }}>
                <button onClick={() => setShowApprovalModal(false)} className="neo-raised" style={{ flex: 1, padding: '0.85rem', color: 'var(--text-main)', fontWeight: '700' }}>Cancel</button>
                <button onClick={handleRequestApproval} disabled={submitting} className="btn-primary" style={{ flex: 1, padding: '0.85rem', background: 'var(--primary)', color: 'white', border: 'none' }}>
                  {submitting ? 'Sending...' : 'Send Request'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Confirm Submit Modal ── */}
        {showConfirmModal && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(232, 234, 240, 0.8)', backdropFilter: 'blur(12px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
            <div className="neo-raised animate-zoom-in" style={{ width: '100%', maxWidth: '400px', padding: '2.5rem', textAlign: 'center' }}>
              <div className="neo-inset" style={{ width: '72px', height: '72px', borderRadius: '50%', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
                <FileCheck size={36} />
              </div>
              <h3 style={{ fontSize: '1.4rem', fontWeight: '800', marginBottom: '0.75rem' }}>Submit Claim?</h3>
              <p style={{ color: 'var(--text-muted)', marginBottom: '1rem', fontSize: '0.95rem', lineHeight: '1.5' }}>
                Submit a reimbursement of <strong style={{ color: 'var(--primary)' }}>₹{grossTotal.toFixed(2)}</strong> for {trips.length} trips and {expenses.length} expenses?
              </p>
              <div className="neo-inset" style={{ padding: '0.75rem', borderRadius: '12px', marginBottom: '2rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                <Info size={14} /> Trips and expenses will be locked.
              </div>
              <div style={{ display: 'flex', gap: '1.25rem' }}>
                <button onClick={() => setShowConfirmModal(false)} className="btn-primary" style={{ flex: 1, padding: '0.85rem' }}>Cancel</button>
                <button onClick={confirmSubmitClaim} className="btn-primary" style={{ flex: 1, padding: '0.85rem', background: 'var(--primary)', color: 'white' }}>Confirm</button>
              </div>
            </div>
          </div>
        )}

        {/* ── Preview PDF Modal ── */}
        {previewUrl && (
          <div style={{ position: 'fixed', inset: 0, background: 'var(--bg-dark)', zIndex: 1100, display: 'flex', flexDirection: 'column', padding: '1rem', paddingTop: 'env(safe-area-inset-top, 1rem)' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1.5rem', flexShrink: 0 }}>
              <button 
                className="btn-primary" 
                onClick={() => {
                  URL.revokeObjectURL(previewUrl);
                  setPreviewUrl(null);
                }}
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--error)' }}
              >
                <XCircle size={18} /> Close Preview
              </button>
            </div>
            <div className="neo-inset" style={{ flex: 1, borderRadius: '24px', overflow: 'hidden', padding: '4px' }}>
              <iframe src={previewUrl} style={{ width: '100%', height: '100%', border: 'none', borderRadius: '20px', background: 'white' }} title="PDF Preview" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ── Sub-components ──────────────────────────────────────────────────────────

const LineItem = ({ icon, label, value }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>{icon} {label}</span>
    <span>₹{(value || 0).toFixed(2)}</span>
  </div>
);

const CollapsibleList = ({ label, items, renderItem }) => {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ marginBottom: '1rem' }}>
      <button
        onClick={() => setOpen(o => !o)}
      >
        <span style={{ fontWeight: '800', color: 'var(--text-main)' }}>{label} ({items.length})</span>
        <span style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', display: 'inline-block', fontSize: '1.2rem' }}>▾</span>
      </button>
      {open && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
          {items.map((item) => (
            <div key={item.id} className="neo-inset" style={{ padding: '1rem', borderRadius: '16px' }}>
              {renderItem(item)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Claims;
