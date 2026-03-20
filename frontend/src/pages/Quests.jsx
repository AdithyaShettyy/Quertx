import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { 
  TrophyIcon, 
  FireIcon, 
  MapPinIcon, 
  ClockIcon,
  CheckCircleIcon,
  PlayCircleIcon,
  SparklesIcon,
  StarIcon,
  ChevronRightIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  Squares2X2Icon,
  ListBulletIcon
} from '@heroicons/react/24/solid';
import { 
  CheckBadgeIcon,
  BookmarkIcon 
} from '@heroicons/react/24/outline';

export default function Quests() {
  const { user } = useAuthStore();
  const [quests, setQuests] = useState([]);
  const [userSubmissions, setUserSubmissions] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('grid');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [questsRes, submissionsRes] = await Promise.all([
        api.get('/quests'),
        api.get('/submissions/my').catch(() => ({ data: [] }))
      ]);
      setQuests(questsRes.data || []);
      setUserSubmissions(submissionsRes.data || []);
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Get completed quest IDs
  const completedQuestIds = new Set(
    userSubmissions
      .filter(s => s.verificationStatus === 'approved')
      .map(s => s.questId)
  );

  // Get active (in-progress) quest IDs
  const activeQuestIds = new Set(
    userSubmissions
      .filter(s => s.verificationStatus === 'pending')
      .map(s => s.questId)
  );

  // Filter quests based on tab, difficulty, and search
  const filteredQuests = quests.filter(quest => {
    // Tab filter
    if (activeTab === 'completed' && !completedQuestIds.has(quest.id)) return false;
    if (activeTab === 'active' && !activeQuestIds.has(quest.id)) return false;

    // Difficulty filter
    if (difficultyFilter !== 'all' && quest.difficulty !== difficultyFilter) return false;

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return (
        quest.title?.toLowerCase().includes(query) ||
        quest.description?.toLowerCase().includes(query) ||
        quest.poi?.name?.toLowerCase().includes(query)
      );
    }

    return true;
  });

  const getQuestStatus = (questId) => {
    if (completedQuestIds.has(questId)) return 'completed';
    if (activeQuestIds.has(questId)) return 'active';
    return 'available';
  };

  const difficultyConfig = {
    easy: { 
      color: 'from-emerald-400 to-green-500', 
      bg: 'bg-emerald-50', 
      text: 'text-emerald-700',
      border: 'border-emerald-200',
      icon: '🌱'
    },
    medium: { 
      color: 'from-amber-400 to-orange-500', 
      bg: 'bg-amber-50', 
      text: 'text-amber-700',
      border: 'border-amber-200',
      icon: '⚡'
    },
    hard: { 
      color: 'from-rose-400 to-red-500', 
      bg: 'bg-rose-50', 
      text: 'text-rose-700',
      border: 'border-rose-200',
      icon: '🔥'
    },
    expert: { 
      color: 'from-purple-400 to-indigo-600', 
      bg: 'bg-purple-50', 
      text: 'text-purple-700',
      border: 'border-purple-200',
      icon: '💎'
    }
  };

  const tabs = [
    { id: 'all', label: 'All Quests', icon: Squares2X2Icon, count: quests.length },
    { id: 'active', label: 'In Progress', icon: PlayCircleIcon, count: activeQuestIds.size },
    { id: 'completed', label: 'Completed', icon: CheckCircleIcon, count: completedQuestIds.size }
  ];

  const stats = {
    total: quests.length,
    completed: completedQuestIds.size,
    inProgress: activeQuestIds.size,
    totalPoints: quests.reduce((acc, q) => completedQuestIds.has(q.id) ? acc + q.basePoints : acc, 0)
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="w-20 h-20 border-4 border-primary-200 rounded-full animate-pulse"></div>
            <div className="absolute inset-0 w-20 h-20 border-4 border-primary-600 rounded-full animate-spin border-t-transparent"></div>
          </div>
          <p className="mt-4 text-gray-600 font-medium">Loading adventures...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Hero Header */}
      <div className="relative overflow-hidden bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500">
        <div className="absolute inset-0 bg-black/10"></div>
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4xIj48cGF0aCBkPSJNMzYgMzRoLTJ2LTRoMnY0em0wLTZ2LTRoLTJ2NGgyek0zNCAyNmgtMnYtNGgydjR6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-30"></div>
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex items-center space-x-3 mb-2">
                <div className="p-2 bg-white/20 backdrop-blur-sm rounded-xl">
                  <SparklesIcon className="h-8 w-8 text-white" />
                </div>
                <h1 className="text-4xl font-bold text-white">Quest Hub</h1>
              </div>
              <p className="text-white/80 text-lg max-w-xl">
                Embark on exciting adventures, capture amazing moments, and earn rewards!
              </p>
            </div>

            {/* Stats Cards */}
            <div className="mt-6 md:mt-0 grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-4 text-center border border-white/20">
                <div className="text-3xl font-bold text-white">{stats.total}</div>
                <div className="text-white/70 text-sm">Total Quests</div>
              </div>
              <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-4 text-center border border-white/20">
                <div className="text-3xl font-bold text-emerald-300">{stats.completed}</div>
                <div className="text-white/70 text-sm">Completed</div>
              </div>
              <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-4 text-center border border-white/20">
                <div className="text-3xl font-bold text-amber-300">{stats.inProgress}</div>
                <div className="text-white/70 text-sm">In Progress</div>
              </div>
              <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-4 text-center border border-white/20">
                <div className="text-3xl font-bold text-yellow-300">{stats.totalPoints}</div>
                <div className="text-white/70 text-sm">Points Earned</div>
              </div>
            </div>
          </div>
        </div>

        {/* Wave decoration */}
        <div className="absolute bottom-0 left-0 right-0">
          <svg viewBox="0 0 1440 120" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M0 120L60 105C120 90 240 60 360 45C480 30 600 30 720 37.5C840 45 960 60 1080 67.5C1200 75 1320 75 1380 75L1440 75V120H1380C1320 120 1200 120 1080 120C960 120 840 120 720 120C600 120 480 120 360 120C240 120 120 120 60 120H0Z" fill="rgb(248 250 252)" />
          </svg>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-4 relative z-10">
        {/* Tab Navigation */}
        <div className="bg-white rounded-2xl shadow-lg shadow-indigo-100/50 p-2 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            {/* Tabs */}
            <div className="flex bg-gray-100 rounded-xl p-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center space-x-2 px-4 py-2.5 rounded-lg font-medium transition-all duration-200 ${
                      isActive
                        ? 'bg-white text-indigo-600 shadow-md'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                    }`}
                  >
                    <Icon className={`h-5 w-5 ${isActive ? 'text-indigo-500' : 'text-gray-400'}`} />
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className={`px-2 py-0.5 text-xs rounded-full ${
                      isActive 
                        ? 'bg-indigo-100 text-indigo-600' 
                        : 'bg-gray-200 text-gray-600'
                    }`}>
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search & Filter */}
            <div className="flex items-center space-x-3">
              <div className="relative flex-1 sm:flex-none">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search quests..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-4 py-2.5 w-full sm:w-64 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                />
              </div>
              
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`p-2.5 rounded-xl border transition-all ${
                  showFilters 
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-600' 
                    : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                }`}
              >
                <FunnelIcon className="h-5 w-5" />
              </button>

              <div className="hidden sm:flex bg-gray-100 rounded-xl p-1">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded-lg transition-all ${
                    viewMode === 'grid' ? 'bg-white shadow-sm text-indigo-600' : 'text-gray-400'
                  }`}
                >
                  <Squares2X2Icon className="h-5 w-5" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded-lg transition-all ${
                    viewMode === 'list' ? 'bg-white shadow-sm text-indigo-600' : 'text-gray-400'
                  }`}
                >
                  <ListBulletIcon className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>

          {/* Filters Panel */}
          {showFilters && (
            <div className="mt-4 pt-4 border-t border-gray-100">
              <div className="flex flex-wrap gap-2">
                <span className="text-sm text-gray-500 font-medium py-2">Difficulty:</span>
                {['all', 'easy', 'medium', 'hard', 'expert'].map((level) => {
                  const config = difficultyConfig[level] || {};
                  return (
                    <button
                      key={level}
                      onClick={() => setDifficultyFilter(level)}
                      className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                        difficultyFilter === level
                          ? level === 'all'
                            ? 'bg-indigo-600 text-white'
                            : `bg-gradient-to-r ${config.color} text-white shadow-md`
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {level !== 'all' && <span className="mr-1">{config.icon}</span>}
                      <span className="capitalize">{level}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Quest Grid/List */}
        {filteredQuests.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-lg p-12 text-center">
            <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <SparklesIcon className="h-12 w-12 text-gray-300" />
            </div>
            <h3 className="text-xl font-semibold text-gray-800 mb-2">No quests found</h3>
            <p className="text-gray-500 max-w-md mx-auto">
              {activeTab === 'completed' 
                ? "You haven't completed any quests yet. Start exploring!"
                : activeTab === 'active'
                ? "No quests in progress. Pick one to start your adventure!"
                : "Try adjusting your filters or search query."}
            </p>
            {activeTab !== 'all' && (
              <button
                onClick={() => setActiveTab('all')}
                className="mt-4 px-6 py-2 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 transition-colors"
              >
                View All Quests
              </button>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pb-8">
            {filteredQuests.map((quest) => {
              const status = getQuestStatus(quest.id);
              const config = difficultyConfig[quest.difficulty] || difficultyConfig.easy;
              
              return (
                <Link
                  key={quest.id}
                  to={`/quests/${quest.id}`}
                  className="group bg-white rounded-2xl shadow-lg shadow-gray-200/50 hover:shadow-xl hover:shadow-indigo-200/50 transition-all duration-300 overflow-hidden border border-gray-100 hover:border-indigo-200 hover:-translate-y-1"
                >
                  {/* Image */}
                  <div className="relative h-48 overflow-hidden">
                    {quest.poi?.images?.[0] ? (
                      <img
                        src={quest.poi.images[0]}
                        alt={quest.title}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                      />
                    ) : (
                      <div className={`w-full h-full bg-gradient-to-br ${config.color} flex items-center justify-center`}>
                        <MapPinIcon className="h-16 w-16 text-white/50" />
                      </div>
                    )}
                    
                    {/* Overlay gradient */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"></div>
                    
                    {/* Status Badge */}
                    {status !== 'available' && (
                      <div className={`absolute top-3 right-3 px-3 py-1.5 rounded-full flex items-center space-x-1 ${
                        status === 'completed' 
                          ? 'bg-emerald-500 text-white' 
                          : 'bg-amber-500 text-white'
                      }`}>
                        {status === 'completed' ? (
                          <>
                            <CheckCircleIcon className="h-4 w-4" />
                            <span className="text-xs font-medium">Completed</span>
                          </>
                        ) : (
                          <>
                            <PlayCircleIcon className="h-4 w-4" />
                            <span className="text-xs font-medium">In Progress</span>
                          </>
                        )}
                      </div>
                    )}

                    {/* Difficulty Badge */}
                    <div className={`absolute top-3 left-3 px-3 py-1.5 rounded-full bg-white/90 backdrop-blur-sm ${config.text} text-xs font-semibold flex items-center space-x-1`}>
                      <span>{config.icon}</span>
                      <span className="capitalize">{quest.difficulty}</span>
                    </div>

                    {/* Points */}
                    <div className="absolute bottom-3 right-3 px-3 py-1.5 rounded-full bg-white/90 backdrop-blur-sm flex items-center space-x-1">
                      <TrophyIcon className="h-4 w-4 text-amber-500" />
                      <span className="text-sm font-bold text-gray-800">{quest.basePoints}</span>
                      <span className="text-xs text-gray-500">pts</span>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-5">
                    <h3 className="font-bold text-lg text-gray-900 mb-2 group-hover:text-indigo-600 transition-colors line-clamp-1">
                      {quest.title}
                    </h3>
                    <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                      {quest.description}
                    </p>

                    <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                      <div className="flex items-center text-gray-500 text-sm">
                        <MapPinIcon className="h-4 w-4 mr-1 text-indigo-400" />
                        <span className="truncate max-w-[120px]">{quest.poi?.name || 'Unknown Location'}</span>
                      </div>
                      
                      <div className="flex items-center text-gray-500 text-sm">
                        <FireIcon className="h-4 w-4 mr-1 text-orange-400" />
                        <span>{quest.completionCount || 0}</span>
                      </div>
                    </div>
                  </div>

                  {/* Hover Action */}
                  <div className="px-5 pb-5">
                    <div className="flex items-center justify-center py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-y-2 group-hover:translate-y-0">
                      <span className="font-medium">
                        {status === 'completed' ? 'View Details' : status === 'active' ? 'Continue Quest' : 'Start Quest'}
                      </span>
                      <ChevronRightIcon className="h-5 w-5 ml-1" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          /* List View */
          <div className="space-y-4 pb-8">
            {filteredQuests.map((quest) => {
              const status = getQuestStatus(quest.id);
              const config = difficultyConfig[quest.difficulty] || difficultyConfig.easy;
              
              return (
                <Link
                  key={quest.id}
                  to={`/quests/${quest.id}`}
                  className="group flex bg-white rounded-2xl shadow-lg shadow-gray-200/50 hover:shadow-xl hover:shadow-indigo-200/50 transition-all duration-300 overflow-hidden border border-gray-100 hover:border-indigo-200"
                >
                  {/* Image */}
                  <div className="relative w-48 h-40 flex-shrink-0 overflow-hidden">
                    {quest.poi?.images?.[0] ? (
                      <img
                        src={quest.poi.images[0]}
                        alt={quest.title}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                      />
                    ) : (
                      <div className={`w-full h-full bg-gradient-to-br ${config.color} flex items-center justify-center`}>
                        <MapPinIcon className="h-12 w-12 text-white/50" />
                      </div>
                    )}
                    
                    {/* Status Badge */}
                    {status !== 'available' && (
                      <div className={`absolute top-2 left-2 p-1.5 rounded-full ${
                        status === 'completed' ? 'bg-emerald-500' : 'bg-amber-500'
                      }`}>
                        {status === 'completed' ? (
                          <CheckCircleIcon className="h-4 w-4 text-white" />
                        ) : (
                          <PlayCircleIcon className="h-4 w-4 text-white" />
                        )}
                      </div>
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center space-x-2 mb-2">
                        <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${config.bg} ${config.text}`}>
                          {config.icon} {quest.difficulty}
                        </span>
                        <span className="text-gray-300">•</span>
                        <span className="flex items-center text-sm text-gray-500">
                          <MapPinIcon className="h-4 w-4 mr-1 text-indigo-400" />
                          {quest.poi?.name}
                        </span>
                      </div>
                      <h3 className="font-bold text-lg text-gray-900 group-hover:text-indigo-600 transition-colors mb-1">
                        {quest.title}
                      </h3>
                      <p className="text-gray-600 text-sm line-clamp-2">
                        {quest.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between mt-3">
                      <div className="flex items-center space-x-4">
                        <div className="flex items-center text-amber-600">
                          <TrophyIcon className="h-5 w-5 mr-1" />
                          <span className="font-bold">{quest.basePoints}</span>
                          <span className="text-gray-400 text-sm ml-1">pts</span>
                        </div>
                        <div className="flex items-center text-gray-500 text-sm">
                          <FireIcon className="h-4 w-4 mr-1 text-orange-400" />
                          <span>{quest.completionCount || 0} completed</span>
                        </div>
                      </div>
                      
                      <div className="flex items-center text-indigo-600 font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                        <span>{status === 'completed' ? 'View' : status === 'active' ? 'Continue' : 'Start'}</span>
                        <ChevronRightIcon className="h-5 w-5 ml-1" />
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
