import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { collection, query, where, onSnapshot, getDocs, orderBy, limit, setDoc, doc, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../../services/firebase";
import { useAuth } from "../../hooks/useAuth";
import { listenToActiveSessions } from "../../services/sessionService";
import { computeProductivityScore, scoreLabel } from "../../ai/productivityScoring";
import { logout, updateFaceDescriptor, updateManagerEmail } from "../../services/authService";
import toast from "react-hot-toast";
import FaceVerification from "../../components/FaceVerification";
import { Bar } from "react-chartjs-2";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Users, 
  Activity, 
  AlertTriangle, 
  Cpu, 
  LogOut, 
  UserPlus, 
  ChevronRight, 
  Shield, 
  ShieldAlert, 
  BarChart, 
  Search, 
  Settings, 
  X, 
  Calendar 
} from "lucide-react";
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend,
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function AdminDashboard() {
  const { profile } = useAuth();
  const [activeSessions, setActiveSessions] = useState([]);
  const [employees, setEmployees]           = useState([]);
  const [recentAlerts, setRecentAlerts]     = useState([]);
  const [teamScores, setTeamScores]         = useState([]);
  const [isAnalyzing, setIsAnalyzing]       = useState(false);
  const [showFaceReg, setShowFaceReg]       = useState(false);

  useEffect(() => {
    const unsub = listenToActiveSessions(setActiveSessions);

    const loadEmployees = async () => {
      const snap = await getDocs(
        query(collection(db, "users"), where("role", "==", "employee"))
      );
      setEmployees(snap.docs.map((d) => d.data()));
    };

    const alertQ = query(
      collection(db, "alerts"),
      orderBy("timestamp", "desc"),
      limit(10)
    );
    const unsubAlerts = onSnapshot(alertQ, (snap) => {
      setRecentAlerts(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    const today = new Date().toISOString().split("T")[0];
    const scoreQ = query(collection(db, "scores"), where("date", "==", today));
    const unsubScores = onSnapshot(scoreQ, (snap) => {
      setTeamScores(snap.docs.map((d) => d.data()));
    });

    loadEmployees();
    return () => { unsub(); unsubAlerts(); unsubScores(); };
  }, []);

  const runAIAnalysis = async () => {
    setIsAnalyzing(true);
    const today = new Date().toISOString().split("T")[0];
    let count = 0;

    try {
      for (const emp of employees) {
        const session = activeSessions.find(s => s.userId === emp.uid);
        if (!session) continue;

        const score = computeProductivityScore({
          activeMinutes: session.activeMinutes,
          idleMinutes: session.idleMinutes,
          taskUpdateCount: 0,
          avgLoginHour: 9,
          actualLoginHour: new Date().getHours(),
          longestIdleStreak: 0,
        });

        const scoreId = `${emp.uid}_${today}`;
        await setDoc(doc(db, "scores", scoreId), {
          userId: emp.uid,
          date: today,
          productivityScore: score,
          timestamp: new Date()
        });

        fetch("/api/detectAnomalies", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: emp.uid, date: today, todayScore: score })
        }).catch(e => console.warn("Backend Anomaly Detection skipped"));

        try {
          const geminiKey = process.env.REACT_APP_GEMINI_API_KEY;
          const prompt = `Write a 3-4 sentence performance summary for employee ${emp.name} on ${today}. 
            Active time: ${session.activeMinutes}m, Idle: ${session.idleMinutes}m, Score: ${score}/100. 
            Be professional and highlight one concern or recommendation.`.trim();

          const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`;
          
          const geminiRes = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
          });

          if (geminiRes.ok) {
            const data = await geminiRes.json();
            const summary = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (summary) {
              await addDoc(collection(db, "reports"), {
                userId: emp.uid,
                date: today,
                summary: summary,
                generatedAt: serverTimestamp()
              });
            }
          }
        } catch (e) {
          console.error("Gemini Error:", e);
        }
        
        count++;
      }
      
      if (count === 0) {
        toast.error("No active sessions found to analyze.");
      } else {
        toast.success(`Analysis complete for ${count} employees`);
      }
    } catch (err) {
      toast.error("Analysis failed: " + err.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFaceRegComplete = async (descriptor) => {
    try {
      await updateFaceDescriptor(profile.uid, descriptor);
      toast.success("Admin Face ID registered!");
      setShowFaceReg(false);
    } catch (err) {
      toast.error("Failed to register face.");
    }
  };

  const handleAssignManager = async (uid, currentEmail) => {
    const email = window.prompt("Enter Manager's Email:", currentEmail || "");
    if (email === null) return;
    
    try {
      await updateManagerEmail(uid, email);
      toast.success("Manager assigned!");
      const snap = await getDocs(
        query(collection(db, "users"), where("role", "==", "employee"))
      );
      setEmployees(snap.docs.map((d) => d.data()));
    } catch (err) {
      toast.error("Failed: " + err.message);
    }
  };

  const chartData = {
    labels: teamScores.map((s) => employees.find((e) => e.uid === s.userId)?.name || "User"),
    datasets: [
      {
        label: "Productivity Score",
        data: teamScores.map((s) => s.productivityScore),
        backgroundColor: teamScores.map((s) => scoreLabel(s.productivityScore).color),
        borderRadius: 8,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { 
      legend: { display: false },
      tooltip: {
        backgroundColor: "rgba(15, 23, 42, 0.9)",
        titleColor: "#fff",
        bodyColor: "#94a3b8",
        padding: 12,
        cornerRadius: 8,
        displayColors: false
      }
    },
    scales: {
      y: { 
        beginAtZero: true, 
        max: 100,
        grid: { color: "rgba(255, 255, 255, 0.05)" },
        ticks: { color: "#64748b" }
      },
      x: { 
        grid: { display: false },
        ticks: { color: "#64748b" }
      }
    },
    barThickness: employees.length === 1 ? 60 : 'flex',
    maxBarThickness: 100,
  };

  const uniqueActiveUsersCount = new Set(activeSessions.map(s => s.userId)).size;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Header */}
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <h1 className="text-3xl font-black tracking-tight text-white mb-1">Command Center</h1>
            <p className="text-slate-500 font-medium flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              {new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
            </p>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex flex-wrap items-center gap-4"
          >
            {profile?.faceDescriptor ? (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-full text-xs font-bold">
                <Shield className="w-3.5 h-3.5" />
                SECURE ADMIN
              </div>
            ) : (
              <button 
                onClick={() => setShowFaceReg(true)}
                className="flex items-center gap-2 px-3 py-1.5 bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 rounded-full text-xs font-bold hover:bg-yellow-500/20 transition-all"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                ENABLE FACE ID
              </button>
            )}
            
            <button 
              onClick={runAIAnalysis}
              disabled={isAnalyzing}
              className="btn-primary py-2 px-6 flex items-center gap-2 shadow-lg shadow-blue-500/20 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 transition-all disabled:opacity-50"
            >
              {isAnalyzing ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Cpu className="w-4 h-4" />
              )}
              Run AI Analysis
            </button>

            <button 
              onClick={logout}
              className="p-2.5 bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white rounded-xl transition-all border border-white/10"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </motion.div>
        </header>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { label: "Active Employees", value: uniqueActiveUsersCount, icon: Activity, color: "text-emerald-400", bg: "bg-emerald-400/10" },
            { label: "Total Workforce", value: employees.length, icon: Users, color: "text-blue-400", bg: "bg-blue-400/10" },
            { label: "Pending Alerts", value: recentAlerts.length, icon: AlertTriangle, color: "text-red-400", bg: "bg-red-400/10" },
            { label: "Team Performance", value: teamScores.length > 0 ? `${Math.round(teamScores.reduce((a, b) => a + b.productivityScore, 0) / teamScores.length)}%` : "--", icon: BarChart, color: "text-purple-400", bg: "bg-purple-400/10" },
          ].map((stat, i) => (
            <motion.div 
              key={i}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="glass-card p-6 rounded-2xl bg-white/5 border border-white/10"
            >
              <div className="flex items-center justify-between mb-4">
                <div className={`p-2 rounded-lg ${stat.bg} ${stat.color}`}>
                  <stat.icon className="w-5 h-5" />
                </div>
              </div>
              <p className="text-slate-500 text-sm font-medium">{stat.label}</p>
              <h3 className="text-3xl font-bold text-white mt-1">{stat.value}</h3>
            </motion.div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Chart Section */}
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4 }}
            className="lg:col-span-2 glass-card p-8 rounded-2xl flex flex-col h-[450px] bg-white/5 border border-white/10"
          >
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <BarChart className="w-5 h-5 text-blue-400" />
                Productivity Trends
              </h3>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-widest">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span> Live Team Data
              </div>
            </div>
            
            <div className="flex-grow min-h-0">
              {teamScores.length > 0 ? (
                <Bar data={chartData} options={chartOptions} />
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-slate-600 border-2 border-dashed border-white/5 rounded-2xl">
                  <Activity className="w-12 h-12 mb-4 opacity-20" />
                  <p>Run analysis to see today's performance data.</p>
                </div>
              )}
            </div>
          </motion.div>

          {/* Recent Alerts Section */}
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5 }}
            className="glass-card p-8 rounded-2xl flex flex-col h-[450px] bg-white/5 border border-white/10"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-400" />
                Critical Alerts
              </h3>
              <Link to="/admin/alerts" className="text-xs font-bold text-blue-400 hover:text-blue-300 transition-colors uppercase tracking-widest">View All</Link>
            </div>
            
            <div className="flex-grow overflow-y-auto pr-2 custom-scrollbar space-y-4">
              {recentAlerts.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-600">
                  <Shield className="w-12 h-12 mb-4 opacity-20" />
                  <p className="text-sm">System secure. No alerts.</p>
                </div>
              ) : (
                recentAlerts.map((alert) => (
                  <div key={alert.id} className="p-4 rounded-xl bg-white/5 border border-white/5 group hover:bg-white/10 transition-all">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span className="text-xs font-bold text-red-400 uppercase tracking-wider">{alert.type}</span>
                      <span className="text-[10px] text-slate-500">{new Date(alert.timestamp?.toDate()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <p className="text-sm text-slate-300 leading-relaxed">{alert.message}</p>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </div>

        {/* Employee List Table */}
        <motion.section 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="glass-card p-8 rounded-2xl overflow-hidden bg-white/5 border border-white/10"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-purple-400" />
              Workforce Overview
            </h3>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input 
                placeholder="Search employees..." 
                className="bg-white/5 border border-white/10 rounded-lg pl-10 pr-4 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none w-full sm:w-64"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/5">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-white/5 text-slate-500 text-xs uppercase tracking-widest">
                  <th className="py-4 px-6 font-bold">Employee</th>
                  <th className="py-4 px-6 font-bold">Manager</th>
                  <th className="py-4 px-6 font-bold text-center">Live Status</th>
                  <th className="py-4 px-6 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {employees.map((emp) => {
                  const isActive = activeSessions.some(s => s.userId === emp.uid);
                  return (
                    <tr key={emp.uid} className="group hover:bg-white/5 transition-colors">
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-blue-700 rounded-full flex items-center justify-center font-bold text-white shadow-inner">
                            {emp.name.charAt(0)}
                          </div>
                          <div>
                            <p className="font-bold text-white">{emp.name}</p>
                            <p className="text-xs text-slate-500">{emp.department}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        {emp.managerEmail ? (
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-slate-400">{emp.managerEmail}</span>
                            <button 
                              onClick={() => handleAssignManager(emp.uid, emp.managerEmail)}
                              className="p-1.5 opacity-0 group-hover:opacity-100 hover:bg-white/10 rounded-md transition-all"
                            >
                              <Settings className="w-3 h-3 text-slate-500" />
                            </button>
                          </div>
                        ) : (
                          <button 
                            onClick={() => handleAssignManager(emp.uid, "")}
                            className="flex items-center gap-1.5 text-xs font-bold text-blue-400 hover:text-blue-300 transition-colors px-2 py-1 rounded-md border border-blue-400/20 bg-blue-400/5"
                          >
                            <UserPlus className="w-3 h-3" /> ASSIGN
                          </button>
                        )}
                      </td>
                      <td className="py-4 px-6 text-center">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 text-emerald-400 rounded-full text-[10px] font-black uppercase tracking-tighter animate-pulse">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                            ACTIVE
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-800/50 text-slate-500 rounded-full text-[10px] font-bold uppercase tracking-tighter">
                            OFFLINE
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-6 text-right">
                        <Link 
                          to={`/admin/employee/${emp.uid}`}
                          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-300 hover:text-white group-hover:translate-x-1 transition-all"
                        >
                          Insights <ChevronRight className="w-4 h-4" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </motion.section>

        {/* Face Registration Modal */}
        <AnimatePresence>
          {showFaceReg && (
            <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="glass-card p-8 rounded-3xl max-w-sm w-full relative border border-white/20 shadow-2xl bg-slate-900"
              >
                <button onClick={() => setShowFaceReg(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white p-2">
                  <X className="w-5 h-5" />
                </button>
                <h2 className="text-xl font-bold mb-6 text-white flex items-center gap-2">
                  <Shield className="w-5 h-5" /> Admin Face ID
                </h2>
                <FaceVerification mode="register" onComplete={handleFaceRegComplete} />
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
