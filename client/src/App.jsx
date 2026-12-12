import { NavLink, Route, Routes, Navigate, Link, useNavigate } from 'react-router-dom';
import { api } from './api.js';
import { useLoad } from './useLoad.js';
import { MetaContext } from './MetaContext.jsx';
import { useAuth } from './AuthContext.jsx';
import VenturesPage from './pages/VenturesPage.jsx';
import VentureDetailPage from './pages/VentureDetailPage.jsx';
import NewVenturePage from './pages/NewVenturePage.jsx';
import ProfilesPage from './pages/ProfilesPage.jsx';
import ProfileDetailPage from './pages/ProfileDetailPage.jsx';
import ProfileFormPage from './pages/ProfileFormPage.jsx';
import SkillsPage from './pages/SkillsPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import HomePage from './pages/HomePage.jsx';
import RecommendationsPage from './pages/RecommendationsPage.jsx';
import InterestPage from './pages/InterestPage.jsx';
import { Status } from './components/Status.jsx';

function AccountMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) {
    return (
      <div className="account">
        <NavLink to="/login">Log in</NavLink>
        <Link to="/register" className="button small-button">Sign up</Link>
      </div>
    );
  }
  return (
    <div className="account">
      {user.account_type === 'collaborator' && (
        <NavLink to={user.profile_id ? `/profiles/${user.profile_id}` : '/profiles/new'}>
          {user.profile_id ? 'My profile' : 'Create profile'}
        </NavLink>
      )}
      <span className="muted small">{user.name} ({user.account_type === 'owner' ? 'idea owner' : 'collaborator'})</span>
      <button type="button" className="link-button" onClick={async () => { await logout(); navigate('/login'); }}>Log out</button>
    </div>
  );
}

// The main menu depends on who is logged in: an idea owner and a collaborator do different things.
function MainNav() {
  const { user } = useAuth();
  return (
    <nav aria-label="Main">
      {user && <NavLink to="/home">My page</NavLink>}
      {user?.account_type === 'collaborator' && <NavLink to="/recommendations">Recommended</NavLink>}
      <NavLink to="/ventures" end>Ventures</NavLink>
      {user?.account_type === 'owner' && <NavLink to="/ventures/new">Post an idea</NavLink>}
      {user?.account_type === 'owner' && <NavLink to="/profiles" end>Collaborators</NavLink>}
      <NavLink to="/skills">Skill list</NavLink>
    </nav>
  );
}

function Start() {
  const { user, ready } = useAuth();
  if (!ready) return null;
  return <Navigate to={user ? '/home' : '/ventures'} replace />;
}

export default function App() {
  const meta = useLoad(api.meta);

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/" className="brand">Team Formation</NavLink>
          <MainNav />
          <AccountMenu />
        </div>
      </header>
      <main className="page">
        {meta.data ? (
          <MetaContext.Provider value={meta.data}>
            <Routes>
              <Route path="/" element={<Start />} />
              <Route path="/home" element={<HomePage />} />
              <Route path="/recommendations" element={<RecommendationsPage />} />
              <Route path="/interests/:id" element={<InterestPage />} />
              <Route path="/ventures" element={<VenturesPage />} />
              <Route path="/ventures/new" element={<NewVenturePage />} />
              <Route path="/ventures/:id" element={<VentureDetailPage />} />
              <Route path="/profiles" element={<ProfilesPage />} />
              <Route path="/profiles/new" element={<ProfileFormPage />} />
              <Route path="/profiles/:id" element={<ProfileDetailPage />} />
              <Route path="/profiles/:id/edit" element={<ProfileFormPage />} />
              <Route path="/skills" element={<SkillsPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="*" element={<p>This page does not exist. <Link to="/ventures">Go to ventures</Link>.</p>} />
            </Routes>
          </MetaContext.Provider>
        ) : (
          <Status state={meta} />
        )}
      </main>
    </>
  );
}
