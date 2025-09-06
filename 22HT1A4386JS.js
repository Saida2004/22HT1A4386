import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithCustomToken, signInAnonymously } from 'firebase/auth';
import { getFirestore, doc, onSnapshot, collection, query, addDoc, getDoc, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import {
  Link as LucideLink,
  PlusCircle,
  BarChart,
  Clipboard,
  X,
  ArrowRight,
  Info
} from 'lucide-react';

// Use environment variables for Firebase config
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// Use a simple router for different views
const VIEWS = {
  HOME: 'home',
  STATS: 'stats',
};

// Main App Component
const App = () => {
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [urls, setUrls] = useState([]);
  const [view, setView] = useState(VIEWS.HOME);
  const [shortUrl, setShortUrl] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [modalMessage, setModalMessage] = useState('');
  const [modalType, setModalType] = 'info'; // 'info' or 'error'
  const [shortening, setShortening] = useState(false);

  // Authenticate user and setup listener
  useEffect(() => {
    const authenticate = async () => {
      try {
        if (initialAuthToken) {
          await signInWithCustomToken(auth, initialAuthToken);
        } else {
          await signInAnonymously(auth);
        }
      } catch (error) {
        console.error('Firebase authentication failed:', error);
      }
    };

    const unsubscribe = auth.onAuthStateChanged(user => {
      if (user) {
        setUserId(user.uid);
        console.log("Authenticated with user ID:", user.uid);
      } else {
        console.log("Signed out.");
      }
      setLoading(false);
    });

    authenticate();
    return () => unsubscribe();
  }, []);

  // Subscribe to URL data when user is authenticated
  useEffect(() => {
    if (!userId) return;
    
    // Path for user-specific data
    const urlsCollectionPath = `/artifacts/${appId}/users/${userId}/shortened_urls`;
    const urlsCollectionRef = collection(db, urlsCollectionPath);

    const unsubscribe = onSnapshot(urlsCollectionRef, (snapshot) => {
      const urlsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));
      setUrls(urlsData);
    }, (error) => {
      console.error("Error listening to URLs:", error);
    });

    return () => unsubscribe();
  }, [userId]);

  // Handle URL Shortening
  const handleShortenUrl = async (e) => {
    e.preventDefault();
    setShortening(true);
    if (!newUrl) {
      showDialog('Please enter a URL.', 'error');
      setShortening(false);
      return;
    }

    try {
      const shortId = Math.random().toString(36).substring(2, 8);
      const urlDocRef = doc(db, `/artifacts/${appId}/users/${userId}/shortened_urls`, shortId);
      
      const newUrlDoc = {
        originalUrl: newUrl,
        shortUrlId: shortId,
        createdAt: Timestamp.now(),
        clicks: [],
      };

      await setDoc(urlDocRef, newUrlDoc);
      setShortUrl(`${window.location.origin}/s/${shortId}`);
      setNewUrl('');
      showDialog('URL shortened successfully!', 'info');
    } catch (error) {
      console.error('Error shortening URL:', error);
      showDialog('Failed to shorten URL. Please try again.', 'error');
    } finally {
      setShortening(false);
    }
  };

  const showDialog = (message, type) => {
    setModalMessage(message);
    setModalType(type);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setModalMessage('');
  };

  const handleCopyClick = () => {
    if (shortUrl) {
      navigator.clipboard.writeText(shortUrl).then(() => {
        showDialog('Copied to clipboard!', 'info');
      }).catch(err => {
        console.error('Could not copy text: ', err);
        showDialog('Failed to copy. Please copy manually.', 'error');
      });
    }
  };

  const handleStatsClick = async (urlId) => {
    // This function will be used to simulate a click and update stats.
    // In a real app, this would be a separate server-side endpoint.
    try {
      const urlDocRef = doc(db, `/artifacts/${appId}/users/${userId}/shortened_urls`, urlId);
      const docSnap = await getDoc(urlDocRef);

      if (docSnap.exists()) {
        const urlData = docSnap.data();
        const updatedClicks = [...urlData.clicks, {
          timestamp: Timestamp.now(),
          source: 'Simulated Click',
          location: 'Remote Location',
        }];

        await updateDoc(urlDocRef, { clicks: updatedClicks });
        showDialog('Simulated click added!', 'info');
      }
    } catch (error) {
      console.error('Error simulating click:', error);
      showDialog('Failed to simulate click.', 'error');
    }
  };

  const renderContent = () => {
    switch (view) {
      case VIEWS.HOME:
        return (
          <div className="flex flex-col items-center p-4">
            <h1 className="text-3xl font-bold mb-6 text-gray-800 text-center">
              Shorten Your URL
            </h1>
            <form onSubmit={handleShortenUrl} className="w-full max-w-md">
              <div className="flex items-center space-x-2">
                <input
                  type="url"
                  placeholder="Enter a long URL"
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  className="flex-1 px-4 py-3 rounded-lg border-2 border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-gray-800"
                />
                <button
                  type="submit"
                  disabled={shortening}
                  className="bg-blue-600 text-white px-6 py-3 rounded-lg shadow-md hover:bg-blue-700 transition-colors disabled:bg-blue-400 disabled:cursor-not-allowed"
                >
                  <LucideLink size={20} />
                </button>
              </div>
            </form>
            {shortUrl && (
              <div className="mt-6 p-4 bg-gray-100 rounded-lg shadow-inner w-full max-w-md">
                <p className="text-sm text-gray-500 mb-2">Your shortened URL:</p>
                <div className="flex items-center space-x-2">
                  <a
                    href={shortUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 text-blue-600 truncate font-mono text-lg"
                  >
                    {shortUrl}
                  </a>
                  <button
                    onClick={handleCopyClick}
                    className="text-gray-500 hover:text-blue-600 transition-colors"
                  >
                    <Clipboard size={20} />
                  </button>
                </div>
              </div>
            )}
          </div>
        );

      case VIEWS.STATS:
        return (
          <div className="p-4">
            <h1 className="text-3xl font-bold mb-6 text-gray-800 text-center">
              URL Statistics
            </h1>
            <div className="flex flex-col gap-4">
              {urls.length > 0 ? (
                urls.map((url) => (
                  <URLStatsCard
                    key={url.id}
                    url={url}
                    onSimulateClick={() => handleStatsClick(url.id)}
                  />
                ))
              ) : (
                <div className="text-center text-gray-500 py-12">
                  <BarChart size={48} className="mx-auto mb-4" />
                  <p>No shortened URLs yet. Shorten one on the home page!</p>
                </div>
              )}
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100">
        <div className="text-center text-gray-600">
          <div className="w-12 h-12 border-4 border-t-4 border-gray-400 rounded-full animate-spin mx-auto mb-4"></div>
          Loading...
        </div>
      </div>
    );
  }

  return (
    <div className="font-sans bg-gray-50 min-h-screen text-gray-800">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap');
        body { font-family: 'Inter', sans-serif; }
      `}</style>
      <script src="https://cdn.tailwindcss.com"></script>
      
      <div className="relative z-10 w-full max-w-4xl mx-auto py-8 px-4">
        {/* Header */}
        <header className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-medium text-gray-600">
            {userId && `User ID: ${userId}`}
          </h2>
          <div className="flex space-x-4">
            <button
              onClick={() => setView(VIEWS.HOME)}
              className={`p-2 rounded-full transition-colors ${
                view === VIEWS.HOME
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-gray-600 hover:bg-gray-200'
              }`}
            >
              <PlusCircle size={24} />
            </button>
            <button
              onClick={() => setView(VIEWS.STATS)}
              className={`p-2 rounded-full transition-colors ${
                view === VIEWS.STATS
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-gray-600 hover:bg-gray-200'
              }`}
            >
              <BarChart size={24} />
            </button>
          </div>
        </header>

        <main className="bg-white rounded-xl shadow-lg p-6 md:p-8">
          {renderContent()}
        </main>
      </div>

      {/* Modal Dialog */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 shadow-xl max-w-xs w-full text-center">
            <div className="flex justify-center mb-4">
              {modalType === 'info' ? (
                <Info size={36} className="text-blue-500" />
              ) : (
                <X size={36} className="text-red-500" />
              )}
            </div>
            <p className="text-lg font-medium text-gray-700 mb-4">{modalMessage}</p>
            <button
              onClick={closeModal}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// URL Statistics Card Component
const URLStatsCard = ({ url, onSimulateClick }) => {
  const [showClicks, setShowClicks] = useState(false);

  const formattedDate = (timestamp) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate();
    return date.toLocaleString();
  };
  
  const totalClicks = url.clicks?.length || 0;

  return (
    <div className="bg-gray-100 p-6 rounded-lg shadow-sm border border-gray-200">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-semibold truncate text-gray-700">
          <a
            href={url.originalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            {url.originalUrl}
          </a>
        </h3>
        <button
          onClick={() => setShowClicks(!showClicks)}
          className="p-1 rounded-full text-gray-500 hover:bg-gray-200"
        >
          <BarChart size={20} />
        </button>
      </div>
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
        <div>
          <p className="font-medium">Short URL:</p>
          <a
            href={`/s/${url.shortUrlId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 truncate hover:underline font-mono"
          >
            {`${window.location.origin}/s/${url.shortUrlId}`}
          </a>
        </div>
        <div>
          <p className="font-medium">Creation Date:</p>
          <p>{formattedDate(url.createdAt)}</p>
        </div>
      </div>
      
      <div className="mt-4 flex items-center justify-between bg-white p-4 rounded-lg shadow-inner">
        <div className="flex items-center space-x-2">
          <LucideLink size={20} className="text-gray-500" />
          <span className="text-lg font-bold text-gray-800">{totalClicks}</span>
          <span className="text-gray-600">Total Clicks</span>
        </div>
        <button
          onClick={onSimulateClick}
          className="bg-purple-600 text-white px-4 py-2 rounded-full text-sm hover:bg-purple-700 transition-colors"
        >
          Simulate Click
        </button>
      </div>

      {showClicks && (
        <div className="mt-6 border-t border-gray-200 pt-6">
          <h4 className="text-lg font-semibold mb-3">Detailed Clicks</h4>
          {totalClicks > 0 ? (
            <ul className="space-y-3">
              {url.clicks.slice().reverse().map((click, index) => (
                <li
                  key={index}
                  className="bg-white p-4 rounded-lg shadow-inner border border-gray-200"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm text-gray-700">Timestamp: <span className="text-gray-500 font-normal">{formattedDate(click.timestamp)}</span></p>
                      <p className="font-medium text-sm text-gray-700">Source: <span className="text-gray-500 font-normal">{click.source}</span></p>
                      <p className="font-medium text-sm text-gray-700">Location: <span className="text-gray-500 font-normal">{click.location}</span></p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-center text-gray-500 text-sm">No detailed click data available.</p>
          )}
        </div>
      )}
    </div>
  );
};

export default App;