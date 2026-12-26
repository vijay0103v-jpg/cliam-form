import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { db, collection, getDocs, query, where, orderBy } from '../services/firebase';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend, AreaChart, Area
} from 'recharts';
import { TrendingUp, PieChart as PieChartIcon, Activity } from 'lucide-react';
import { DateTime } from 'luxon';

const Analytics = () => {
  const { userData, currentUser, isAdmin } = useAuth();
  const { t } = useLang();
  const [loading, setLoading] = useState(true);
  const [monthlyData, setMonthlyData] = useState([]);
  const [categoryData, setCategoryData] = useState([]);
  const [userRanking, setUserRanking] = useState([]);
  const [totalSpent, setTotalSpent] = useState(0);
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  // Set default mode to admin/team view if current user is an admin
  useEffect(() => {
    if (isAdmin) {
      setIsAdminMode(true);
    }
  }, [isAdmin]);

  const COLORS = ['#6366f1', '#ec4899', '#10b981', '#f59e0b'];

  const fetchAnalytics = useCallback(async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      // Fetch claims
      let claimsQ;
      if (isAdminMode && isAdmin) {
        // Admin views all claims
        claimsQ = query(
          collection(db, 'claims'),
          orderBy('createdAt', 'asc')
        );
      } else {
        // Regular user views only their own
        claimsQ = query(
          collection(db, 'claims'),
          where('userId', '==', currentUser.uid),
          orderBy('createdAt', 'asc')
        );
      }
      
      const claimsSnap = await getDocs(claimsQ);
      
      const monthlyMapArr = {};
      const userMap = {};
      let totalTripAmount = 0;
      let totalFoodAmount = 0;
      let overallTotal = 0;

      claimsSnap.forEach(doc => {
        const data = doc.data();
        if (!data) return;

        // Skip rejected claims for analytics
        if (data.status === 'rejected') return;

        // Safer date handling
        let date;
        try {
          if (data.createdAt && typeof data.createdAt.toDate === 'function') {
            date = data.createdAt.toDate();
          } else if (data.createdAt && data.createdAt.seconds) {
            date = new Date(data.createdAt.seconds * 1000);
          } else if (data.createdAt instanceof Date) {
            date = data.createdAt;
          } else {
            date = new Date();
          }
        } catch (e) {
          date = new Date();
        }

        const month = DateTime.fromJSDate(date).toFormat('MMM yyyy');
        
        const claimTotal = Number(data.grandTotal) || 0;
        const tripAmount = Number(data.tripTotal) || 0;
        const foodAmount = Number(data.expenseTotal) || 0;

        // Monthly data aggregation
        if (!monthlyMapArr[month]) {
          monthlyMapArr[month] = { name: month, amount: 0 };
        }
        monthlyMapArr[month].amount += claimTotal;
        
        // User ranking aggregation (for admin)
        if (isAdminMode) {
          const uName = data.userName || 'Unknown';
          if (!userMap[uName]) {
            userMap[uName] = { name: uName, amount: 0 };
          }
          userMap[uName].amount += claimTotal;
        }

        totalTripAmount += tripAmount;
        totalFoodAmount += foodAmount;
        overallTotal += claimTotal;
      });

      setMonthlyData(Object.values(monthlyMapArr));
      setCategoryData([
        { name: 'Travel', value: totalTripAmount },
        { name: 'Food', value: totalFoodAmount }
      ]);
      setUserRanking(Object.values(userMap).sort((a,b) => b.amount - a.amount).slice(0, 5));
      setTotalSpent(overallTotal);

    } catch (err) {
      console.error("Failed to fetch analytics", err);
    } finally {
      setLoading(false);
    }
  }, [currentUser, isAdminMode, userData, isAdmin]);

  useEffect(() => {
    if (userData) fetchAnalytics();
  }, [userData, fetchAnalytics]);

  const [isMobile, setIsMobile] = useState(window.innerWidth < 600);

  useEffect(() => {
    setIsMounted(true);
    const handleResize = () => setIsMobile(window.innerWidth < 600);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  if (loading) return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading insights...</div>;

  return (
    <div style={{ minHeight: '100vh', paddingBottom: '6rem' }}>
      <div style={{ maxWidth: '800px', margin: '0 auto', padding: '1.5rem', color: 'var(--text-main)' }}>
        <header className="animate-slide-up delay-100" style={{ marginBottom: '2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <h1 style={{ fontSize: '1.75rem', fontWeight: '900', letterSpacing: '-0.5px' }}>{t('analytics_title')}</h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontWeight: '600' }}>
              {isAdminMode ? t('analytics_team_desc') : t('analytics_personal_desc')}
            </p>
          </div>

          {isAdmin && (
            <div className="neo-inset" style={{ padding: '4px', borderRadius: '12px', display: 'flex', gap: '4px' }}>
              <button 
                onClick={() => setIsAdminMode(false)}
                style={{ 
                  padding: '8px 16px', borderRadius: '8px', border: 'none', fontSize: '0.75rem', fontWeight: '800', cursor: 'pointer',
                  background: !isAdminMode ? 'var(--surface)' : 'transparent',
                  color: !isAdminMode ? 'var(--primary)' : 'var(--text-muted)',
                  boxShadow: !isAdminMode ? 'var(--shadow-raised)' : 'none',
                  transition: '0.3s all cubic-bezier(0.4, 0, 0.2, 1)'
                }}
              >
                {t('analytics_personal')}
              </button>
              <button 
                onClick={() => setIsAdminMode(true)}
                style={{ 
                  padding: '8px 16px', borderRadius: '8px', border: 'none', fontSize: '0.75rem', fontWeight: '800', cursor: 'pointer',
                  background: isAdminMode ? 'var(--surface)' : 'transparent',
                  color: isAdminMode ? 'var(--primary)' : 'var(--text-muted)',
                  boxShadow: isAdminMode ? 'var(--shadow-raised)' : 'none',
                  transition: '0.3s all cubic-bezier(0.4, 0, 0.2, 1)'
                }}
              >
                {t('analytics_team')}
              </button>
            </div>
          )}
        </header>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
          {/* Total Spent KPI */}
          <div className="neo-raised" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: isMobile ? '1.5rem' : '2rem', minHeight: '180px' }}>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>{t('analytics_total')}</p>
            <h2 style={{ fontSize: isMobile ? '2.2rem' : '3rem', fontWeight: '900', color: 'var(--primary)', letterSpacing: '-0.02em' }}>
              ₹{totalSpent.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </h2>
            <div className="neo-inset" style={{ marginTop: '1rem', padding: '8px 12px', borderRadius: '8px', width: 'fit-content', fontSize: '0.75rem', fontWeight: '700', color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <TrendingUp size={14} /> +12.5%
            </div>
          </div>

          {/* Category Breakdown */}
          <div className="neo-raised" style={{ padding: isMobile ? '1.5rem' : '2rem' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: '800', marginBottom: '1.5rem', display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
               <div className="neo-inset" style={{ padding: '6px', borderRadius: '8px', color: 'var(--tertiary)' }}>
                <PieChartIcon size={18} />
               </div>
                {t('analytics_by_category')}
             </h3>
            <div style={{ height: '220px', minHeight: '220px', width: '100%', position: 'relative', display: 'block', overflow: 'hidden' }}>
              {isMounted && (
                <ResponsiveContainer width="99%" height="100%" key={isMobile ? 'mobile' : 'desktop'}>
                <PieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={8}
                    dataKey="value"
                    stroke="none"
                  >
                    {categoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} cornerRadius={4} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ background: 'var(--surface)', border: 'none', borderRadius: '12px', boxShadow: 'var(--shadow-raised)', padding: '10px' }}
                    itemStyle={{ color: 'var(--text-main)', fontWeight: '700', fontSize: '0.85rem' }}
                    formatter={(value) => `₹${value.toFixed(2)}`} 
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '1.5rem', marginTop: '0.5rem' }}>
               {categoryData.map((entry, i) => (
                 <div key={entry.name} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                   <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: COLORS[i] }} />
                   <span style={{ fontSize: '0.75rem', fontWeight: '600', color: 'var(--text-muted)' }}>{entry.name}</span>
                 </div>
               ))}
            </div>
          </div>
        </div>

        {/* User Ranking (Admin Only) */}
        {isAdminMode && userRanking.length > 0 && (
          <div className="neo-raised" style={{ padding: isMobile ? '1.5rem' : '2rem', marginTop: '2rem' }}>
             <h3 style={{ fontSize: '1.1rem', fontWeight: '800', marginBottom: '2rem', display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              <div className="neo-inset" style={{ padding: '6px', borderRadius: '8px', color: 'var(--secondary)' }}>
                <Activity size={20} />
              </div>
              Top Claimants
            </h3>
            <div style={{ height: '300px', minHeight: '300px', width: '100%', position: 'relative', display: 'block', overflow: 'hidden' }}>
              {isMounted && (
                <ResponsiveContainer width="99%" height="100%" key={isMobile ? 'mobile' : 'desktop'}>
                <BarChart data={userRanking} layout="vertical" margin={{ left: isMobile ? 0 : 20, right: 30 }}>
                  <XAxis type="number" hide />
                  <YAxis dataKey="name" type="category" stroke="var(--text-muted)" fontSize={11} fontWeight={700} width={isMobile ? 60 : 80} axisLine={false} tickLine={false} />
                  <Tooltip 
                    cursor={{fill: 'rgba(255,255,255,0.05)'}}
                    contentStyle={{ background: 'var(--surface)', border: 'none', borderRadius: '12px', boxShadow: 'var(--shadow-raised)' }}
                    formatter={(value) => `₹${value.toLocaleString()}`}
                  />
                  <Bar dataKey="amount" radius={[0, 4, 4, 0]} barSize={24}>
                    {userRanking.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
            </div>
          </div>
        )}

        {/* Monthly Trend */}
        <div className="neo-raised" style={{ width: '100%', padding: isMobile ? '1.5rem' : '2rem', marginTop: '2rem' }}>
          <header style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: '800', display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              <div className="neo-inset" style={{ padding: '6px', borderRadius: '8px', color: 'var(--primary)' }}>
                <TrendingUp size={20} />
              </div>
              {isAdminMode ? t('analytics_team') : t('analytics_monthly')}
            </h3>
            <div className="neo-inset" style={{ padding: '6px 12px', borderRadius: '10px', fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-muted)' }}>
              FY 24-25
            </div>
          </header>
          
          <div style={{ height: isMobile ? '280px' : '320px', minHeight: isMobile ? '280px' : '320px', width: '100%', position: 'relative', display: 'block', overflow: 'hidden' }}>
            {isMounted && (
              <ResponsiveContainer width="99%" height="100%" key={isMobile ? 'mobile' : 'desktop'}>
              <AreaChart data={monthlyData} margin={{ top: 10, right: 10, left: isMobile ? -30 : -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorAmt" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="var(--primary)" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis 
                  dataKey="name" 
                  stroke="var(--text-muted)" 
                  fontSize={11} 
                  fontWeight={600}
                  tickLine={false} 
                  axisLine={false} 
                  dy={10}
                />
                <YAxis 
                  stroke="var(--text-muted)" 
                  fontSize={11} 
                  fontWeight={600}
                  tickLine={false} 
                  axisLine={false} 
                  tickFormatter={(value) => `₹${value}`} 
                />
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.03)" />
                <Tooltip 
                  contentStyle={{ 
                    background: 'var(--surface)', 
                    border: 'none', 
                    borderRadius: '16px', 
                    boxShadow: 'var(--shadow-raised)',
                    padding: '12px 16px'
                  }}
                  itemStyle={{ color: 'var(--primary)', fontWeight: '800' }}
                  labelStyle={{ color: 'var(--text-muted)', marginBottom: '4px', fontSize: '0.75rem', fontWeight: '700' }}
                  formatter={(value) => [`₹${parseFloat(value).toLocaleString()}`, 'Total Claimed']}
                />
                <Area 
                  type="monotone" 
                  dataKey="amount" 
                  stroke="var(--primary)" 
                  strokeWidth={4} 
                  fillOpacity={1} 
                  fill="url(#colorAmt)" 
                  animationDuration={1500}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
          </div>
        </div>
      </div>
    </div>

  );
};

export default Analytics;
