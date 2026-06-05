import { useParams, Link } from "react-router-dom";
import { useState, useEffect } from "react";
import { doc, getDoc, collection, query, where, getDocs, orderBy, limit } from "firebase/firestore";
import { db } from "../../services/firebase";
import { scoreLabel } from "../../ai/productivityScoring";
import { Line } from "react-chartjs-2";
import { motion } from "framer-motion";
import { 
  ArrowLeft, 
  User, 
  Briefcase, 
  Mail, 
  Shield, 
  ShieldAlert, 
  History, 
  Cpu, 
  Activity 
} from "lucide-react";
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend,
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

export default function AdminEmployeeDetail() {
  const { uid } = useParams();
  const [employee, setEmployee] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [reports, setReports] = useState([]);
  const [scores, setScores] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const userSnap = await getDoc(doc(db, "users", uid));
        if (userSnap.exists()) setEmployee(userSnap.data());

        const sessionQ = query(
          collection(db, "sessions"),
          where("userId", "==", uid),
          limit(10)
        );
        const sessionSnap = await getDocs(sessionQ);
        const fetchedSessions = sessionSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        setSessions(fetchedSessions.sort((a, b) => b.date.localeCompare(a.date)));

        const scoreQ = query(
          collection(db, "scores"),
          where("userId", "==", uid),
          limit(10)
        );
        const scoreSnap = await getDocs(scoreQ);
        const fetchedScores = scoreSnap.docs.map(d => d.data());
        setScores(fetchedScores.sort((a, b) => a.date.localeCompare(b.date)));

        const reportQ = query(
          collection(db, "reports"),
          where("userId", "==", uid),
          limit(5)
        );
        const reportSnap = await getDocs(reportQ);
        const fetchedReports = reportSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        setReports(fetchedReports.sort((a, b) => b.date.localeCompare(a.date)));

      } catch (err) {
        console.error("Error fetching employee details:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [uid]);

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen bg-slate-950 text-white">
      <div className="w-8 h-8 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
    </div>
  );
  if (!employee) return <div className="p-8 text-white bg-slate-950 min-h-screen">Employee not found.</div>;

  const chartData = {
    labels: scores.map(s => s.date),
    datasets: [{
      label: "Productivity Trend",
      data: scores.map(s => s.productivityScore),
      borderColor: "#3b82f6",
      backgroundColor: "rgba(59, 130, 246, 0.1)",
      tension: 0.4,
      fill: true,
      pointBackgroundColor: "#3b82f6",
      pointBorderColor: "#fff",
      pointHoverRadius: 6,
    }],
  };

  const chartOptions = {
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
        ticks: { color: "#64748b", stepSize: 20 }
      },
      x: {
        grid: { display: false },
        ticks: { color: "#64748b" }
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 p-6 lg:p-10">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Breadcrumb & Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <div className="flex items-center text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">
              <Link to="/admin" className="hover:text-blue-400 transition-colors">Dashboard</Link>
              <span className="mx-2 opacity-30">/</span>
              <span className="text-white">Insights</span>
            </div>
            <h1 className="text-4xl font-black text-white mb-2">{employee.name}</h1>
            <div className="flex flex-wrap gap-4 text-slate-400 text-sm">
              <span className="flex items-center gap-1.5"><Briefcase className="w-4 h-4" /> {employee.department}</span>
              <span className="flex items-center gap-1.5"><Mail className="w-4 h-4" /> {employee.email}</span>
            </div>
          </motion.div>
          
          <Link to="/admin">
            <motion.button 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 text-white rounded-xl border border-white/10 transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Fleet
            </motion.button>
          </Link>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Stats & Trend */}
          <div className="lg:col-span-2 space-y-8">
            {/* Trend Chart */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-card p-8 rounded-2xl"
            >
              <h3 className="text-xl font-bold text-white mb-8 flex items-center gap-2">
                <Activity className="w-5 h-5 text-blue-400" />
                Productivity Trend
              </h3>
              <div className="h-64">
                {scores.length > 0 ? (
                  <Line data={chartData} options={chartOptions} />
                ) : (
                  <div className="h-full flex items-center justify-center text-slate-600 border-2 border-dashed border-white/5 rounded-2xl">
                    No score history available.
                  </div>
                )}
              </div>
            </motion.div>

            {/* Session History */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="glass-card p-8 rounded-2xl"
            >
              <h3 className="text-xl font-bold text-white mb-8 flex items-center gap-2">
                <History className="w-5 h-5 text-slate-400" />
                Session History
              </h3>
              <div className="overflow-x-auto rounded-xl border border-white/5">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-white/5 text-slate-500 text-xs font-black uppercase tracking-widest">
                      <th className="py-4 px-6">Date</th>
                      <th className="py-4 px-6">Active</th>
                      <th className="py-4 px-6">Idle</th>
                      <th className="py-4 px-6 text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {sessions.map(s => {
                      const score = scores.find(sc => sc.date === s.date)?.productivityScore;
                      const { label, color } = score ? scoreLabel(score) : {};
                      return (
                        <tr key={s.id} className="text-sm group hover:bg-white/5 transition-colors">
                          <td className="py-4 px-6 font-bold text-white">{s.date}</td>
                          <td className="py-4 px-6 text-emerald-400 font-medium">{s.activeMinutes}m</td>
                          <td className="py-4 px-6 text-slate-500">{s.idleMinutes}m</td>
                          <td className="py-4 px-6 text-right">
                            {score ? (
                              <span className="font-black" style={{ color }}>{score}% <span className="text-[10px] uppercase ml-1 opacity-50">{label}</span></span>
                            ) : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </motion.div>
          </div>

          {/* Right Column: AI Reports & Details */}
          <div className="space-y-8">
            {/* AI Reports */}
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="glass-card p-8 rounded-2xl"
            >
              <h3 className="text-xl font-bold text-white mb-8 flex items-center gap-2">
                <Cpu className="w-5 h-5 text-purple-400" />
                AI Insights
              </h3>
              <div className="space-y-6">
                {reports.length === 0 ? (
                  <div className="text-center py-8 border-2 border-dashed border-white/5 rounded-2xl">
                    <p className="text-slate-600 text-sm">No AI reports generated.</p>
                  </div>
                ) : (
                  reports.map(report => (
                    <div key={report.id} className="p-5 bg-white/5 rounded-2xl space-y-3 border border-white/5 group hover:bg-white/10 transition-all">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-black text-blue-400 uppercase tracking-widest">{report.date}</span>
                        {report.sentiment && (
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-black uppercase ${report.sentiment === 'POSITIVE' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                            {report.sentiment}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-300 leading-relaxed italic opacity-90">"{report.summary}"</p>
                    </div>
                  ))
                )}
              </div>
            </motion.div>

            {/* Profile Info */}
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="glass-card p-8 rounded-2xl"
            >
              <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                <User className="w-5 h-5 text-slate-400" />
                Security Profile
              </h3>
              <div className="space-y-6">
                <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-1">Manager</span>
                  <span className="text-sm text-white font-bold">{employee.managerEmail || "Unassigned"}</span>
                </div>
                
                <div className={`p-4 rounded-2xl border flex items-center gap-3 ${
                  employee.faceDescriptor 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                    : 'bg-yellow-500/10 border-yellow-500/20 text-yellow-500'
                }`}>
                  {employee.faceDescriptor ? <Shield className="w-6 h-6" /> : <ShieldAlert className="w-6 h-6" />}
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest block">Face Verification</span>
                    <span className="text-sm font-bold">{employee.faceDescriptor ? "IDENTIFIED" : "NOT ENROLLED"}</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}
