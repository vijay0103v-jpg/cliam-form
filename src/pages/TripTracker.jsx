import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useGeo } from '../contexts/GeoContext';
import { useToast } from '../contexts/ToastContext';
import { useLang } from '../contexts/LangContext';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { validateManualTripPolicy } from '../services/policyService';
import {
  db, addDoc, collection, serverTimestamp,
  query, where, orderBy, onSnapshot, updateDoc, doc,
  storage, ref, uploadBytes, getDownloadURL
} from '../services/firebase';
import { compressImage, compressImageToBase64, openReceipt } from '../services/imageService';
import { geocodeAddress, calculateDrivingRoutes, reverseGeocodeCoords } from '../services/routeService';
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Play, Square, MapPin, Navigation, History,
  TrendingUp, Signal, AlertTriangle, Loader2,
  Clock, Edit3, Lock, ChevronDown, ChevronUp,
  User, FileText, IndianRupee, Calendar, Check, X,
  Building, CheckCircle2, Search, ArrowRight, Map, Utensils
} from 'lucide-react';
import Footer from '../components/Footer';

// ─── Map Helper: Auto-Fit bounds to the coordinates ─────────────────────────
const FitRouteBounds = ({ path }) => {
  const map = useMap();
  useEffect(() => {
    if (path && path.length > 0) {
      map.fitBounds(path, { padding: [40, 40] });
    }
  }, [path, map]);
  return null;
};

// ─── Map Helper: Recenter map on user location ────────────────────────────────
const RecenterMap = ({ position }) => {
  const map = useMap();
  useEffect(() => {
    if (position) map.setView([position.lat, position.lng], 14);
  }, [position, map]);
  return null;
};

// ─── Map Helper: Center map on a single point ───────────────────────────────
const CenterMapOnPoint = ({ point }) => {
  const map = useMap();
  useEffect(() => {
    if (point) {
      map.setView([point.lat, point.lng], 14);
    }
  }, [point, map]);
  return null;
};

// ─── Map Helper: Fit bounds to two points ────────────────────────────────────
const FitTwoPointsBounds = ({ p1, p2 }) => {
  const map = useMap();
  useEffect(() => {
    if (p1 && p2) {
      map.fitBounds([
        [p1.lat, p1.lng],
        [p2.lat, p2.lng]
      ], { padding: [50, 50] });
    }
  }, [p1, p2, map]);
  return null;
};

// ─── Map Helper: Map click handler ───────────────────────────────────────────
const MapClickHandler = ({ onMapClick }) => {
  useMapEvents({
    click: (e) => {
      onMapClick(e.latlng);
    }
  });
  return null;
};


// ─── Reusable Modal / Form Field ──────────────────────────────────────────────
const FormField = ({ label, icon: Icon, error, children }) => (
  <div style={{ marginBottom: '1.25rem' }}>
    <label style={{ 
      display: 'flex', 
      alignItems: 'center', 
      gap: '0.5rem', 
      fontSize: '0.8rem', 
      color: 'var(--text-muted)', 
      marginBottom: '0.6rem', 
      fontWeight: '700', 
      paddingLeft: '0.25rem' 
    }}>
      {Icon && <Icon size={14} color="var(--primary)" />} {label}
    </label>
    {children}
    {error && <p style={{ color: 'var(--error)', fontSize: '0.75rem', marginTop: '0.4rem', paddingLeft: '0.5rem' }}>{error}</p>}
  </div>
);

const inputStyle = {
  width: '100%', 
  padding: '0.9rem 1.25rem', 
  borderRadius: 'var(--radius-md)',
  border: 'none', 
  background: 'var(--surface)',
  boxShadow: 'var(--shadow-inset)',
  color: 'var(--text-main)', 
  fontSize: '0.95rem', 
  outline: 'none', 
  boxSizing: 'border-box',
  transition: 'var(--transition)'
};

const TripTracker = () => {
  const { userData, currentUser } = useAuth();
  const { toast } = useToast();
  const { t } = useLang();
  const { currentPosition, geoError, loading: geoLoading, getCurrentLocation } = useGeo();

  const [isMobile, setIsMobile] = useState(window.innerWidth < 600);
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 600);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // ── States ──
  const [trackingMode, setTrackingMode] = useState('auto'); // 'auto' | 'manual' | 'outstation'
  const [vehicleType, setVehicleType] = useState('bike'); // 'bike' | 'car'
  const VEHICLE_RATES = { bike: 5, car: 8 };
  const ratePerKm = VEHICLE_RATES[vehicleType];

  // ── Trip History ──
  const [trips, setTrips] = useState([]);
  const [tripsLoading, setTripsLoading] = useState(true);
  const [editingTrip, setEditingTrip] = useState(null);
  const [expandedTripId, setExpandedTripId] = useState(null);

  // ── Auto Distance Calculator Form ──
  const [autoForm, setAutoForm] = useState({
    startLocation: '',
    destination: '',
    customerName: '',
    purpose: '',
    advanceAmount: '',
    tripDate: new Date().toISOString().split('T')[0],
    otherExpenses: ''
  });
  const [autoErrors, setAutoErrors] = useState({});
  const [isCalculating, setIsCalculating] = useState(false);
  const [routes, setRoutes] = useState([]);
  const [activeRouteIndex, setActiveRouteIndex] = useState(0);
  const [autoSaving, setAutoSaving] = useState(false);
  const [isLocatingStart, setIsLocatingStart] = useState(false);

  // Coordinates parsed/resolved during route calculation
  const [resolvedStartCoords, setResolvedStartCoords] = useState(null);
  const [resolvedEndCoords, setResolvedEndCoords] = useState(null);

  // Map Selection and geocoding suggestion states
  const [mapSelectionMode, setMapSelectionMode] = useState('start'); // 'start' | 'destination'
  const [startSuggestions, setStartSuggestions] = useState([]);
  const [destSuggestions, setDestSuggestions] = useState([]);
  const [searchingStart, setSearchingStart] = useState(false);
  const [searchingDest, setSearchingDest] = useState(false);

  // ── Manual KM Form ──
  const emptyManualForm = () => ({
    startLocation: '',
    destination: '',
    distance: '',
    manualReason: '',
    customerName: '',
    purpose: '',
    advanceAmount: '',
    tripDate: new Date().toISOString().split('T')[0],
    otherExpenses: ''
  });
  const [manualForm, setManualForm] = useState(emptyManualForm());
  const [manualErrors, setManualErrors] = useState({});
  const [manualSaving, setManualSaving] = useState(false);

  // ── Edit Saved Trip Form ──
  const emptyEditForm = () => ({
    customerName: '',
    purpose: '',
    advanceAmount: '',
    tripDate: new Date().toISOString().split('T')[0],
  });
  const [editForm, setEditForm] = useState(emptyEditForm());

  // ── Outstation Form ──
  const emptyOutstationForm = () => ({
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    startLocation: '',
    destination: '',
    transportMode: 'flight',
    transportCost: '',
    lodgingCost: '',
    foodCost: '',
    otherExpenses: '',
    customerName: '',
    purpose: '',
    advanceAmount: '',
  });
  const [outstationForm, setOutstationForm] = useState(emptyOutstationForm());
  const [outstationErrors, setOutstationErrors] = useState({});
  const [outstationSaving, setOutstationSaving] = useState(false);

  const [outstationImages, setOutstationImages] = useState([]);
  const [outstationPreviews, setOutstationPreviews] = useState([]);
  const [outstationDaily, setOutstationDaily] = useState([]);

  // Helper to generate dates array
  const getDatesArray = (start, end) => {
    const dates = [];
    let curr = new Date(start);
    const last = new Date(end);
    let limit = 0;
    while (curr <= last && limit < 31) {
      dates.push(curr.toISOString().split('T')[0]);
      curr.setDate(curr.getDate() + 1);
      limit++;
    }
    return dates;
  };

  // Sync outstationDaily breakdown when outstation start/end dates change
  useEffect(() => {
    if (!outstationForm.startDate || !outstationForm.endDate) return;
    if (outstationForm.startDate > outstationForm.endDate) return;

    const dates = getDatesArray(outstationForm.startDate, outstationForm.endDate);
    
    setOutstationDaily(prev => {
      const prevMap = {};
      prev.forEach(item => {
        prevMap[item.date] = { foodCost: item.foodCost, lodgingCost: item.lodgingCost };
      });

      return dates.map(date => ({
        date,
        foodCost: prevMap[date]?.foodCost || '',
        lodgingCost: prevMap[date]?.lodgingCost || ''
      }));
    });
  }, [outstationForm.startDate, outstationForm.endDate]);

  // ── Fetch Trip History (Real-time) ──
  useEffect(() => {
    if (!currentUser) return;
    setTripsLoading(true);
    const q = query(
      collection(db, 'trips'),
      where('userId', '==', currentUser.uid),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(q, (snap) => {
      setTrips(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setTripsLoading(false);
    }, (err) => {
      console.error('Trips fetch error:', err);
      setTripsLoading(false);
    });
    return unsub;
  }, [currentUser]);

  // Auto-fetch current location on mount if not available
  useEffect(() => {
    if (!currentPosition) {
      getCurrentLocation();
    }
  }, [currentPosition, getCurrentLocation]);

  // Debounced search for Start Location suggestions (biased to nearby location)
  useEffect(() => {
    if (!autoForm.startLocation || autoForm.startLocation.trim().length < 2) {
      setStartSuggestions([]);
      return;
    }
    // If input exactly matches already resolved coordinates name, skip fetching suggestions
    if (resolvedStartCoords && resolvedStartCoords.name === autoForm.startLocation.trim()) {
      setStartSuggestions([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      setSearchingStart(true);
      try {
        const results = await geocodeAddress(autoForm.startLocation.trim(), currentPosition);
        setStartSuggestions(results);
      } catch (err) {
        console.error('Suggestions error:', err);
      } finally {
        setSearchingStart(false);
      }
    }, 600);

    return () => clearTimeout(delayDebounceFn);
  }, [autoForm.startLocation, resolvedStartCoords, currentPosition]);

  // Debounced search for Destination suggestions (biased to start location or nearby location)
  useEffect(() => {
    if (!autoForm.destination || autoForm.destination.trim().length < 2) {
      setDestSuggestions([]);
      return;
    }
    // If input exactly matches already resolved coordinates name, skip fetching suggestions
    if (resolvedEndCoords && resolvedEndCoords.name === autoForm.destination.trim()) {
      setDestSuggestions([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      setSearchingDest(true);
      try {
        const proximity = resolvedStartCoords || currentPosition;
        const results = await geocodeAddress(autoForm.destination.trim(), proximity);
        setDestSuggestions(results);
      } catch (err) {
        console.error('Suggestions error:', err);
      } finally {
        setSearchingDest(false);
      }
    }, 600);

    return () => clearTimeout(delayDebounceFn);
  }, [autoForm.destination, resolvedEndCoords, resolvedStartCoords, currentPosition]);

  // Click outside to close suggestion dropdowns
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!e.target.closest('.suggestion-container') && !e.target.closest('input')) {
        setStartSuggestions([]);
        setDestSuggestions([]);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  // Direct Route Calculation helper
  const calculateRouteDirectly = async (startPoint, destPoint) => {
    if (!startPoint || !destPoint) return;
    setIsCalculating(true);
    setRoutes([]);
    try {
      const resolvedRoutes = await calculateDrivingRoutes(
        { lat: startPoint.lat, lng: startPoint.lng },
        { lat: destPoint.lat, lng: destPoint.lng }
      );
      if (resolvedRoutes.length === 0) {
        throw new Error('No driving route found between these locations.');
      }
      setRoutes(resolvedRoutes);
      setActiveRouteIndex(0);
      toast.success(`Found ${resolvedRoutes.length} route options!`);
    } catch (err) {
      console.error(err);
      toast.error(err.message || 'Route calculation failed.');
    } finally {
      setIsCalculating(false);
    }
  };

  // Select start address from suggestions dropdown
  const handleSelectStartSuggestion = async (suggestion) => {
    const name = suggestion.display_name;
    const newPoint = { lat: suggestion.lat, lng: suggestion.lng, name };
    setAutoForm(prev => ({ ...prev, startLocation: name }));
    setResolvedStartCoords(newPoint);
    setStartSuggestions([]);
    
    if (resolvedEndCoords) {
      await calculateRouteDirectly(newPoint, resolvedEndCoords);
    } else {
      setMapSelectionMode('destination');
    }
  };

  // Select destination address from suggestions dropdown
  const handleSelectDestSuggestion = async (suggestion) => {
    const name = suggestion.display_name;
    const newPoint = { lat: suggestion.lat, lng: suggestion.lng, name };
    setAutoForm(prev => ({ ...prev, destination: name }));
    setResolvedEndCoords(newPoint);
    setDestSuggestions([]);
    
    if (resolvedStartCoords) {
      await calculateRouteDirectly(resolvedStartCoords, newPoint);
    }
  };

  // Handle direct Leaflet Map clicks
  const handleMapClick = async (latlng) => {
    const { lat, lng } = latlng;
    setStartSuggestions([]); // Clear open suggestions
    setDestSuggestions([]);
    toast.info('Reverse-geocoding selected point...', { duration: 2000 });
    
    try {
      const address = await reverseGeocodeCoords(lat, lng);
      const newPoint = { lat, lng, name: address };

      if (mapSelectionMode === 'start') {
        setAutoForm(prev => ({ ...prev, startLocation: address }));
        setResolvedStartCoords(newPoint);
        setMapSelectionMode('destination');
        
        if (resolvedEndCoords) {
          await calculateRouteDirectly(newPoint, resolvedEndCoords);
        }
      } else {
        setAutoForm(prev => ({ ...prev, destination: address }));
        setResolvedEndCoords(newPoint);
        
        if (resolvedStartCoords) {
          await calculateRouteDirectly(resolvedStartCoords, newPoint);
        }
      }
      toast.success('Location updated from map!');
    } catch (err) {
      console.error(err);
      toast.error('Could not resolve address for this location.');
    }
  };

  // ── Autofill current location for Auto Route start location ──
  const handleUseCurrentLocation = async () => {
    setIsLocatingStart(true);
    try {
      const coords = await getCurrentLocation();
      if (coords) {
        toast.info('Reverse-geocoding current location...');
        const address = await reverseGeocodeCoords(coords.lat, coords.lng);
        setAutoForm(prev => ({ ...prev, startLocation: address }));
        setResolvedStartCoords({ lat: coords.lat, lng: coords.lng, name: address });
        toast.success('Current location updated!');
      } else {
        toast.error('Failed to get current coordinates. Please type the address.');
      }
    } catch (err) {
      console.error(err);
      toast.error('Error fetching location.');
    } finally {
      setIsLocatingStart(false);
    }
  };

  // ── Calculate Driving Routes & Alternatives ──
  const handleCalculateRoute = async () => {
    const errors = {};
    if (!autoForm.startLocation.trim()) errors.startLocation = 'Start Location is required.';
    if (!autoForm.destination.trim()) errors.destination = 'Destination is required.';
    
    if (Object.keys(errors).length > 0) {
      setAutoErrors(errors);
      return;
    }
    setAutoErrors({});
    setIsCalculating(true);
    setRoutes([]);

    try {
      // 1. Geocode Start Location (if not already resolved from GPS)
      let startPoint = resolvedStartCoords;
      if (!startPoint || startPoint.name !== autoForm.startLocation.trim()) {
        const startResults = await geocodeAddress(autoForm.startLocation.trim(), currentPosition);
        if (startResults.length === 0) {
          throw new Error('Start Location could not be resolved. Try a different address.');
        }
        startPoint = startResults[0];
      }

      // 2. Geocode Destination (if not already resolved)
      let destPoint = resolvedEndCoords;
      if (!destPoint || destPoint.name !== autoForm.destination.trim()) {
        const destProximity = startPoint || currentPosition;
        const destResults = await geocodeAddress(autoForm.destination.trim(), destProximity);
        if (destResults.length === 0) {
          throw new Error('Destination Location could not be resolved. Try a different address.');
        }
        destPoint = destResults[0];
      }

      setResolvedStartCoords({ lat: startPoint.lat, lng: startPoint.lng, name: autoForm.startLocation.trim() });
      setResolvedEndCoords({ lat: destPoint.lat, lng: destPoint.lng, name: autoForm.destination.trim() });

      // 3. Fetch routing from OSRM
      const resolvedRoutes = await calculateDrivingRoutes(
        { lat: startPoint.lat, lng: startPoint.lng },
        { lat: destPoint.lat, lng: destPoint.lng }
      );

      if (resolvedRoutes.length === 0) {
        throw new Error('No driving route found between these locations.');
      }

      setRoutes(resolvedRoutes);
      setActiveRouteIndex(0);
      toast.success(`Found ${resolvedRoutes.length} route options!`);
    } catch (err) {
      console.error(err);
      toast.error(err.message || 'Route calculation failed.');
    } finally {
      setIsCalculating(false);
    }
  };

  // ── Save Auto Calculated Visit Claim ──
  const handleSaveAutoTrip = async (e) => {
    e.preventDefault();
    if (routes.length === 0) {
      toast.warning('Please calculate the route first.');
      return;
    }

    const errors = {};
    if (!autoForm.customerName.trim()) errors.customerName = 'Customer Name is required.';
    if (!autoForm.purpose.trim()) errors.purpose = 'Purpose of visit is required.';
    
    if (Object.keys(errors).length > 0) {
      setAutoErrors(errors);
      return;
    }
    setAutoErrors({});

    const selectedRoute = routes[activeRouteIndex];
    setAutoSaving(true);

    try {
      const distanceVal = selectedRoute.distance;
      const amountVal = distanceVal * ratePerKm;

      await addDoc(collection(db, 'trips'), {
        userId: currentUser.uid,
        type: 'auto',
        vehicleType,
        ratePerKm,
        startLocation: autoForm.startLocation.trim(),
        destination: autoForm.destination.trim(),
        distance: distanceVal,
        amount: parseFloat(amountVal.toFixed(2)),
        duration: selectedRoute.duration,
        path: selectedRoute.path, // coordinates array
        customerName: autoForm.customerName.trim(),
        purpose: autoForm.purpose.trim(),
        advanceAmount: parseFloat(autoForm.advanceAmount || 0),
        otherExpenses: parseFloat(autoForm.otherExpenses || 0),
        tripDate: autoForm.tripDate,
        isSuspicious: false,
        status: 'completed',
        createdAt: serverTimestamp()
      });

      toast.success('Local visit logged successfully!');
      
      // Reset Form state
      setAutoForm({
        startLocation: '',
        destination: '',
        customerName: '',
        purpose: '',
        advanceAmount: '',
        tripDate: new Date().toISOString().split('T')[0],
        otherExpenses: ''
      });
      setRoutes([]);
      setResolvedStartCoords(null);
      setResolvedEndCoords(null);
    } catch (err) {
      console.error('Save visit error:', err);
      toast.error('Failed to log your visit claim.');
    } finally {
      setAutoSaving(false);
    }
  };

  // ── Save Manual Trip ──
  const handleSaveManualTrip = async () => {
    const errors = {};
    if (!manualForm.startLocation.trim()) errors.startLocation = 'Start Location is required.';
    if (!manualForm.destination.trim()) errors.destination = 'Destination is required.';
    if (!manualForm.distance || isNaN(Number(manualForm.distance)) || Number(manualForm.distance) <= 0) {
      errors.distance = 'Valid distance required.';
    }

    if (Object.keys(errors).length > 0) {
      setManualErrors(errors);
      return;
    }
    setManualErrors({});

    const policy = validateManualTripPolicy(userData, manualForm.distance);
    if (!policy.valid) {
      setManualErrors({ distance: policy.reason });
      return;
    }

    setManualSaving(true);
    try {
      const distanceVal = parseFloat(manualForm.distance);
      const amountVal = distanceVal * ratePerKm;
      const isSuspicious = policy.severity === 'warning';

      await addDoc(collection(db, 'trips'), {
        userId: currentUser.uid,
        type: 'manual',
        vehicleType,
        ratePerKm,
        startLocation: manualForm.startLocation.trim(),
        destination: manualForm.destination.trim(),
        manualReason: manualForm.manualReason ? manualForm.manualReason.trim() : '',
        distance: distanceVal,
        amount: parseFloat(amountVal.toFixed(2)),
        customerName: manualForm.customerName.trim(),
        purpose: manualForm.purpose.trim(),
        advanceAmount: parseFloat(manualForm.advanceAmount || 0),
        otherExpenses: parseFloat(manualForm.otherExpenses || 0),
        tripDate: manualForm.tripDate,
        isSuspicious,
        status: 'completed',
        createdAt: serverTimestamp(),
      });

      if (isSuspicious) {
        toast.warning(policy.reason, { title: 'Limits Exceeded', duration: 6000 });
      } else {
        toast.success('Manual trip saved successfully!');
      }

      setManualForm(emptyManualForm());
      setTrackingMode('manual');
    } catch (err) {
      console.error('Save manual trip error:', err);
      toast.error('Failed to save manual trip.');
    } finally {
      setManualSaving(false);
    }
  };

  const handleOutstationImagesChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;
    
    setOutstationImages(prev => [...prev, ...files]);
    
    const newPreviews = files.map(file => {
      if (file.type.startsWith('image/')) {
        return URL.createObjectURL(file);
      }
      return 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="%23ef4444" stroke-width="2"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>';
    });
    
    setOutstationPreviews(prev => [...prev, ...newPreviews]);
  };

  const handleRemoveOutstationImage = (indexToRemove) => {
    setOutstationImages(prev => prev.filter((_, idx) => idx !== indexToRemove));
    setOutstationPreviews(prev => {
      const urlToRevoke = prev[indexToRemove];
      if (urlToRevoke && urlToRevoke.startsWith('blob:')) {
        URL.revokeObjectURL(urlToRevoke);
      }
      return prev.filter((_, idx) => idx !== indexToRemove);
    });
  };

  // ── Save Outstation Trip ──
  const handleSaveOutstationTrip = async () => {
    const errors = {};
    if (!outstationForm.startLocation.trim()) errors.startLocation = 'Start Location is required.';
    if (!outstationForm.destination.trim()) errors.destination = 'Destination is required.';
    if (!outstationForm.purpose.trim()) errors.purpose = 'Purpose of visit is required.';
    if (!outstationForm.customerName.trim()) errors.customerName = 'Customer Name is required.';
    if (!outstationForm.startDate) errors.startDate = 'Start date is required.';
    if (!outstationForm.endDate) errors.endDate = 'End date is required.';
    if (outstationForm.startDate && outstationForm.endDate && outstationForm.startDate > outstationForm.endDate) {
      errors.endDate = 'End date cannot be before start date.';
    }

    if (Object.keys(errors).length > 0) {
      setOutstationErrors(errors);
      return;
    }
    setOutstationErrors({});

    setOutstationSaving(true);
    try {
      // 1. Upload multiple receipts in parallel with compression and database fallback
      const uploadPromises = outstationImages.map(async (file) => {
        try {
          const compressed = await compressImage(file);
          const storageRef = ref(storage, `receipts/${currentUser.uid}/${Date.now()}_${compressed.name || file.name}`);
          await uploadBytes(storageRef, compressed);
          return await getDownloadURL(storageRef);
        } catch (storageErr) {
          console.warn('Trip receipt storage upload failed, using fallback:', storageErr);
          if (
            storageErr.code === 'storage/quota-exceeded' || 
            storageErr.code === 'storage/unauthorized' ||
            storageErr.message?.includes('quota') ||
            storageErr.message?.includes('exceeded')
          ) {
            return await compressImageToBase64(file, { maxWidth: 800, maxHeight: 800, quality: 0.60 });
          }
          throw storageErr;
        }
      });
      const downloadURLs = await Promise.all(uploadPromises);

      // 2. Process day-wise food and lodging
      const dailyBreakdownProcessed = outstationDaily.map(day => ({
        date: day.date,
        foodCost: parseFloat(day.foodCost || 0),
        lodgingCost: parseFloat(day.lodgingCost || 0)
      }));

      const totalFoodCost = dailyBreakdownProcessed.reduce((s, d) => s + d.foodCost, 0);
      const totalLodgingCost = dailyBreakdownProcessed.reduce((s, d) => s + d.lodgingCost, 0);
      const transportCost = parseFloat(outstationForm.transportCost || 0);
      const miscCost = parseFloat(outstationForm.otherExpenses || 0);
      const totalAmount = transportCost + totalLodgingCost + totalFoodCost + miscCost;

      await addDoc(collection(db, 'trips'), {
        userId: currentUser.uid,
        type: 'outstation',
        startDate: outstationForm.startDate,
        endDate: outstationForm.endDate,
        startLocation: outstationForm.startLocation.trim(),
        destination: outstationForm.destination.trim(),
        transportMode: outstationForm.transportMode,
        transportCost,
        lodgingCost: totalLodgingCost,
        foodCost: totalFoodCost,
        dailyBreakdown: dailyBreakdownProcessed,
        otherExpenses: miscCost,
        distance: 0,
        amount: parseFloat(totalAmount.toFixed(2)),
        customerName: outstationForm.customerName.trim(),
        purpose: outstationForm.purpose.trim(),
        advanceAmount: parseFloat(outstationForm.advanceAmount || 0),
        tripDate: outstationForm.startDate,
        receiptUrl: downloadURLs[0] || null, // legacy support
        receiptUrls: downloadURLs,            // multiple uploads array
        status: 'completed',
        createdAt: serverTimestamp(),
      });

      toast.success('Outstation claim saved successfully!');
      
      outstationPreviews.forEach(url => {
        if (url && url.startsWith('blob:')) {
          URL.revokeObjectURL(url);
        }
      });

      setOutstationForm(emptyOutstationForm());
      setOutstationImages([]);
      setOutstationPreviews([]);
      setTrackingMode('outstation');
    } catch (err) {
      console.error('Save outstation claim error:', err);
      if (err.code === 'storage/quota-exceeded') {
        toast.error('Firebase Storage quota exceeded. Please upgrade your Firebase plan or delete older receipts.', { title: 'Storage Limit Reached' });
      } else if (err.code === 'storage/unauthorized') {
        toast.error('Storage permission denied. Please log in again.');
      } else {
        toast.error(`Failed to save outstation claim: ${err.message || 'Unknown error'}`);
      }
    } finally {
      setOutstationSaving(false);
    }
  };

  // ── Open Edit Dialog ──
  const openEdit = (trip) => {
    if (trip.status === 'claimed') {
      toast.info('This trip is locked — it has been included in a submitted claim.', { title: 'Locked' });
      return;
    }
    setEditingTrip(trip);
    // Standard metadata values edited in the modal
    setEditForm({
      customerName: trip.customerName || '',
      purpose: trip.purpose || '',
      advanceAmount: trip.advanceAmount !== undefined ? String(trip.advanceAmount) : '',
      tripDate: trip.tripDate || new Date().toISOString().split('T')[0],
    });
  };

  // ── Save Edited Trip Metadata ──
  const saveEdit = async () => {
    if (!editForm.customerName.trim() || !editForm.purpose.trim()) {
      toast.error('Customer name and Purpose are required.');
      return;
    }

    setManualSaving(true);
    try {
      await updateDoc(doc(db, 'trips', editingTrip.id), {
        customerName: editForm.customerName.trim(),
        purpose: editForm.purpose.trim(),
        advanceAmount: parseFloat(editForm.advanceAmount || 0),
        tripDate: editForm.tripDate,
      });
      toast.success('Trip details updated!');
      setEditingTrip(null);
    } catch (err) {
      console.error('Edit save error:', err);
      toast.error('Failed to update trip details.');
    } finally {
      setManualSaving(false);
    }
  };

  // ── Status Chip Helper ──
  const statusChip = (status) => {
    const map = {
      completed: { bg: 'var(--surface)', color: 'var(--primary)', label: 'Completed' },
      claimed:   { bg: 'var(--surface)', color: 'var(--warning)', label: 'In Claim'  },
      approved:  { bg: 'var(--surface)', color: 'var(--success)', label: 'Approved'  },
    };
    const s = map[status] || map.completed;
    return (
      <span style={{ 
        fontSize: '0.7rem', 
        fontWeight: '800', 
        padding: '4px 12px', 
        borderRadius: '20px', 
        background: s.bg, 
        color: s.color,
        boxShadow: 'var(--shadow-inset)',
        textTransform: 'uppercase',
        letterSpacing: '0.5px'
      }}>
        {s.label}
      </span>
    );
  };

  return (
    <div style={{ minHeight: '100vh', position: 'relative', background: 'var(--bg-dark)' }}>
      <div style={{ maxWidth: '600px', margin: '0 auto', padding: '1.5rem', paddingBottom: '6rem', position: 'relative', zIndex: 1, color: 'var(--text-main)' }}>
        
        <header className="animate-slide-up delay-100" style={{ marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: '800', marginBottom: '0.25rem' }}>{t('nav_trip')}</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Log your business travel automatically</p>
        </header>

        {/* ── Mode Toggle ── */}
        <div style={{ 
          display: 'flex', 
          background: 'var(--surface)', 
          borderRadius: '20px', 
          padding: '8px', 
          marginBottom: '1rem',
          boxShadow: 'var(--shadow-inset)'
        }}>
          <button
            onClick={() => setTrackingMode('auto')}
            style={{ 
              flex: 1, 
              padding: isMobile ? '0.75rem 0.25rem' : '0.85rem', 
              borderRadius: '14px', 
              border: 'none',
              background: trackingMode === 'auto' ? 'var(--surface)' : 'transparent',
              boxShadow: trackingMode === 'auto' ? 'var(--shadow-raised)' : 'none',
              color: trackingMode === 'auto' ? 'var(--primary)' : 'var(--text-muted)',
              fontWeight: '700', 
              cursor: 'pointer',
              transition: 'var(--transition)',
              fontSize: isMobile ? '0.75rem' : '0.95rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: isMobile ? '0.25rem' : '0.5rem' }}>
              <Map size={isMobile ? 14 : 18} /> {t('trip_tab_auto')}
            </div>
          </button>
          <button
            onClick={() => setTrackingMode('manual')}
            style={{ 
              flex: 1, 
              padding: isMobile ? '0.75rem 0.25rem' : '0.85rem', 
              borderRadius: '14px', 
              border: 'none',
              background: trackingMode === 'manual' ? 'var(--surface)' : 'transparent',
              boxShadow: trackingMode === 'manual' ? 'var(--shadow-raised)' : 'none',
              color: trackingMode === 'manual' ? 'var(--primary)' : 'var(--text-muted)',
              fontWeight: '700', 
              cursor: 'pointer',
              transition: 'var(--transition)',
              fontSize: isMobile ? '0.75rem' : '0.95rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: isMobile ? '0.25rem' : '0.5rem' }}>
              <Edit3 size={isMobile ? 14 : 18} /> Manual KM
            </div>
          </button>
          <button
            onClick={() => setTrackingMode('outstation')}
            style={{ 
              flex: 1, 
              padding: isMobile ? '0.75rem 0.25rem' : '0.85rem', 
              borderRadius: '14px', 
              border: 'none',
              background: trackingMode === 'outstation' ? 'var(--surface)' : 'transparent',
              boxShadow: trackingMode === 'outstation' ? 'var(--shadow-raised)' : 'none',
              color: trackingMode === 'outstation' ? 'var(--primary)' : 'var(--text-muted)',
              fontWeight: '700', 
              cursor: 'pointer',
              transition: 'var(--transition)',
              fontSize: isMobile ? '0.75rem' : '0.95rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: isMobile ? '0.25rem' : '0.5rem' }}>
              <Building size={isMobile ? 14 : 18} /> {t('trip_tab_outstation')}
            </div>
          </button>
        </div>

        {/* ── Vehicle Type Toggle ── */}
        <div className="animate-slide-up" style={{ marginBottom: '2rem' }}>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.6rem', paddingLeft: '0.25rem' }}>
            Vehicle Type
          </p>
          <div style={{ display: 'flex', gap: '1rem' }}>
            {[{ id: 'bike', label: 'Bike', rate: 5 }, { id: 'car', label: 'Car', rate: 8 }].map(v => (
              <button
                key={v.id}
                onClick={() => setVehicleType(v.id)}
                style={{
                  flex: 1,
                  padding: '1.1rem 1rem',
                  borderRadius: '16px',
                  border: vehicleType === v.id ? '2px solid var(--primary)' : '2px solid transparent',
                  background: 'var(--surface)',
                  boxShadow: vehicleType === v.id ? 'var(--shadow-inset)' : 'var(--shadow-raised)',
                  color: vehicleType === v.id ? 'var(--primary)' : 'var(--text-muted)',
                  fontWeight: '800',
                  fontSize: '1.05rem',
                  cursor: 'pointer',
                  transition: 'var(--transition)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                }}
              >
                <span>{v.id === 'bike' ? 'Bike' : 'Car'}</span>
                <span style={{ fontSize: '0.75rem', fontWeight: '700', opacity: 0.8 }}>₹{v.rate}/km</span>
              </button>
            ))}
          </div>
        </div>

        {/* ── TAB 1: Auto Route Distance Calculator ── */}
        {trackingMode === 'auto' && (
          <div className="animate-slide-up">
            <div className="neo-raised" style={{ padding: '2rem', borderRadius: '24px', marginBottom: '2rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: '850', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)' }}>
                <MapPin size={20} /> {t('trip_tab_auto')}
              </h3>

              {/* Start Location Input */}
              <FormField label="Start Location Address" icon={MapPin} error={autoErrors.startLocation}>
                <div style={{ position: 'relative' }}>
                  <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <input
                      type="text"
                      placeholder="e.g. Office, City Center"
                      value={autoForm.startLocation}
                      onChange={e => setAutoForm(prev => ({ ...prev, startLocation: e.target.value }))}
                      style={{ ...inputStyle, flex: 1 }}
                    />
                    <button
                      type="button"
                      onClick={handleUseCurrentLocation}
                      disabled={isLocatingStart}
                      className="btn-primary"
                      style={{ padding: '0.9rem 1.25rem', fontSize: '0.85rem', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                    >
                      {isLocatingStart ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <>
                          <Navigation size={14} /> My Location
                        </>
                      )}
                    </button>
                  </div>
                  {/* Start Location Autocomplete suggestions */}
                  {searchingStart && (
                    <div style={{ position: 'absolute', width: '100%', zIndex: 1000, background: 'var(--surface)', borderRadius: '12px', padding: '0.6rem 1rem', marginTop: '0.25rem', boxShadow: 'var(--shadow-raised)', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Searching locations...
                    </div>
                  )}
                  {startSuggestions.length > 0 && (
                    <div className="neo-raised suggestion-container" style={{ 
                      position: 'absolute', 
                      width: '100%', 
                      zIndex: 1000, 
                      maxHeight: '200px', 
                      overflowY: 'auto', 
                      borderRadius: '12px', 
                      background: 'var(--surface)', 
                      marginTop: '0.25rem',
                      boxShadow: 'var(--shadow-raised)',
                      border: '1px solid rgba(255,255,255,0.05)'
                    }}>
                      {startSuggestions.map((suggestion, index) => (
                        <div 
                          key={index} 
                          onClick={() => handleSelectStartSuggestion(suggestion)}
                          style={{ 
                            padding: '0.8rem 1rem', 
                            cursor: 'pointer', 
                            borderBottom: index !== startSuggestions.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none',
                            fontSize: '0.85rem',
                            color: 'var(--text-main)',
                            transition: 'background 0.2s',
                            textAlign: 'left'
                          }}
                          onMouseEnter={e => e.target.style.background = 'rgba(255,255,255,0.05)'}
                          onMouseLeave={e => e.target.style.background = 'transparent'}
                        >
                          {suggestion.display_name}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </FormField>

              {/* Destination Input */}
              <FormField label="Destination Address" icon={MapPin} error={autoErrors.destination}>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    placeholder="e.g. Client Site, Industrial Area"
                    value={autoForm.destination}
                    onChange={e => setAutoForm(prev => ({ ...prev, destination: e.target.value }))}
                    style={inputStyle}
                  />
                  {/* Destination Autocomplete suggestions */}
                  {searchingDest && (
                    <div style={{ position: 'absolute', width: '100%', zIndex: 1000, background: 'var(--surface)', borderRadius: '12px', padding: '0.6rem 1rem', marginTop: '0.25rem', boxShadow: 'var(--shadow-raised)', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Searching locations...
                    </div>
                  )}
                  {destSuggestions.length > 0 && (
                    <div className="neo-raised suggestion-container" style={{ 
                      position: 'absolute', 
                      width: '100%', 
                      zIndex: 1000, 
                      maxHeight: '200px', 
                      overflowY: 'auto', 
                      borderRadius: '12px', 
                      background: 'var(--surface)', 
                      marginTop: '0.25rem',
                      boxShadow: 'var(--shadow-raised)',
                      border: '1px solid rgba(255,255,255,0.05)'
                    }}>
                      {destSuggestions.map((suggestion, index) => (
                        <div 
                          key={index} 
                          onClick={() => handleSelectDestSuggestion(suggestion)}
                          style={{ 
                            padding: '0.8rem 1rem', 
                            cursor: 'pointer', 
                            borderBottom: index !== destSuggestions.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none',
                            fontSize: '0.85rem',
                            color: 'var(--text-main)',
                            transition: 'background 0.2s',
                            textAlign: 'left'
                          }}
                          onMouseEnter={e => e.target.style.background = 'rgba(255,255,255,0.05)'}
                          onMouseLeave={e => e.target.style.background = 'transparent'}
                        >
                          {suggestion.display_name}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </FormField>

              <button
                type="button"
                onClick={handleCalculateRoute}
                disabled={isCalculating}
                className="btn-primary"
                style={{ width: '100%', padding: '1rem', marginTop: '0.5rem', color: 'var(--primary)' }}
              >
                {isCalculating ? (
                  <>
                    <Loader2 size={18} className="animate-spin" /> Calculating route...
                  </>
                ) : (
                  <>
                    <ArrowRight size={18} /> Calculate Route & Distance
                  </>
                )}
              </button>
            </div>

            {/* Map Click Action Toggle Control */}
            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.85rem', justifyContent: 'center', alignItems: 'center' }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                📍 Click map to set:
              </span>
              <div className="neo-inset" style={{ display: 'inline-flex', padding: '4px', borderRadius: '12px' }}>
                <button
                  type="button"
                  onClick={() => setMapSelectionMode('start')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '8px',
                    border: 'none',
                    background: mapSelectionMode === 'start' ? 'var(--primary)' : 'transparent',
                    color: mapSelectionMode === 'start' ? '#fff' : 'var(--text-muted)',
                    fontWeight: '800',
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                  }}
                >
                  Start Location
                </button>
                <button
                  type="button"
                  onClick={() => setMapSelectionMode('destination')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '8px',
                    border: 'none',
                    background: mapSelectionMode === 'destination' ? 'var(--primary)' : 'transparent',
                    color: mapSelectionMode === 'destination' ? '#fff' : 'var(--text-muted)',
                    fontWeight: '800',
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                  }}
                >
                  Destination
                </button>
              </div>
            </div>

            {/* Map Display (Always Present) */}
            <div className="neo-inset animate-slide-up" style={{ height: '300px', borderRadius: '24px', padding: '10px', overflow: 'hidden', marginBottom: '2rem', position: 'relative' }}>
              <div style={{ width: '100%', height: '100%', borderRadius: '14px', overflow: 'hidden' }}>
                <MapContainer
                  center={[13.0827, 80.2707]} // Chennai, India center fallback
                  zoom={12}
                  style={{ height: '100%', width: '100%', cursor: 'crosshair' }}
                  zoomControl={false}
                >
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  
                  {/* Map click event listener */}
                  <MapClickHandler onMapClick={handleMapClick} />
                  
                  {/* Universal start/end markers */}
                  {resolvedStartCoords && (
                    <Marker position={[resolvedStartCoords.lat, resolvedStartCoords.lng]}>
                      <Popup>Start: {autoForm.startLocation || 'Start Location'}</Popup>
                    </Marker>
                  )}

                  {resolvedEndCoords && (
                    <Marker position={[resolvedEndCoords.lat, resolvedEndCoords.lng]}>
                      <Popup>Destination: {autoForm.destination || 'Destination Location'}</Popup>
                    </Marker>
                  )}

                  {/* Auto fitting and centering view bounds */}
                  {routes.length > 0 ? (
                    <>
                      {/* Render all alternative routes first in gray */}
                      {routes.map((route, idx) => {
                        if (idx === activeRouteIndex) return null;
                        return (
                          <Polyline
                            key={route.id}
                            positions={route.path}
                            color="#94a3b8"
                            weight={4}
                            opacity={0.5}
                            dashArray="5, 10"
                            eventHandlers={{
                              click: () => setActiveRouteIndex(idx)
                            }}
                          />
                        );
                      })}

                      {/* Render active route on top in highlighted solid color */}
                      <Polyline
                        positions={routes[activeRouteIndex].path}
                        color="var(--primary)"
                        weight={6}
                        opacity={0.85}
                      />
                      
                      <FitRouteBounds path={routes[activeRouteIndex].path} />
                    </>
                  ) : (
                    <>
                      {resolvedStartCoords && !resolvedEndCoords && (
                        <CenterMapOnPoint point={resolvedStartCoords} />
                      )}
                      {resolvedEndCoords && !resolvedStartCoords && (
                        <CenterMapOnPoint point={resolvedEndCoords} />
                      )}
                      {resolvedStartCoords && resolvedEndCoords && (
                        <FitTwoPointsBounds p1={resolvedStartCoords} p2={resolvedEndCoords} />
                      )}
                      {!resolvedStartCoords && !resolvedEndCoords && currentPosition && (
                        <>
                          <Marker position={[currentPosition.lat, currentPosition.lng]}>
                            <Popup>Your Location</Popup>
                          </Marker>
                          <RecenterMap position={currentPosition} />
                        </>
                      )}
                    </>
                  )}
                </MapContainer>
              </div>
            </div>

            {/* Routes and Calculations (Shown only when routes are calculated) */}
            {routes.length > 0 && (
              <div className="animate-slide-up">
                {/* Route Selector Options */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem', paddingLeft: '0.25rem' }}>
                    Select Route Option
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {routes.map((route, idx) => {
                      const isActive = idx === activeRouteIndex;
                      return (
                        <div
                          key={route.id}
                          onClick={() => setActiveRouteIndex(idx)}
                          className="neo-raised"
                          style={{
                            padding: '1rem 1.25rem',
                            borderRadius: '16px',
                            cursor: 'pointer',
                            border: isActive ? '2px solid var(--primary)' : '2px solid transparent',
                            background: 'var(--surface)',
                            boxShadow: isActive ? 'var(--shadow-inset)' : 'var(--shadow-raised)',
                            transition: 'var(--transition)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                          }}
                        >
                          <div>
                            <p style={{ fontWeight: '800', fontSize: '0.95rem', color: isActive ? 'var(--primary)' : 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              Route {idx + 1} {idx === 0 && <span style={{ fontSize: '0.7rem', color: 'var(--success)', background: 'rgba(34, 197, 94, 0.08)', padding: '2px 8px', borderRadius: '10px' }}>Fastest</span>}
                            </p>
                            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                              via {route.summary}
                            </p>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <p style={{ fontWeight: '800', fontSize: '1rem', color: 'var(--text-main)' }}>{route.distance.toFixed(2)} km</p>
                            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>approx. {Math.round(route.duration)} mins</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Calculations Stats */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '2rem' }} className="stack-mobile">
                  <div className="neo-raised" style={{ textAlign: 'center', padding: '2rem 1.25rem' }}>
                    <Navigation size={28} color="var(--primary)" style={{ marginBottom: '0.75rem' }} />
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: '600', marginBottom: '0.25rem' }}>{t('trip_distance')}</p>
                    <h3 style={{ fontSize: '2rem', fontWeight: '900', color: 'var(--text-main)' }}>
                      {routes[activeRouteIndex].distance.toFixed(2)} <span style={{ fontSize: '1.1rem', fontWeight: '700', color: 'var(--text-muted)' }}>km</span>
                    </h3>
                  </div>
                  <div className="neo-raised" style={{ textAlign: 'center', padding: '2rem 1.25rem' }}>
                    <TrendingUp size={28} color="var(--success)" style={{ marginBottom: '0.75rem' }} />
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: '600', marginBottom: '0.25rem' }}>{t('amount')}</p>
                    <h3 style={{ fontSize: '2rem', fontWeight: '900', color: 'var(--text-main)' }}>₹{(routes[activeRouteIndex].distance * ratePerKm).toFixed(2)}</h3>
                  </div>
                </div>

                {/* Additional Claim Info Fields */}
                <form onSubmit={handleSaveAutoTrip} className="neo-raised" style={{ padding: '2rem', borderRadius: '24px', marginBottom: '2rem' }}>
                  <h4 style={{ fontSize: '1rem', fontWeight: '850', marginBottom: '1.25rem', color: 'var(--primary)' }}>Visit Details (Required for Claim)</h4>
                  
                  <FormField label="Customer Name" icon={User} error={autoErrors.customerName}>
                    <input
                      type="text"
                      placeholder="e.g. Acme Corp"
                      value={autoForm.customerName}
                      onChange={e => setAutoForm(prev => ({ ...prev, customerName: e.target.value }))}
                      style={inputStyle}
                      required
                    />
                  </FormField>

                  <FormField label="Purpose of Visit" icon={FileText} error={autoErrors.purpose}>
                    <textarea
                      placeholder="e.g. Software deployment and training"
                      value={autoForm.purpose}
                      onChange={e => setAutoForm(prev => ({ ...prev, purpose: e.target.value }))}
                      style={{ ...inputStyle, resize: 'none' }}
                      rows={3}
                      required
                    />
                  </FormField>

                  <FormField label="Advance Received (Optional)" icon={IndianRupee}>
                    <div style={{ position: 'relative' }}>
                      <span style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontWeight: '700' }}>₹</span>
                      <input
                        type="number"
                        placeholder="0.00"
                        value={autoForm.advanceAmount}
                        onChange={e => setAutoForm(prev => ({ ...prev, advanceAmount: e.target.value }))}
                        style={{ ...inputStyle, paddingLeft: '2.25rem' }}
                      />
                    </div>
                  </FormField>

                  <FormField label="Other Charges (Tolls / Parking)" icon={TrendingUp}>
                    <div style={{ position: 'relative' }}>
                      <span style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontWeight: '700' }}>₹</span>
                      <input
                        type="number"
                        placeholder="0.00"
                        value={autoForm.otherExpenses}
                        onChange={e => setAutoForm(prev => ({ ...prev, otherExpenses: e.target.value }))}
                        style={{ ...inputStyle, paddingLeft: '2.25rem' }}
                      />
                    </div>
                  </FormField>

                  <FormField label="Visit Date" icon={Calendar}>
                    <input
                      type="date"
                      value={autoForm.tripDate}
                      max={new Date().toISOString().split('T')[0]}
                      onChange={e => setAutoForm(prev => ({ ...prev, tripDate: e.target.value }))}
                      style={inputStyle}
                    />
                  </FormField>

                  <button
                    type="submit"
                    disabled={autoSaving}
                    className="btn-primary"
                    style={{ width: '100%', padding: '1.2rem', marginTop: '1.5rem', background: 'var(--primary)', color: 'white', border: 'none', boxShadow: '0 10px 20px -5px rgba(99,102,241,0.4)' }}
                  >
                    {autoSaving ? <Loader2 size={20} className="animate-spin" /> : <><Check size={20} /> {t('trip_save')}</>}
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* ── TAB 2: Manual KM Entry ── */}
        {trackingMode === 'manual' && (
          <div className="neo-raised animate-slide-up" style={{ padding: '2rem', borderRadius: '24px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: '850', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)' }}>
              <Edit3 size={20} /> Log Manual Visit
            </h3>
            
            <FormField label="Start Location" icon={MapPin} error={manualErrors.startLocation}>
              <input type="text" placeholder="e.g. Home" value={manualForm.startLocation}
                onChange={e => setManualForm(p => ({ ...p, startLocation: e.target.value }))}
                style={inputStyle} />
            </FormField>

            <FormField label="Destination" icon={MapPin} error={manualErrors.destination}>
              <input type="text" placeholder="e.g. Client Office" value={manualForm.destination}
                onChange={p => setManualForm(prev => ({ ...prev, destination: p.target.value }))}
                style={inputStyle} />
            </FormField>

            <FormField label="Distance (km)" icon={Navigation} error={manualErrors.distance}>
              <input type="number" step="any" placeholder="0.00" value={manualForm.distance}
                onChange={e => setManualForm(p => ({ ...p, distance: e.target.value }))}
                style={inputStyle} />
            </FormField>

            <FormField label="Notes / Remarks (Optional)" icon={FileText} error={manualErrors.manualReason}>
              <textarea placeholder="Add any additional remarks or route notes..." value={manualForm.manualReason} rows={2}
                onChange={e => setManualForm(p => ({ ...p, manualReason: e.target.value }))}
                style={{ ...inputStyle, resize: 'none' }} />
            </FormField>

            <FormField label="Customer Name" icon={User} error={manualErrors.customerName}>
              <input type="text" placeholder="e.g. Acme Corp" value={manualForm.customerName}
                onChange={e => setManualForm(p => ({ ...p, customerName: e.target.value }))}
                style={inputStyle} />
            </FormField>

            <FormField label="Purpose" icon={FileText} error={manualErrors.purpose}>
              <textarea placeholder="Purpose of visit..." value={manualForm.purpose} rows={2}
                onChange={e => setManualForm(p => ({ ...p, purpose: e.target.value }))}
                style={{ ...inputStyle, resize: 'none' }} />
            </FormField>

            <FormField label="Advance Received" icon={IndianRupee}>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontWeight: '700' }}>₹</span>
                <input type="number" placeholder="0.00" value={manualForm.advanceAmount}
                  onChange={e => setManualForm(p => ({ ...p, advanceAmount: e.target.value }))}
                  style={{ ...inputStyle, paddingLeft: '2.25rem' }} />
              </div>
            </FormField>

            <FormField label="Tolls / Misc Costs" icon={TrendingUp}>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontWeight: '700' }}>₹</span>
                <input type="number" placeholder="0.00" value={manualForm.otherExpenses}
                  onChange={e => setManualForm(p => ({ ...p, otherExpenses: e.target.value }))}
                  style={{ ...inputStyle, paddingLeft: '2.25rem' }} />
              </div>
            </FormField>

            <FormField label="Visit Date" icon={Calendar}>
              <input type="date" value={manualForm.tripDate} max={new Date().toISOString().split('T')[0]}
                onChange={e => setManualForm(p => ({ ...p, tripDate: e.target.value }))}
                style={inputStyle} />
            </FormField>

            <button onClick={handleSaveManualTrip} disabled={manualSaving} className="btn-primary" style={{ width: '100%', padding: '1.25rem', marginTop: '1rem', color: 'var(--primary)' }}>
              {manualSaving ? 'Saving…' : 'Save Manual Claim'}
            </button>
          </div>
        )}

        {/* ── TAB 3: Outstation Entry ── */}
        {trackingMode === 'outstation' && (
          <div className="neo-raised animate-slide-up" style={{ padding: '2rem', borderRadius: '24px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: '850', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)' }}>
              <Building size={20} /> Log Outstation Trip
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }} className="stack-mobile">
              <FormField label="Start Date" icon={Calendar} error={outstationErrors.startDate}>
                <input type="date" value={outstationForm.startDate}
                  onChange={e => setOutstationForm(p => ({ ...p, startDate: e.target.value }))}
                  style={inputStyle} />
              </FormField>

              <FormField label="End Date" icon={Calendar} error={outstationErrors.endDate}>
                <input type="date" value={outstationForm.endDate}
                  onChange={e => setOutstationForm(p => ({ ...p, endDate: e.target.value }))}
                  style={inputStyle} />
              </FormField>
            </div>

            <FormField label="Start Location" icon={MapPin} error={outstationErrors.startLocation}>
              <input type="text" placeholder="e.g. Bangalore" value={outstationForm.startLocation}
                onChange={e => setOutstationForm(p => ({ ...p, startLocation: e.target.value }))}
                style={inputStyle} />
            </FormField>

            <FormField label="Destination" icon={MapPin} error={outstationErrors.destination}>
              <input type="text" placeholder="e.g. Mumbai" value={outstationForm.destination}
                onChange={e => setOutstationForm(p => ({ ...p, destination: e.target.value }))}
                style={inputStyle} />
            </FormField>

            <FormField label="Transport Mode" icon={Navigation}>
              <select value={outstationForm.transportMode}
                onChange={e => setOutstationForm(p => ({ ...p, transportMode: e.target.value }))}
                style={{ ...inputStyle, height: '52px', cursor: 'pointer' }}>
                <option value="flight">✈ Flight</option>
                <option value="train">🚆 Train</option>
                <option value="bus">🚌 Bus</option>
                <option value="cab">🚕 Cab / Taxi</option>
                <option value="personal">🚗 Personal Vehicle</option>
                <option value="other">⚙ Other Mode</option>
              </select>
            </FormField>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '0.5rem' }} className="stack-mobile">
              <FormField label="Transport Cost" icon={IndianRupee}>
                <input type="number" placeholder="0" value={outstationForm.transportCost}
                  onChange={e => setOutstationForm(p => ({ ...p, transportCost: e.target.value }))}
                  style={inputStyle} />
              </FormField>

              <FormField label="Other / Misc Cost" icon={TrendingUp}>
                <input type="number" placeholder="0" value={outstationForm.otherExpenses}
                  onChange={e => setOutstationForm(p => ({ ...p, otherExpenses: e.target.value }))}
                  style={inputStyle} />
              </FormField>
            </div>

            {/* Dynamic Day-Wise Expense Section */}
            {outstationDaily.length > 0 && (
              <div className="neo-raised" style={{ padding: '1.5rem', borderRadius: '18px', marginBottom: '1.5rem', background: 'var(--surface)' }}>
                <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: 'var(--primary)', marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  📅 Day-Wise Expenses Breakdown
                </h4>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {outstationDaily.map((day, idx) => (
                    <div key={day.date} style={{ 
                      display: 'flex', 
                      flexDirection: 'column', 
                      gap: '0.75rem', 
                      paddingBottom: idx !== outstationDaily.length - 1 ? '1rem' : 0,
                      borderBottom: idx !== outstationDaily.length - 1 ? '1px solid rgba(0,0,0,0.04)' : 'none'
                    }}>
                      <p style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--text-main)' }}>
                        Day {idx + 1}: {new Date(day.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                      </p>
                      
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }} className="stack-mobile">
                        {/* Food Cost */}
                        <div>
                          <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem', fontWeight: '700' }}>Food Cost</label>
                          <div style={{ position: 'relative' }}>
                            <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '0.8rem' }}>₹</span>
                            <input
                              type="number"
                              placeholder="0"
                              value={day.foodCost}
                              onChange={e => {
                                const val = e.target.value;
                                setOutstationDaily(prev => prev.map(item => item.date === day.date ? { ...item, foodCost: val } : item));
                              }}
                              style={{ ...inputStyle, padding: '0.6rem 0.6rem 0.6rem 1.5rem', fontSize: '0.85rem' }}
                            />
                          </div>
                        </div>
                        
                        {/* Lodging Cost */}
                        <div>
                          <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem', fontWeight: '700' }}>Hotel/Lodging Cost</label>
                          <div style={{ position: 'relative' }}>
                            <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '0.8rem' }}>₹</span>
                            <input
                              type="number"
                              placeholder="0"
                              value={day.lodgingCost}
                              onChange={e => {
                                const val = e.target.value;
                                setOutstationDaily(prev => prev.map(item => item.date === day.date ? { ...item, lodgingCost: val } : item));
                              }}
                              style={{ ...inputStyle, padding: '0.6rem 0.6rem 0.6rem 1.5rem', fontSize: '0.85rem' }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Multiple Files Upload Zone */}
            <FormField label="Upload Bills / Proofs (Multiple Allowed)" icon={Building}>
              <div 
                className="neo-inset" 
                style={{ 
                  padding: '1.5rem', 
                  borderRadius: '16px', 
                  textAlign: 'center', 
                  cursor: 'pointer',
                  position: 'relative',
                  border: '2px dashed var(--primary)',
                  background: 'rgba(99, 102, 241, 0.03)'
                }}
                onClick={() => document.getElementById('outstation-file-input').click()}
              >
                <input
                  id="outstation-file-input"
                  type="file"
                  multiple
                  accept="image/*,application/pdf"
                  onChange={handleOutstationImagesChange}
                  style={{ display: 'none' }}
                />
                <Building size={28} color="var(--primary)" style={{ margin: '0 auto 0.5rem', opacity: 0.8 }} />
                <p style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-main)' }}>Drag & Drop or Click to Select Bills</p>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>Supports Images and PDFs</p>
              </div>
              
              {/* Selected Files Preview Grid */}
              {outstationPreviews.length > 0 && (
                <div style={{ 
                  display: 'grid', 
                  gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', 
                  gap: '0.75rem', 
                  marginTop: '1.25rem',
                  background: 'var(--surface)',
                  padding: '1rem',
                  borderRadius: '16px',
                  boxShadow: 'var(--shadow-inset)'
                }}>
                  {outstationPreviews.map((url, idx) => (
                    <div key={url} style={{ position: 'relative', width: '80px', height: '80px', borderRadius: '12px', overflow: 'hidden' }}>
                      <img src={url} alt={`preview-${idx}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveOutstationImage(idx);
                        }}
                        style={{
                          position: 'absolute',
                          top: 4,
                          right: 4,
                          background: 'rgba(239, 68, 68, 0.9)',
                          color: 'white',
                          border: 'none',
                          borderRadius: '50%',
                          width: 20,
                          height: 20,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          fontSize: '10px',
                          fontWeight: 'bold'
                        }}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </FormField>

            <FormField label="Customer Name" icon={User} error={outstationErrors.customerName}>
              <input type="text" placeholder="e.g. Client Corp" value={outstationForm.customerName}
                onChange={e => setOutstationForm(p => ({ ...p, customerName: e.target.value }))}
                style={inputStyle} />
            </FormField>

            <FormField label="Purpose of Visit" icon={FileText} error={outstationErrors.purpose}>
              <textarea placeholder="e.g. Technical integration workshop..." value={outstationForm.purpose} rows={2}
                onChange={e => setOutstationForm(p => ({ ...p, purpose: e.target.value }))}
                style={{ ...inputStyle, resize: 'none' }} />
            </FormField>

            <FormField label="Advance Received" icon={IndianRupee}>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontWeight: '700' }}>₹</span>
                <input type="number" placeholder="0.00" value={outstationForm.advanceAmount}
                  onChange={e => setOutstationForm(p => ({ ...p, advanceAmount: e.target.value }))}
                  style={{ ...inputStyle, paddingLeft: '2.25rem' }} />
              </div>
            </FormField>

            {/* Total Calculation Display */}
            {(() => {
              const total = (Number(outstationForm.transportCost) || 0) +
                            (Number(outstationForm.lodgingCost) || 0) +
                            (Number(outstationForm.foodCost) || 0) +
                            (Number(outstationForm.otherExpenses) || 0);
              if (total > 0) {
                return (
                  <div className="animate-slide-up" style={{
                    padding: '0.85rem 1.25rem',
                    borderRadius: '12px',
                    background: 'rgba(34, 197, 94, 0.08)',
                    border: '1px solid rgba(34, 197, 94, 0.2)',
                    color: 'var(--success)',
                    fontSize: '0.9rem',
                    fontWeight: '800',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '1rem'
                  }}>
                    <span>Total Outstation Claim Amount:</span>
                    <span>₹{total.toFixed(2)}</span>
                  </div>
                );
              }
              return null;
            })()}

            <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
              <button onClick={() => setOutstationForm(emptyOutstationForm())} className="btn-primary" style={{ flex: 1, color: 'var(--text-muted)' }}>
                Clear
              </button>
              <button onClick={handleSaveOutstationTrip} disabled={outstationSaving} className="btn-primary" style={{ flex: 1, color: 'var(--primary)' }}>
                {outstationSaving ? 'Saving…' : 'Save Claim'}
              </button>
            </div>
          </div>
        )}

        {/* ── Trip History Section ── */}
        <section className="animate-slide-up delay-500" style={{ marginTop: '3rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: '800', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <History size={18} color="var(--primary)" /> Recent Trips
          </h2>

          {tripsLoading ? (
            [1, 2, 3].map(i => (
              <div key={i} className="neo-raised skeleton-pulse" style={{ height: '100px', marginBottom: '1.25rem' }} />
            ))
          ) : trips.length === 0 ? (
            <div className="neo-raised" style={{ padding: '3rem 2rem', textAlign: 'center' }}>
              <Navigation size={40} color="var(--text-muted)" style={{ margin: '0 auto 1.25rem', opacity: 0.5 }} />
              <p style={{ color: 'var(--text-muted)', fontWeight: '600' }}>{t('trip_no_history')}</p>
            </div>
          ) : (
            trips.map(trip => {
              const isLocked = trip.status === 'claimed' || trip.status === 'approved';
              const isExpanded = expandedTripId === trip.id;
              const hasDetails = trip.customerName || trip.purpose;

              return (
                <div key={trip.id} className="neo-raised" style={{ marginBottom: '1.25rem', overflow: 'hidden', padding: 0 }}>
                  
                  {/* Card Header */}
                  <div style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: '800', fontSize: '1.05rem', color: 'var(--text-main)' }}>
                          {trip.customerName || <span style={{ color: 'var(--text-muted)', fontWeight: '600' }}>Unspecified Customer</span>}
                        </span>
                        {statusChip(trip.status)}
                        {trip.type === 'outstation' && (
                          <span style={{ 
                            fontSize: '0.7rem', 
                            fontWeight: '800', 
                            padding: '4px 12px', 
                            borderRadius: '20px', 
                            background: 'var(--surface)', 
                            color: 'var(--primary)',
                            boxShadow: 'var(--shadow-inset)'
                          }}>
                            🌍 Outstation
                          </span>
                        )}
                        {trip.type === 'auto' && (
                          <span style={{ 
                            fontSize: '0.7rem', 
                            fontWeight: '800', 
                            padding: '4px 12px', 
                            borderRadius: '20px', 
                            background: 'var(--surface)', 
                            color: 'var(--success)',
                            boxShadow: 'var(--shadow-inset)'
                          }}>
                            🗺 Auto Route
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap', alignItems: 'center' }}>
                        {trip.type === 'outstation' ? (
                          <span style={{ fontSize: '0.85rem', color: 'var(--primary)', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Building size={14} /> Outstation ({trip.transportMode ? (trip.transportMode.charAt(0).toUpperCase() + trip.transportMode.slice(1)) : 'Other'})
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.85rem', color: 'var(--primary)', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Navigation size={14} /> {(trip.distance || 0).toFixed(2)} km {trip.type === 'manual' ? '(Manual)' : ''}
                          </span>
                        )}
                        <span style={{ fontSize: '0.85rem', color: 'var(--success)', fontWeight: '700' }}>₹{(trip.amount || 0).toFixed(2)}</span>
                        <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: '600' }}>📅 {trip.tripDate || '—'}</span>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                      {!isLocked && (
                        <button
                          onClick={() => openEdit(trip)}
                          className="btn-primary"
                          style={{ padding: '0.6rem 1rem', fontSize: '0.85rem' }}
                        >
                          <Edit3 size={16} /> Edit
                        </button>
                      )}
                      <button
                        onClick={() => setExpandedTripId(isExpanded ? null : trip.id)}
                        className="btn-primary"
                        style={{ padding: '0.6rem' }}
                      >
                        {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Details Panel */}
                  {isExpanded && (
                    <div style={{ padding: '0 1.5rem 1.5rem', borderTop: '2px solid rgba(0,0,0,0.03)' }}>
                      <div style={{ paddingTop: '1.25rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        {trip.type === 'outstation' ? (
                          [
                            { label: 'Customer', val: trip.customerName, icon: User },
                            { label: 'Purpose', val: trip.purpose, icon: FileText, fullWidth: true },
                            { label: 'Advance Received', val: trip.advanceAmount > 0 ? `₹${trip.advanceAmount}` : '—', icon: IndianRupee },
                            { label: 'Travel Dates', val: `${trip.startDate} to ${trip.endDate}`, icon: Calendar },
                            { label: 'Route', val: `${trip.startLocation} ➔ ${trip.destination}`, icon: MapPin, fullWidth: true },
                            { label: 'Transport Mode', val: trip.transportMode?.toUpperCase(), icon: Navigation },
                            { label: 'Transport Cost', val: `₹${trip.transportCost || 0}`, icon: IndianRupee },
                            { label: 'Lodging Cost', val: `₹${trip.lodgingCost || 0}`, icon: Building },
                            { label: 'Food / Allowance', val: `₹${trip.foodCost || 0}`, icon: Utensils },
                            { label: 'Misc Cost', val: `₹${trip.otherExpenses || 0}`, icon: TrendingUp },
                          ].map(({ label, val, icon: Icon, fullWidth }) => (
                            <div key={label} style={{ 
                              padding: '0.85rem 1rem', 
                              background: 'var(--surface)', 
                              borderRadius: '12px', 
                              boxShadow: 'var(--shadow-inset)',
                              gridColumn: fullWidth ? 'span 2' : 'auto'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '0.3rem', fontWeight: '700' }}>
                                <Icon size={12} color="var(--primary)" /> {label}
                              </div>
                              <p style={{ 
                                fontSize: '0.9rem', 
                                fontWeight: '700', 
                                color: 'var(--text-main)', 
                                overflow: 'hidden', 
                                textOverflow: 'ellipsis', 
                                whiteSpace: fullWidth ? 'normal' : 'nowrap',
                                wordBreak: 'break-word'
                              }}>{val || '—'}</p>
                            </div>
                          ))
                        ) : (
                          [
                            { label: 'Customer', val: trip.customerName, icon: User },
                            { label: 'Purpose', val: trip.purpose, icon: FileText, fullWidth: true },
                            { label: 'Advance', val: trip.advanceAmount > 0 ? `₹${trip.advanceAmount}` : '—', icon: IndianRupee },
                            { label: 'Date', val: trip.tripDate || '—', icon: Calendar },
                            { label: 'Distance', val: `${(trip.distance||0).toFixed(2)} km`, icon: Navigation },
                            { label: 'Route', val: `${trip.startLocation || 'Auto-computed'} ➔ ${trip.destination || 'Destination'}`, icon: MapPin, fullWidth: true },
                            { label: 'Other Charges', val: trip.otherExpenses > 0 ? `₹${trip.otherExpenses}` : '—', icon: TrendingUp },
                          ].map(({ label, val, icon: Icon, fullWidth }) => (
                            <div key={label} style={{ 
                              padding: '0.85rem 1rem', 
                              background: 'var(--surface)', 
                              borderRadius: '12px', 
                              boxShadow: 'var(--shadow-inset)',
                              gridColumn: fullWidth ? 'span 2' : 'auto'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '0.3rem', fontWeight: '700' }}>
                                <Icon size={12} color="var(--primary)" /> {label}
                              </div>
                              <p style={{ 
                                fontSize: '0.9rem', 
                                fontWeight: '700', 
                                color: 'var(--text-main)', 
                                overflow: 'hidden', 
                                textOverflow: 'ellipsis', 
                                whiteSpace: fullWidth ? 'normal' : 'nowrap',
                                wordBreak: 'break-word'
                              }}>{val || '—'}</p>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Day-Wise Breakdown Table in History */}
                      {trip.type === 'outstation' && trip.dailyBreakdown && trip.dailyBreakdown.length > 0 && (
                        <div style={{ marginTop: '1.25rem' }}>
                          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.6rem', paddingLeft: '0.25rem' }}>
                            📅 Day-wise Costs Breakdown
                          </p>
                          <div className="neo-inset" style={{ padding: '1rem', borderRadius: '16px', overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', color: 'var(--text-main)', minWidth: '300px' }}>
                              <thead>
                                <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', fontWeight: '800', color: 'var(--text-muted)' }}>
                                  <th style={{ padding: '8px 4px' }}>Date</th>
                                  <th style={{ padding: '8px 4px' }}>Food Cost</th>
                                  <th style={{ padding: '8px 4px' }}>Lodging Cost</th>
                                  <th style={{ padding: '8px 4px', textAlign: 'right' }}>Total</th>
                                </tr>
                              </thead>
                              <tbody>
                                {trip.dailyBreakdown.map((day, idx) => (
                                  <tr key={day.date} style={{ borderBottom: idx !== trip.dailyBreakdown.length - 1 ? '1px solid rgba(0,0,0,0.03)' : 'none' }}>
                                    <td style={{ padding: '8px 4px', fontWeight: '600' }}>
                                      {new Date(day.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                    </td>
                                    <td style={{ padding: '8px 4px' }}>₹{(day.foodCost || 0).toFixed(2)}</td>
                                    <td style={{ padding: '8px 4px' }}>₹{(day.lodgingCost || 0).toFixed(2)}</td>
                                    <td style={{ padding: '8px 4px', textAlign: 'right', fontWeight: '700' }}>
                                      ₹{((day.foodCost || 0) + (day.lodgingCost || 0)).toFixed(2)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* Multiple Proof Gallery in History */}
                      {trip.type === 'outstation' && ((trip.receiptUrls && trip.receiptUrls.length > 0) || trip.receiptUrl) && (
                        <div style={{ marginTop: '1.25rem' }}>
                          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.6rem', paddingLeft: '0.25rem' }}>
                            📎 Uploaded Invoices / Bills
                          </p>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                            {trip.receiptUrls && trip.receiptUrls.length > 0 ? (
                              trip.receiptUrls.map((url, idx) => (
                                <a
                                  key={url}
                                  href={url}
                                  onClick={(e) => { e.preventDefault(); openReceipt(url); }}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn-primary"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.5rem',
                                    padding: '0.6rem 1rem',
                                    fontSize: '0.8rem',
                                    color: 'var(--primary)',
                                    textDecoration: 'none',
                                    cursor: 'pointer'
                                  }}
                                >
                                  <FileText size={14} /> Bill #{idx + 1}
                                </a>
                              ))
                            ) : (
                              <a
                                href={trip.receiptUrl}
                                onClick={(e) => { e.preventDefault(); openReceipt(trip.receiptUrl); }}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn-primary"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.5rem',
                                  padding: '0.6rem 1rem',
                                  fontSize: '0.8rem',
                                  color: 'var(--primary)',
                                  textDecoration: 'none',
                                  width: '100%',
                                  justifyContent: 'center',
                                  cursor: 'pointer'
                                }}
                              >
                                <FileText size={14} /> View Uploaded Receipt
                              </a>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Map visualization for completed trip route (if coordinates are present) */}
                      {trip.path && trip.path.length > 0 && (
                        <div style={{ marginTop: '1.5rem' }}>
                          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.6rem', paddingLeft: '0.25rem' }}>
                            Calculated Driving Path
                          </p>
                          <div className="neo-inset" style={{ height: '220px', padding: '6px', borderRadius: '16px', overflow: 'hidden' }}>
                            <div style={{ width: '100%', height: '100%', borderRadius: '10px', overflow: 'hidden' }}>
                              <MapContainer
                                center={trip.path[0]}
                                zoom={12}
                                style={{ height: '100%', width: '100%' }}
                                zoomControl={false}
                              >
                                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                                <Polyline
                                  positions={trip.path}
                                  color="var(--primary)"
                                  weight={5}
                                  opacity={0.8}
                                />
                                <Marker position={trip.path[0]}>
                                  <Popup>Start: {trip.startLocation || 'Start'}</Popup>
                                </Marker>
                                <Marker position={trip.path[trip.path.length - 1]}>
                                  <Popup>End: {trip.destination || 'Destination'}</Popup>
                                </Marker>
                                <FitRouteBounds path={trip.path} />
                              </MapContainer>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      </div>

      {/* ── Edit Saved Trip Metadata Modal ── */}
      {editingTrip && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
          <div className="glass-card animate-zoom-in" style={{ width: '100%', maxWidth: '420px', padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <h2 style={{ fontSize: '1.4rem', fontWeight: '800', color: 'var(--primary)' }}>Edit Trip Details</h2>
              <button onClick={() => setEditingTrip(null)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              <FormField label="Customer Name" icon={User}>
                <input type="text" placeholder="e.g. Acme Corp" value={editForm.customerName}
                  onChange={e => setEditForm(p => ({ ...p, customerName: e.target.value }))}
                  style={inputStyle} />
              </FormField>

              <FormField label="Purpose of Visit" icon={FileText}>
                <textarea placeholder="e.g. Quarterly review..." value={editForm.purpose} rows={3}
                  onChange={e => setEditForm(p => ({ ...p, purpose: e.target.value }))}
                  style={{ ...inputStyle, resize: 'none' }} />
              </FormField>

              <FormField label="Advance Amount (optional)" icon={IndianRupee}>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}>₹</span>
                  <input type="number" placeholder="0.00" value={editForm.advanceAmount}
                    onChange={e => setEditForm(p => ({ ...p, advanceAmount: e.target.value }))}
                    style={{ ...inputStyle, paddingLeft: '1.75rem' }} />
                </div>
              </FormField>

              <FormField label="Visit Date" icon={Calendar}>
                <input type="date" value={editForm.tripDate} max={new Date().toISOString().split('T')[0]}
                  onChange={e => setEditForm(p => ({ ...p, tripDate: e.target.value }))}
                  style={inputStyle} />
              </FormField>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button onClick={() => setEditingTrip(null)}
                  style={{ flex: 1, padding: '0.85rem', borderRadius: '8px', border: '1px solid var(--border)', background: 'none', color: 'var(--text-main)', cursor: 'pointer', fontWeight: '600' }}>
                  Cancel
                </button>
                <button disabled={manualSaving} onClick={saveEdit} className="btn-primary" style={{ flex: 1, padding: '0.85rem' }}>
                  {manualSaving ? 'Saving…' : <><Check size={16} /> Save Changes</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TripTracker;
