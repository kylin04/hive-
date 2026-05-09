/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend, BarChart, Bar, LineChart, Line
} from 'recharts';
import { 
  LayoutDashboard, Package, Users, ShoppingCart, TrendingUp, BarChart3, 
  PieChart as PieChartIcon, Table as TableIcon, User, GraduationCap, 
  ChevronRight, Menu, X, Activity, Database, ShieldCheck, GitBranch, 
  CheckCircle2, AlertCircle, BrainCircuit, Lock, EyeOff, LogOut, Camera
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---

interface UserProfile {
  name: string;
  role: string;
  avatar: string;
  major: string;
}

// --- Mock Data ---

const METRICS = [
  { id: 1, label: 'TOTAL GMV', value: 425890.2, prefix: '¥', decimals: 2, source: 'ADS.sales_summary', icon: ShoppingCart, color: 'text-emerald-600', bg: 'bg-emerald-50' },
  { id: 2, label: 'TOTAL ORDERS', value: 2000, source: 'ADS.orders_fact', icon: Package, color: 'text-blue-600', bg: 'bg-blue-50' },
  { id: 3, label: 'DATA QUALITY', value: 98.5, source: 'DWD.clean_rules', icon: CheckCircle2, color: 'text-indigo-600', bg: 'bg-indigo-50', unit: 'pts', decimals: 1 },
  { id: 4, label: 'ANOMALY BLOCKED', value: 42, source: 'DWD.risk_scan', icon: AlertCircle, color: 'text-rose-600', bg: 'bg-rose-50' },
];

const LIVE_QUERY_STATES = [
  'ads_category_sales_refresh',
  'dwd_order_quality_scan',
  'ads_user_region_cube',
  'hdfs_snapshot_commit',
];

const HIVE_LOGS = [
  '[INFO] 2026-04-12 14:20:01 - HiveServer2 session authenticated for dashboard user.',
  '[INFO] 2026-04-12 14:20:06 - Loading ODS table: ods_orders_raw from HDFS.',
  '[INFO] 2026-04-12 14:20:12 - Partition pruning applied for dt=2026-04-12.',
  '[DEBUG] 2026-04-12 14:20:19 - Map stage 1/3 completed, 128 mappers succeeded.',
  '[INFO] 2026-04-12 14:20:24 - DWD cleansing rules filtered 42 refunded orders.',
  '[INFO] 2026-04-12 14:20:31 - Aggregating ADS metrics for category sales cube.',
  '[DEBUG] 2026-04-12 14:20:36 - Writing parquet snapshots into /warehouse/ads/category_sales.',
  '[INFO] 2026-04-12 14:20:42 - ETL pipeline committed successfully, metadata refreshed.',
  '[INFO] 2026-04-12 14:20:48 - BI dashboard cache invalidated and rehydrated.',
];

const CATEGORY_SALES = [
  { name: '数码产品', sales: 185000 },
  { name: '家用电器', sales: 124000 },
  { name: '服装鞋帽', sales: 82000 },
  { name: '食品饮料', sales: 34890 },
];

const ORDER_TREND = Array.from({ length: 30 }, (_, i) => ({
  date: `03-${String(i + 1).padStart(2, '0')}`,
  orders: Math.floor(Math.random() * 20) + 50 + (i % 7 > 4 ? 15 : 0),
}));

const GENDER_DIST = [
  { name: '女', value: 55 },
  { name: '男', value: 45 },
];

const ADS_DATA = [
  { id: 'ORD2026031509210001', user_id: '1024****', category: '数码产品', amount: '¥3,850.00', time: '2026-03-15 09:21:45', status: 'Optimized' },
  { id: 'ORD2026031510450002', user_id: '1156****', category: '家用电器', amount: '¥1,280.00', time: '2026-03-15 10:45:12', status: 'Optimized' },
  { id: 'ORD2026031511300003', user_id: '1089****', category: '食品饮料', amount: '¥72.50', time: '2026-03-15 11:30:05', status: 'Optimized' },
  { id: 'ORD2026031608150004', user_id: '1241****', category: '服装鞋帽', amount: '¥320.00', time: '2026-03-16 08:15:33', status: 'Optimized' },
  { id: 'ORD2026031614200005', user_id: '1005****', category: '数码产品', amount: '¥4,100.00', time: '2026-03-16 14:20:11', status: 'Optimized' },
];

const COLORS = ['#7B8E7E', '#A3B18A', '#DAD7CD', '#588157'];

// --- Components ---

const StatusTag = () => (
  <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-emerald-100/50 text-emerald-700 border border-emerald-200 flex items-center w-fit">
    <span className="relative flex h-2 w-2 mr-2">
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
    </span>
    Optimized
  </span>
);

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-[#2F3E46]/90 backdrop-blur-md border border-white/10 p-4 rounded-2xl shadow-2xl">
        <p className="text-white/50 text-[10px] font-bold uppercase tracking-widest mb-1">{label}</p>
        <p className="text-white font-black text-lg">
          {payload[0].name === 'orders' || payload[0].name === 'value' ? payload[0].value : `¥${payload[0].value.toLocaleString()}`}
        </p>
      </div>
    );
  }
  return null;
};

const formatAnimatedNumber = (value: number, decimals = 0, prefix = '') => {
  const formatted = value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return `${prefix}${formatted}`;
};

const AnimatedMetricValue = ({
  targetValue,
  decimals = 0,
  prefix = '',
  unit,
}: {
  targetValue: number;
  decimals?: number;
  prefix?: string;
  unit?: string;
}) => {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const duration = 1600;
    const frameRate = 1000 / 60;
    const totalFrames = Math.max(1, Math.round(duration / frameRate));
    let frame = 0;

    const timer = window.setInterval(() => {
      frame += 1;
      const progress = frame / totalFrames;
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextValue = progress >= 1 ? targetValue : targetValue * eased;
      setDisplayValue(nextValue);

      if (progress >= 1) {
        window.clearInterval(timer);
      }
    }, frameRate);

    return () => window.clearInterval(timer);
  }, [targetValue]);

  return (
    <h3 className="text-3xl font-black text-[#2F3E46] group-hover:text-[#7B8E7E] transition-colors tabular-nums">
      {formatAnimatedNumber(displayValue, decimals, prefix)}
      {unit && <span className="text-sm ml-1 opacity-50">{unit}</span>}
    </h3>
  );
};

const MetricCard = ({ label, value, prefix, decimals, source, icon: Icon, color, bg, index, unit }: any) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay: index * 0.1 }}
    whileHover={{ y: -8, scale: 1.02 }}
    className="bg-white/80 backdrop-blur-sm p-8 rounded-[2rem] border border-white shadow-sm hover:shadow-2xl hover:shadow-[#7B8E7E]/10 transition-all duration-500 group cursor-pointer"
  >
    <div className="flex items-center justify-between">
      <div>
        <p className="text-gray-400 text-[10px] font-black uppercase tracking-widest mb-2">{label}</p>
        <AnimatedMetricValue targetValue={value} decimals={decimals} prefix={prefix} unit={unit} />
        <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#edf4ee] px-3 py-1 border border-[#d6e5d8]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#2fd96b] animate-pulse"></span>
          <span className="text-[9px] font-black uppercase tracking-[0.24em] text-[#5b7862]">Loaded from {source}</span>
        </div>
      </div>
      <div className={`p-4 rounded-2xl ${bg} ${color} shadow-inner`}>
        <Icon size={24} />
      </div>
    </div>
  </motion.div>
);

const SectionTitle = ({ children, icon: Icon }: any) => (
  <div className="flex items-center gap-3 mb-8">
    <div className="p-2.5 bg-[#2F3E46] text-white rounded-xl shadow-lg shadow-[#2F3E46]/20">
      <Icon size={18} />
    </div>
    <h2 className="text-lg font-black text-[#2F3E46] uppercase tracking-tight">{children}</h2>
  </div>
);

// --- View Components ---

const OverviewView = () => (
  <motion.div 
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -20 }}
    className="space-y-10"
  >
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-8">
      {METRICS.map((metric, idx) => (
        <MetricCard key={metric.id} {...metric} index={idx} />
      ))}
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
      <div className="lg:col-span-2 bg-white/80 backdrop-blur-sm p-10 rounded-[2.5rem] border border-white shadow-sm">
        <SectionTitle icon={BarChart3}>各品类销售额分布</SectionTitle>
        <div className="h-[350px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={CATEGORY_SALES}>
              <defs>
                <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#7B8E7E" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#7B8E7E" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" strokeOpacity={0.5} />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11, fontWeight: 700 }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11, fontWeight: 700 }} tickFormatter={(v) => `¥${v/1000}k`} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="sales" stroke="#7B8E7E" strokeWidth={3} fill="url(#colorSales)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-[#2F3E46] p-10 rounded-[2.5rem] border border-white/10 shadow-2xl text-white flex flex-col">
        <SectionTitle icon={BrainCircuit}><span className="text-white">AI INSIGHTS</span></SectionTitle>
        <div className="flex-1 flex flex-col justify-center space-y-6">
          <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
            <p className="text-[#7B8E7E] text-[10px] font-black uppercase tracking-widest mb-2">[诊断报告]</p>
            <p className="text-sm leading-relaxed font-bold">
              近七天数码产品销量波动较大（±15.2%），主要受华东地区促销活动影响。建议增加核心仓库存储备以应对潜在爆发。
            </p>
          </div>
          <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
            <p className="text-emerald-400 text-[10px] font-black uppercase tracking-widest mb-2">[业务建议]</p>
            <p className="text-sm leading-relaxed font-bold">
              用户性别比例趋于平衡（55:45），建议在“家用电器”品类中增加针对女性用户的营销投放，当前转化率仍有 8% 的提升空间。
            </p>
          </div>
        </div>
      </div>
    </div>
  </motion.div>
);

const LineageView = () => {
  const steps = [
    { id: 'RAW', label: 'Raw Data', sub: 'CSV Files', icon: Database },
    { id: 'HDFS', label: 'HDFS', sub: 'Distributed Storage', icon: Activity },
    { id: 'ODS', label: 'Hive ODS', sub: 'Original Data', icon: GitBranch },
    { id: 'DWD', label: 'Hive DWD', sub: 'Data Warehouse Detail', icon: ShieldCheck },
    { id: 'ADS', label: 'Hive ADS', sub: 'Application Data', icon: LayoutDashboard },
  ];

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white/80 backdrop-blur-sm p-10 rounded-[2.5rem] border border-white shadow-sm"
    >
      <SectionTitle icon={GitBranch}>数据血缘溯源 (Data Lineage)</SectionTitle>
      <div className="flex flex-col lg:flex-row items-center justify-between gap-8 py-12">
        {steps.map((step, idx) => (
          <React.Fragment key={step.id}>
            <motion.div 
              whileHover={{ y: -5 }}
              className="flex flex-col items-center text-center w-48"
            >
              <div className="w-20 h-20 bg-[#2F3E46] text-white rounded-3xl flex items-center justify-center shadow-xl mb-4 relative">
                <step.icon size={32} />
                <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-[#7B8E7E] rounded-xl flex items-center justify-center text-[10px] font-black italic">
                  {idx + 1}
                </div>
              </div>
              <p className="font-black text-[#2F3E46] text-sm uppercase tracking-tight">{step.label}</p>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">{step.sub}</p>
            </motion.div>
            {idx < steps.length - 1 && (
              <div className="hidden lg:block flex-1 h-px bg-gradient-to-r from-[#2F3E46] to-[#7B8E7E] opacity-20 relative">
                <div className="absolute -top-1.5 right-0 w-3 h-3 border-t-2 border-r-2 border-[#7B8E7E] rotate-45"></div>
              </div>
            )}
          </React.Fragment>
        ))}
      </div>
    </motion.div>
  );
};

const SystemMonitorView = () => (
  <motion.div 
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -20 }}
    className="bg-[#2F3E46] p-10 rounded-[2.5rem] border border-white/10 shadow-2xl text-white font-mono"
  >
    <SectionTitle icon={Activity}><span className="text-white">HIVE CLUSTER MONITOR</span></SectionTitle>
    <div className="space-y-4 text-xs">
      <p className="text-emerald-400">[INFO] 2026-04-12 14:20:01 - Hive Metastore connection established.</p>
      <p className="text-emerald-400">[INFO] 2026-04-12 14:20:05 - Executing ETL job: ads_category_sales_refresh...</p>
      <p className="text-blue-400">[DEBUG] MapReduce Job ID: job_1712894400_001 completed successfully.</p>
      <p className="text-emerald-400">[INFO] 2026-04-12 14:21:12 - ADS layer synchronized with HDFS.</p>
      <div className="pt-10 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
          <p className="text-white/40 mb-2 text-[10px] font-black uppercase tracking-widest">CPU LOAD</p>
          <div className="flex items-end gap-2">
            <p className="text-3xl font-black">12.4%</p>
            <div className="flex-1 h-1 bg-white/10 rounded-full mb-2 overflow-hidden">
              <div className="h-full bg-emerald-400 w-[12.4%]"></div>
            </div>
          </div>
        </div>
        <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
          <p className="text-white/40 mb-2 text-[10px] font-black uppercase tracking-widest">MEMORY USAGE</p>
          <div className="flex items-end gap-2">
            <p className="text-3xl font-black">4.2<span className="text-sm ml-1">GB</span></p>
            <div className="flex-1 h-1 bg-white/10 rounded-full mb-2 overflow-hidden">
              <div className="h-full bg-blue-400 w-[42%]"></div>
            </div>
          </div>
        </div>
        <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
          <p className="text-white/40 mb-2 text-[10px] font-black uppercase tracking-widest">HDFS STORAGE</p>
          <div className="flex items-end gap-2">
            <p className="text-3xl font-black">0.85<span className="text-sm ml-1">TB</span></p>
            <div className="flex-1 h-1 bg-white/10 rounded-full mb-2 overflow-hidden">
              <div className="h-full bg-[#7B8E7E] w-[65%]"></div>
            </div>
          </div>
        </div>
      </div>
      
      <div className="mt-10 p-6 bg-black/20 rounded-2xl border border-white/5">
        <p className="text-white/40 mb-4 text-[10px] font-black uppercase tracking-widest">Active Queries</p>
        <div className="space-y-3">
          <div className="flex justify-between items-center text-[10px]">
            <span className="text-slate-300">SELECT count(*) FROM ads_orders WHERE ...</span>
            <span className="text-emerald-400 font-bold">RUNNING (85%)</span>
          </div>
          <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: '85%' }}
              transition={{ duration: 2, repeat: Infinity }}
              className="h-full bg-emerald-400"
            ></motion.div>
          </div>
        </div>
      </div>
    </div>
  </motion.div>
);

const ADSView = () => (
  <motion.div 
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -20 }}
    className="bg-white/80 backdrop-blur-sm p-10 rounded-[2.5rem] border border-white shadow-sm"
  >
    <div className="flex items-center justify-between mb-8">
      <SectionTitle icon={TableIcon}>ADS层全量数据详情</SectionTitle>
      <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-700 rounded-2xl border border-amber-100 text-[10px] font-black uppercase tracking-widest">
        <EyeOff size={14} />
        脱敏处理已开启 (Data Masking)
      </div>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-slate-100">
            <th className="pb-6 font-black text-slate-400 text-[10px] uppercase tracking-[0.2em]">订单ID</th>
            <th className="pb-6 font-black text-slate-400 text-[10px] uppercase tracking-[0.2em]">用户ID</th>
            <th className="pb-6 font-black text-slate-400 text-[10px] uppercase tracking-[0.2em]">品类</th>
            <th className="pb-6 font-black text-slate-400 text-[10px] uppercase tracking-[0.2em] text-right">金额</th>
            <th className="pb-6 font-black text-slate-400 text-[10px] uppercase tracking-[0.2em] text-right">状态</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {ADS_DATA.map((row) => (
            <tr key={row.id} className="hover:bg-white/50 transition-all group">
              <td className="py-5 text-[11px] font-mono font-bold text-slate-400">{row.id}</td>
              <td className="py-5 text-xs font-bold text-slate-600">{row.user_id}</td>
              <td className="py-5 text-xs font-black text-[#2F3E46] uppercase">{row.category}</td>
              <td className="py-5 text-sm font-black text-[#2F3E46] text-right">{row.amount}</td>
              <td className="py-5 flex justify-end">
                <StatusTag />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </motion.div>
);

const HiveConsole = () => {
  const [visibleLogs, setVisibleLogs] = useState(HIVE_LOGS.slice(0, 4));
  const consoleViewportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setVisibleLogs((current) => {
        const nextIndex = current.length % HIVE_LOGS.length;
        const appended = [...current, HIVE_LOGS[nextIndex]];
        return appended.slice(-7);
      });
    }, 2400);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!consoleViewportRef.current) return;

    consoleViewportRef.current.scrollTo({
      top: consoleViewportRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [visibleLogs]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-10 rounded-[2.5rem] border border-[#1f5d38]/40 bg-[#04140b] shadow-2xl shadow-[#0a2d19]/40 overflow-hidden"
    >
      <div className="flex items-center justify-between px-8 py-5 border-b border-[#163621] bg-[#071d10]">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-[#f04444]"></span>
            <span className="h-3 w-3 rounded-full bg-[#ffb224]"></span>
            <span className="h-3 w-3 rounded-full bg-[#22c55e]"></span>
          </div>
          <p className="text-[#8ef7b2] text-[11px] font-black uppercase tracking-[0.35em]">Hive Task Console</p>
        </div>
        <div className="flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.28em] text-[#4ade80]">
          <span className="rounded-full border border-[#215b36] bg-[#0b2415] px-3 py-1 text-[#95ffba]">tail -f /var/log/hive/etl.log</span>
          <span>stream: live</span>
        </div>
      </div>
      <div
        ref={consoleViewportRef}
        className="px-8 py-6 font-mono text-sm bg-[radial-gradient(circle_at_top,_rgba(34,197,94,0.12),_transparent_38%),linear-gradient(180deg,_rgba(5,24,13,0.96),_rgba(2,10,5,1))] max-h-[260px] overflow-y-auto"
      >
        <div className="space-y-3 min-h-[220px]"
        >
          {visibleLogs.map((log, index) => (
            <motion.p
              key={`${log}-${index}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="text-[#7CFF9A] tracking-wide"
            >
              <span className="text-[#2fd96b] mr-3">$</span>
              {log}
            </motion.p>
          ))}
          <motion.p
            animate={{ opacity: [0.25, 1, 0.25] }}
            transition={{ duration: 1.1, repeat: Infinity }}
            className="text-[#9cffb6]"
          >
            <span className="text-[#2fd96b] mr-3">$</span>
            waiting for next hive event...
          </motion.p>
        </div>
      </div>
    </motion.section>
  );
};

const LoginView = ({ onLogin }: { onLogin: (profile: UserProfile) => void }) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [major, setMajor] = useState('');

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8F7F2] to-[#E6E9F0] flex items-center justify-center p-6">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white/80 backdrop-blur-2xl p-12 rounded-[3rem] border border-white shadow-2xl w-full max-w-md text-center"
      >
        <div className="w-24 h-24 bg-[#7B8E7E] rounded-[2rem] flex items-center justify-center shadow-xl shadow-[#7B8E7E]/30 mx-auto mb-8 relative group cursor-pointer">
          <User size={48} className="text-white" />
          <div className="absolute inset-0 bg-black/20 rounded-[2rem] opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
            <Camera size={24} className="text-white" />
          </div>
        </div>
        <h1 className="text-3xl font-black text-[#2F3E46] tracking-tighter uppercase italic mb-2">Aether Insights</h1>
        <p className="text-slate-400 text-[10px] font-black tracking-[0.3em] uppercase mb-10">System Access Portal</p>
        
        <div className="space-y-6 text-left">
          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Full Name</label>
            <input 
              type="text" 
              value={name} 
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-50 border border-slate-100 p-4 rounded-2xl font-bold text-[#2F3E46] focus:outline-none focus:ring-2 focus:ring-[#7B8E7E]/50 transition-all"
            />
          </div>
          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">System Role</label>
            <select 
              value={role} 
              onChange={(e) => setRole(e.target.value)}
              className="w-full bg-slate-50 border border-slate-100 p-4 rounded-2xl font-bold text-[#2F3E46] focus:outline-none focus:ring-2 focus:ring-[#7B8E7E]/50 transition-all appearance-none"
            >
              <option>Data Admin</option>
              <option>Data Engineer</option>
              <option>BI Analyst</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Department</label>
            <input 
              type="text" 
              value={major} 
              onChange={(e) => setMajor(e.target.value)}
              className="w-full bg-slate-50 border border-slate-100 p-4 rounded-2xl font-bold text-[#2F3E46] focus:outline-none focus:ring-2 focus:ring-[#7B8E7E]/50 transition-all"
            />
          </div>
        </div>

        <button 
          onClick={() => onLogin({ name, role, major, avatar: '' })}
          className="w-full mt-12 bg-[#2F3E46] text-white p-5 rounded-2xl font-black uppercase tracking-[0.2em] shadow-xl shadow-[#2F3E46]/20 hover:scale-[1.02] active:scale-95 transition-all"
        >
          Enter Dashboard
        </button>
      </motion.div>
    </div>
  );
};

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [activeNav, setActiveNav] = useState('数据概览');
  const [activeJob, setActiveJob] = useState(LIVE_QUERY_STATES[0]);
  const etlTimestamp = useMemo(() => 'Just now', []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveJob((current) => {
        const currentIndex = LIVE_QUERY_STATES.indexOf(current);
        return LIVE_QUERY_STATES[(currentIndex + 1) % LIVE_QUERY_STATES.length];
      });
    }, 3200);

    return () => window.clearInterval(timer);
  }, []);

  if (!isLoggedIn) {
    return <LoginView onLogin={(profile) => {
      setUserProfile(profile);
      setIsLoggedIn(true);
    }} />;
  }

  const renderContent = () => {
    switch (activeNav) {
      case '数据概览': return <OverviewView />;
      case '数据血缘': return <LineageView />;
      case 'ADS层详情': return <ADSView />;
      case '系统监控': return <SystemMonitorView />;
      case '用户画像': return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          <div className="bg-white/80 backdrop-blur-sm p-10 rounded-[2.5rem] border border-white shadow-sm">
            <SectionTitle icon={Users}>用户性别分布</SectionTitle>
            <div className="h-[350px] w-full relative">
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">样本总数</p>
                <p className="text-4xl font-black text-[#2F3E46]">500</p>
              </div>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={GENDER_DIST} cx="50%" cy="50%" innerRadius={85} outerRadius={110} paddingAngle={10} dataKey="value" stroke="none">
                    {GENDER_DIST.map((_, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="bg-white/80 backdrop-blur-sm p-10 rounded-[2.5rem] border border-white shadow-sm">
            <SectionTitle icon={GraduationCap}>用户地域分布 (模拟)</SectionTitle>
            <div className="h-[350px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={[
                  { name: '华东', value: 180 },
                  { name: '华南', value: 120 },
                  { name: '华北', value: 100 },
                  { name: '西南', value: 100 },
                ]} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" strokeOpacity={0.5} />
                  <XAxis type="number" hide />
                  <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 12, fontWeight: 700 }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="value" fill="#A3B18A" radius={[0, 10, 10, 0]} barSize={30} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </motion.div>
      );
      default: return (
        <div className="flex flex-col items-center justify-center h-[60vh] text-slate-400">
          <Database size={64} className="mb-4 opacity-20" />
          <p className="font-black uppercase tracking-widest">模块开发中...</p>
        </div>
      );
    }
  };

  const navItems = [
    { label: '数据概览', icon: BarChart3 },
    { label: '数据血缘', icon: GitBranch },
    { label: '用户画像', icon: Users },
    { label: 'ADS层详情', icon: TableIcon },
    { label: '系统监控', icon: Activity },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8F7F2] to-[#E6E9F0] flex font-sans text-slate-900 selection:bg-[#7B8E7E]/30">
      {/* Sidebar */}
      <AnimatePresence mode="wait">
        {isSidebarOpen && (
          <motion.aside
            initial={{ x: -320 }}
            animate={{ x: 0 }}
            exit={{ x: -320 }}
            className="fixed lg:static z-50 w-80 h-screen bg-white/60 backdrop-blur-2xl border-r border-white/40 flex flex-col"
          >
            <div className="p-10 flex flex-col h-full">
              <div className="flex items-center gap-4 mb-12">
                <div className="w-12 h-12 bg-[#7B8E7E] rounded-2xl flex items-center justify-center shadow-lg shadow-[#7B8E7E]/30">
                  <span className="text-white text-2xl font-black italic">A</span>
                </div>
                <div>
                  <h1 className="text-xl font-black text-[#2F3E46] tracking-tighter uppercase italic leading-none">Aether Insights</h1>
                  <p className="text-[#7B8E7E] text-[9px] font-black tracking-[0.2em] uppercase mt-1">Commodity Analytics</p>
                </div>
              </div>

              <div className="space-y-10 flex-1">
                <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-6">Security Context</p>
                  <div className="bg-white/40 backdrop-blur-md p-5 rounded-[1.5rem] border border-white shadow-sm">
                    <div className="flex items-center gap-4 mb-4">
                      <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center border border-slate-100 shadow-sm overflow-hidden">
                        <User size={24} className="text-slate-400" />
                      </div>
                      <div>
                        <p className="font-black text-[#2F3E46] text-lg">{userProfile?.name}</p>
                        <div className="flex items-center gap-1.5">
                          <Lock size={10} className="text-[#7B8E7E]" />
                          <p className="text-[10px] text-[#7B8E7E] font-black uppercase tracking-widest">Role: {userProfile?.role}</p>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-600 font-bold">
                      <GraduationCap size={16} className="text-[#7B8E7E]" />
                      <span>{userProfile?.major}</span>
                    </div>
                  </div>
                </div>

                <nav className="space-y-2">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-6">Navigation</p>
                  {navItems.map((item) => (
                    <button
                      key={item.label}
                      onClick={() => setActiveNav(item.label)}
                      className={`w-full flex items-center justify-between p-4 rounded-2xl text-sm transition-all duration-300 ${
                        activeNav === item.label 
                          ? 'bg-[#2F3E46] text-white shadow-xl shadow-[#2F3E46]/20 translate-x-2' 
                          : 'text-slate-500 hover:bg-white/60 hover:text-[#2F3E46]'
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <item.icon size={18} className={activeNav === item.label ? 'text-[#7B8E7E]' : ''} />
                        <span className="font-black uppercase tracking-widest text-[11px]">{item.label}</span>
                      </div>
                      {activeNav === item.label && <ChevronRight size={14} />}
                    </button>
                  ))}
                </nav>
              </div>

              <button 
                onClick={() => setIsLoggedIn(false)}
                className="mt-auto flex items-center justify-center gap-3 p-4 rounded-2xl border border-rose-100 text-rose-500 hover:bg-rose-50 transition-all font-black text-[10px] uppercase tracking-widest"
              >
                <LogOut size={16} />
                Sign Out
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 h-screen overflow-y-auto p-6 lg:p-10 relative">
        <header className="backdrop-blur-xl bg-white/40 border border-white/20 sticky top-0 z-40 rounded-[2rem] p-6 mb-10 shadow-2xl shadow-[#7B8E7E]/5 flex justify-between items-center">
          <div className="flex items-center gap-6">
            <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-3 bg-white border border-slate-100 rounded-2xl hover:bg-slate-50 transition-all shadow-sm">
              {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div>
              <h2 className="text-2xl font-black text-[#2F3E46] tracking-tight uppercase italic">{activeNav}</h2>
              <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em]">Aether Insights · {userProfile?.role}</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="hidden 2xl:flex items-center gap-3 bg-[#0b1e13] px-4 py-2 rounded-2xl border border-[#1f5d38]/60 shadow-lg shadow-[#0d2417]/25">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></div>
              <span className="text-[10px] font-black text-[#9cffb6] uppercase tracking-[0.28em]">Status: Connected to Hive</span>
            </div>
            <div className="hidden xl:flex items-center gap-3 bg-[#112417] px-4 py-2 rounded-2xl border border-[#274732] shadow-lg shadow-[#0d2417]/20">
              <Activity size={14} className="text-[#7CFF9A]" />
              <span className="text-[10px] font-black text-[#b8ffd0] uppercase tracking-[0.24em]">Current Job: {activeJob}</span>
            </div>
            <div className="hidden lg:flex items-center gap-3 bg-white/70 px-4 py-2 rounded-2xl border border-white shadow-sm">
              <Database size={14} className="text-[#7B8E7E]" />
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.28em]">Last ETL: {etlTimestamp}</span>
            </div>
            <div className="hidden sm:flex items-center gap-3 bg-white/60 p-2 rounded-2xl border border-white">
              <div className="px-4 py-1.5 bg-[#7B8E7E] rounded-xl text-[10px] font-black text-white uppercase tracking-widest">
                QUALITY: 98.5%
              </div>
              <div className="px-4 py-1.5 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                MASKING: ON
              </div>
            </div>
          </div>
        </header>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeNav}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3 }}
          >
            {renderContent()}
          </motion.div>
        </AnimatePresence>

        <HiveConsole />
      </main>
    </div>
  );
}
