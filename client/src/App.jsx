import { useState, useEffect, createContext, useContext } from 'react'
import { BrowserRouter as Router, Routes, Route, useNavigate, Navigate } from 'react-router-dom'
import { io } from 'socket.io-client'
import Dashboard from './components/Dashboard'
import Onboarding from './components/Onboarding'
import LogEntry from './components/LogEntry'
import ProjectDashboard from './components/Projects/ProjectDashboard'
import ProjectEntry from './components/Projects/ProjectEntry'
import ProjectCharter from './components/Projects/ProjectCharter' // Import
import { cn } from '@/lib/utils'
import { Loader2, LayoutDashboard, FolderKanban } from 'lucide-react'

// Socket Context
const SocketContext = createContext(null);
export const useSocket = () => useContext(SocketContext);
const Layout = ({ children, user, onLogout }) => {
    if (!user) return <Navigate to="/login" />

    const navigate = useNavigate()

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <header className="bg-white border-b px-6 py-4 flex justify-between items-center shadow-sm sticky top-0 z-50">
                <div className="flex items-center gap-8">
                    <h1 className="text-xl font-bold text-gray-800 tracking-tight flex items-center gap-2">
                        <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white">
                            <LayoutDashboard className="w-5 h-5" />
                        </div>
                        OpsTracker
                    </h1>
                    <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-gray-600">
                        <button onClick={() => navigate('/')} className="hover:text-blue-600 transition-colors">Overview</button>
                        <button onClick={() => navigate('/projects')} className="hover:text-blue-600 transition-colors flex items-center gap-1">
                            <FolderKanban className="w-4 h-4" /> Projects
                        </button>
                    </nav>
                </div>
                <div className="flex items-center gap-4">
                    <div className="text-sm text-right hidden sm:block">
                        <p className="font-medium text-gray-900">{user.email}</p>
                        <p className="text-xs text-gray-500">{user.position}</p>
                    </div>
                    <button
                        onClick={onLogout}
                        className="text-sm text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-md transition-colors"
                    >
                        Logout
                    </button>
                </div>
            </header>
            <main className="flex-1 container mx-auto p-6 max-w-7xl">
                {children}
            </main>
        </div>
    )
}

// Login Component (Mock)
const Login = ({ onLogin }) => {
    const [email, setEmail] = useState('alice@deped.gov.ph')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleLogin = async (e) => {
        e.preventDefault()
        setLoading(true)
        setError('')
        try {
            const res = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email })
            })
            const data = await res.json()
            if (!res.ok) throw new Error(data.error)
            onLogin(data.token, data.user)
        } catch (err) {
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-100">
            <div className="bg-white p-8 rounded-xl shadow-lg w-full max-w-md">
                <h2 className="text-2xl font-bold mb-6 text-center text-gray-800">Login to OpsTracker</h2>
                <form onSubmit={handleLogin} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium mb-1 text-gray-700">Email Address</label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                            placeholder="alice@deped.gov.ph"
                        />
                    </div>
                    {error && <p className="text-red-500 text-sm">{error}</p>}
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors flex justify-center"
                    >
                        {loading ? <Loader2 className="animate-spin h-5 w-5" /> : 'Sign In'}
                    </button>
                    <div className="text-xs text-gray-500 mt-4 bg-gray-50 p-3 rounded">
                        <p className="font-semibold">Demo Accounts:</p>
                        <ul className="list-disc pl-4 mt-1 space-y-1">
                            <li>alice@deped.gov.ph (Plantilla, Finance)</li>
                            <li>hr@deped.gov.ph (Try random logic)</li>
                        </ul>
                    </div>
                </form>
            </div>
        </div>
    )
}

function App() {
    const [token, setToken] = useState(null)
    const [user, setUser] = useState(null)
    const [socket, setSocket] = useState(null)

    // Persist auth state
    useEffect(() => {
        const savedToken = localStorage.getItem('token')
        const savedUser = localStorage.getItem('user')
        if (savedToken && savedUser) {
            setToken(savedToken)
            setUser(JSON.parse(savedUser))
        }
    }, [])

    // Initialize Socket
    useEffect(() => {
        if (user) {
            const newSocket = io('http://localhost:3000'); // URL should be env var in prod
            setSocket(newSocket);
            return () => newSocket.close();
        }
    }, [user]);

    const handleLogin = (newToken, newUser) => {
        setToken(newToken)
        setUser(newUser)
        localStorage.setItem('token', newToken)
        localStorage.setItem('user', JSON.stringify(newUser))
    }

    const handleLogout = () => {
        setToken(null)
        setUser(null)
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        if (socket) socket.close();
    }

    // Helper to attach token to fetch requests
    window.authFetch = async (url, options = {}) => {
        const headers = { ...options.headers, Authorization: `Bearer ${token}` }
        const res = await fetch(url, { ...options, headers })
        if (res.status === 401 || res.status === 403) {
            handleLogout()
        }
        return res
    }

    return (
        <SocketContext.Provider value={socket}>
            <Router>
                <Routes>
                    <Route path="/login" element={!user ? <Login onLogin={handleLogin} /> : <Navigate to="/" />} />

                    <Route path="/" element={
                        <Layout user={user} onLogout={handleLogout}>
                            {/* Check if onboarding is needed */}
                            {!user?.office || !user?.position ? (
                                <Onboarding user={user} setUser={setUser} />
                            ) : (
                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                    <div className="lg:col-span-3">
                                        <Dashboard />
                                    </div>
                                    <div className="lg:col-span-3">
                                        <LogEntry user={user} />
                                    </div>
                                </div>
                            )}
                        </Layout>
                    } />

                    <Route path="/projects" element={
                        <Layout user={user} onLogout={handleLogout}>
                            <ProjectDashboard />
                        </Layout>
                    } />

                    <Route path="/projects/new" element={
                        <Layout user={user} onLogout={handleLogout}>
                            <ProjectCharter />
                        </Layout>
                    } />

                    <Route path="/projects/:id" element={
                        <Layout user={user} onLogout={handleLogout}>
                            <ProjectEntry />
                        </Layout>
                    } />
                </Routes>
            </Router>
        </SocketContext.Provider>
    )
}

export default App
