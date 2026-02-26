import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, ArrowRight, CheckCircle2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import alNaboodahLogo from "@assets/Al_Naboodah_logo_(1)_1772034534270.png";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const queryClient = useQueryClient();

  const loginMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/login", { username, password });
      return res.json();
    },
    onSuccess: () => {
      setError("");
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
    },
    onError: (err: Error) => {
      setError(err.message || "Invalid username or password");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!username.trim() || !password.trim()) {
      setError("Please enter both username and password");
      return;
    }
    loginMutation.mutate();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[hsl(225,22%,6%)] relative overflow-hidden">
      <div className="absolute inset-0">
        <div className="absolute top-[-30%] left-[-15%] w-[70%] h-[70%] rounded-full bg-violet-600/8 blur-[120px]" />
        <div className="absolute bottom-[-30%] right-[-15%] w-[60%] h-[60%] rounded-full bg-indigo-600/8 blur-[120px]" />
        <div className="absolute top-[20%] right-[10%] w-[35%] h-[35%] rounded-full bg-purple-500/5 blur-[100px]" />
      </div>

      <main className="flex-1 flex items-center justify-center px-6 py-16 relative z-10">
        <div className="w-full max-w-[420px]">
          <div className="text-center mb-10">
            <div className="inline-flex items-center gap-3 mb-6">
              <div className="h-14 w-14 rounded-2xl bg-white/10 backdrop-blur-sm flex items-center justify-center shadow-lg shadow-black/20 border border-white/10">
                <img src={alNaboodahLogo} alt="Al Naboodah" className="h-10 w-10 object-contain" />
              </div>
            </div>
            <h1 className="text-white text-3xl font-bold tracking-tight mb-2 font-display">Al Naboodah Projects</h1>
            <p className="text-white/40 text-sm">AI-Powered Project & SLA Management</p>
          </div>

          <Card className="border border-white/10 shadow-2xl shadow-black/40 rounded-2xl overflow-hidden bg-[hsl(225,18%,12%)]" data-testid="card-login">
            <CardContent className="p-8">
              <div className="mb-6">
                <h2 className="text-xl font-bold text-white tracking-tight mb-1">Sign in</h2>
                <p className="text-white/40 text-sm">Enter your credentials to continue</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="p-3 bg-rose-500/10 text-rose-400 text-sm rounded-lg border border-rose-500/20" data-testid="text-login-error">
                    {error}
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="username" className="text-sm font-medium text-white/70">Username</Label>
                  <Input
                    id="username"
                    type="text"
                    placeholder="Enter your username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    className="h-11 rounded-lg bg-white/5 border-white/10 text-white placeholder:text-white/25 focus:border-violet-500/50 focus:ring-violet-500/20"
                    data-testid="input-username"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password" className="text-sm font-medium text-white/70">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      className="h-11 rounded-lg pr-11 bg-white/5 border-white/10 text-white placeholder:text-white/25 focus:border-violet-500/50 focus:ring-violet-500/20"
                      data-testid="input-password"
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 transition-colors"
                      onClick={() => setShowPassword(!showPassword)}
                      data-testid="button-toggle-password"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <Button
                  type="submit"
                  className="w-full h-11 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-500 text-white transition-all duration-200 gap-2 shadow-lg shadow-violet-600/25"
                  disabled={loginMutation.isPending}
                  data-testid="button-login"
                >
                  {loginMutation.isPending ? "Signing in..." : "Sign In"}
                  {!loginMutation.isPending && <ArrowRight className="h-4 w-4" />}
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="mt-8 flex items-center justify-center gap-6 text-white/25 text-xs">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3 w-3" />
              <span>SLA Monitoring</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3 w-3" />
              <span>Risk Tracking</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3 w-3" />
              <span>AI Insights</span>
            </div>
          </div>

          <p className="text-center text-white/15 text-xs mt-6">
            Al Naboodah Group of Companies
          </p>
        </div>
      </main>
    </div>
  );
}
