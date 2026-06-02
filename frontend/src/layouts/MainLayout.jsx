import { Outlet, NavLink } from 'react-router-dom';
import { BarChart3, Database, MessageSquare, History, UploadCloud } from 'lucide-react';

const SidebarItem = ({ to, icon: Icon, label }) => (
  <NavLink
    to={to}
    className={({ isActive }) =>
      `flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
        isActive 
          ? 'bg-primary/20 text-primary border border-primary/30' 
          : 'text-muted-foreground hover:bg-white/5 hover:text-white'
      }`
    }
  >
    <Icon size={20} />
    <span className="font-medium">{label}</span>
  </NavLink>
);

const MainLayout = () => {
  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 glass-panel border-r border-white/5 hidden md:flex flex-col">
        <div className="p-6 flex items-center gap-3 border-b border-white/5">
          <Database className="text-primary" size={28} />
          <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent">
            Naive RAG
          </h1>
        </div>
        
        <nav className="flex-1 p-4 space-y-2">
          <SidebarItem to="/" icon={MessageSquare} label="Chat" />
          <SidebarItem to="/upload" icon={UploadCloud} label="Upload" />
          <SidebarItem to="/evaluation" icon={BarChart3} label="Evaluation" />
          <SidebarItem to="/history" icon={History} label="Memory History" />
        </nav>
        
        <div className="p-4 border-t border-white/5 text-xs text-muted-foreground text-center">
          Document Retrieval Assistant
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative overflow-hidden">
        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between p-4 glass-panel border-b border-white/5 z-10">
          <div className="flex items-center gap-2">
            <Database className="text-primary" size={24} />
            <span className="font-bold">Naive RAG</span>
          </div>
        </header>

        <div className="flex-1 overflow-auto bg-gradient-to-br from-background via-background to-primary/5">
          <div className="h-full flex flex-col">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  );
};

export default MainLayout;
