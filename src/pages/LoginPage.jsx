import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { loginWithEmail, loginWithGoogle } from "../services/authService";
import { getUserProfile } from "../services/authService";
import { useAuth } from "../hooks/useAuth";
import toast from "react-hot-toast";
import FaceVerification from "../components/FaceVerification";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, Lock, LogIn, Globe, UserCheck, ArrowLeft } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading]   = useState(false);
  const [verifyingFace, setVerifyingFace] = useState(false);
  const [pendingProfile, setPendingProfile] = useState(null);

  const navigate = useNavigate();

  const redirect = (profile) =>
    navigate(profile?.role === "admin" ? "/admin" : "/employee", { replace: true });

  const handleAuthSuccess = async (user) => {
    const profile = await getUserProfile(user.uid);
    
    if (profile?.faceDescriptor) {
      setPendingProfile(profile);
      setVerifyingFace(true);
      toast.success("Login successful. Please verify your face.");
    } else {
      redirect(profile);
    }
  };

  const handleEmail = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await loginWithEmail(email, password);
      await handleAuthSuccess(user);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setLoading(true);
    try {
      const user = await loginWithGoogle();
      await handleAuthSuccess(user);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFaceComplete = (success) => {
    if (success) {
      toast.success("Face verified!");
      redirect(pendingProfile);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 overflow-hidden relative">
      {/* Background Blobs */}
      <div className="absolute top-0 -left-4 w-72 h-72 bg-purple-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob"></div>
      <div className="absolute top-0 -right-4 w-72 h-72 bg-blue-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob animation-delay-2000"></div>
      <div className="absolute -bottom-8 left-20 w-72 h-72 bg-pink-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob animation-delay-4000"></div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="max-w-md w-full glass-card rounded-2xl p-8 z-10"
      >
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-500/50"
          >
            <LogIn className="text-white w-8 h-8" />
          </motion.div>
          <h1 className="text-4xl font-extrabold text-white mb-2 tracking-tight">AI Monitor</h1>
          <p className="text-slate-400">Sign in to your account</p>
        </div>

        <AnimatePresence mode="wait">
          {verifyingFace ? (
            <motion.div 
              key="face"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-2 justify-center text-blue-400 mb-4">
                <UserCheck className="w-5 h-5" />
                <h2 className="text-xl font-semibold">Face Verification</h2>
              </div>

              <FaceVerification 
                mode="verify" 
                storedDescriptor={pendingProfile.faceDescriptor} 
                onComplete={handleFaceComplete} 
              />

              <button 
                onClick={() => setVerifyingFace(false)}
                className="w-full flex items-center justify-center gap-2 text-slate-400 text-sm hover:text-white transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Cancel and try another login
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="form"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
            >
              <form onSubmit={handleEmail} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                    <Mail className="w-4 h-4" /> Email
                  </label>
                  <input
                    type="email"
                    placeholder="you@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input-field"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                    <Lock className="w-4 h-4" /> Password
                  </label>
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-field"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full btn-primary py-3 flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>Sign In</span>
                      <LogIn className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="relative my-8">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-white/10"></div>
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-slate-950 px-2 text-slate-500">Or continue with</span>
                </div>
              </div>

              <button
                onClick={handleGoogle}
                disabled={loading}
                className="w-full bg-white/5 border border-white/10 hover:bg-white/10 text-white rounded-lg px-4 py-3 transition-all flex items-center justify-center gap-3 font-medium mb-6"
              >
                <Globe className="w-5 h-5 text-blue-400" />
                Google Account
              </button>

              <p className="text-center text-slate-400 text-sm">
                Don't have an account?{" "}
                <Link to="/register" className="text-blue-400 hover:text-blue-300 font-semibold transition-colors">
                  Create Account
                </Link>
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
