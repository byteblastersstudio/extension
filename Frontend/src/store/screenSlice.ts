import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from './store';

interface IncidentState {
  id: string;
  title: string;
  description: string;
  urgency: string;
  createdAt: string;
  incidentNumber: number;
  incident_id?: string;
  incident_type?: string;
  // Optional RCA fields:
  rootCause?: string;
  impactOverview?: string[];
  assignedTo : string
}

interface TicketState {
   assignee: { name?: string; email?: string };
  company:{ domain?:string; name?:string};
    created?: string;
    description?:string;
   id: string;
   issueType?:string;
  key: string;
  priority: string;
  project:{key:string;name?:string};
  reporter: { name?: string; email?: string };
  status:{category?:string;name?:string};
  summary: string;
  updated?: string;
  url?:string;
  isSaved?:boolean
}

type Incident = IncidentState;
type Ticket = TicketState;

interface ScreenState {
  currentScreen: number;
  incident: IncidentState | null;
  ticket:TicketState|null;
  allIncidents: Incident[];       // Active incidents only
  resolvedIncidents: Incident[];  // Resolved incidents stored separately
  savedIncidentIds: string[];
  allTickets: Ticket[];
  myTickets:Ticket[];
   savedTicketIds: string[]; 
}

const initialState: ScreenState = {
  currentScreen: 0,
  incident: null,
  ticket:null,
  allIncidents: [],
  resolvedIncidents: [],
  savedIncidentIds: [],
  allTickets:[],
  myTickets:[],
  savedTicketIds:[]
};

export const screenSlice = createSlice({
  name: 'screen',
  initialState,
  reducers: {
    // General Navigation and incident selection
    setScreen: (state, action: PayloadAction<number>) => {
      state.currentScreen = action.payload;
    },
    returnToMenu: (state) => {
      state.currentScreen = 0;
    },
    setIncident: (state, action: PayloadAction<IncidentState>) => {
      state.incident = action.payload;
    },
    setTicket: (state, action: PayloadAction<TicketState>) => {
      state.ticket = action.payload;
    },
    clearIncident: (state) => {
      state.incident = null;
    },
    updateIncident: (state, action: PayloadAction<Partial<IncidentState>>) => {
      if (state.incident) {
        state.incident = { ...state.incident, ...action.payload };
      }
    },
    setAllIncidents: (state, action: PayloadAction<Incident[]>) => {
      state.allIncidents = action.payload;
    },
    addIncident: (state, action: PayloadAction<Incident>) => {
      state.allIncidents.push(action.payload);
    },
    updateIncidentInList: (state, action: PayloadAction<Incident>) => {
      const index = state.allIncidents.findIndex(inc => inc.id === action.payload.id);
      if (index !== -1) {
        state.allIncidents[index] = action.payload;
      }
    },
    removeIncident: (state, action: PayloadAction<string>) => {
      state.allIncidents = state.allIncidents.filter(inc => inc.id !== action.payload);
    },
    setResolvedIncidents: (state, action: PayloadAction<Incident[]>) => {
      state.resolvedIncidents = action.payload;
    },
    addResolvedIncident: (state, action: PayloadAction<Incident>) => {
      state.resolvedIncidents.push(action.payload);
    },
    updateResolvedIncident: (state, action: PayloadAction<Incident>) => {
      const index = state.resolvedIncidents.findIndex(inc => inc.id === action.payload.id);
      if (index !== -1) {
        state.resolvedIncidents[index] = action.payload;
      }
    },
    removeResolvedIncident: (state, action: PayloadAction<string>) => {
      state.resolvedIncidents = state.resolvedIncidents.filter(inc => inc.id !== action.payload);
    },
    loadSavedIncidents: (state, action: PayloadAction<string[]>) => {
      state.savedIncidentIds = action.payload;
    },
     loadSavedTickets: (state, action: PayloadAction<string[]>) => {
      state.savedTicketIds = action.payload;
    },
    toggleSavedIncident: (state, action: PayloadAction<string>) => {
      const index = state.savedIncidentIds.indexOf(action.payload);
      if (index === -1) {
        state.savedIncidentIds = [...state.savedIncidentIds, action.payload];
      } else {
        state.savedIncidentIds = state.savedIncidentIds.filter(id => id !== action.payload);
      }
    },
    toggleSavedTicket: (state, action: PayloadAction<string>) => {
      const id = action.payload;
      const i = state.savedTicketIds.indexOf(id);
      if (i === -1) state.savedTicketIds.push(id);
      else state.savedTicketIds = state.savedTicketIds.filter(x => x !== id);
    },
   
    setAllTickets: (state, action: PayloadAction<Ticket[]>) => {
      state.allTickets = action.payload;
    },
    setMyTickets: (state, action: PayloadAction<Ticket[]>) => {
      state.myTickets = action.payload;
    },
    addTicket: (state, action: PayloadAction<Ticket>) => {
      state.allTickets.push(action.payload);
    },
    updateTicketInList: (state, action: PayloadAction<Ticket>) => {
      const idx = state.allTickets.findIndex(t => t.id === action.payload.id || t.key === action.payload.key);
      if (idx !== -1) state.allTickets[idx] = action.payload;
    },
    removeTicket: (state, action: PayloadAction<string>) => {
      state.allTickets = state.allTickets.filter(t => !(t.id === action.payload || t.key === action.payload));
    },

    // Saved Jira tickets (IDs or keys)
   
    
  },
});

export const {
  setScreen,
  returnToMenu,
  setIncident,
  clearIncident,
  updateIncident,
  setAllIncidents,
  addIncident,
  updateIncidentInList,
  removeIncident,
  setResolvedIncidents,
  addResolvedIncident,
  updateResolvedIncident,
  removeResolvedIncident,
  toggleSavedIncident,
  loadSavedIncidents,
   setTicket,
   setAllTickets,
   setMyTickets,
  addTicket,
  updateTicketInList,
  removeTicket,
  loadSavedTickets,
  toggleSavedTicket,
} = screenSlice.actions;

export const selectCurrentScreen = (state: RootState) => state.screen.currentScreen;
export const selectIncident = (state: RootState) => state.screen.incident;
export const selectAllIncidents = (state: RootState) => state.screen.allIncidents;
export const selectResolvedIncidents = (state: RootState) => state.screen.resolvedIncidents;
export const selectSavedIncidentIds = (state: RootState) => state.screen.savedIncidentIds;

export const selectTicket = (state:RootState) => state.screen.ticket;
export const selectAllTickets = (state: RootState) => state.screen.allTickets;
export const selectMyTickets = (state:RootState) =>state.screen.myTickets;
export const selectSavedTicketIds = (state: RootState) => state.screen.savedTicketIds;

// Convenience selector that annotates tickets with isSaved (computed)
export const selectAllTicketsWithSavedFlag = (state: RootState) => {
  const saved = new Set(state.screen.savedTicketIds || []);
  return state.screen.allTickets.map(t => {
    const idOrKey = t.id ?? t.key; // choose id first, fallback to key
    const isSaved = idOrKey ? saved.has(idOrKey) : false; // safely handle undefined
    return { ...t, isSaved };
  });
};
export default screenSlice.reducer;
