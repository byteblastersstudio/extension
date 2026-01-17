// ResolvedIncidents.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { Search, Bookmark, BookmarkCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { toggleSavedIncident, selectSavedIncidentIds, setResolvedIncidents } from '../../store/screenSlice';

interface Incident {
  id: string;
  incidentNumber: number;
  title: string;
  description: string;
  urgency: string;
  createdAt: string;
  assignedTo:string;
  // add other properties if needed
}

const ResolvedIncidents = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const savedIncidentIds = useSelector(selectSavedIncidentIds);
  
  // Local state for the resolved incidents we fetch
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [searchTerm, setSearchTerm] = useState("");

  // Fetch resolved incidents
  useEffect(() => {
    chrome.runtime.sendMessage({ action: 'fetch_resolved_incidents' }, (response) => {
      if (chrome.runtime.lastError) {
        // console.error("Runtime error:", chrome.runtime.lastError.message);
        return;
      }
      if (response && response.success) {
        // console.log("Fetched resolved incidents:", response.data);
        const incidentsData: Incident[] = Array.isArray(response.data)
          ? response.data
          : response.data.incidents;
        setIncidents(incidentsData);

        // Dispatch these into the global state for resolved incidents ONLY.
        dispatch(setResolvedIncidents(incidentsData));
      } else {
        // console.error('Failed to fetch resolved incidents', response);
      }
    });
  }, [dispatch]);

  // Filter incidents based on the search term
  const filteredIncidents = useMemo(() => 
    incidents.filter((incident) =>
      incident.title.toLowerCase().includes(searchTerm.toLowerCase())
    ),
    [incidents, searchTerm]
  );

  return (
    <div className="w-full h-[78%] flex flex-col bg-gray-900 p-4">
      {/* Header Section */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">RESOLVED INCIDENTS</h1>
        <p className="text-gray-400 text-sm mt-1">
          {filteredIncidents.length} resolved incident{filteredIncidents.length !== 1 && "s"}
        </p>
      </div>

      {/* Search Box */}
      <div className="relative mb-6 max-w-md">
        <input 
          type="text" 
          className="w-full bg-gray-800 rounded-md py-2 px-4 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Search incidents..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <div className="absolute right-3 top-1/2 -translate-y-1/2">
          <Search size={18} className="text-gray-500" />
        </div>
      </div>

      {/* Incident Cards */}
      <div className="flex-1 max-w-md overflow-y-auto space-y-4">
        {filteredIncidents.map((incident) => {
          const isSaved = savedIncidentIds.includes(incident.incidentNumber.toString());
          return (
            <div
              key={incident.id}
              className="bg-gray-800 rounded-xl p-4 shadow-md hover:shadow-lg transition-all flex flex-col gap-2"
            >
              <div className="flex justify-between items-center">
                <span className="flex-1 text-sm text-white font-medium">
                  {incident.title}
                </span>
                <button 
                  className="text-blue-400 hover:text-blue-300 transition-colors"
                  onClick={() => {
                    dispatch(toggleSavedIncident(incident.incidentNumber.toString()));
                  }}
                >
                  {isSaved ? (
                    <BookmarkCheck size={16} className="fill-current" />
                  ) : (
                    <Bookmark size={16} />
                  )}
                </button>
              </div>
              <div className="flex justify-end">
                <button 
                  className="bg-blue-500 text-white text-xs px-4 py-2 rounded-md hover:bg-blue-600 transition-colors"
                  onClick={() => {
                    navigate(`/active-incidents/resolved-incidents/resolved-details`, { state: { incident } });
                  }}
                >
                  View Details
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Action Button */}
      <div className="mt-6 flex justify-center">
        <button 
          className="bg-blue-500 text-white text-sm px-6 py-3 rounded-full flex items-center gap-2 hover:bg-blue-600 transition-colors"
          onClick={() => {
            navigate('/active-incidents/rootcauseanalysis');
          }}
        >
          View Detailed RCA <span className="ml-1">⚡</span>
        </button>
      </div>
    </div>
  );
};

export default ResolvedIncidents;
