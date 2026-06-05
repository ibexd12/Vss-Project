import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { collection, query, orderBy, limit, onSnapshot, doc, updateDoc, deleteDoc } from "firebase/firestore";
import { db } from "../../services/firebase";
import toast from "react-hot-toast";
import { motion, AnimatePresence } from "framer-motion";
import { Bell, ArrowLeft, Check, Trash2, Shield, AlertTriangle, Zap } from "lucide-react";

export default function AdminAlerts() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, "alerts"),
      orderBy("timestamp", "desc"),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setAlerts(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const markAsRead = async (id) => {
    try {
      await updateDoc(doc(db, "alerts", id), { read: true });
    } catch (err) {
      toast.error("Failed to update alert");
    }
  };

  const deleteAlert = async (id) => {
    try {
      await deleteDoc(doc(db, "alerts", id));
      toast.success("Alert dismissed");
    } catch (err) {
      toast.error("Failed to delete alert");
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen bg-slate-950 text-white">
      <div className="w-8 h-8 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 p-6 lg:p-10">
      <div className="max-w-4xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <h1 className="text-3xl font-black tracking-tight text-white mb-1 flex items-center gap-3">
              <Bell className="w-8 h-8 text-blue-400" />
              System Alerts
            </h1>
            <p className="text-slate-500 font-medium">Real-time anomaly detection and burnout monitoring</p>
          </motion.div>
          
          <Link to="/admin">
            <motion.button 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 text-white rounded-xl border border-white/10 transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </motion.button>
          </Link>
        </header>
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-2xl overflow-hidden"
        >
          <div className="p-6 border-b border-white/5 flex justify-between items-center bg-white/5">
            <h2 className="text-lg font-bold text-white">Notification Feed</h2>
            <span className="px-3 py-1 bg-blue-500/10 text-blue-400 rounded-full text-[10px] font-black uppercase tracking-widest">
              {alerts.length} Records
            </span>
          </div>
          
          <div className="divide-y divide-white/5">
            <AnimatePresence initial={false}>
              {alerts.length === 0 ? (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="p-16 text-center text-slate-500"
                >
                  <div className="mb-6 flex justify-center">
                    <div className="w-20 h-20 bg-slate-900 rounded-full flex items-center justify-center border-2 border-dashed border-white/10">
                      <Shield className="w-10 h-10 opacity-20" />
                    </div>
                  </div>
                  <h3 className="text-lg font-bold text-white mb-2">All Systems Clear</h3>
                  <p className="text-sm max-w-xs mx-auto">AI-powered notifications will appear here in real-time when anomalies are detected.</p>
                </motion.div>
              ) : (
                alerts.map((alert) => (
                  <motion.div 
                    key={alert.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className={`p-6 flex items-start gap-4 transition-all hover:bg-white/5 ${!alert.read ? 'bg-blue-500/5' : ''}`}
                  >
                    <div className={`mt-1.5 flex-shrink-0 p-2 rounded-lg ${
                      alert.type === 'burnout_risk' ? 'bg-red-500/10 text-red-500' : 
                      alert.type === 'productivity_drop' ? 'bg-orange-500/10 text-orange-500' : 
                      'bg-blue-500/10 text-blue-500'
                    }`}>
                      {alert.type === 'burnout_risk' ? <AlertTriangle className="w-5 h-5" /> : 
                       alert.type === 'productivity_drop' ? <Zap className="w-5 h-5" /> : 
                       <Bell className="w-5 h-5" />}
                    </div>
                    
                    <div className="flex-1">
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="text-sm font-black text-white uppercase tracking-wider">{alert.type.replace('_', ' ')}</h4>
                        <span className="text-[10px] font-bold text-slate-500">{new Date(alert.timestamp?.toDate()).toLocaleString()}</span>
                      </div>
                      <p className="text-slate-400 text-sm leading-relaxed mb-4">{alert.message}</p>
                      
                      <div className="flex gap-4">
                        {!alert.read && (
                          <button 
                            onClick={() => markAsRead(alert.id)}
                            className="flex items-center gap-1.5 text-xs font-bold text-blue-400 hover:text-blue-300 transition-colors"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Mark as Read
                          </button>
                        )}
                        <button 
                          onClick={() => deleteAlert(alert.id)}
                          className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Dismiss
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
