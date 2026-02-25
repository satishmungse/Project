import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import alNaboodahLogo from "@assets/Al_Naboodah_logo_(1)_1772034534270.png";
import pmIcon from "@assets/project-management-icon-simple-element-from-company-management_1772034864159.jpg";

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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-100 flex flex-col">
      <main className="flex-1 flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-5xl flex rounded-3xl shadow-2xl overflow-hidden bg-white border border-border/30">
          <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 p-12 flex-col justify-between relative overflow-hidden">
            <div className="absolute inset-0 opacity-10">
              <div className="absolute top-10 left-10 w-64 h-64 rounded-full bg-white/20 blur-3xl" />
              <div className="absolute bottom-10 right-10 w-48 h-48 rounded-full bg-white/15 blur-2xl" />
            </div>

            <div className="relative z-10">
              <div className="flex items-center gap-4 mb-10">
                <div className="h-14 w-14 rounded-2xl bg-white flex items-center justify-center shadow-lg">
                  <img src={alNaboodahLogo} alt="Al Naboodah" className="h-11 w-11 object-contain" />
                </div>
                <div>
                  <h2 className="text-white font-bold text-xl tracking-tight">Al Naboodah</h2>
                  <p className="text-blue-200 text-sm">Group of Companies</p>
                </div>
              </div>
              <h1 className="text-white text-3xl font-bold leading-tight mb-4">
                Infrastructure Project Tracking & SLA Management
              </h1>
              <p className="text-blue-200 text-base leading-relaxed">
                Monitor projects, track SLAs, manage stakeholders, and drive accountability across all infrastructure initiatives.
              </p>
            </div>

            <div className="relative z-10 flex items-center justify-center my-8">
              <div className="h-48 w-48 rounded-2xl bg-white/10 backdrop-blur-sm flex items-center justify-center p-4 border border-white/20">
                <img src={pmIcon} alt="Project Management" className="h-full w-full object-contain rounded-xl" />
              </div>
            </div>

            <div className="relative z-10">
              <div className="flex items-center gap-6 text-blue-200 text-sm">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full bg-emerald-400" />
                  <span>SLA Monitoring</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full bg-amber-400" />
                  <span>Risk Tracking</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full bg-blue-300" />
                  <span>Financial Impact</span>
                </div>
              </div>
            </div>
          </div>

          <div className="w-full lg:w-1/2 flex flex-col justify-center p-8 sm:p-12">
            <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
              <div className="h-12 w-12 rounded-xl bg-white border border-border shadow-sm flex items-center justify-center">
                <img src={alNaboodahLogo} alt="Al Naboodah" className="h-9 w-9 object-contain" />
              </div>
              <div>
                <span className="font-bold text-lg tracking-tight text-foreground">InfraTrack</span>
                <p className="text-xs text-muted-foreground">PMO Management System</p>
              </div>
            </div>

            <Card className="border-0 shadow-none" data-testid="card-login">
              <CardContent className="p-0">
                <div className="mb-8">
                  <h2 className="text-2xl font-bold text-foreground tracking-tight mb-2">Welcome back</h2>
                  <p className="text-muted-foreground text-sm">Sign in to your InfraTrack account</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                  {error && (
                    <div className="p-3 bg-destructive/10 text-destructive text-sm rounded-lg border border-destructive/20" data-testid="text-login-error">
                      {error}
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor="username" className="text-sm font-medium">Username</Label>
                    <Input
                      id="username"
                      type="text"
                      placeholder="Enter your username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      autoComplete="username"
                      className="h-11 rounded-xl"
                      data-testid="input-username"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password" className="text-sm font-medium">Password</Label>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
                        className="h-11 rounded-xl pr-11"
                        data-testid="input-password"
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                        onClick={() => setShowPassword(!showPassword)}
                        data-testid="button-toggle-password"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <Button
                    type="submit"
                    className="w-full h-11 rounded-xl text-sm font-semibold"
                    disabled={loginMutation.isPending}
                    data-testid="button-login"
                  >
                    {loginMutation.isPending ? "Signing in..." : "Sign In"}
                  </Button>
                </form>

                <div className="mt-8 pt-6 border-t border-border/50 text-center">
                  <p className="text-xs text-muted-foreground">
                    InfraTrack PMO System &middot; Al Naboodah Group
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
