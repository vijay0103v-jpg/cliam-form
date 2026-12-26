import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useLang } from '../contexts/LangContext';
import { 
  db, collection, getDocs, query, where, orderBy, 
  updateDoc, doc, getDoc, deleteDoc, serverTimestamp, 
  addDoc, writeBatch 
} from '../services/firebase';
import { generateClaimPDF, generateBulkClaimsPDF } from '../services/pdfService';
import { exportClaimsCSV, exportSelectedClaimsCSV } from '../services/exportService';
import { openReceipt } from '../services/imageService';
import { 
  CheckCircle, 
  XCircle, 
  User, 
  Calendar, 
  IndianRupee, 
  Eye,
  FileText,
  Filter,
  AlertCircle,
  Trash2,
  Download,
  MessageSquare,
  Paperclip,
  TrendingUp,
  Building,
  Navigation,
  CheckSquare,
  Square,
  Layers,
  FileSpreadsheet,
  DownloadCloud,
  ShieldAlert,
  ListChecks,
  CheckCircle2,
  X
} from 'lucide-react';

const AdminDashboard = () => {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const { t } = useLang();
  const location = useLocation();
  const navigate = useNavigate();

  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('pending');
  const [selectedClaim, setSelectedClaim] = useState(null);
  const [claimDetails, setClaimDetails] = useState({ trips: [], expenses: [] });
  const [reviewLoading, setReviewLoading] = useState(false);
  const [confirmData, setConfirmData] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editFields, setEditFields] = useState({});
  const [saveLoading, setSaveLoading] = useState(false);

  // Multi-Select Batch Actions State
  const [selectedClaimIds, setSelectedClaimIds] = useState(new Set());
  const [batchRejectModal, setBatchRejectModal] = useState(false);
  const [batchRejectRemark, setBatchRejectRemark] = useState('');
  
  // Tab System and User Management
  const [activeTab, setActiveTab] = useState('claims');
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [editingUser, setEditingUser] = useState(null); // Used for user price modal
  const [userModalFields, setUserModalFields] = useState({});
  const [usersLoading, setUsersLoading] = useState(false);
  const [deleteUserLoading, setDeleteUserLoading] = useState(null);

  // Exceptions (Approval Requests)
  const [exceptions, setExceptions] = useState([]);
  const [exceptionsLoading, setExceptionsLoading] = useState(false);
  const [exceptionAction, setExceptionAction] = useState(null); // { id, userId, status }
  const [adminRemark, setAdminRemark] = useState('');

  // Mobile detection
  const [isMobile, setIsMobile] = useState(window.innerWidth < 600);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 600);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Clear selection when tab or filter changes
  useEffect(() => {
    setSelectedClaimIds(new Set());
  }, [activeTab, filter]);

  const fetchClaims = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = query(
        collection(db, 'claims'),
        where('status', '==', filter),
        orderBy('createdAt', 'desc')
      );
      const snapshot = await getDocs(q);
      setClaims(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
      console.error("[AdminDashboard] Fetch error:", err);
      let errorMsg = "Failed to load claims: " + (err.message || "Unknown error");
      if (err.code === 'failed-precondition') {
        errorMsg = "Database index required. Please create the composite index for 'claims' (status ASC, createdAt DESC) in Firebase Console.";
      } else if (err.code === 'permission-denied') {
        errorMsg = "Access Denied: Ensure your role is set to 'admin' in Firestore.";
      } else if (err.code === 'unavailable') {
        errorMsg = "Service temporarily unavailable. Please check your internet connection.";
      }
      setError(errorMsg);
      toast.error(errorMsg, { title: "Loading Error" });
    } finally {
      setLoading(false);
    }
  }, [filter, toast]);

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const q = query(collection(db, 'users'), orderBy('name', 'asc'));
      const snapshot = await getDocs(q);
      setUsers(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
      console.error("Fetch users error:", err);
    } finally {
      setUsersLoading(false);
    }
  }, []);

  const fetchExceptions = useCallback(async () => {
    setExceptionsLoading(true);
    try {
      const q = query(
        collection(db, 'approvalRequests'),
        orderBy('createdAt', 'desc')
      );
      const snapshot = await getDocs(q);
      setExceptions(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
      console.error("Fetch exceptions error:", err);
    } finally {
      setExceptionsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'claims') {
      fetchClaims();
    } else if (activeTab === 'users') {
      fetchUsers();
    } else if (activeTab === 'exceptions') {
      fetchExceptions();
    }
  }, [activeTab, filter, fetchClaims, fetchUsers, fetchExceptions]);

  // Multi-Selection Computations
  const selectedClaims = useMemo(() => {
    return claims.filter(c => selectedClaimIds.has(c.id));
  }, [claims, selectedClaimIds]);

  const selectedTotal = useMemo(() => {
    return selectedClaims.reduce((sum, c) => sum + (Number(c.grandTotal) || 0), 0);
  }, [selectedClaims]);

  const isAllSelected = claims.length > 0 && claims.every(c => selectedClaimIds.has(c.id));

  const toggleSelectClaim = (claimId) => {
    setSelectedClaimIds(prev => {
      const next = new Set(prev);
      if (next.has(claimId)) {
        next.delete(claimId);
      } else {
        next.add(claimId);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedClaimIds(new Set());
    } else {
      setSelectedClaimIds(new Set(claims.map(c => c.id)));
    }
  };

  const clearSelection = () => {
    setSelectedClaimIds(new Set());
  };

  // ─── BATCH ADMIN ACTIONS ───────────────────────────────────────────────────
  const handleBatchApprove = () => {
    if (selectedClaims.length === 0) return;
    setConfirmData({
      title: `Batch Approve ${selectedClaims.length} Claims?`,
      message: `Are you sure you want to approve all ${selectedClaims.length} selected claims totaling ₹${selectedTotal.toFixed(2)}? Employees will be notified.`,
      status: 'approved',
      onConfirm: executeBatchApprove
    });
  };

  const executeBatchApprove = async () => {
    setReviewLoading(true);
    try {
      const batch = writeBatch(db);
      selectedClaims.forEach(claim => {
        batch.update(doc(db, 'claims', claim.id), {
          status: 'approved',
          approvedAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });
      await batch.commit();
      toast.success(`Successfully approved ${selectedClaims.length} claims!`, { title: 'Batch Approved' });
      clearSelection();
      setConfirmData(null);
      fetchClaims();
    } catch (err) {
      console.error('Batch approve error:', err);
      toast.error(`Batch approval failed: ${err.message}`);
    } finally {
      setReviewLoading(false);
    }
  };

  const handleBatchPay = () => {
    if (selectedClaims.length === 0) return;
    setConfirmData({
      title: `Disburse & Mark ${selectedClaims.length} Claims as Paid?`,
      message: `This will mark all ${selectedClaims.length} selected claims (Total: ₹${selectedTotal.toFixed(2)}) as paid. Employees will see disbursement confirmation.`,
      status: 'paid',
      onConfirm: executeBatchPay
    });
  };

  const executeBatchPay = async () => {
    setReviewLoading(true);
    try {
      const batch = writeBatch(db);
      selectedClaims.forEach(claim => {
        batch.update(doc(db, 'claims', claim.id), {
          status: 'paid',
          paidAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });
      await batch.commit();
      toast.success(`Marked ${selectedClaims.length} claims as paid!`, { title: 'Batch Payment Complete' });
      clearSelection();
      setConfirmData(null);
      fetchClaims();
    } catch (err) {
      console.error('Batch payment error:', err);
      toast.error(`Batch payment failed: ${err.message}`);
    } finally {
      setReviewLoading(false);
    }
  };

  const executeBatchReject = async () => {
    if (selectedClaims.length === 0) return;
    setReviewLoading(true);
    try {
      const batch = writeBatch(db);
      for (const claim of selectedClaims) {
        if (claim.tripIds && claim.tripIds.length > 0) {
          claim.tripIds.forEach(tid => {
            batch.update(doc(db, 'trips', tid), { status: 'completed', claimId: null });
          });
        }
        if (claim.expenseIds && claim.expenseIds.length > 0) {
          claim.expenseIds.forEach(eid => {
            batch.update(doc(db, 'expenses', eid), { status: 'pending', claimId: null });
          });
        }
        batch.update(doc(db, 'claims', claim.id), {
          status: 'rejected',
          comment: batchRejectRemark.trim() || 'Bulk rejected by Admin',
          updatedAt: serverTimestamp()
        });
      }
      await batch.commit();
      toast.success(`Successfully rejected ${selectedClaims.length} claims. Trips & expenses rolled back.`, { title: 'Batch Rejected' });
      clearSelection();
      setBatchRejectModal(false);
      setBatchRejectRemark('');
      fetchClaims();
    } catch (err) {
      console.error('Batch reject error:', err);
      toast.error(`Batch rejection failed: ${err.message}`);
    } finally {
      setReviewLoading(false);
    }
  };

  const handleBatchCSV = () => {
    if (selectedClaims.length === 0) return;
    exportSelectedClaimsCSV(selectedClaims, `batch-${filter}`);
    toast.success(`Exported ${selectedClaims.length} selected claims to CSV.`);
  };

  const handleBatchPDF = async () => {
    if (selectedClaims.length === 0) return;
    setReviewLoading(true);
    try {
      await generateBulkClaimsPDF(selectedClaims, async (claim) => {
        const userSnap = await getDoc(doc(db, 'users', claim.userId));
        const userData = userSnap.exists() ? userSnap.data() : { name: claim.userName, employeeId: claim.employeeId };
        const tripsSnap = await Promise.all((claim.tripIds || []).map(id => getDoc(doc(db, 'trips', id))));
        const expensesSnap = await Promise.all((claim.expenseIds || []).map(id => getDoc(doc(db, 'expenses', id))));
        return {
          user: userData,
          trips: tripsSnap.map(s => ({ id: s.id, ...s.data() })),
          expenses: expensesSnap.map(s => ({ id: s.id, ...s.data() }))
        };
      });
      toast.success(`Generated consolidated PDF report for ${selectedClaims.length} claims.`);
    } catch (err) {
      console.error('Batch PDF error:', err);
      toast.error(`Batch PDF export failed: ${err.message}`);
    } finally {
      setReviewLoading(false);
    }
  };

  const handleBatchDelete = () => {
    if (selectedClaims.length === 0) return;
    setConfirmData({
      title: `Delete ${selectedClaims.length} Claims?`,
      message: `Are you sure you want to permanently delete these ${selectedClaims.length} claims? All associated trips and expenses will be unlinked and reopened. This cannot be undone.`,
      onConfirm: async () => {
        setReviewLoading(true);
        try {
          const batch = writeBatch(db);
          for (const claim of selectedClaims) {
            batch.delete(doc(db, 'claims', claim.id));
            if (claim.tripIds) {
              claim.tripIds.forEach(tid => batch.update(doc(db, 'trips', tid), { status: 'completed', claimId: null }));
            }
            if (claim.expenseIds) {
              claim.expenseIds.forEach(eid => batch.update(doc(db, 'expenses', eid), { status: 'pending', claimId: null }));
            }
          }
          await batch.commit();
          clearSelection();
          setConfirmData(null);
          fetchClaims();
          toast.success(`Deleted ${selectedClaims.length} claims.`);
        } catch (err) {
          console.error('Batch delete error:', err);
          toast.error('Failed to delete claims.');
        } finally {
          setReviewLoading(false);
        }
      }
    });
  };

  const handleExceptionStatus = (exceptionId, userId, newStatus) => {
    setExceptionAction({ id: exceptionId, userId, status: newStatus });
    setAdminRemark('');
  };

  const submitExceptionAction = async () => {
    if (!exceptionAction) return;
    if (exceptionAction.status === 'rejected' && adminRemark.trim().length < 20) {
      toast.error('Please provide a detailed remark for rejection (min 20 characters).');
      return;
    }

    setReviewLoading(true);
    try {
      const { id, userId, status } = exceptionAction;
      await updateDoc(doc(db, 'approvalRequests', id), {
        status: status,
        adminRemarks: adminRemark.trim(),
        updatedAt: serverTimestamp()
      });

      await addDoc(collection(db, 'notifications'), {
        userId: userId,
        title: 'Exception Request Update',
        body: `Your exception request has been ${status}.${adminRemark ? ' Remark: ' + adminRemark : ''}`,
        isRead: false,
        createdAt: serverTimestamp(),
        type: 'exception_status'
      });

      toast.success(`Request ${status} successfully.`);
      setExceptionAction(null);
      setAdminRemark('');
      fetchExceptions();
    } catch (err) {
      console.error("Status update error:", err);
      toast.error('Failed to update request status.');
    } finally {
      setReviewLoading(false);
    }
  };

  const handleReview = async (claim) => {
    setSelectedClaim(claim);
    setReviewLoading(true);
    setEditingId(null);
    try {
      const tripsSnap = await Promise.all(
        (claim.tripIds || []).map(id => getDoc(doc(db, 'trips', id)))
      );
      const expensesSnap = await Promise.all(
        (claim.expenseIds || []).map(id => getDoc(doc(db, 'expenses', id)))
      );
      
      setClaimDetails({
        trips: tripsSnap.map(s => ({ id: s.id, ...s.data() })),
        expenses: expensesSnap.map(s => ({ id: s.id, ...s.data() }))
      });
    } catch (err) {
      console.error("Review details fetch error:", err);
      toast.error('Failed to load claim details.');
    } finally {
      setReviewLoading(false);
    }
  };

  useEffect(() => {
    if (location.state?.openClaimId && claims.length > 0) {
      const claimToOpen = claims.find(c => c.id === location.state.openClaimId);
      if (claimToOpen && (!selectedClaim || selectedClaim.id !== claimToOpen.id)) {
        handleReview(claimToOpen);
        navigate(location.pathname, { replace: true, state: {} });
      }
    }
  }, [location.state?.openClaimId, claims, selectedClaim, navigate, location.pathname]);

  const handleStartEdit = (item, type) => {
    setEditingId(item.id);
    setEditFields({ ...item, _type: type });
  };

  const handleSaveEdit = async () => {
    if (!selectedClaim || !editingId) return;
    setSaveLoading(true);
    try {
      const { _type, id, ...dataToSave } = editFields;
      const collectionName = _type === 'trip' ? 'trips' : 'expenses';
      
      await updateDoc(doc(db, collectionName, id), {
        ...dataToSave,
        updatedAt: new Date()
      });

      const updatedTrips = _type === 'trip' 
        ? claimDetails.trips.map(t => t.id === id ? { ...t, ...dataToSave } : t)
        : claimDetails.trips;
      const updatedExpenses = _type === 'expense'
        ? claimDetails.expenses.map(e => e.id === id ? { ...e, ...dataToSave } : e)
        : claimDetails.expenses;
      
      setClaimDetails({ trips: updatedTrips, expenses: updatedExpenses });

      const newTripTotal = updatedTrips.reduce((sum, t) => {
        if (t.type === 'outstation') return sum + (Number(t.amount) || 0);
        return sum + (Number(t.amount) || 0) + (Number(t.otherExpenses) || 0);
      }, 0);
      const newExpenseTotal = updatedExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
      const newAdvanceTotal = updatedTrips.reduce((sum, t) => sum + (Number(t.advanceAmount) || 0), 0);
      const newGrandTotal = newTripTotal + newExpenseTotal;

      await updateDoc(doc(db, 'claims', selectedClaim.id), {
        tripTotal: newTripTotal,
        expenseTotal: newExpenseTotal,
        advanceTotal: newAdvanceTotal,
        grandTotal: newGrandTotal,
        isAdminEdited: true,
        updatedAt: new Date()
      });

      setSelectedClaim(prev => ({ ...prev, grandTotal: newGrandTotal }));
      setClaims(prev => prev.map(c => c.id === selectedClaim.id ? { ...c, grandTotal: newGrandTotal } : c));
      
      setEditingId(null);
    } catch (err) {
      console.error("Save edit error:", err);
      toast.error('Failed to save changes: ' + err.message);
    } finally {
      setSaveLoading(false);
    }
  };

  const requestStatusUpdate = (claimId, status) => {
    setConfirmData({ claimId, status });
  };

  const handleUpdateUsers = async () => {
    if (!editingUser) return;
    setSaveLoading(true);
    try {
      const userRef = doc(db, 'users', editingUser.id);
      await updateDoc(userRef, {
        ratePerKm: parseFloat(userModalFields.ratePerKm) || 0,
        dailyFoodLimit: parseFloat(userModalFields.dailyFoodLimit) || 0,
        manualKmLimit: parseFloat(userModalFields.manualKmLimit) || 500,
        receiptThreshold: parseFloat(userModalFields.receiptThreshold) || 1000,
        role: userModalFields.role,
        employeeId: userModalFields.employeeId,
        department: userModalFields.department || 'General',
        updatedAt: new Date()
      });
      
      setUsers(prev => prev.map(u => u.id === editingUser.id ? { ...u, ...userModalFields } : u));
      setEditingUser(null);
      toast.success('User profile updated successfully!', { title: 'Profile Saved' });
    } catch (err) {
      console.error("User update error:", err);
      toast.error('Failed to update user: ' + err.message);
    } finally {
      setSaveLoading(false);
    }
  };

  const executeStatusUpdate = async () => {
    if (!confirmData) return;
    const { claimId, status } = confirmData;
    setReviewLoading(true);
    try {
      const claimSnap = await getDoc(doc(db, 'claims', claimId));
      if (claimSnap.exists()) {
        const claim = { id: claimSnap.id, ...claimSnap.data() };
        const batch = writeBatch(db);

        if (status === 'rejected') {
          if (claim.tripIds) {
            claim.tripIds.forEach(tid => {
              batch.update(doc(db, 'trips', tid), { status: 'completed', claimId: null });
            });
          }
          if (claim.expenseIds) {
            claim.expenseIds.forEach(eid => {
              batch.update(doc(db, 'expenses', eid), { status: 'pending', claimId: null });
            });
          }
          batch.update(doc(db, 'claims', claimId), {
            status: 'rejected',
            updatedAt: serverTimestamp()
          });
        } else {
          const updateFields = {
            status: status,
            updatedAt: serverTimestamp()
          };
          if (status === 'paid') {
            updateFields.paidAt = serverTimestamp();
          }
          batch.update(doc(db, 'claims', claimId), updateFields);
        }
        await batch.commit();
      }
      
      setConfirmData(null);
      if (selectedClaim) setSelectedClaim(null);
      fetchClaims();
      toast.success(`Claim ${status} successfully.`);
    } catch (err) {
      console.error("Status update error:", err);
      toast.error('Failed to update claim status.');
    } finally {
      setReviewLoading(false);
    }
  };

  const handleDeleteClaim = async (claimId) => {
    try {
      setReviewLoading(true);
      const claimSnap = await getDoc(doc(db, 'claims', claimId));
      if (claimSnap.exists()) {
        const claim = claimSnap.data();
        const batch = writeBatch(db);
        batch.delete(doc(db, 'claims', claimId));

        if (claim.tripIds && claim.tripIds.length > 0) {
          claim.tripIds.forEach(tid => {
            batch.update(doc(db, 'trips', tid), { status: 'completed', claimId: null });
          });
        }
        if (claim.expenseIds && claim.expenseIds.length > 0) {
          claim.expenseIds.forEach(eid => {
            batch.update(doc(db, 'expenses', eid), { status: 'pending', claimId: null });
          });
        }
        if (claim.exceptionId) {
          batch.update(doc(db, 'approvalRequests', claim.exceptionId), { isUsed: false });
        }
        await batch.commit();
      } else {
        await deleteDoc(doc(db, 'claims', claimId));
      }
      
      fetchClaims();
      setConfirmData(null);
      if (selectedClaim && selectedClaim.id === claimId) setSelectedClaim(null);
    } catch (err) {
      console.error("Delete error:", err);
      toast.error('Failed to delete claim.');
    } finally {
      setReviewLoading(false);
    }
  };

  const handleDeleteException = async (exceptionId) => {
    try {
      setReviewLoading(true);
      await deleteDoc(doc(db, 'approvalRequests', exceptionId));
      fetchExceptions();
      toast.success('Exception deleted successfully.');
      setConfirmData(null);
    } catch (err) {
      console.error("Delete exception error:", err);
      toast.error('Failed to delete exception.');
    } finally {
      setReviewLoading(false);
    }
  };

  const handleDeleteUser = async (targetUserId, targetUserRole) => {
    if (targetUserId === currentUser?.uid) {
      toast.error("You cannot delete your own account.");
      return;
    }
    if (targetUserRole === 'admin' || targetUserRole === 'superadmin') {
      toast.error("Cannot delete a protected admin account.");
      return;
    }

    try {
      setDeleteUserLoading(targetUserId);
      setConfirmData(null);
      await deleteDoc(doc(db, 'users', targetUserId));
      setUsers(prev => prev.filter(u => u.id !== targetUserId));
      toast.success('User deleted successfully', { title: 'Deleted' });
    } catch (err) {
      console.error("Delete user error:", err);
      toast.error('Failed to delete user: ' + err.message);
      setConfirmData(null);
    } finally {
      setDeleteUserLoading(null);
    }
  };

  const handleDownload = async (claim, tripsData = null, expensesData = null) => {
    try {
      setReviewLoading(true);
      const userSnap = await getDoc(doc(db, 'users', claim.userId));
      const claimantData = userSnap.data();

      let finalTrips = tripsData;
      let finalExpenses = expensesData;

      if (!finalTrips || !finalExpenses) {
        const tripsSnap = await Promise.all(
          (claim.tripIds || []).map(id => getDoc(doc(db, 'trips', id)))
        );
        const expensesSnap = await Promise.all(
          (claim.expenseIds || []).map(id => getDoc(doc(db, 'expenses', id)))
        );
        finalTrips = tripsSnap.map(s => ({ id: s.id, ...s.data() }));
        finalExpenses = expensesSnap.map(s => ({ id: s.id, ...s.data() }));
      }
      
      await generateClaimPDF(claim, claimantData, finalTrips, finalExpenses);
    } catch (err) {
      console.error("PDF Error:", err);
      toast.error('Failed to generate PDF.');
    } finally {
      setReviewLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)' }}>
      <div style={{ maxWidth: '850px', margin: '0 auto', padding: '1.5rem', paddingBottom: '7rem', color: 'var(--text-main)' }}>
      
      {/* Header */}
      <header className="animate-slide-up delay-100" style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginBottom: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h1 style={{ fontSize: '1.75rem', fontWeight: '800', marginBottom: '0.25rem' }}>{t('admin_title')}</h1>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Review claims, configure limits, and manage batch actions</p>
            </div>

            <button 
              onClick={() => navigate('/analytics')}
              className="btn-primary"
              style={{ 
                display: 'flex', alignItems: 'center', gap: '0.6rem', 
                padding: '0.75rem 1.5rem', background: 'var(--surface)', 
                color: 'var(--primary)', boxShadow: 'var(--shadow-raised)',
                fontSize: '0.85rem', fontWeight: '800', whiteSpace: 'nowrap'
              }}
            >
              <TrendingUp size={18} /> {t('admin_view_insights')}
            </button>
          </div>
          
          {/* Main Navigation Tabs */}
          <div style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch', paddingBottom: '0.25rem' }} className="scrollbar-hide">
            <div className="neo-inset" style={{ display: 'inline-flex', padding: '4px', borderRadius: '12px', minWidth: 'max-content' }}>
              <button 
                onClick={() => setActiveTab('claims')}
                className={activeTab === 'claims' ? "neo-raised" : ""}
                style={{ 
                  padding: '0.6rem 1.25rem', borderRadius: '10px', border: 'none', 
                  background: activeTab === 'claims' ? 'var(--surface)' : 'transparent',
                  color: activeTab === 'claims' ? 'var(--primary)' : 'var(--text-muted)',
                  fontSize: '0.8rem', fontWeight: '800', cursor: 'pointer',
                  transition: 'var(--transition)'
                }}
              >
                {t('admin_claims')}
              </button>
              <button 
                onClick={() => setActiveTab('users')}
                className={activeTab === 'users' ? "neo-raised" : ""}
                style={{ 
                  padding: '0.6rem 1.25rem', borderRadius: '10px', border: 'none', 
                  background: activeTab === 'users' ? 'var(--surface)' : 'transparent',
                  color: activeTab === 'users' ? 'var(--primary)' : 'var(--text-muted)',
                  fontSize: '0.8rem', fontWeight: '800', cursor: 'pointer',
                  transition: 'var(--transition)'
                }}
              >
                {t('admin_users')}
              </button>
              <button 
                onClick={() => setActiveTab('exceptions')}
                className={activeTab === 'exceptions' ? "neo-raised" : ""}
                style={{ 
                  padding: '0.6rem 1.25rem', borderRadius: '10px', border: 'none', 
                  background: activeTab === 'exceptions' ? 'var(--surface)' : 'transparent',
                  color: activeTab === 'exceptions' ? 'var(--primary)' : 'var(--text-muted)',
                  fontSize: '0.8rem', fontWeight: '800', cursor: 'pointer',
                  transition: 'var(--transition)'
                }}
              >
                {t('admin_exceptions')}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Sub-Filters / Search */}
      <div style={{ marginBottom: '1.5rem', width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch', paddingBottom: '0.25rem' }} className="scrollbar-hide">
        {activeTab === 'claims' && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div className="neo-inset" style={{ display: 'inline-flex', gap: '4px', padding: '4px', borderRadius: '12px', minWidth: 'max-content' }}>
              {['pending', 'approved', 'paid', 'rejected'].map(s => (
                <button 
                  key={s}
                  onClick={() => setFilter(s)}
                  className={filter === s ? "neo-raised" : ""}
                  style={{ 
                    padding: '0.5rem 1.25rem', 
                    borderRadius: '10px', 
                    border: 'none', 
                    background: filter === s ? 'var(--surface)' : 'transparent',
                    color: filter === s ? 'var(--primary)' : 'var(--text-muted)',
                    fontSize: '0.75rem',
                    fontWeight: '800',
                    cursor: 'pointer',
                    textTransform: 'capitalize',
                    transition: 'var(--transition)'
                  }}
                >
                  {s === 'pending' ? t('status_pending') : s === 'approved' ? t('status_approved') : s === 'paid' ? t('status_paid') : t('status_rejected')}
                </button>
              ))}
            </div>

            {/* Quick Export Button */}
            {claims.length > 0 && (
              <button
                onClick={() => exportClaimsCSV(claims, filter)}
                className="btn-primary"
                style={{ padding: '0.5rem 1rem', fontSize: '0.75rem', fontWeight: '700', gap: '0.4rem' }}
                title="Export all visible claims to CSV"
              >
                <FileSpreadsheet size={15} /> Export All ({claims.length})
              </button>
            )}
          </div>
        )}
        
        {activeTab === 'users' && (
          <div style={{ position: 'relative', maxWidth: '450px' }}>
            <Filter size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', zIndex: 1 }} />
            <input 
              type="text"
              placeholder="Search by name or employee ID..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              className="input-field"
              style={{ width: '100%', padding: '0.85rem 1rem 0.85rem 3.25rem' }}
            />
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          STICKY / ELEVATED BATCH ADMIN ACTION TOOLBAR
      ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'claims' && selectedClaimIds.size > 0 && (
        <div 
          className="neo-raised animate-slide-up"
          style={{
            position: 'sticky',
            top: '1rem',
            zIndex: 100,
            padding: '1rem 1.25rem',
            marginBottom: '1.5rem',
            borderRadius: '16px',
            background: 'var(--surface)',
            border: '2px solid var(--primary)',
            boxShadow: '0 12px 30px rgba(99,102,241,0.25)',
            display: 'flex',
            flexDirection: isMobile ? 'column' : 'row',
            justifyContent: 'space-between',
            alignItems: isMobile ? 'stretch' : 'center',
            gap: '1rem'
          }}
        >
          {/* Selected Stats & Clear */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div className="neo-inset" style={{ padding: '6px 12px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--primary)', fontWeight: '800', fontSize: '0.85rem' }}>
              <Layers size={16} />
              <span>{selectedClaimIds.size} Selected</span>
              <span>•</span>
              <span style={{ color: 'var(--text-main)' }}>₹{selectedTotal.toFixed(2)}</span>
            </div>
            <button
              onClick={clearSelection}
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}
            >
              <X size={14} /> Clear Selection
            </button>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            {filter === 'pending' && (
              <>
                <button
                  onClick={handleBatchApprove}
                  className="btn-primary"
                  style={{ background: 'var(--success)', color: 'white', border: 'none', padding: '0.5rem 0.9rem', fontSize: '0.78rem', fontWeight: '800', gap: '4px' }}
                >
                  <CheckCircle size={15} /> Batch Approve ({selectedClaimIds.size})
                </button>
                <button
                  onClick={() => { setBatchRejectRemark(''); setBatchRejectModal(true); }}
                  className="btn-primary"
                  style={{ background: 'var(--error)', color: 'white', border: 'none', padding: '0.5rem 0.9rem', fontSize: '0.78rem', fontWeight: '800', gap: '4px' }}
                >
                  <XCircle size={15} /> Batch Reject
                </button>
              </>
            )}

            {filter === 'approved' && (
              <button
                onClick={handleBatchPay}
                className="btn-primary"
                style={{ background: 'var(--success)', color: 'white', border: 'none', padding: '0.5rem 0.9rem', fontSize: '0.78rem', fontWeight: '800', gap: '4px' }}
              >
                <CheckCircle size={15} /> Mark Paid ({selectedClaimIds.size})
              </button>
            )}

            {/* Export Actions for Batch */}
            <button
              onClick={handleBatchCSV}
              className="neo-raised"
              style={{ background: 'var(--surface)', border: 'none', color: 'var(--text-main)', padding: '0.5rem 0.8rem', borderRadius: '10px', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
              title="Download CSV for selected claims"
            >
              <FileSpreadsheet size={15} color="var(--primary)" /> CSV
            </button>

            <button
              onClick={handleBatchPDF}
              className="neo-raised"
              style={{ background: 'var(--surface)', border: 'none', color: 'var(--text-main)', padding: '0.5rem 0.8rem', borderRadius: '10px', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
              title="Download Consolidated Master PDF Report"
            >
              <DownloadCloud size={15} color="var(--primary)" /> Master PDF
            </button>

            <button
              onClick={handleBatchDelete}
              className="neo-raised"
              style={{ background: 'var(--surface)', border: 'none', color: 'var(--error)', padding: '0.5rem 0.7rem', borderRadius: '10px', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
              title="Delete Selected Claims"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          CLAIMS TAB CONTENT
      ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'claims' && (
        loading ? (
          <div style={{ textAlign: 'center', padding: '4rem' }}>Loading claims...</div>
        ) : error ? (
          <div style={{ textAlign: 'center', padding: '4rem', background: 'rgba(239, 68, 68, 0.05)', borderRadius: '16px', border: '1px solid #ef4444', color: '#fca5a5' }}>
            <AlertCircle size={48} style={{ marginBottom: '1rem', opacity: 0.8 }} />
            <p>{error}</p>
            <button onClick={fetchClaims} className="btn-primary" style={{ marginTop: '1rem', background: '#ef4444' }}>Retry</button>
          </div>
        ) : claims.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '4rem', background: 'rgba(255,255,255,0.02)', borderRadius: '16px', border: '1px dashed var(--border)' }}>
            <FileText size={48} color="var(--text-muted)" style={{ marginBottom: '1rem', opacity: 0.5 }} />
            <p style={{ color: 'var(--text-muted)' }}>No {filter} claims found</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            
            {/* Select All Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.4rem 0.5rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              <div 
                onClick={toggleSelectAll} 
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', userSelect: 'none', fontWeight: '700' }}
              >
                {isAllSelected ? (
                  <CheckSquare size={18} color="var(--primary)" />
                ) : (
                  <Square size={18} color="var(--text-muted)" />
                )}
                <span>Select All ({claims.length} {filter} claims)</span>
              </div>
              <span>Total Volume: ₹{claims.reduce((s, c) => s + (Number(c.grandTotal) || 0), 0).toFixed(2)}</span>
            </div>

            {claims.map(claim => {
              const isSelected = selectedClaimIds.has(claim.id);
              return (
                <div 
                  key={claim.id} 
                  className="neo-raised" 
                  style={{ 
                    padding: '1.5rem',
                    border: isSelected ? '2px solid var(--primary)' : '1px solid transparent',
                    transition: 'var(--transition)',
                    position: 'relative'
                  }}
                >
                  {isMobile ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.25rem' }}>
                      {/* Mobile Row 1: Checkbox + Avatar + Name + Total */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                          <div 
                            onClick={(e) => { e.stopPropagation(); toggleSelectClaim(claim.id); }}
                            style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                          >
                            {isSelected ? (
                              <CheckSquare size={20} color="var(--primary)" />
                            ) : (
                              <Square size={20} color="var(--text-muted)" />
                            )}
                          </div>
                          <div className="neo-inset" style={{ width: '28px', height: '28px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
                            <User size={14} />
                          </div>
                          <span style={{ fontWeight: '800', fontSize: '0.95rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '120px' }}>{claim.userName}</span>
                          <span className="neo-inset" style={{ fontSize: '0.6rem', padding: '1px 6px', color: 'var(--text-muted)', fontWeight: '700', flexShrink: 0 }}>{claim.employeeId}</span>
                        </div>
                        <h3 style={{ fontSize: '1.25rem', color: 'var(--primary)', fontWeight: '900', flexShrink: 0 }}>₹{(claim.grandTotal || 0).toFixed(2)}</h3>
                      </div>

                      {/* Mobile Row 2: Date and Counts */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem', fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '500' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Calendar size={12} color="var(--primary)" /> 
                          {claim.createdAt?.toDate ? claim.createdAt.toDate().toLocaleDateString('en-IN') : (claim.createdAt || 'N/A')}
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <FileText size={12} color="var(--primary)" /> {claim.tripIds?.length || 0} Trips, {claim.expenseIds?.length || 0} Food
                        </span>
                        {claim.isSuspicious && (
                          <span className="neo-inset" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', color: 'var(--error)', fontSize: '0.6rem', fontWeight: '800', padding: '2px 6px', borderRadius: '4px' }}>
                            <AlertCircle size={10} /> HIGH SPEED
                          </span>
                        )}
                      </div>

                      {/* Mobile Row 3: Status Badge and Action Buttons */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', borderTop: '1px solid var(--border-soft)', paddingTop: '0.75rem' }}>
                        <span className="neo-inset" style={{ fontSize: '0.65rem', padding: '4px 8px', color: 'var(--primary)', fontWeight: '800', textTransform: 'uppercase' }}>{claim.status || 'pending'}</span>
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                          <button 
                            onClick={() => handleReview(claim)}
                            className="btn-primary"
                            style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem', fontWeight: '800' }}
                          >
                            Review
                          </button>
                          <button 
                            onClick={() => handleDownload(claim)}
                            className="neo-raised"
                            style={{ background: 'var(--surface)', border: 'none', color: 'var(--text-main)', cursor: 'pointer', padding: '0.4rem', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            title="Download PDF"
                          >
                            <Download size={14} />
                          </button>
                          <button 
                            onClick={() => setConfirmData({
                              title: 'Delete Claim?',
                              message: `Are you sure you want to delete ${claim.userName}'s claim? This action cannot be undone.`,
                              onConfirm: () => handleDeleteClaim(claim.id)
                            })}
                            className="neo-raised"
                            style={{ background: 'var(--surface)', border: 'none', color: 'var(--error)', cursor: 'pointer', padding: '0.4rem', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            title="Delete Claim"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Desktop Card Layout */
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
                      <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
                        {/* Checkbox */}
                        <div 
                          onClick={(e) => { e.stopPropagation(); toggleSelectClaim(claim.id); }}
                          style={{ cursor: 'pointer', paddingTop: '4px', userSelect: 'none' }}
                        >
                          {isSelected ? (
                            <CheckSquare size={22} color="var(--primary)" />
                          ) : (
                            <Square size={22} color="var(--text-muted)" />
                          )}
                        </div>

                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                            <div className="neo-inset" style={{ width: '32px', height: '32px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
                              <User size={16} />
                            </div>
                            <span style={{ fontWeight: '800', fontSize: '1.1rem' }}>{claim.userName}</span>
                            <span className="neo-inset" style={{ fontSize: '0.65rem', padding: '2px 8px', color: 'var(--text-muted)', fontWeight: '700' }}>{claim.employeeId}</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: '500' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <Calendar size={14} color="var(--primary)" /> 
                              {claim.createdAt?.toDate ? claim.createdAt.toDate().toLocaleDateString('en-IN') : (claim.createdAt || 'N/A')}
                            </span>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <FileText size={14} color="var(--primary)" /> {claim.tripIds?.length || 0} Trips, {claim.expenseIds?.length || 0} Food
                            </span>
                          </div>
                          {claim.isSuspicious && (
                            <div className="neo-inset" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginTop: '1rem', color: 'var(--error)', fontSize: '0.7rem', fontWeight: '800', padding: '4px 10px', borderRadius: '6px' }}>
                              <AlertCircle size={14} /> HIGH SPEED DETECTED
                            </div>
                          )}
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <h3 style={{ fontSize: '1.5rem', color: 'var(--primary)', fontWeight: '900', marginBottom: '0.75rem' }}>₹{(claim.grandTotal || 0).toFixed(2)}</h3>
                        <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end', alignItems: 'center' }}>
                          <span className="neo-inset" style={{ fontSize: '0.65rem', padding: '4px 10px', color: 'var(--primary)', fontWeight: '800', textTransform: 'uppercase' }}>{claim.status || 'pending'}</span>
                          <button 
                            onClick={() => handleReview(claim)}
                            className="btn-primary"
                            style={{ padding: '0.4rem 1rem', fontSize: '0.75rem', fontWeight: '800' }}
                          >
                            Review
                          </button>
                          <button 
                            onClick={() => handleDownload(claim)}
                            className="neo-raised"
                            style={{ background: 'var(--surface)', border: 'none', color: 'var(--text-main)', cursor: 'pointer', padding: '0.5rem', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            title="Download PDF"
                          >
                            <Download size={16} />
                          </button>
                          <button 
                            onClick={() => setConfirmData({
                              title: 'Delete Claim?',
                              message: `Are you sure you want to delete ${claim.userName}'s claim? This action cannot be undone.`,
                              onConfirm: () => handleDeleteClaim(claim.id)
                            })}
                            className="neo-raised"
                            style={{ background: 'var(--surface)', border: 'none', color: 'var(--error)', cursor: 'pointer', padding: '0.5rem', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            title="Delete Claim"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Single Action Buttons on Card */}
                  {claim.status === 'pending' && (
                    <div style={{ display: 'flex', gap: isMobile ? '0.5rem' : '1rem', borderTop: '1px solid var(--border-soft)', paddingTop: isMobile ? '1rem' : '1.5rem', marginTop: '1rem' }}>
                      <button 
                        onClick={() => requestStatusUpdate(claim.id, 'approved')}
                        className="btn-primary" 
                        style={{ flex: 1, background: 'var(--success)', color: 'white', border: 'none', padding: isMobile ? '0.6rem 0.85rem' : '0.85rem 1.75rem', fontSize: isMobile ? '0.8rem' : '0.95rem', boxShadow: '0 8px 16px -4px rgba(16, 185, 129, 0.3)' }}
                      >
                        <CheckCircle size={isMobile ? 16 : 18} /> Approve
                      </button>
                      <button 
                        onClick={() => requestStatusUpdate(claim.id, 'rejected')}
                        className="btn-primary" 
                        style={{ flex: 1, background: 'var(--error)', color: 'white', border: 'none', padding: isMobile ? '0.6rem 0.85rem' : '0.85rem 1.75rem', fontSize: isMobile ? '0.8rem' : '0.95rem', boxShadow: '0 8px 16px -4px rgba(239, 68, 68, 0.3)' }}
                      >
                        <XCircle size={isMobile ? 16 : 18} /> Reject
                      </button>
                    </div>
                  )}

                  {claim.status === 'approved' && (
                    <div style={{ display: 'flex', gap: isMobile ? '0.5rem' : '1rem', borderTop: '1px solid var(--border-soft)', paddingTop: isMobile ? '1rem' : '1.5rem', marginTop: '1rem' }}>
                      <button 
                        onClick={() => requestStatusUpdate(claim.id, 'paid')}
                        className="btn-primary" 
                        style={{ flex: 1, background: 'var(--success)', color: 'white', border: 'none', padding: isMobile ? '0.6rem 0.85rem' : '0.85rem 1.75rem', fontSize: isMobile ? '0.8rem' : '0.95rem', boxShadow: '0 8px 16px -4px rgba(16, 185, 129, 0.3)' }}
                      >
                        <CheckCircle size={isMobile ? 16 : 18} /> Mark as Paid
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}
      
      {/* ═══════════════════════════════════════════════════════════════════════
          USERS MANAGEMENT TAB
      ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'users' && (
        usersLoading ? (
          <div style={{ textAlign: 'center', padding: '4rem' }}>Loading employees...</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {users
              .filter(u => 
                u.name?.toLowerCase().includes(userSearch.toLowerCase()) || 
                u.employeeId?.toLowerCase().includes(userSearch.toLowerCase())
              )
              .map(user => (
                <div key={user.id} className="neo-raised" style={{ padding: '1.5rem' }}>
                  {isMobile ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                        <div className="neo-raised" style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
                          <User size={20} />
                        </div>
                        <div>
                          <div style={{ fontWeight: '800', fontSize: '1rem' }}>{user.name}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '500' }}>{user.employeeId} • <span style={{ color: 'var(--primary)', fontWeight: '700' }}>{user.role || 'employee'}</span></div>
                        </div>
                      </div>
                      
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', borderTop: '1px solid var(--border-soft)', paddingTop: '1rem' }}>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <div className="neo-inset" style={{ padding: '6px 10px', borderRadius: '10px', textAlign: 'center', minWidth: '60px' }}>
                            <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: '700', marginBottom: '2px' }}>KM Rate</div>
                            <div style={{ fontWeight: '800', color: 'var(--primary)', fontSize: '0.85rem' }}>₹{user.ratePerKm || 10}</div>
                          </div>
                          <div className="neo-inset" style={{ padding: '6px 10px', borderRadius: '10px', textAlign: 'center', minWidth: '60px' }}>
                            <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: '700', marginBottom: '2px' }}>Food Limit</div>
                            <div style={{ fontWeight: '800', color: 'var(--primary)', fontSize: '0.85rem' }}>₹{user.dailyFoodLimit || 500}</div>
                          </div>
                        </div>
                        
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                          <button 
                            onClick={() => {
                              setEditingUser(user);
                              setUserModalFields({ ...user });
                            }}
                            className="btn-primary"
                            style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem', fontWeight: '800' }}
                          >
                            Edit Settings
                          </button>
                          <button 
                            onClick={() => setConfirmData({
                              title: 'Delete User?',
                              message: 'Are you sure you want to permanently delete this user? This action cannot be undone.',
                              onConfirm: () => handleDeleteUser(user.id, user.role)
                            })}
                            disabled={deleteUserLoading === user.id}
                            className="neo-raised"
                            style={{
                              background: 'var(--surface)',
                              border: 'none',
                              color: 'var(--error)',
                              padding: '0.5rem',
                              borderRadius: '10px',
                              cursor: deleteUserLoading === user.id ? 'not-allowed' : 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                            title="Delete User"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center' }}>
                        <div className="neo-raised" style={{ width: '50px', height: '50px', borderRadius: '50%', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
                          <User size={24} />
                        </div>
                        <div>
                          <div style={{ fontWeight: '800', fontSize: '1.1rem', marginBottom: '0.2rem' }}>{user.name}</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: '500' }}>
                            ID: <span style={{ color: 'var(--text-main)', fontWeight: '700' }}>{user.employeeId || 'N/A'}</span> • Role: <span style={{ color: 'var(--primary)', fontWeight: '700', textTransform: 'capitalize' }}>{user.role || 'employee'}</span>
                          </div>
                          {user.department && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>Dept: {user.department}</div>
                          )}
                        </div>
                      </div>
                      
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
                        <div style={{ display: 'flex', gap: '0.75rem' }}>
                          <div className="neo-inset" style={{ padding: '8px 12px', borderRadius: '12px', textAlign: 'center', minWidth: '75px' }}>
                            <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: '700', marginBottom: '2px' }}>KM Rate</div>
                            <div style={{ fontWeight: '800', color: 'var(--primary)' }}>₹{user.ratePerKm || 10}</div>
                          </div>
                          <div className="neo-inset" style={{ padding: '8px 12px', borderRadius: '12px', textAlign: 'center', minWidth: '75px' }}>
                            <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: '700', marginBottom: '2px' }}>Food / Day</div>
                            <div style={{ fontWeight: '800', color: 'var(--primary)' }}>₹{user.dailyFoodLimit || 500}</div>
                          </div>
                          <div className="neo-inset" style={{ padding: '8px 12px', borderRadius: '12px', textAlign: 'center', minWidth: '75px' }}>
                            <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: '700', marginBottom: '2px' }}>Receipt Req</div>
                            <div style={{ fontWeight: '800', color: 'var(--primary)' }}>≥ ₹{user.receiptThreshold || 1000}</div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                          <button 
                            onClick={() => {
                              setEditingUser(user);
                              setUserModalFields({ ...user });
                            }}
                            className="btn-primary"
                            style={{ padding: '0.5rem 1rem', fontSize: '0.8rem', fontWeight: '800' }}
                          >
                            Edit Settings
                          </button>
                          <button 
                            onClick={() => setConfirmData({
                              title: 'Delete User?',
                              message: `Are you sure you want to permanently delete user "${user.name}"? This action cannot be undone.`,
                              onConfirm: () => handleDeleteUser(user.id, user.role)
                            })}
                            disabled={deleteUserLoading === user.id}
                            className="neo-raised"
                            style={{
                              background: 'var(--surface)',
                              border: 'none',
                              color: 'var(--error)',
                              padding: '0.6rem',
                              borderRadius: '10px',
                              cursor: deleteUserLoading === user.id ? 'not-allowed' : 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                            title="Delete User"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
          </div>
        )
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          EXCEPTIONS TAB CONTENT
      ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'exceptions' && (
        exceptionsLoading ? (
          <div style={{ textAlign: 'center', padding: '4rem' }}>Loading exception requests...</div>
        ) : exceptions.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '4rem', background: 'rgba(255,255,255,0.02)', borderRadius: '16px', border: '1px dashed var(--border)' }}>
            <FileText size={48} color="var(--text-muted)" style={{ marginBottom: '1rem', opacity: 0.5 }} />
            <p style={{ color: 'var(--text-muted)' }}>No approval requests or exceptions found</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {exceptions.map(exc => (
              <div key={exc.id} className="neo-raised" style={{ padding: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <span style={{ fontWeight: '800', fontSize: '1rem' }}>{exc.userName || 'Employee'}</span>
                      <span className="neo-inset" style={{ fontSize: '0.65rem', padding: '2px 8px', color: 'var(--text-muted)', fontWeight: '700' }}>{exc.employeeId || 'N/A'}</span>
                    </div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Requested on {exc.createdAt?.toDate ? exc.createdAt.toDate().toLocaleDateString('en-IN') : 'N/A'}
                    </p>
                  </div>
                  
                  <span className="neo-inset" style={{ 
                    fontSize: '0.7rem', padding: '4px 10px', fontWeight: '800', textTransform: 'uppercase',
                    color: exc.status === 'approved' ? 'var(--success)' : exc.status === 'rejected' ? 'var(--error)' : 'var(--warning)'
                  }}>
                    {exc.status || 'pending'}
                  </span>
                </div>

                <div className="neo-inset" style={{ padding: '0.85rem', borderRadius: '10px', marginBottom: '1rem' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: '700', marginBottom: '4px' }}>Reason / Purpose</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-main)', lineHeight: 1.4 }}>{exc.reason || exc.purpose || 'No reason provided.'}</div>
                </div>

                {exc.status === 'pending' && (
                  <div style={{ display: 'flex', gap: '0.75rem', borderTop: '1px solid var(--border-soft)', paddingTop: '1rem' }}>
                    <button 
                      onClick={() => handleExceptionStatus(exc.id, exc.userId, 'approved')}
                      className="btn-primary"
                      style={{ flex: 1, background: 'var(--success)', color: 'white', border: 'none', padding: '0.6rem 1rem', fontSize: '0.8rem' }}
                    >
                      <CheckCircle size={16} /> Approve Exception
                    </button>
                    <button 
                      onClick={() => handleExceptionStatus(exc.id, exc.userId, 'rejected')}
                      className="btn-primary"
                      style={{ flex: 1, background: 'var(--error)', color: 'white', border: 'none', padding: '0.6rem 1rem', fontSize: '0.8rem' }}
                    >
                      <XCircle size={16} /> Reject Exception
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          CLAIM REVIEW MODAL (WITH POLICY COMPLIANCE TAGS)
      ═══════════════════════════════════════════════════════════════════════ */}
      {selectedClaim && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: isMobile ? '0.5rem' : '1.5rem' }}>
          <div className="glass-card animate-slide-up" style={{ width: '100%', maxWidth: '800px', maxHeight: isMobile ? '92vh' : '88vh', overflowY: 'auto', padding: isMobile ? '1.25rem' : '2rem' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-soft)', paddingBottom: '1rem' }}>
              <div>
                <h2 style={{ fontSize: isMobile ? '1.25rem' : '1.5rem', fontWeight: '800' }}>Review Claim — {selectedClaim.userName}</h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Claim ID: {selectedClaim.id?.slice(0, 8)} • Emp ID: {selectedClaim.employeeId}</p>
              </div>
              <button 
                onClick={() => setSelectedClaim(null)}
                className="neo-raised"
                style={{ background: 'var(--surface)', border: 'none', color: 'var(--text-main)', cursor: 'pointer', padding: '0.5rem', borderRadius: '10px' }}
              >
                <X size={18} />
              </button>
            </div>

            {reviewLoading ? (
              <div style={{ textAlign: 'center', padding: '3rem' }}>Loading claim details...</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                
                {/* Financial Summary */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }} className="grid-2-mobile">
                  <div className="neo-inset" style={{ padding: '0.85rem', borderRadius: '12px', textAlign: 'center' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: '700' }}>Trips Total</div>
                    <div style={{ fontSize: '1.1rem', fontWeight: '800', color: 'var(--primary)', marginTop: '2px' }}>₹{(selectedClaim.tripTotal || 0).toFixed(2)}</div>
                  </div>
                  <div className="neo-inset" style={{ padding: '0.85rem', borderRadius: '12px', textAlign: 'center' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: '700' }}>Expenses Total</div>
                    <div style={{ fontSize: '1.1rem', fontWeight: '800', color: 'var(--primary)', marginTop: '2px' }}>₹{(selectedClaim.expenseTotal || 0).toFixed(2)}</div>
                  </div>
                  <div className="neo-inset" style={{ padding: '0.85rem', borderRadius: '12px', textAlign: 'center' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: '700' }}>Grand Total</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: '900', color: 'var(--success)', marginTop: '2px' }}>₹{(selectedClaim.grandTotal || 0).toFixed(2)}</div>
                  </div>
                </div>

                {/* Trips Section */}
                <div>
                  <h3 style={{ fontSize: '0.95rem', fontWeight: '800', textTransform: 'uppercase', color: 'var(--primary)', marginBottom: '0.75rem' }}>
                    Travel & Trips ({claimDetails.trips.length})
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {claimDetails.trips.map((trip, i) => (
                      <div key={trip.id} className="neo-inset" style={{ padding: '0.85rem', borderRadius: '12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontWeight: '700', fontSize: '0.9rem' }}>{trip.customerName || `Trip #${i + 1}`}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{trip.purpose || 'No purpose stated'} • {trip.tripDate || trip.startDate || 'N/A'}</div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontWeight: '800', color: 'var(--success)' }}>₹{(trip.amount || 0).toFixed(2)}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{(trip.distance || 0).toFixed(2)} km</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Expenses & Receipts (With Policy Compliance Flags) */}
                <div>
                  <h3 style={{ fontSize: '0.95rem', fontWeight: '800', textTransform: 'uppercase', color: 'var(--primary)', marginBottom: '0.75rem' }}>
                    Expense Line Items & Receipts ({claimDetails.expenses.length})
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
                    {claimDetails.expenses.map((exp) => (
                      <div key={exp.id} className="glass-card" style={{ padding: '0.85rem', border: '1px solid var(--border-soft)' }}>
                        {exp.receiptUrl ? (
                          <div style={{ marginBottom: '0.5rem', borderRadius: '8px', overflow: 'hidden', height: '120px', background: `url(${exp.receiptUrl}) center/cover no-repeat`, cursor: 'pointer' }} onClick={() => openReceipt(exp.receiptUrl)} />
                        ) : (
                          <div className="neo-inset" style={{ height: '80px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.75rem', marginBottom: '0.5rem' }}>
                            No Receipt Attached
                          </div>
                        )}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: '700' }}>{exp.type || 'food'}</span>
                          {exp.type === 'food' && exp.foodType && (
                            <span style={{ 
                              fontSize: '0.62rem', 
                              fontWeight: '800', 
                              background: exp.foodType === 'internal' ? 'rgba(99,102,241,0.15)' : 'rgba(16,185,129,0.15)', 
                              color: exp.foodType === 'internal' ? 'var(--primary)' : 'var(--success)', 
                              padding: '1px 5px', 
                              borderRadius: '4px',
                              textTransform: 'uppercase'
                            }}>
                              {exp.foodType}
                            </span>
                          )}
                        </div>
                        {exp.foodType === 'internal' && exp.loginTime && exp.logoutTime && (
                          <div style={{ fontSize: '0.7rem', color: 'var(--primary)', marginTop: '2px', fontWeight: '700' }}>
                            🕒 Shift: {exp.loginTime} – {exp.logoutTime}
                          </div>
                        )}
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-main)', marginTop: '2px' }}>{exp.description || 'No description'}</div>

                        {/* Policy Compliance Flags */}
                        {exp.isPolicyFlagged && (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', marginTop: '6px', fontSize: '0.65rem', fontWeight: '800', background: 'rgba(245,158,11,0.15)', color: 'var(--warning)', padding: '2px 6px', borderRadius: '4px' }}>
                            ⚠️ Policy Flag: {exp.policyNotes?.join(', ') || 'Exceeded Standard Allowance'}
                          </div>
                        )}
                        {!exp.receiptUrl && exp.amount >= 1000 && (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', marginTop: '4px', fontSize: '0.65rem', fontWeight: '800', background: 'rgba(239,68,68,0.15)', color: 'var(--error)', padding: '2px 6px', borderRadius: '4px' }}>
                            ⚠️ Missing Mandatory Receipt (≥₹1,000)
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Modal Footer Actions */}
                <div style={{ display: 'flex', gap: '0.75rem', borderTop: '1px solid var(--border-soft)', paddingTop: '1.25rem', marginTop: '0.5rem' }}>
                  <button 
                    onClick={() => handleDownload(selectedClaim, claimDetails.trips, claimDetails.expenses)}
                    className="neo-raised"
                    style={{ padding: '0.75rem 1rem', background: 'var(--surface)', border: 'none', color: 'var(--text-main)', borderRadius: '10px', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Download size={16} /> Download PDF Form
                  </button>

                  {selectedClaim.status === 'pending' && (
                    <>
                      <button 
                        onClick={() => requestStatusUpdate(selectedClaim.id, 'approved')}
                        className="btn-primary"
                        style={{ flex: 1, background: 'var(--success)', color: 'white', border: 'none', padding: '0.75rem' }}
                      >
                        <CheckCircle size={18} /> Approve Claim
                      </button>
                      <button 
                        onClick={() => requestStatusUpdate(selectedClaim.id, 'rejected')}
                        className="btn-primary"
                        style={{ flex: 1, background: 'var(--error)', color: 'white', border: 'none', padding: '0.75rem' }}
                      >
                        <XCircle size={18} /> Reject Claim
                      </button>
                    </>
                  )}

                  {selectedClaim.status === 'approved' && (
                    <button 
                      onClick={() => requestStatusUpdate(selectedClaim.id, 'paid')}
                      className="btn-primary"
                      style={{ flex: 1, background: 'var(--success)', color: 'white', border: 'none', padding: '0.75rem' }}
                    >
                      <CheckCircle size={18} /> Mark as Disbursed / Paid
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          MODAL: BATCH REJECT REMARK
      ═══════════════════════════════════════════════════════════════════════ */}
      {batchRejectModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 11000, padding: '1.5rem' }}>
          <div className="glass-card animate-zoom-in" style={{ width: '100%', maxWidth: '450px', padding: '2rem' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: '800', marginBottom: '0.5rem', color: 'var(--error)' }}>
              Batch Reject {selectedClaims.length} Claims
            </h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '1rem', fontSize: '0.85rem' }}>
              All trips and expenses for the selected claims will be unlocked and returned to draft state. Please provide an administrative reason.
            </p>

            <textarea 
              placeholder="e.g., Incomplete documentation or out-of-policy weekend trips..."
              value={batchRejectRemark}
              onChange={(e) => setBatchRejectRemark(e.target.value)}
              className="input-field"
              style={{ width: '100%', minHeight: '100px', padding: '0.85rem', marginBottom: '1.25rem', resize: 'vertical' }}
            />

            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button 
                onClick={() => setBatchRejectModal(false)}
                style={{ flex: 1, padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--border)', background: 'none', color: 'var(--text-main)', fontWeight: '700' }}
              >
                Cancel
              </button>
              <button 
                onClick={executeBatchReject}
                disabled={reviewLoading}
                className="btn-primary"
                style={{ flex: 1, background: 'var(--error)', color: 'white', border: 'none', padding: '0.75rem', fontWeight: '800' }}
              >
                {reviewLoading ? 'Rejecting...' : `Confirm Reject (${selectedClaims.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          MODAL: EDIT USER PRICES & POLICY LIMITS
      ═══════════════════════════════════════════════════════════════════════ */}
      {editingUser && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.9)', backdropFilter: 'blur(10px)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div className="glass-card animate-zoom-in" style={{ width: '100%', maxWidth: '450px', padding: '2rem' }}>
            <h2 style={{ fontSize: '1.4rem', fontWeight: '800', marginBottom: '0.5rem', color: 'var(--primary)' }}>Update Profile & Policy Limits</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', fontSize: '0.85rem' }}>Editing compliance rules for <b>{editingUser.name}</b></p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.4rem', fontWeight: '700' }}>EMPLOYEE ID</label>
                <input 
                  type="text" 
                  className="input-field"
                  value={userModalFields.employeeId || ''}
                  onChange={(e) => setUserModalFields({ ...userModalFields, employeeId: e.target.value })}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.4rem', fontWeight: '700' }}>DEPARTMENT</label>
                <input 
                  type="text" 
                  className="input-field"
                  value={userModalFields.department || ''}
                  onChange={(e) => setUserModalFields({ ...userModalFields, department: e.target.value })}
                  placeholder="Sales, Operations, Service..."
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.4rem', fontWeight: '700' }}>TRAVEL RATE (₹/KM)</label>
                  <input 
                    type="number" 
                    className="input-field"
                    value={userModalFields.ratePerKm || ''}
                    onChange={(e) => setUserModalFields({ ...userModalFields, ratePerKm: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.4rem', fontWeight: '700' }}>FOOD LIMIT (₹/DAY)</label>
                  <input 
                    type="number" 
                    className="input-field"
                    value={userModalFields.dailyFoodLimit || ''}
                    onChange={(e) => setUserModalFields({ ...userModalFields, dailyFoodLimit: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.4rem', fontWeight: '700' }}>MANUAL KM CAP</label>
                  <input 
                    type="number" 
                    className="input-field"
                    value={userModalFields.manualKmLimit || ''}
                    placeholder="500"
                    onChange={(e) => setUserModalFields({ ...userModalFields, manualKmLimit: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.4rem', fontWeight: '700' }}>RECEIPT THRESHOLD (₹)</label>
                  <input 
                    type="number" 
                    className="input-field"
                    value={userModalFields.receiptThreshold || ''}
                    placeholder="1000"
                    onChange={(e) => setUserModalFields({ ...userModalFields, receiptThreshold: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.4rem', fontWeight: '700' }}>ROLE</label>
                <select 
                  className="input-field"
                  value={userModalFields.role || 'employee'}
                  onChange={(e) => setUserModalFields({ ...userModalFields, role: e.target.value })}
                >
                  <option value="employee">Employee</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                <button 
                  onClick={() => setEditingUser(null)}
                  style={{ flex: 1, padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--border)', background: 'none', color: 'var(--text-main)', fontWeight: '700' }}
                >
                  Cancel
                </button>
                <button 
                  onClick={handleUpdateUsers}
                  disabled={saveLoading}
                  className="btn-primary" 
                  style={{ flex: 1, padding: '0.75rem', borderRadius: '10px', background: 'var(--primary)', color: 'white', border: 'none' }}
                >
                  {saveLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          MODAL: EXCEPTION ACTION
      ═══════════════════════════════════════════════════════════════════════ */}
      {exceptionAction && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 11000, padding: '1.5rem' }}>
          <div className="glass-card animate-zoom-in" style={{ width: '100%', maxWidth: '450px', padding: '2rem' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: '800', marginBottom: '0.75rem', color: exceptionAction.status === 'approved' ? 'var(--success)' : 'var(--error)' }}>
              {exceptionAction.status === 'approved' ? 'Approve Exception Request' : 'Reject Exception Request'}
            </h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '1.25rem', fontSize: '0.85rem' }}>
              {exceptionAction.status === 'approved' 
                ? 'Optional: Add admin remark for the employee.' 
                : 'Mandatory: Please provide a detailed rejection reason (min 20 characters).'}
            </p>

            <textarea 
              placeholder="Enter remarks here..."
              value={adminRemark}
              onChange={(e) => setAdminRemark(e.target.value)}
              className="input-field"
              style={{ width: '100%', minHeight: '100px', padding: '0.85rem', marginBottom: '1.25rem', resize: 'vertical' }}
            />

            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button 
                onClick={() => setExceptionAction(null)}
                style={{ flex: 1, padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--border)', background: 'none', color: 'var(--text-main)', fontWeight: '700' }}
              >
                Cancel
              </button>
              <button 
                onClick={submitExceptionAction}
                disabled={reviewLoading || (exceptionAction.status === 'rejected' && adminRemark.trim().length < 20)}
                className="btn-primary" 
                style={{ 
                  flex: 1, padding: '0.75rem', borderRadius: '10px',
                  background: exceptionAction.status === 'approved' ? 'var(--success)' : 'var(--error)',
                  color: 'white', fontWeight: '800', border: 'none',
                  opacity: (exceptionAction.status === 'rejected' && adminRemark.trim().length < 20) ? 0.5 : 1
                }}
              >
                {reviewLoading ? 'Processing...' : exceptionAction.status === 'approved' ? 'Approve' : 'Reject'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          MODAL: GENERAL CONFIRMATION
      ═══════════════════════════════════════════════════════════════════════ */}
      {confirmData && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: '1.5rem' }}>
          <div className="glass-card animate-slide-up" style={{ width: '100%', maxWidth: '400px', padding: '2rem', textAlign: 'center' }}>
            <div style={{
              width: '48px', height: '48px', borderRadius: '50%',
              background: confirmData?.onConfirm ? 'rgba(239,68,68,0.15)' : (confirmData?.status === 'approved' || confirmData?.status === 'paid') ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 1rem'
            }}>
              {confirmData?.onConfirm ? (
                <Trash2 size={24} color="#ef4444" />
              ) : (confirmData?.status === 'approved' || confirmData?.status === 'paid') ? (
                <CheckCircle size={24} color="#22c55e" />
              ) : (
                <XCircle size={24} color="#ef4444" />
              )}
            </div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: '800', marginBottom: '0.5rem' }}>
              {confirmData?.title || (
                confirmData?.status === 'approved' ? 'Approve Claim?' : 
                confirmData?.status === 'paid' ? 'Mark as Paid?' : 'Reject Claim?'
              )}
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem', lineHeight: 1.5 }}>
              {confirmData?.message || (
                confirmData?.status === 'approved' ? 'This will mark the claim as approved. The employee will be notified.' :
                confirmData?.status === 'paid' ? 'This will mark this claim as paid. The employee will see that the payment has been disbursed.' :
                'This will reject the claim. The employee can resubmit with corrections.'
              )}
            </p>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button
                onClick={() => setConfirmData(null)}
                disabled={reviewLoading}
                style={{ flex: 1, padding: '0.85rem', borderRadius: '10px', border: '1px solid var(--border)', background: 'none', color: 'var(--text-main)', cursor: 'pointer', fontWeight: '600' }}
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (confirmData.onConfirm) {
                    await confirmData.onConfirm();
                  } else {
                    await executeStatusUpdate();
                  }
                }}
                disabled={reviewLoading}
                className="btn-primary"
                style={{
                  flex: 1, padding: '0.85rem', borderRadius: '10px',
                  background: confirmData.onConfirm ? '#ef4444' : (confirmData.status === 'approved' || confirmData.status === 'paid') ? 'var(--success)' : '#ef4444',
                  color: 'white', border: 'none', fontWeight: '800'
                }}
              >
                {reviewLoading ? 'Processing…' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  </div>
);
};

export default AdminDashboard;
