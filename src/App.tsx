import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider, ProtectedRoute } from "@/hooks/useAuth";
import { ThemeProvider } from "next-themes";

// Importaciones Individuales
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import Treasury from "./pages/Treasury";
import Import from "./pages/Import";
import Logistics from "./pages/Logistics";
import Workforce from "./pages/Workforce";
import AgentDesk from "./pages/AgentDesk"; // <--- NUEVO
import PnL from "./pages/PnL";
import Loans from "./pages/Loans";
import Payables from "./pages/Payables";
import Receivables from "./pages/Receivables";
import Expenses from "./pages/Expenses";
import Stores from "./pages/Stores";
import Partners from "./pages/Partners";
import Countries from "./pages/Countries";
import SettingsPage from "./pages/Settings";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/treasury" element={<ProtectedRoute><Treasury /></ProtectedRoute>} />
              <Route path="/import" element={<ProtectedRoute><Import /></ProtectedRoute>} />
              <Route path="/logistics" element={<ProtectedRoute><Logistics /></ProtectedRoute>} />
              <Route path="/workforce" element={<ProtectedRoute><Workforce /></ProtectedRoute>} />
              <Route path="/agent-desk" element={<ProtectedRoute><AgentDesk /></ProtectedRoute>} /> {/* <--- NUEVA RUTA */}
              <Route path="/pnl" element={<ProtectedRoute><PnL /></ProtectedRoute>} />
              <Route path="/loans" element={<ProtectedRoute><Loans /></ProtectedRoute>} />
              <Route path="/payables" element={<ProtectedRoute><Payables /></ProtectedRoute>} />
              <Route path="/receivables" element={<ProtectedRoute><Receivables /></ProtectedRoute>} />
              <Route path="/expenses" element={<ProtectedRoute><Expenses /></ProtectedRoute>} />
              <Route path="/stores" element={<ProtectedRoute><Stores /></ProtectedRoute>} />
              <Route path="/partners" element={<ProtectedRoute><Partners /></ProtectedRoute>} />
              <Route path="/countries" element={<ProtectedRoute><Countries /></ProtectedRoute>} />
              <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;