// src/pages/employee/EmployeeDashboard.jsx
// Main screen for employees: session control, task notes, score display

import { useState, useEffect } from "react";
import { useAuth } from "../../hooks/useAuth";
import {
  startSession,
  endSession,
  updateTaskNote,
  getUserSessions,
} from "../../services/sessionService";
import { computeProductivityScore, scoreLabel } from "../../ai/productivityScoring";
import { analyzeSentiment } from "../../ai/sentimentAnalysis";
import { logout, updateFaceDescriptor, updateManagerEmail } from "../../services/authService";
import toast from "react-hot-toast";
import FaceVerification from "../../components/FaceVerification";
import { motion, AnimatePresence } from "framer-motion";
import { 
  LogOut, 
  Play, 
  Square, 
  Zap, 
  Shield, 
  ShieldAlert, 
  MessageSquare, 
  History, 
  User, 
  Briefcase,
  Smile,
  Frown,
  Meh,
  Calendar,
  Clock,
  CheckCircle,
  X
} from "lucide-react";

export default function EmployeeDashboard() {
  const { profile } = useAuth();
  const [sessionActive, setSessionActive] = useState(false);
  const [taskName, setTaskName]           = useState("");
  const [taskNote, setTaskNote]           = useState("");
  const [todayScore, setTodayScore]       = useState(null);
  const [recentSessions, setRecentSessions] = useState([]);
  const [sentiment, setSentiment]         = useState(null);
  const [showFaceReg, setShowFaceReg]     = useState(false);

  useEffect(() => {
    if (profile?.uid) {
      loadRecentSessions();
      if (localStorage.getItem("vss_current_session_id")) {
        setSessionActive(true);
      }
    }
  }, [profile]);

  const loadRecentSessions = async () => {
    const sessions = await getUserSessions(profile.uid, 7);
    setRecentSessions(sessions);

    const today = sessions[0];
    if (today) {
      const score = computeProductivityScore({
        activeMinutes: today.activeMinutes,
        idleMinutes: today.idleMinutes,
        taskUpdateCount: 0,
        avgLoginHour: 9,
        actualLoginHour: new Date().getHours(),
        longestIdleStreak: 0,
      });
      setTodayScore(score);
    }
  };

  const handleStartSession = async () => {
    try {
      await startSession(profile.uid);
      setSessionActive(true);
      toast.success("Session started! Have a productive day 🚀");
    } catch (err) {
      toast.error("Failed to start session");
    }
  };

  const handleEndSession = async () => {
    try {
      await endSession();
      setSessionActive(false);
      toast.success("Session ended. See you tomorrow!");
      loadRecentSessions();
    } catch (err) {
      toast.error("Failed to end session");
    }
  };

  const handleTaskSubmit = async (e) => {
    e.preventDefault();
    if (!sessionActive) { toast.error("Start a session first"); return; }
    
    try {
      const result = await analyzeSentiment(taskNote);
      setSentiment(result);
      await updateTaskNote(profile.uid, taskName, taskNote);
      toast.success("Task note saved successfully!");
      setTaskName("");
      setTaskNote("");
    } catch (err) {
      console.error("Save Task Error:", err);
      toast.error(`Error: ${err.message || "Could not save task"}`);
    }
  };

  const handleFaceRegComplete = async (descriptor) => {
    try {
      await updateFaceDescriptor(profile.uid, descriptor);
      toast.success("Face registered successfully!");
      setShowFaceReg(false);
    } catch (err) {
      toast.error("Failed to register face.");
    }
  };

  const handleUpdateManager = async () => {
    const email = window.prompt("Enter your Manager's Email:", profile?.managerEmail || "");
    if (email === null) return;
    try {
      await updateManagerEmail(profile.uid, email);
      toast.success("Manager email updated!");
    } catch (err) {
      toast.error("Failed to update manager email");
    }
  };

  const { label, color } = todayScore !== null ? scoreLabel(todayScore) : {};

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header */}
        <motion.header 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 glass-card p-6 rounded-2xl"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-xl font-bold shadow-lg shadow-blue-500/20">
              {profile?.name?.charAt(0) || "U"}
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                Welcome back, {profile?.name} <span className="animate-wave">👋</span>
              </h2>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-400 text-sm">
                <span className="flex items-center gap-1"><Briefcase className="w-3.5 h-3.5" /> {profile?.department}</span>
                <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {new Date().toLocaleDateString()}</span>
                <button 
                  onClick={handleUpdateManager}
                  className="text-blue-400 hover:text-blue-300 font-medium transition-colors"
                >
                  {profile?.managerEmail ? `Manager: ${profile.managerEmail}` : "+ Add Manager"}
                </button>
              </div>
            </div>
          </div>
          <button 
            onClick={logout}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 text-white rounded-lg transition-all border border-white/10"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </motion.header>

        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {/* Session Control */}
          <motion.section variants={itemVariants} className="glass-card p-6 rounded-2xl flex flex-col">
            <div className="flex items-center gap-2 mb-6">
              <Clock className="w-5 h-5 text-blue-400" />
              <h3 className="text-lg font-semibold text-white">Work Session</h3>
            </div>
            
            <div className="flex-grow flex flex-col justify-center items-center py-4">
              <div className="relative mb-6">
                <div className={`w-20 h-20 rounded-full flex items-center justify-center border-4 ${sessionActive ? "border-green-500/30" : "border-slate-800"}`}>
                  <div className={`w-4 h-4 rounded-full ${sessionActive ? "bg-green-500 animate-pulse shadow-[0_0_15px_rgba(34,197,94,0.5)]" : "bg-slate-700"}`} />
                </div>
              </div>
              <p className={`font-medium mb-8 ${sessionActive ? "text-green-400" : "text-slate-500"}`}>
                {sessionActive ? "Currently Tracking..." : "Ready to start?"}
              </p>
            </div>

            {!sessionActive ? (
              <button 
                onClick={handleStartSession}
                className="w-full btn-primary py-4 flex items-center justify-center gap-2 text-lg shadow-lg shadow-blue-500/20"
              >
                <Play className="w-5 h-5 fill-current" />
                Start Session
              </button>
            ) : (
              <button 
                onClick={handleEndSession}
                className="w-full bg-red-500 hover:bg-red-600 text-white rounded-xl py-4 flex items-center justify-center gap-2 text-lg font-semibold transition-all shadow-lg shadow-red-500/20"
              >
                <Square className="w-5 h-5 fill-current" />
                End Session
              </button>
            )}
          </motion.section>

          {/* Productivity Score */}
          <motion.section variants={itemVariants} className="glass-card p-6 rounded-2xl flex flex-col items-center">
            <div className="w-full flex items-center gap-2 mb-6">
              <Zap className="w-5 h-5 text-yellow-400" />
              <h3 className="text-lg font-semibold text-white">Productivity</h3>
            </div>
            
            <div className="flex-grow flex flex-col items-center justify-center">
              {todayScore !== null ? (
                <div className="relative flex items-center justify-center w-40 h-40">
                  <svg className="w-full h-full transform -rotate-90">
                    <circle cx="80" cy="80" r="72" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-slate-800" />
                    <motion.circle 
                      cx="80" cy="80" r="72" 
                      stroke="currentColor" strokeWidth="8" fill="transparent" 
                      initial={{ strokeDashoffset: 452 }}
                      animate={{ strokeDashoffset: 452 - (452 * todayScore) / 100 }}
                      transition={{ duration: 1.5, ease: "easeOut" }}
                      style={{ strokeDasharray: 452, color }} 
                      className="drop-shadow-[0_0_8px_rgba(0,0,0,0.5)]"
                    />
                  </svg>
                  <div className="absolute flex flex-col items-center">
                    <span className="text-4xl font-black text-white">{todayScore}</span>
                    <span className="text-xs uppercase tracking-widest font-bold text-slate-500 mt-1">{label}</span>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <div className="w-16 h-16 bg-slate-800/50 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-600">
                    <Zap className="w-8 h-8" />
                  </div>
                  <p className="text-slate-500 text-sm max-w-[180px]">Score will update after your session activity.</p>
                </div>
              )}
            </div>
          </motion.section>

          {/* Security / Face ID */}
          <motion.section variants={itemVariants} className="glass-card p-6 rounded-2xl flex flex-col">
            <div className="w-full flex items-center gap-2 mb-6">
              <Shield className="w-5 h-5 text-emerald-400" />
              <h3 className="text-lg font-semibold text-white">Security</h3>
            </div>
            
            <div className="flex-grow flex flex-col justify-center">
              {profile?.faceDescriptor ? (
                <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-6 rounded-2xl flex flex-col items-center text-center">
                  <div className="w-12 h-12 bg-emerald-500/20 rounded-full flex items-center justify-center mb-3">
                    <CheckCircle className="w-6 h-6" />
                  </div>
                  <h4 className="font-bold mb-1">Face ID Enabled</h4>
                  <p className="text-xs opacity-70">Your identity is verified at login</p>
                </div>
              ) : (
                <div className="text-center p-4">
                  <div className="w-16 h-16 bg-slate-800/50 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-600">
                    <ShieldAlert className="w-8 h-8" />
                  </div>
                  <p className="text-slate-400 text-sm mb-6">Enable face verification for enhanced account security.</p>
                  {!showFaceReg ? (
                    <button 
                      onClick={() => setShowFaceReg(true)}
                      className="w-full py-2 bg-white/5 hover:bg-white/10 text-white border border-white/10 rounded-xl font-medium transition-all"
                    >
                      Register Face
                    </button>
                  ) : (
                    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
                      <motion.div 
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="glass-card p-8 rounded-3xl max-w-sm w-full relative border border-white/20 shadow-2xl"
                      >
                        <button onClick={() => setShowFaceReg(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white p-2">
                          <X className="w-5 h-5" />
                        </button>
                        <h2 className="text-xl font-bold mb-6 text-white flex items-center gap-2">
                          <User className="w-5 h-5" /> Register Face ID
                        </h2>
                        <FaceVerification mode="register" onComplete={handleFaceRegComplete} />
                      </motion.div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.section>
        </motion.div>

        {/* Task Note Section */}
        <motion.section 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="glass-card p-8 rounded-2xl relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 p-8 opacity-5">
            <MessageSquare className="w-32 h-32" />
          </div>
          
          <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-purple-400" />
            Current Activity Update
          </h3>
          
          <form onSubmit={handleTaskSubmit} className="space-y-4 relative z-10">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Task Title</label>
                <input
                  placeholder="What are you working on?"
                  value={taskName}
                  onChange={(e) => setTaskName(e.target.value)}
                  required
                  className="input-field"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Activity Details</label>
                <textarea
                  placeholder="How is the progress? Any blockers?"
                  value={taskNote}
                  onChange={(e) => setTaskNote(e.target.value)}
                  rows={1}
                  className="input-field py-3 resize-none"
                />
              </div>
            </div>

            <div className="flex flex-col md:flex-row justify-between items-center gap-4 pt-2">
              <AnimatePresence>
                {sentiment && (
                  <motion.div 
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={`flex items-center gap-3 px-4 py-2 rounded-xl text-sm font-bold border ${
                      sentiment.label === 'POSITIVE' 
                        ? 'bg-green-500/10 border-green-500/20 text-green-400' 
                        : sentiment.label === 'NEGATIVE' 
                        ? 'bg-red-500/10 border-red-500/20 text-red-400' 
                        : 'bg-slate-500/10 border-slate-500/20 text-slate-400'
                    }`}
                  >
                    {sentiment.label === 'POSITIVE' ? <Smile className="w-4 h-4" /> : sentiment.label === 'NEGATIVE' ? <Frown className="w-4 h-4" /> : <Meh className="w-4 h-4" />}
                    <span>AI Sentiment: {sentiment.label} ({Math.round(sentiment.score * 100)}%)</span>
                  </motion.div>
                )}
              </AnimatePresence>
              
              <button 
                type="submit" 
                className="w-full md:w-auto px-10 py-3 bg-white text-slate-950 rounded-xl font-bold hover:bg-slate-200 transition-all active:scale-95 shadow-xl shadow-white/5"
              >
                Post Update
              </button>
            </div>
          </form>
        </motion.section>

        {/* Recent Sessions */}
        <motion.section 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="glass-card p-8 rounded-2xl"
        >
          <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
            <History className="w-5 h-5 text-slate-400" />
            Performance History
          </h3>
          
          {recentSessions.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-white/5 rounded-2xl">
              <p className="text-slate-500">No session history found.</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-slate-500 text-xs uppercase tracking-widest border-b border-white/5">
                    <th className="pb-4 px-4 font-bold">Date</th>
                    <th className="pb-4 px-4 font-bold">Active Time</th>
                    <th className="pb-4 px-4 font-bold">Idle Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {recentSessions.map((s, i) => (
                    <tr key={i} className="text-sm group hover:bg-white/5 transition-colors">
                      <td className="py-4 px-4 text-slate-300">{new Date(s.startTime || s.date).toLocaleDateString()}</td>
                      <td className="py-4 px-4 font-medium text-emerald-400">{s.activeMinutes}m</td>
                      <td className="py-4 px-4 text-slate-500">{s.idleMinutes}m</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </motion.section>
      </div>
    </div>
  );
}
